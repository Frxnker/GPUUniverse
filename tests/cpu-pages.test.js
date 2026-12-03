// Fases 0 y 1: portada con el menú de componentes, selector de la barra, páginas de CPU, XP de CPU
// y las URL de GPU de siempre (no pueden romperse)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT, loadPage, loadData, delay } = require('./helpers/env');
const { SITE } = require('../scripts/shell');

const cpu = loadData('data-cpu.js');
const DESKTOP = Array.from(cpu.DESKTOP_CPUS);
const key = (window, type, value) => window.document.querySelector(`[data-type="${type}"][data-value="${value}"]`);
const press = (window, el, keyName) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: keyName, bubbles: true }));
const today = window => window.GPUProgress.today();
// Estado del progreso como objeto de esta prueba (deepEqual compara también el prototipo)
const stateOf = window => JSON.parse(JSON.stringify(window.GPUProgress.getState()));

// ---------- URL de GPU ----------
const OLD_GPU_PAGES = ['index.html', 'pages/gaming.html', 'pages/workstation.html', 'pages/server.html', 'pages/compare.html',
  'pages/history.html', 'pages/learn.html', 'pages/tools.html', 'pages/levels.html'];

test('las URL de GPU de siempre siguen ahí: archivo, sitemap, service worker y barra', () => {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const missing = [];
  for (const page of OLD_GPU_PAGES) {
    if (!fs.existsSync(path.join(ROOT, page))) missing.push(`${page}: no existe`);
    if (!sitemap.includes(`<loc>${SITE}${page === 'index.html' ? '' : page}</loc>`)) missing.push(`${page}: falta en sitemap.xml`);
    if (!sw.includes(`'${page}'`)) missing.push(`${page}: falta en sw.js`);
  }
  // Cada sección de GPU enlaza a las demás con su URL de siempre
  const gaming = fs.readFileSync(path.join(ROOT, 'pages/gaming.html'), 'utf8');
  ['gaming', 'workstation', 'server', 'compare', 'history', 'learn', 'tools', 'levels'].forEach(p => {
    if (!gaming.includes(`href="${p}.html"`)) missing.push(`barra de GPU: falta ${p}.html`);
  });
  assert.deepEqual(missing, []);
});

test('las URL de GPU de siempre cargan su contenido (catálogo, comparador con ?gpus=, historia, herramientas)', async () => {
  const gaming = await loadPage('pages/gaming.html', { lang: 'es', query: '?brand=nvidia' });
  const cards = gaming.document.querySelectorAll('#gaming-grid .gpu-card').length;
  const gamingErrors = gaming.errors;
  gaming.close();
  const compare = await loadPage('pages/compare.html', { lang: 'es', query: '?gpus=RTX%205090,Radeon%20RX%207900%20XTX' });
  const columns = compare.document.querySelectorAll('#compare-table thead th').length;
  compare.close();
  const history = await loadPage('pages/history.html', { lang: 'es' });
  const items = history.document.querySelectorAll('#timeline-container .timeline-item').length;
  history.close();
  const tools = await loadPage('pages/tools.html', { lang: 'es', hash: '#psu' });
  const psuVisible = !tools.document.getElementById('panel-psu').hidden;
  tools.close();
  assert.deepEqual(gamingErrors, []);
  assert.ok(cards > 0, 'el catálogo gaming se pinta');
  assert.equal(columns, 3, 'el comparador lee ?gpus=');
  assert.ok(items > 0, 'la cronología de GPU se pinta');
  assert.ok(psuVisible, 'las herramientas abren la pestaña del ancla');
});

test('los identificadores de página del progreso no cambian (el logro Explorador sigue igual)', async () => {
  const { window, close } = await loadPage('pages/gaming.html', { lang: 'es' });
  const pages = Array.from(window.GPUProgress.PAGES);
  const visited = Array.from(window.GPUProgress.getState().pages);
  close();
  assert.deepEqual(pages, ['home', 'gaming', 'workstation', 'server', 'compare', 'history', 'learn', 'tools', 'levels']);
  assert.ok(visited.includes('gaming'));
});

// ---------- Portada y barra ----------
test('portada: una tarjeta con enlace por componente disponible y «Próximamente» sin enlace para el resto', async () => {
  const { document, errors, close } = await loadPage('index.html', { lang: 'de' });
  const links = [...document.querySelectorAll('a.comp-card')].map(a => a.getAttribute('href'));
  const soon = [...document.querySelectorAll('.comp-card.is-soon')];
  const soonLinks = soon.filter(card => card.closest('a') || card.querySelector('a')).length;
  const icons = document.querySelectorAll('.comp-card .comp-card-icon svg').length;
  const cards = document.querySelectorAll('.comp-card').length;
  const badge = soon[0].querySelector('.comp-card-badge').textContent;
  const h1 = document.querySelectorAll('h1').length;
  const feat = document.querySelector('.comp-card-featured');
  const featured = [feat.getAttribute('href'), feat.querySelector('.comp-card-title').textContent];
  close();
  assert.deepEqual(errors, []);
  assert.deepEqual(links, ['pages/my-pc.html', 'pages/gpu.html', 'pages/cpu.html', 'pages/mb.html', 'pages/ram.html', 'pages/storage.html']);
  assert.deepEqual(featured, ['pages/my-pc.html', 'Mein PC'], 'Mi PC va primero y destacado');
  assert.equal(soon.length, 2, 'fuente/caja/refrigeración y Monta tu PC');
  assert.equal(soonLinks, 0);
  assert.equal(icons, cards, 'cada tarjeta lleva su icono');
  assert.equal(badge, 'Demnächst');
  assert.equal(h1, 1);
});

test('selector de componente: se abre y se cierra con el ratón y con el teclado', async () => {
  const { window, document, close } = await loadPage('pages/cpu-desktop.html', { lang: 'es' });
  const btn = document.getElementById('comp-btn');
  const menu = document.getElementById('comp-menu');
  const states = [];
  const state = label => states.push([label, menu.hidden, btn.getAttribute('aria-expanded')]);
  state('inicio');
  btn.click();
  state('clic');
  press(window, menu.querySelector('a'), 'Escape');
  state('Esc');
  const focusAfterEsc = document.activeElement === btn;
  press(window, btn, 'ArrowDown');
  state('flecha abajo');
  const focused = document.activeElement.getAttribute('href');
  document.body.click();
  state('clic fuera');
  const current = menu.querySelector('[aria-current="true"]').getAttribute('href');
  const label = btn.querySelector('.comp-btn-label').textContent;
  close();
  assert.deepEqual(states, [
    ['inicio', true, 'false'], ['clic', false, 'true'], ['Esc', true, 'false'], ['flecha abajo', false, 'true'], ['clic fuera', true, 'false']
  ]);
  assert.ok(focusAfterEsc, 'Esc devuelve el foco al botón');
  assert.equal(focused, 'gpu.html', 'la flecha lleva al primer componente');
  assert.equal(current, 'cpu.html');
  assert.equal(label, 'CPU');
});

// ---------- Catálogos y ficha ----------
test('catálogo de CPU de escritorio: tarjetas, filtros desde la URL y búsqueda', async () => {
  const all = await loadPage('pages/cpu-desktop.html', { lang: 'es' });
  const shown = all.document.querySelectorAll('#cpu-grid .cpu-card').length;
  const more = !!all.document.querySelector('[data-load-more="cpu"]');
  const count = all.document.getElementById('results-count').textContent;
  const errors = all.errors;
  all.close();
  assert.deepEqual(errors, []);
  assert.equal(shown, Math.min(12, DESKTOP.length));
  assert.equal(more, DESKTOP.length > 12);
  assert.match(count, new RegExp(`de ${DESKTOP.length} CPUs`));

  const am5 = await loadPage('pages/cpu-desktop.html', { lang: 'es', query: '?socket=AM5&sort=price&dir=asc' });
  const sockets = [...am5.document.querySelectorAll('#cpu-grid .cpu-socket-tag')].map(t => t.textContent);
  const prices = [...am5.document.querySelectorAll('#cpu-grid .cpu-card')].map(c => am5.window.CPUData.find(c.dataset.openCpu).msrp);
  const pressed = key(am5.window, 'socket', 'AM5').getAttribute('aria-pressed');
  am5.close();
  assert.ok(sockets.length > 0 && sockets.every(s => s === 'AM5'));
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b), 'ordenado por precio ascendente');
  assert.equal(pressed, 'true');

  const search = await loadPage('pages/cpu-desktop.html', { lang: 'es', query: '?q=9800x3d' });
  const names = [...search.document.querySelectorAll('#cpu-grid .cpu-card')].map(c => c.dataset.openCpu);
  search.close();
  assert.deepEqual(names, ['Ryzen 7 9800X3D']);
});

test('ficha de CPU: se abre desde la tarjeta y con ?cpu=, con fuentes y botón para comparar', async () => {
  const { document, close } = await loadPage('pages/cpu-desktop.html', { lang: 'es' });
  const card = document.querySelector('#cpu-grid .cpu-card');
  card.click();
  const modal = document.getElementById('gpu-modal');
  const result = {
    open: modal.classList.contains('active'),
    title: document.getElementById('modal-title').textContent,
    sources: [...modal.querySelectorAll('.modal-sources a')].every(a => a.href.startsWith('https://')) && modal.querySelectorAll('.modal-sources a').length > 0,
    compare: modal.querySelector('.btn-modal-compare').getAttribute('href')
  };
  close();
  assert.equal(result.open, true);
  assert.equal(result.title, card.dataset.openCpu);
  assert.ok(result.sources, 'fuentes con URL https');
  assert.match(result.compare, /cpu-compare\.html\?add=/);

  const deep = await loadPage('pages/cpu-server.html', { lang: 'es', query: '?cpu=EPYC%209965' });
  const deepTitle = deep.document.getElementById('modal-title')?.textContent;
  deep.close();
  assert.equal(deepTitle, 'EPYC 9965');
});

// ---------- Comparador ----------
test('comparador de CPU: ?cpus= comparte, la lista se guarda aparte de la de GPU y se marca el mejor valor', async () => {
  const { window, document, errors, close } = await loadPage('pages/cpu-compare.html', { lang: 'es', query: '?cpus=Ryzen%207%209800X3D,Core%20Ultra%209%20285K' });
  const heads = [...document.querySelectorAll('#cpu-compare-table thead th')].map(th => th.textContent.trim());
  const verdicts = document.querySelectorAll('#cpu-compare-verdict .verdict-card').length;
  const best = document.querySelectorAll('#cpu-compare-table td.is-best').length;
  const stored = JSON.parse(window.localStorage.getItem('siliconhub-cpu-compare'));
  const gpuList = window.localStorage.getItem('siliconhub-compare');
  const search = window.location.search;
  close();
  assert.deepEqual(errors, []);
  assert.equal(heads.length, 3);
  assert.ok(heads[1].includes('Ryzen 7 9800X3D') && heads[2].includes('Core Ultra 9 285K'));
  assert.ok(verdicts >= 3);
  assert.ok(best > 0);
  assert.deepEqual(stored, ['Ryzen 7 9800X3D', 'Core Ultra 9 285K']);
  assert.equal(gpuList, null, 'la comparación de GPU no se toca');
  assert.match(search, /cpus=Ryzen/);

  const add = await loadPage('pages/cpu-compare.html', { lang: 'es', query: '?add=Ryzen%205%207600', storage: { 'siliconhub-cpu-compare': JSON.stringify(['Ryzen 9 9950X', 'Core i9-14900K']) } });
  const list = JSON.parse(add.window.localStorage.getItem('siliconhub-cpu-compare'));
  const chips = add.document.querySelectorAll('#cpu-compare-chips .compare-chip:not(.compare-chip-empty)').length;
  add.close();
  assert.deepEqual(list, ['Ryzen 9 9950X', 'Core i9-14900K', 'Ryzen 5 7600']);
  assert.equal(chips, 3);

  // Lo guardado con nombres que no existen no rompe nada: se descarta
  const hostile = await loadPage('pages/cpu-compare.html', { lang: 'es', storage: { 'siliconhub-cpu-compare': '["<img src=x onerror=alert(1)>", 42, "Ryzen 7 9700X"]' } });
  const cleaned = JSON.parse(hostile.window.localStorage.getItem('siliconhub-cpu-compare'));
  const injected = hostile.document.querySelector('img[src="x"]');
  hostile.close();
  assert.deepEqual(cleaned, ['Ryzen 7 9700X']);
  assert.equal(injected, null);
});

// ---------- Historia ----------
test('historia de CPU: cronología y Salón de la Fama con los datos y traducidos', async () => {
  const { document, close } = await loadPage('pages/cpu-history.html', { lang: 'it' });
  const items = document.querySelectorAll('#cpu-timeline .timeline-item').length;
  const cards = document.querySelectorAll('#cpu-hof-grid .hof-card').length;
  const firstDesc = document.querySelector('#cpu-timeline .timeline-item p').textContent;
  close();
  assert.equal(items, cpu.CPU_TIMELINE.length);
  assert.equal(cards, cpu.CPU_HALL_OF_FAME.length);
  assert.equal(firstDesc, cpu.CPU_TIMELINE[0].desc.it);
});

// ---------- Herramientas ----------
async function pick(window, inputId, query) {
  const input = window.document.getElementById(inputId);
  input.value = query;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  press(window, input, 'Enter');
  await delay(10);
}

test('herramientas de CPU: mejora en la misma placa, plataforma y memoria, consumo y refrigeración', async () => {
  const { window, document, errors, close } = await loadPage('pages/cpu-tools.html', { lang: 'es' });
  await pick(window, 'cpu-up-cpu', 'ryzen 5 3600');
  const upgrades = [...document.querySelectorAll('#cpu-up-result .tool-item-name')].map(b => window.CPUData.find(b.dataset.openCpu));
  const budget = Number(document.getElementById('cpu-up-budget').value);
  document.querySelector('[data-cpu-tool-tab="platform"]').click();
  await pick(window, 'cpu-pl-cpu', 'i5-14400');
  const platform = document.getElementById('cpu-pl-result').textContent;
  document.querySelector('[data-cpu-tool-tab="power"]').click();
  await pick(window, 'cpu-pw-cpu', '14900k');
  const cooler = document.querySelector('#cpu-pw-result .cpu-cooler').textContent;
  const hash = window.location.hash;
  close();
  assert.deepEqual(errors, []);
  assert.ok(upgrades.length > 0, 'hay propuestas para un Ryzen 5 3600');
  assert.ok(upgrades.every(c => c.socket === 'AM4' && c.cores > 6 && c.msrp <= budget), 'misma placa (AM4), más núcleos y dentro del presupuesto');
  assert.match(platform, /DDR5 o DDR4/);
  assert.match(platform, /Core i5-13400/, 'otros procesadores del mismo zócalo');
  assert.equal(cooler, 'Una refrigeración líquida de 280 a 360 mm o un disipador de torre de gama alta.');
  assert.equal(hash, '#power');
});

// ---------- Recomendador ----------
test('recomendador de CPU: solo procesadores de escritorio con precio, del zócalo pedido y dentro del presupuesto', async () => {
  const { window, document, close } = await loadPage('pages/cpu.html', { lang: 'es' });
  const bad = [];
  const ranges = { low: [0, 250], mid: [250, 450], high: [450, Infinity] };
  const sockets = { new: ['AM5', 'LGA 1851', 'LGA 1700'], am4: ['AM4'], lga1700: ['LGA 1700'] };
  for (const use of ['gaming', 'create', 'office']) {
    for (const budget of Object.keys(ranges)) {
      for (const board of Object.keys(sockets)) {
        const list = Array.from(window.CPUQuiz.recommend({ use, budget, board }));
        if (list.length > 3) bad.push(`${use}/${budget}/${board}: más de 3`);
        list.forEach(c => {
          const desktop = DESKTOP.find(d => d.name === c.name);
          if (!desktop || !(c.msrp > 0)) bad.push(`${c.name}: sin precio o no es de escritorio`);
          if (c.msrp < ranges[budget][0] || c.msrp > ranges[budget][1]) bad.push(`${use}/${budget}/${board}: ${c.name} fuera de presupuesto`);
          if (!sockets[board].includes(c.socket)) bad.push(`${use}/${budget}/${board}: ${c.name} con ${c.socket}`);
          if (use === 'office' && (!c.igpu || c.igpu === 'none')) bad.push(`${c.name}: ofimática sin gráficos`);
        });
      }
    }
  }
  // Se recorre con botones y el foco sigue a cada paso
  const click = sel => document.querySelector(sel).click();
  click('#cpu-quiz-box [data-quiz-start]');
  const focus1 = document.activeElement.textContent;
  click('[data-quiz-key="use"][data-quiz-value="gaming"]');
  click('[data-quiz-key="budget"][data-quiz-value="high"]');
  click('[data-quiz-key="board"][data-quiz-value="new"]');
  const results = [...document.querySelectorAll('#cpu-quiz-recommendations .rec-card')].map(b => b.dataset.openCpu);
  const active = document.querySelector('#cpu-quiz-box .quiz-step.active').id;
  click('#cpu-quiz-box [data-quiz-reset]');
  const back = document.querySelector('#cpu-quiz-box .quiz-step.active').id;
  close();
  assert.deepEqual(bad, []);
  assert.match(focus1, /^1\./);
  assert.ok(results.length > 0 && results.length <= 3);
  assert.equal(active, 'cpu-quiz-results');
  assert.equal(back, 'cpu-quiz-intro');
});

// ---------- Aprender ----------
test('aprender CPU: sin WebGL se leen las piezas de la CPU y se cambian sus capas', async () => {
  const { document, errors, close } = await loadPage('pages/cpu-learn.html', { lang: 'en' });
  const section = document.getElementById('learn-section');
  const chips = [...document.querySelectorAll('#part-list [data-part]')].map(b => b.dataset.part);
  document.querySelector('[data-part="ccd"]').click();
  const title = document.getElementById('part-title').textContent;
  const note = document.querySelector('#part-stats .part-note')?.textContent;
  const layer = document.querySelector('.layer-btn[aria-pressed="true"]').dataset.layer;
  document.querySelector('[data-layer="cpu-socket"]').click();
  const layerAfter = document.querySelector('.layer-btn[aria-pressed="true"]').dataset.layer;
  close();
  assert.deepEqual(errors, []);
  assert.ok(section.classList.contains('no-webgl'), 'aviso sin WebGL');
  assert.deepEqual(chips, ['ihs', 'ccd', 'iod', 'substrate', 'contacts', 'socket', 'caps']);
  assert.equal(title, 'Core chiplets (CCD)');
  assert.match(note, /Ryzen 9 9950X/);
  assert.equal(layer, 'cpu-no-ihs', 'elegir un chiplet quita la tapa');
  assert.equal(layerAfter, 'cpu-socket');
});

// ---------- XP ----------
const SAVED_PROGRESS = {
  v: 1, xp: 480, viewed: ['RTX 5090'], pages: ['gaming', 'compare'], compares: ['RTX 4090|RTX 5090'], layers: ['full'], tools: ['psu'],
  langs: ['es'], themes: ['dark'], once: { 'quiz:2026-11-01': 1 }, achievements: ['first_view'], favPeak: 1, maxCompare: 2, quizCount: 1, shares: 0,
  streak: { count: 2, best: 5, last: '2026-11-28' }, games: { played: 3, best: { daily: 4 }, perfect: 0, dailyCount: 1, dailyDone: '' }
};

test('XP de CPU: secciones, fichas, comparaciones, capas, herramientas y recomendador dan XP sin tocar lo de GPU', async () => {
  const storage = { 'siliconhub-progress': JSON.stringify(SAVED_PROGRESS) };
  const results = {};

  const desktop = await loadPage('pages/cpu-desktop.html', { lang: 'es', storage });
  const before = stateOf(desktop.window);
  const card = desktop.document.querySelector('#cpu-grid .cpu-card');
  card.click();
  const afterView = stateOf(desktop.window);
  desktop.window.closeGpuModal();
  card.click();
  const afterRepeat = stateOf(desktop.window);
  results.page = before.pages.includes('cpu-desktop');
  results.view = afterView.xp - before.xp;
  results.repeat = afterRepeat.xp - afterView.xp;
  results.viewedGpu = afterRepeat.viewed;
  results.kept = { xp: before.xp >= 480, achievements: before.achievements.includes('first_view'), streak: before.streak.best };
  storage['siliconhub-progress'] = desktop.window.localStorage.getItem('siliconhub-progress');
  desktop.close();

  const learn = await loadPage('pages/cpu-learn.html', { lang: 'es', storage });
  const xp0 = stateOf(learn.window).xp;
  learn.document.querySelector('[data-layer="cpu-socket"]').click();
  const learnState = stateOf(learn.window);
  results.layer = learnState.xp - xp0;
  results.layers = learnState.layers;
  storage['siliconhub-progress'] = learn.window.localStorage.getItem('siliconhub-progress');
  learn.close();

  const tools = await loadPage('pages/cpu-tools.html', { lang: 'es', storage });
  await pick(tools.window, 'cpu-up-cpu', 'ryzen 5 3600');
  const toolsState = stateOf(tools.window);
  results.tool = !!toolsState.once[`tool:cpu-upgrade:${today(tools.window)}`];
  results.tools = toolsState.tools;
  storage['siliconhub-progress'] = tools.window.localStorage.getItem('siliconhub-progress');
  tools.close();

  const hub = await loadPage('pages/cpu.html', { lang: 'es', storage });
  const click = sel => hub.document.querySelector(sel).click();
  click('#cpu-quiz-box [data-quiz-start]');
  click('[data-quiz-key="use"][data-quiz-value="create"]');
  click('[data-quiz-key="budget"][data-quiz-value="mid"]');
  click('[data-quiz-key="board"][data-quiz-value="new"]');
  const hubState = stateOf(hub.window);
  results.quiz = !!hubState.once[`quiz:cpu:${today(hub.window)}`];
  results.quizCount = hubState.quizCount;
  storage['siliconhub-progress'] = hub.window.localStorage.getItem('siliconhub-progress');
  hub.close();

  const compare = await loadPage('pages/cpu-compare.html', { lang: 'es', storage, query: '?cpus=Ryzen%207%209800X3D,Core%20Ultra%209%20285K', wait: 750 });
  const cmpState = stateOf(compare.window);
  results.compare = !!cmpState.once['cpucmp:Core Ultra 9 285K|Ryzen 7 9800X3D'];
  results.compares = cmpState.compares;
  results.maxCompare = cmpState.maxCompare;
  compare.close();

  assert.deepEqual(results, {
    page: true, view: 5, repeat: 0, viewedGpu: ['RTX 5090'], kept: { xp: true, achievements: true, streak: 5 },
    layer: 20, layers: ['full'],
    tool: true, tools: ['psu'],
    quiz: true, quizCount: 1,
    compare: true, compares: ['RTX 4090|RTX 5090'], maxCompare: 2
  });
});
