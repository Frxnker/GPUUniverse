// Cada página carga sin errores, traducida y con sus scripts en el mismo orden
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT, LANGS, listPages, loadPage, scriptsOf, loadData } = require('./helpers/env');

const PAGES = listPages();
const NAMESPACES = ['nav', 'filters', 'quiz', 'hero', 'news', 'categories', 'sections', 'compare', 'compare2', 'footer', 'ui', 'table',
  'hof', 'defs', 'arch_map', 'value', 'catalog', 'gaming_page', 'fx', 'levels', 'tools', 'learn', 'meta', 'a11y', 'history', 'common',
  'comp', 'home', 'cpu', 'cpu_cmp', 'cpu_hist', 'cpu_learn', 'cpu_tools', 'cpu_quiz'];
const RAW_KEY = new RegExp(`\\b(?:${NAMESPACES.join('|')})\\.[a-z0-9_]+(?:\\.[a-z0-9_]+)*\\b`, 'g');
// Textos legítimos con forma de clave (nombres de archivo, dominios)
const ALLOWED = /\.(html|js|css|com|png|webp|svg)$/;

function visibleTextIssues(document) {
  const text = document.body.textContent;
  const attrs = [...document.querySelectorAll('[aria-label], [title], [placeholder], [alt]')]
    .flatMap(el => ['aria-label', 'title', 'placeholder', 'alt'].map(a => el.getAttribute(a) || ''));
  const found = [text, ...attrs, document.title].flatMap(s => s.match(RAW_KEY) || []);
  return [...new Set(found.filter(k => !ALLOWED.test(k)))];
}

// learn.html depende de Three.js desde un CDN: si no carga, la página falla (se arregla en la Fase 3)
const KNOWN = {};

// Cada página se carga una sola vez por idioma y se guarda lo que miran las pruebas de este archivo
// (errores, claves sin traducir, <html lang> y los textos visibles y accesibles). Las comprobaciones son
// las mismas que si cada prueba la cargara de nuevo, con muchas menos cargas (una por página e idioma).
const loaded = new Map();
function pageResult(page, lang) {
  const key = `${page}|${lang}`;
  if (!loaded.has(key)) {
    loaded.set(key, loadPage(page, { lang }).then(({ document, errors, close }) => {
      const result = {
        errors: [...errors],
        leaked: visibleTextIssues(document),
        htmlLang: document.documentElement.lang,
        visible: visibleTexts(document),
        accessible: accessibleTexts(document)
      };
      close();
      return result;
    }));
  }
  return loaded.get(key);
}

for (const page of PAGES) {
  test(`${page}: carga sin errores de consola`, { todo: KNOWN[page] }, async () => {
    const { errors } = await pageResult(page, 'es');
    assert.deepEqual(errors, []);
  });

  test(`${page}: sin claves sin traducir en los 6 idiomas y con <html lang> correcto`, { todo: KNOWN[page] }, async () => {
    for (const lang of LANGS) {
      const { errors, leaked, htmlLang } = await pageResult(page, lang);
      assert.deepEqual({ lang, errors, leaked, htmlLang }, { lang, errors: [], leaked: [], htmlLang: lang });
    }
  });
}

// Texto sin traducir: lo que sale igual en español y en ruso y contiene palabras latinas en minúscula
// (en ruso solo pueden ser restos en español; los nombres de GPU y las siglas empiezan en mayúscula)
const LATIN_WORD = /(?:^|[^\p{L}])[a-záéíóúñü]{4,}(?![\p{L}])/u;
// Términos técnicos que se escriben igual en todos los idiomas
const SAME_EVERYWHERE = /^(?:\d+ )?(?:pts|aprox\.)$/;
// Los nombres comerciales de las GPUs tampoco se traducen ("M5 Ultra GPU (80-core)")
const GPU_NAMES = (() => {
  const d = loadData();
  return new Set([...d.DESKTOP_GPUS, ...d.MOBILE_GPUS, ...d.WORKSTATION_GPUS, ...d.SERVER_GPUS].map(g => g.name));
})();

function visibleTexts(document) {
  const texts = new Set();
  const walker = document.createTreeWalker(document.body, 4);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement.closest('script, style')) continue;
    // Lo marcado en otro idioma (los títulos originales de las fuentes, con lang="en") no es un resto sin traducir
    if (node.parentElement.closest('body [lang]')) continue;
    const text = node.textContent.replace(/\s+/g, ' ').trim();
    if (text) texts.add(text);
  }
  return texts;
}

function accessibleTexts(document) {
  const texts = new Set();
  document.querySelectorAll('[aria-label], [title], [placeholder], img[alt]').forEach(el => {
    ['aria-label', 'title', 'placeholder', 'alt'].forEach(attr => {
      const value = (el.getAttribute(attr) || '').trim();
      if (value) texts.add(value);
    });
  });
  return texts;
}

// field: 'visible' (visibleTexts) o 'accessible' (accessibleTexts), de las cargas guardadas en pageResult
async function untranslated(field) {
  const leaks = [];
  for (const page of PAGES) {
    const spanish = (await pageResult(page, 'es'))[field];
    for (const text of (await pageResult(page, 'ru'))[field]) {
      if (spanish.has(text) && LATIN_WORD.test(text) && !SAME_EVERYWHERE.test(text) && !GPU_NAMES.has(text)) leaks.push(`${page}: ${text.slice(0, 80)}`);
    }
  }
  return leaks;
}

test('en ruso no queda texto visible en español', async () => {
  assert.deepEqual(await untranslated('visible'), []);
});

test('en ruso no quedan etiquetas accesibles en español', async () => {
  assert.deepEqual(await untranslated('accessible'), []);
});

test('las noticias sin red muestran error y botón de reintento, nunca noticias inventadas', async () => {
  const withNews = PAGES.filter(p => fs.readFileSync(path.join(ROOT, p), 'utf8').includes('id="news-container"'));
  assert.ok(withNews.length > 0);
  for (const page of withNews) {
    const { document, close } = await loadPage(page, { lang: 'es', wait: 200 });
    const container = document.getElementById('news-container');
    const cards = container.querySelectorAll('.news-card:not(.news-skeleton)');
    const retry = container.querySelector('button');
    close();
    assert.equal(cards.length, 0, `${page}: no debe haber noticias sin red`);
    assert.ok(retry, `${page}: falta el botón de reintento`);
  }
});

// Las noticias salen de news.json (Fase B; antes, de rss2json): se pinta solo lo que trae el archivo
test('las noticias muestran solo lo que trae news.json', async () => {
  const data = {
    format: 1,
    generatedAt: '2026-09-28T11:00:00.000Z',
    failedSources: [],
    items: [{ title: 'NVIDIA anuncia una GPU', link: 'https://www.techpowerup.com/1', source: 'TechPowerUp', date: '2026-09-28T10:00:00.000Z', excerpt: 'Texto' }]
  };
  const fetchImpl = () => Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: () => Promise.resolve(data) });
  const { document, close } = await loadPage('index.html', { lang: 'es', fetchImpl, wait: 200 });
  const titles = [...document.querySelectorAll('#news-container .news-card h3')].map(h => h.textContent.trim());
  close();
  assert.deepEqual(titles, ['NVIDIA anuncia una GPU']);
});

test('todas las páginas cargan los scripts comunes en el mismo orden', () => {
  const COMMON = ['js/i18n.js', 'js/data.js', 'js/app.js', 'js/progress.js', 'js/features.js'];
  const orders = PAGES.map(page => [page, scriptsOf(page).filter(s => COMMON.includes(s)).join(' → ')]);
  const bad = orders.filter(([, order]) => order !== COMMON.join(' → '));
  assert.deepEqual(bad, []);
});

test('ningún archivo de js/ queda sin usar', () => {
  const used = new Set(PAGES.flatMap(scriptsOf));
  const orphans = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => `js/${f}`).filter(f => !used.has(f));
  assert.deepEqual(orphans, []);
});
