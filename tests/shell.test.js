// Bloques compartidos (partials/): todas las páginas deben coincidir con las plantillas
const test = require('node:test');
const assert = require('node:assert/strict');
const { listPages, syncPage, syncHtml } = require('../scripts/shell');

const REQUIRED = ['head', 'nav', 'modal', 'scripts'];
// learn.html y cpu-learn.html ocupan toda la pantalla con el visor 3D y no tienen pie
const WITHOUT_FOOTER = ['pages/learn.html', 'pages/cpu-learn.html'];

test('cada página coincide con partials/ (si falla: npm run shell)', () => {
  const stale = listPages().map(syncPage).filter(r => r.changed).map(r => r.page);
  assert.deepEqual(stale, []);
});

test('cada página tiene los bloques compartidos que le corresponden', () => {
  const bad = [];
  for (const page of listPages()) {
    const { blocks } = syncPage(page);
    const expected = WITHOUT_FOOTER.includes(page) ? REQUIRED : [...REQUIRED, 'footer'];
    expected.filter(b => !blocks.includes(b)).forEach(b => bad.push(`${page}: falta shell:${b}`));
    if (new Set(blocks).size !== blocks.length) bad.push(`${page}: bloque repetido`);
  }
  assert.deepEqual(bad, []);
});

test('rutas relativas y enlace activo según la página', () => {
  const html = '<body>\n  <!-- shell:nav -->\n  <!-- /shell:nav -->\n</body>';
  const root = syncHtml('index.html', html).html;
  const sub = syncHtml('pages/tools.html', html).html;
  // Portada: sin componente actual, el selector enlaza a los resúmenes y solo queda la sección global
  assert.match(root, /href="pages\/gpu\.html"/);
  assert.match(root, /href="pages\/cpu\.html"/);
  assert.match(root, /href="pages\/levels\.html" data-i18n/);
  assert.doesNotMatch(root, /href="pages\/tools\.html"/);
  assert.match(root, /src="assets\/flags\/es\.svg"/);
  assert.doesNotMatch(root, /aria-current/);
  // Una sección de GPU: las secciones de GPU, la actual marcada y la GPU marcada en el selector
  assert.match(sub, /href="tools\.html" class="active" aria-current="page" data-i18n="nav\.tools"/);
  assert.match(sub, /href="\.\.\/index\.html"/);
  assert.equal((sub.match(/aria-current="page"/g) || []).length, 1);
  assert.match(sub, /href="gpu\.html" aria-current="true"/);
  assert.match(sub, /data-i18n="comp\.gpu_short"/);
});

test('barra de una sección de CPU: sus secciones con prefijo y la CPU en el selector', () => {
  const html = '<body>\n  <!-- shell:nav -->\n  <!-- /shell:nav -->\n</body>';
  const cpu = syncHtml('pages/cpu-compare.html', html).html;
  ['cpu-desktop', 'cpu-workstation', 'cpu-server', 'cpu-history', 'cpu-learn', 'cpu-tools', 'levels']
    .forEach(page => assert.match(cpu, new RegExp(`href="${page}\\.html"`)));
  assert.match(cpu, /href="cpu-compare\.html" class="active" aria-current="page"/);
  assert.match(cpu, /href="cpu\.html" aria-current="true"/);
  assert.doesNotMatch(cpu, /href="gaming\.html"/);
  // Los componentes que aún no existen salen sin enlace, con «Próximamente»
  assert.equal((cpu.match(/class="comp-link is-soon"/g) || []).length, 4);
  assert.doesNotMatch(cpu, /href="(ram|motherboard|storage|psu)\.html"/);
});

test('una marca sin cierre es un error, no una página rota en silencio', () => {
  assert.throws(() => syncHtml('index.html', '<!-- shell:nav -->\n<nav></nav>'), /falta <!-- \/shell:nav -->/);
});
