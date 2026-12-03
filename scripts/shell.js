// Bloques compartidos de las páginas: cabecera común, metadatos, barra, pie, modal, noticias y scripts.
// Cada bloque se edita UNA vez en partials/<nombre>.html y este script lo copia en cada página HTML
// (index.html, 404.html y pages/*.html), entre las marcas <!-- shell:nombre --> y <!-- /shell:nombre -->.
// Además genera sitemap.xml con las páginas públicas y robots.txt.
// Las URL del sitio y del repositorio salen solo de package.json ("homepage" y "repository").
// Los HTML publicados siguen completos (funcionan sin JS y sin compilar nada); esto solo evita
// copiar a mano los cambios en cada archivo.
//   npm run shell            -> reescribe las páginas y sitemap.xml
//   npm run shell -- --check -> solo comprueba; sale con código 1 si algo no coincide
//
// Marcadores en las plantillas:
//   {{root}}        ruta a la raíz del sitio ('' en la raíz, '../' en pages/)
//   {{pages}}       ruta a la carpeta pages ('pages/' en la raíz, '' en pages/)
//   {{current:x}}   ' class="active" aria-current="page"' si la página actual es pages/x.html
//   {{id}}          identificador de la página (home, gaming, notfound...)
//   {{title}}       título en español (meta.<id>_title de js/i18n.js), escapado para HTML
//   {{desc}}        descripción en español (meta.<id>_desc)
//   {{url}}         URL pública de la página ("homepage" de package.json + ruta)
//   {{site}}        URL pública del sitio, acabada en /
//   {{basepath}}    ruta del sitio en el dominio (la de "homepage", acabada en /)
//   {{repo}}        URL del repositorio en GitHub ("repository" de package.json, sin .git)
//   {{scripthash}}  hashes sha256 de los <script> en línea de la misma plantilla (para la CSP)
//   {{searchdata}}  archivos de datos de los componentes, para la búsqueda global (Ctrl+K)
// Marcadores de bloque, solos en su línea (generan varias líneas con la misma sangría):
//   {{compbutton}}  botón del selector de componente (con el componente de la página)
//   {{compmenu}}    lista de componentes del selector (los que no existen aún, «Próximamente»)
//   {{sections}}    secciones del componente de la página y las globales (Niveles)
//   {{compgrid}}    tarjetas de componentes de la portada
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const PARTIALS = path.join(ROOT, 'partials');
const MARK = /^([ \t]*)<!-- shell:([a-z-]+) -->$/;
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const SITE = (() => {
  const home = PKG.homepage;
  if (!home) throw new Error('package.json: falta "homepage" (URL pública del sitio)');
  return home.endsWith('/') ? home : `${home}/`;
})();
const REPO = (() => {
  const url = typeof PKG.repository === 'string' ? PKG.repository : (PKG.repository || {}).url;
  if (!url) throw new Error('package.json: falta "repository" (URL del repositorio)');
  return url.replace(/^git\+/, '').replace(/\.git$/, '').replace(/\/$/, '');
})();

function listPages() {
  const root = fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
  const sub = fs.readdirSync(path.join(ROOT, 'pages')).filter(f => f.endsWith('.html')).sort().map(f => `pages/${f}`);
  return [...root, ...sub];
}

// Páginas que no van en sitemap.xml
const NOT_PUBLIC = ['404.html'];

// Identificador de la página para sus textos (meta.<id>_title): el guion pasa a guion bajo
// (pages/cpu-desktop.html → cpu_desktop)
function pageId(page) {
  if (page === 'index.html') return 'home';
  if (page === '404.html') return 'notfound';
  return path.basename(page, '.html').replace(/-/g, '_');
}

// ===== COMPONENTES =====
// Un solo registro para la barra (selector de componente y secciones) y la cuadrícula de la portada.
// `hub` es la página de resumen del componente y `sections`, sus secciones: [página, clave del texto].
// `data` es su archivo de datos en js/: la búsqueda global (Ctrl+K) lo carga en las páginas que no lo
// llevan (cada archivo de datos apunta su buscador en window.SEARCH_PROVIDERS; ver js/features.js).
// Los componentes sin páginas todavía salen como «Próximamente», sin enlace.
// Las páginas de GPU conservan sus URL de siempre (gaming.html, compare.html…); las de los demás
// componentes llevan su prefijo (cpu-desktop.html, cpu-compare.html…). Ver docs/PROGRESO.md.
const ICON = body => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const COMPONENTS = [
  {
    id: 'gpu', hub: 'gpu', data: 'data.js',
    icon: ICON('<rect x="2" y="6" width="20" height="11" rx="2"/><circle cx="9" cy="11.5" r="3"/><path d="M15 9.5h4M15 13.5h4M5 17v3M9 17v3"/>'),
    sections: [['gaming', 'nav.gaming'], ['workstation', 'nav.workstation'], ['server', 'nav.server'], ['compare', 'nav.compare'], ['history', 'nav.history'], ['learn', 'nav.learn'], ['tools', 'nav.tools']]
  },
  {
    id: 'cpu', hub: 'cpu', data: 'data-cpu.js',
    icon: ICON('<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>'),
    sections: [['cpu-desktop', 'cpu.nav_desktop'], ['cpu-workstation', 'nav.workstation'], ['cpu-server', 'nav.server'], ['cpu-compare', 'nav.compare'], ['cpu-history', 'nav.history'], ['cpu-learn', 'nav.learn'], ['cpu-tools', 'nav.tools']]
  },
  // Placas base (Fase 2): antes que la RAM, cuya compatibilidad depende de la placa
  {
    id: 'motherboard', hub: 'mb', data: 'data-mb.js',
    icon: ICON('<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="6" height="6" rx=".5"/><path d="M16.5 6.5v11M7 16.5h6M3 10h2M3 14h2"/>'),
    sections: [['mb-desktop', 'cpu.nav_desktop'], ['mb-workstation', 'nav.workstation'], ['mb-compare', 'nav.compare'], ['mb-history', 'nav.history'], ['mb-learn', 'nav.learn'], ['mb-tools', 'nav.tools']]
  },
  // Memoria RAM (Fase 3): las secciones de catálogo van por generación (DDR4 incluye la DDR3)
  {
    id: 'ram', hub: 'ram', data: 'data-ram.js',
    icon: ICON('<rect x="2" y="7" width="20" height="9" rx="1"/><path d="M6 10v3M10 10v3M14 10v3M18 10v3M5 16v2M19 16v2M11 16v2M13 16v2"/>'),
    sections: [['ram-ddr5', 'ram.nav_ddr5'], ['ram-ddr4', 'ram.nav_ddr4'], ['ram-compare', 'nav.compare'], ['ram-history', 'nav.history'], ['ram-learn', 'nav.learn'], ['ram-tools', 'nav.tools']]
  },
  // Almacenamiento (Fase 4): las secciones de catálogo van por tipo (SSD NVMe, SSD SATA y discos duros)
  {
    id: 'storage', hub: 'storage', data: 'data-storage.js',
    icon: ICON('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h7M7 14h4"/><circle cx="17" cy="12" r="1.6"/>'),
    sections: [['storage-nvme', 'storage.nav_nvme'], ['storage-sata', 'storage.nav_sata'], ['storage-hdd', 'storage.nav_hdd'], ['storage-compare', 'nav.compare'], ['storage-history', 'nav.history'], ['storage-learn', 'nav.learn'], ['storage-tools', 'nav.tools']]
  },
  { id: 'psu', icon: ICON('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="5"/><path d="M12 7v10M7 12h10M6 6h.01M18 6h.01"/>') }
];
// Asistente de montaje (Fase 7): de momento, solo en la portada como «Próximamente»
const BUILD_ICON = ICON('<rect x="6" y="2" width="12" height="20" rx="2"/><circle cx="12" cy="15" r="3"/><path d="M9 6h6M9 9h6"/>');
// «Mi PC» (Fase M): tarjeta destacada al principio de la portada y enlace en la barra de todas las páginas
const MYPC_ICON = ICON('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 9h5"/><circle cx="12" cy="15.5" r="2.5"/><path d="M12 13v.01"/>');
// Secciones de toda la web, fuera de un componente
const GLOBAL_SECTIONS = [['my-pc', 'nav.mypc'], ['levels', 'nav.levels']];

// Componente al que pertenece una página (su resumen o una de sus secciones); null en las globales
function componentOf(page) {
  const file = path.basename(page, '.html');
  return COMPONENTS.find(c => c.hub === file || (c.sections || []).some(([p]) => p === file)) || null;
}

// Textos en español de js/i18n.js (solo se evalúa el objeto de traducciones, sin tocar el DOM)
let spanishCache = null;
function spanish() {
  if (spanishCache) return spanishCache;
  const src = fs.readFileSync(path.join(ROOT, 'js', 'i18n.js'), 'utf8');
  const start = src.indexOf('const translations = {');
  const end = src.indexOf('\n};', start);
  const translations = vm.runInNewContext(`(() => { ${src.slice(start, end + 3)} return translations; })()`);
  spanishCache = translations.es;
  return spanishCache;
}
const spanishMeta = () => spanish().meta || {};
// Texto en español de una clave ("nav.gaming"), escapado; falla si no existe
function spanishText(key, page) {
  const value = key.split('.').reduce((obj, part) => (obj ? obj[part] : undefined), spanish());
  if (typeof value !== 'string') throw new Error(`${page}: falta ${key} en js/i18n.js`);
  return escAttr(value);
}

const escAttr = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function context(page) {
  const nested = page.includes('/');
  const id = pageId(page);
  return {
    root: nested ? '../' : '',
    pages: nested ? '' : 'pages/',
    current: nested ? path.basename(page, '.html') : 'index',
    id,
    page
  };
}

// ----- Barra: selector de componente y secciones -----
// Devuelven varias líneas: `indent` es la sangría de la línea del marcador en la plantilla
function compButton(page) {
  const comp = componentOf(page);
  const labelKey = comp ? `comp.${comp.id}_short` : 'comp.menu';
  return [
    '<button type="button" class="comp-btn" id="comp-btn" aria-expanded="false" aria-controls="comp-menu">',
    `  <span class="comp-btn-icon">${comp ? comp.icon : ICON('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>')}</span>`,
    `  <span class="visually-hidden" data-i18n="comp.switch">${spanishText('comp.switch', page)}</span>`,
    `  <span class="comp-btn-label" data-i18n="${labelKey}">${spanishText(labelKey, page)}</span>`,
    '  <span class="chevron" aria-hidden="true">▾</span>',
    '</button>'
  ];
}

function compMenu(page, ctx) {
  const current = componentOf(page);
  const items = COMPONENTS.map(c => {
    const name = `<span data-i18n="comp.${c.id}">${spanishText(`comp.${c.id}`, page)}</span>`;
    if (!c.hub) {
      return `<li><span class="comp-link is-soon">${c.icon}${name} <small data-i18n="comp.soon">${spanishText('comp.soon', page)}</small></span></li>`;
    }
    const here = current && current.id === c.id ? ' aria-current="true"' : '';
    return `<li><a class="comp-link" href="${ctx.pages}${c.hub}.html"${here}>${c.icon}${name}</a></li>`;
  });
  items.push(`<li class="comp-menu-all"><a class="comp-link" href="${ctx.root}index.html" data-i18n="comp.all">${spanishText('comp.all', page)}</a></li>`);
  return items;
}

function navSections(page, ctx) {
  const comp = componentOf(page);
  const file = path.basename(page, '.html');
  return [...(comp ? comp.sections : []), ...GLOBAL_SECTIONS].map(([target, key]) => {
    const active = target === file ? ' class="active" aria-current="page"' : '';
    return `<li><a href="${ctx.pages}${target}.html"${active} data-i18n="${key}">${spanishText(key, page)}</a></li>`;
  });
}

// ----- Portada: una tarjeta por componente -----
function compGrid(page, ctx) {
  const card = (c, href) => {
    const body = [
      `<span class="comp-card-icon">${c.icon}</span>`,
      `<span class="comp-card-title" data-i18n="comp.${c.id}">${spanishText(`comp.${c.id}`, page)}</span>`,
      `<span class="comp-card-desc" data-i18n="comp.${c.id}_desc">${spanishText(`comp.${c.id}_desc`, page)}</span>`,
      href
        ? `<span class="comp-card-go"><span data-i18n="comp.explore">${spanishText('comp.explore', page)}</span> <span aria-hidden="true">→</span></span>`
        : `<span class="comp-card-badge" data-i18n="comp.soon">${spanishText('comp.soon', page)}</span>`
    ].join('');
    return href
      ? `<li><a class="comp-card" href="${href}">${body}</a></li>`
      : `<li><div class="comp-card is-soon">${body}</div></li>`;
  };
  const featured = [
    '<li class="comp-grid-wide">',
    `<a class="comp-card comp-card-featured" href="${ctx.pages}my-pc.html">`,
    `<span class="comp-card-icon">${MYPC_ICON}</span>`,
    '<span class="comp-card-body">',
    `<span class="comp-card-title" data-i18n="comp.mypc">${spanishText('comp.mypc', page)}</span>`,
    `<span class="comp-card-desc" data-i18n="comp.mypc_desc">${spanishText('comp.mypc_desc', page)}</span>`,
    '</span>',
    `<span class="comp-card-go"><span data-i18n="comp.mypc_go">${spanishText('comp.mypc_go', page)}</span> <span aria-hidden="true">→</span></span>`,
    '</a></li>'
  ].join('');
  return [
    featured,
    ...COMPONENTS.map(c => card(c, c.hub ? `${ctx.pages}${c.hub}.html` : null)),
    card({ id: 'build', icon: BUILD_ICON }, null).replace('<li>', '<li class="comp-grid-wide">')
  ];
}

function render(name, page) {
  const file = path.join(PARTIALS, `${name}.html`);
  if (!fs.existsSync(file)) throw new Error(`${page}: no existe la plantilla partials/${name}.html`);
  const ctx = context(page);
  const meta = key => {
    const value = spanishMeta()[`${ctx.id}_${key}`];
    if (!value) throw new Error(`${page}: falta meta.${ctx.id}_${key} en js/i18n.js`);
    return escAttr(value);
  };
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '');
  // Marcadores de bloque (varias líneas): ocupan su propia línea y heredan su sangría
  const BLOCKS = { compbutton: compButton, compmenu: compMenu, sections: navSections, compgrid: compGrid };
  const template = raw.replace(/^([ \t]*)\{\{([a-z]+)\}\}$/gm, (all, indent, key) => (
    BLOCKS[key] ? BLOCKS[key](page, ctx).map(line => indent + line).join('\n') : all
  ));
  // Hash de cada script en línea de la plantilla, para la CSP (así el script puede cambiar sin tocarla)
  const scriptHashes = () => [...template.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
  return template.replace(/\{\{([a-z]+)(?::([a-z-]+))?\}\}/g, (all, key, arg) => {
    if (key === 'root') return ctx.root;
    if (key === 'scripthash') return scriptHashes();
    if (key === 'pages') return ctx.pages;
    if (key === 'current') return arg === ctx.current ? ' class="active" aria-current="page"' : '';
    if (key === 'id') return ctx.id;
    if (key === 'title') return meta('title');
    if (key === 'desc') return meta('desc');
    if (key === 'url') return escAttr(SITE + (page === 'index.html' ? '' : page));
    if (key === 'site') return escAttr(SITE);
    if (key === 'basepath') return escAttr(new URL(SITE).pathname);
    if (key === 'repo') return escAttr(REPO);
    if (key === 'searchdata') return escAttr(COMPONENTS.filter(c => c.data).map(c => `${ctx.root}js/${c.data}`).join(' '));
    throw new Error(`partials/${name}.html: marcador desconocido ${all}`);
  });
}

// Devuelve el HTML de la página con cada bloque marcado sustituido por su plantilla
function syncHtml(page, html) {
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const lines = html.split(/\r?\n/);
  const out = [];
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const m = MARK.exec(lines[i]);
    if (!m) { out.push(lines[i]); continue; }
    const [, indent, name] = m;
    const end = lines.findIndex((l, n) => n > i && l.trim() === `<!-- /shell:${name} -->`);
    if (end < 0) throw new Error(`${page}: falta <!-- /shell:${name} -->`);
    // La plantilla se sangra como su marca (p. ej. dentro de <main>)
    const block = render(name, page).split('\n');
    const base = Math.min(...block.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
    out.push(lines[i], ...block.map(l => (l.trim() ? indent + l.slice(base) : l)), `${indent}<!-- /shell:${name} -->`);
    blocks.push(name);
    i = end;
  }
  return { html: out.join(eol), blocks };
}

function syncPage(page) {
  const file = path.join(ROOT, page);
  const before = fs.readFileSync(file, 'utf8');
  const { html, blocks } = syncHtml(page, before);
  return { page, file, before, after: html, blocks, changed: html !== before };
}

// sitemap.xml: páginas públicas; <lastmod> es el día en que cambió la lista de URL
function sitemapXml(lastmod) {
  const urls = listPages().filter(p => !NOT_PUBLIC.includes(p)).map(p => {
    const loc = SITE + (p === 'index.html' ? '' : p);
    return `  <url>\n    <loc>${escAttr(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

// La fecha de sitemap.xml no se reescribe si las URL no han cambiado (así --check no falla cada día)
function sitemapStatus() {
  const file = path.join(ROOT, 'sitemap.xml');
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  const kept = (/<lastmod>([\d-]+)<\/lastmod>/.exec(current) || [])[1];
  const expectedSameDate = kept ? sitemapXml(kept) : '';
  if (kept && current === expectedSameDate) return { file, changed: false, xml: current };
  return { file, changed: true, xml: sitemapXml(new Date().toISOString().slice(0, 10)) };
}

// robots.txt: la URL de la sitemap sale de "homepage"
function robotsTxt() {
  const url = new URL(SITE);
  const note = url.pathname === '/' ? [] : [
    '# Ojo: los buscadores solo leen robots.txt en la raíz del dominio. Mientras la web se publique en',
    `# ${SITE} este archivo no tiene efecto (manda el de ${url.host}).`,
    '# Sirve tal cual si el sitio pasa a un dominio propio.'
  ];
  return [
    '# SiliconHub (lo genera npm run shell a partir de "homepage" de package.json)',
    '#',
    ...note,
    'User-agent: *',
    'Allow: /',
    'Disallow: /partials/',
    'Disallow: /tests/',
    'Disallow: /scripts/',
    'Disallow: /docs/',
    '',
    `Sitemap: ${SITE}sitemap.xml`,
    ''
  ].join('\n');
}

function robotsStatus() {
  const file = path.join(ROOT, 'robots.txt');
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  const txt = robotsTxt();
  return { file, changed: current !== txt, txt };
}

if (require.main === module) {
  const check = process.argv.includes('--check');
  const results = listPages().map(syncPage);
  const changed = results.filter(r => r.changed);
  const sitemap = sitemapStatus();
  const robots = robotsStatus();
  if (check) {
    changed.forEach(r => console.error(`✖ ${r.page} no coincide con partials/ (ejecuta npm run shell)`));
    if (sitemap.changed) console.error('✖ sitemap.xml no coincide con las páginas (ejecuta npm run shell)');
    if (robots.changed) console.error('✖ robots.txt no coincide con package.json (ejecuta npm run shell)');
    if (!changed.length && !sitemap.changed && !robots.changed) console.log(`✔ ${results.length} páginas, sitemap.xml y robots.txt sincronizados con partials/ y package.json`);
    process.exitCode = changed.length || sitemap.changed || robots.changed ? 1 : 0;
  } else {
    changed.forEach(r => fs.writeFileSync(r.file, r.after));
    if (sitemap.changed) fs.writeFileSync(sitemap.file, sitemap.xml);
    if (robots.changed) fs.writeFileSync(robots.file, robots.txt);
    console.log(`${changed.length} de ${results.length} páginas actualizadas${changed.length ? ': ' + changed.map(r => r.page).join(', ') : ''}${sitemap.changed ? ' · sitemap.xml actualizado' : ''}${robots.changed ? ' · robots.txt actualizado' : ''}`);
  }
}

module.exports = { SITE, REPO, COMPONENTS, componentOf, listPages, pageId, render, syncHtml, syncPage, sitemapStatus, robotsStatus };
