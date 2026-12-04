// Página «Mi PC» (pages/my-pc.html): carga sin errores en varios idiomas, funciona sin WebGL (lista de piezas y
// fichas), los controles del visor mueven el modelo en el orden de montaje, la XP de desmontarlo se da una
// sola vez sin tocar el progreso guardado, se puede compartir y cada pieza enlaza a su ficha del catálogo.
// jsdom no tiene WebGL: el visor real cae a su modo sin 3D, y los controles se prueban con un visor de mentira
// que da la misma API que el modelo (js/mypc-3d.js) a través del evento learn3d:ready.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ORIGIN, loadPage, loadData, delay } = require('./helpers/env');

const PAGE = 'pages/my-pc.html';
const { MYPC_VIEW_PARTS, MYPC_STEPS } = loadData('data-mypc.js');
const N = MYPC_STEPS.length;
const text = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const stateOf = window => JSON.parse(JSON.stringify(window.GPUProgress.getState()));
const SAVED_PROGRESS = {
  v: 1, xp: 480, viewed: ['RTX 5090'], pages: ['gaming', 'compare'], compares: ['RTX 4090|RTX 5090'], layers: ['full'], tools: ['psu'],
  langs: ['es'], themes: ['dark'], once: { 'quiz:2026-11-01': 1, 'cpuview:Ryzen 5 7600': 1, 'storageview:samsung-990-pro': 1 }, achievements: ['first_view'], favPeak: 1, maxCompare: 2, quizCount: 1, shares: 0,
  streak: { count: 2, best: 5, last: '2026-11-28' }, games: { played: 3, best: { daily: 4 }, perfect: 0, dailyCount: 1, dailyDone: '' }
};

// Visor de mentira con la API del modelo: estado, pasos al instante y registro de llamadas
function fakeViewer() {
  const st = { step: N, exploded: false, glassOff: false, frontOff: false, xray: false, cables: true, airflow: false, rgb: true, rgbColor: 'accent', rgbEffect: 'static' };
  const calls = [];
  const api = {
    N,
    get: () => ({ ...st }),
    set: (partial, instant) => { calls.push(['set', { ...partial }, !!instant]); Object.assign(st, partial); },
    run: (to, { onStep, onDone } = {}) => {
      calls.push(['run', to]);
      const dir = to < st.step ? -1 : 1;
      while (st.step !== to) { st.step += dir; if (onStep) onStep(st.step); }
      if (onDone) onDone();
    },
    stop: () => calls.push(['stop']),
    running: () => false,
    view: (v, instant) => calls.push(['view', v, !!instant]),
    stepView: step => (step <= 6 ? 'bench' : 'inside')
  };
  return { st, calls, viewer: { model: { api } } };
}
function connect(window, document) {
  const fake = fakeViewer();
  document.getElementById('learn-section').dispatchEvent(new window.CustomEvent('learn3d:ready', { detail: fake.viewer }));
  return fake;
}
const click = (document, selector) => document.querySelector(selector).click();
// Botones del visor 3D (la lista de piezas, también dentro de #mypc-controls, funciona siempre)
const CONTROLS = '#mypc-controls [data-mypc], #mypc-controls [data-mypc-color], #mypc-controls [data-mypc-effect], #mypc-controls [data-mypc-view]';

test('mi pc: carga sin errores en español y alemán, con todas las secciones rellenas', async () => {
  for (const [lang, h1, total] of [['es', 'Mi PC,', '2,5 TB'], ['de', 'Mein PC,', '2,5 TB']]) {
    const { document, errors, close } = await loadPage(PAGE, { lang });
    const result = {
      h1: text(document.querySelector('h1')).startsWith(h1),
      stats: [...document.querySelectorAll('[data-mypc-stat]')].map(text),
      sheet: document.querySelectorAll('#mypc-sheet tbody tr').length,
      checks: document.querySelectorAll('#mypc-compat .mb-check').length,
      fails: document.querySelectorAll('#mypc-compat .mb-check.is-fail').length,
      power: text(document.getElementById('mypc-power')).includes('464 W'),
      clearance: document.querySelectorAll('#mypc-clearance tbody tr').length,
      drives: document.querySelectorAll('#mypc-storage .mypc-drive').length,
      total: text(document.getElementById('mypc-storage-total')),
      upgrades: document.querySelectorAll('#mypc-upgrades li').length,
      guide: document.querySelectorAll('#mypc-guide li').length,
      sources: [...document.querySelectorAll('#mypc-sources a')].every(a => /^https:\/\//.test(a.href) && a.rel.includes('noopener')),
      dashes: /undefined|NaN|null|\{[a-z_]+\}/.test(text(document.getElementById('main'))),
      // Ficha de los SP120: cifras de Corsair y «—» en lo que no publica
      fans: text([...document.querySelectorAll('#mypc-sheet tbody tr')].find(tr => tr.querySelector('[data-mypc-show="sp120"]'))),
      effects: [...document.querySelectorAll('[data-mypc-effect]')].map(b => b.dataset.mypcEffect)
    };
    close();
    assert.deepEqual(errors, [], lang);
    assert.equal(result.h1, true, lang);
    assert.equal(result.stats.length, 4, lang);
    assert.equal(result.stats[0], '12', lang);
    assert.equal(result.stats[1], total, lang);
    assert.equal(result.stats[2], '464 W', lang);
    assert.equal(result.sheet, 12, `${lang}: una fila por pieza`);
    assert.ok(result.checks >= 14, `${lang}: comprobaciones`);
    assert.equal(result.fails, 0, lang);
    assert.equal(result.power, true, lang);
    assert.equal(result.clearance, 7, lang);
    assert.equal(result.drives, 3, lang);
    assert.equal(result.total, total, lang);
    assert.ok(result.upgrades >= 6, lang);
    assert.equal(result.guide, N, `${lang}: un paso por paso de montaje`);
    assert.equal(result.sources, true, lang);
    assert.equal(result.dashes, false, `${lang}: sin huecos ni claves sin traducir`);
    assert.match(result.fans, /SP120 RGB ELITE/, lang);
    assert.match(result.fans, /1[.,\s\u00a0\u202f]?500/, lang);
    assert.deepEqual(result.effects, ['static', 'breathing', 'rainbow', 'wave'], lang);
  }
});

test('mi pc sin WebGL: aviso, controles desactivados y la lista de piezas abre la ficha con su enlace', async () => {
  const { document, errors, close } = await loadPage(PAGE, { lang: 'es' });
  await delay(100);
  const chips = [...document.querySelectorAll('#part-list .part-chip')].map(c => c.dataset.part);
  const buttons = [...document.querySelectorAll(CONTROLS)];
  const result = {
    chipsEnabled: [...document.querySelectorAll('#part-list .part-chip')].every(b => !b.disabled),
    note: document.getElementById('mypc-nogl').hidden,
    disabled: buttons.filter(b => b.disabled).length === buttons.length,
    gotoDisabled: [...document.querySelectorAll('[data-mypc-goto]')].every(b => b.disabled)
  };
  click(document, '#part-list [data-part="ram"]');
  result.title = text(document.getElementById('part-title'));
  result.stats = text(document.getElementById('part-stats'));
  result.link = document.querySelector('#part-stats .mypc-part-link')?.getAttribute('href');
  click(document, '#part-list [data-part="psu"]');
  const maker = document.querySelector('#part-stats .mypc-part-link');
  result.maker = [maker?.getAttribute('href'), maker?.getAttribute('target'), maker?.rel];
  // Cerrar la ficha con su botón
  click(document, '#mypc-panel-close');
  result.closed = document.querySelectorAll('#part-list .part-chip.active').length;
  // «Ver en 3D» de la ficha resumen selecciona la pieza en la lista
  click(document, '#mypc-sheet [data-mypc-show="gpu"]');
  result.shown = document.querySelector('#part-list .part-chip.active')?.dataset.part;
  close();
  assert.deepEqual(errors, []);
  assert.deepEqual(chips, Array.from(MYPC_VIEW_PARTS));
  assert.equal(result.note, false, 'se ve el aviso de que no hay 3D');
  assert.equal(result.disabled, true);
  assert.equal(result.chipsEnabled, true, 'la lista de piezas funciona sin 3D');
  assert.equal(result.gotoDisabled, true);
  assert.equal(result.title, 'Memoria RAM');
  assert.match(result.stats, /DDR4/);
  assert.equal(new URL(result.link, ORIGIN + PAGE).href, `${ORIGIN}pages/ram-ddr4.html?kit=CMW16GX4M2C3200C16`);
  assert.deepEqual(result.maker, ['https://www.corsair.com/p/CP-9020234-EU', '_blank', 'noopener noreferrer']);
  assert.equal(result.closed, 0);
  assert.equal(result.shown, 'gpu');
});

test('mi pc: cada pieza con catálogo abre su ficha en la página del catálogo', async () => {
  const { document, close } = await loadPage(PAGE, { lang: 'es' });
  const links = {};
  ['cpu', 'mb', 'ram', 'gpu', 'm2a', 'm2b', 'hdd'].forEach(id => {
    click(document, `#part-list [data-part="${id}"]`);
    links[id] = document.querySelector('#part-stats .mypc-part-link').getAttribute('href');
  });
  close();
  const expected = { cpu: 'Core i5-14600KF', mb: 'B760', ram: 'Vengeance RGB PRO', gpu: 'RTX 5070', m2a: 'EXCERIA PLUS G3', m2b: '980', hdd: 'BarraCuda' };
  for (const [id, href] of Object.entries(links)) {
    const url = new URL(href, ORIGIN + PAGE);
    const target = await loadPage(url.pathname.slice(1), { lang: 'es', query: url.search, wait: 200 });
    const open = target.document.getElementById('gpu-modal').classList.contains('active');
    const title = text(target.document.getElementById('modal-title'));
    const errors = target.errors;
    target.close();
    assert.deepEqual(errors, [], href);
    assert.equal(open, true, `${id}: ${href} abre la ficha`);
    assert.ok(title.includes(expected[id]), `${id}: ${title}`);
  }
});

test('mi pc: montar, desmontar, paso a paso y opciones del visor con la API del modelo', async () => {
  const { window, document, errors, close } = await loadPage(PAGE, { lang: 'es' });
  const fake = connect(window, document);
  const pressed = sel => document.querySelector(sel).getAttribute('aria-pressed');
  const result = {};
  result.enabled = [...document.querySelectorAll(CONTROLS)].filter(b => b.disabled).map(b => b.dataset.mypc || b.dataset.mypcView || b.dataset.mypcColor || b.dataset.mypcEffect);
  // Desmontar: hasta el paso 0, pieza a pieza
  click(document, '[data-mypc="disassemble"]');
  result.disassembled = [fake.st.step, fake.calls.find(c => c[0] === 'run')[1]];
  // Paso a paso: se ve el panel con el texto del paso y la cámara sigue al paso
  click(document, '[data-mypc="steps"]');
  result.stepper = [document.getElementById('mypc-stepper').hidden, pressed('[data-mypc="steps"]'), text(document.getElementById('mypc-step-label')), text(document.getElementById('mypc-step-title'))];
  result.prevDisabled = document.querySelector('[data-mypc="prev"]').disabled;
  click(document, '[data-mypc="next"]');
  result.next = [fake.st.step, text(document.getElementById('mypc-step-label')), text(document.getElementById('mypc-step-title'))];
  result.followed = fake.calls.filter(c => c[0] === 'view').length > 0;
  // Montar del todo: el último paso cierra la caja y «Siguiente» se desactiva
  click(document, '[data-mypc="assemble"]');
  result.assembled = [fake.st.step, text(document.getElementById('mypc-step-title')), document.querySelector('[data-mypc="next"]').disabled];
  // Explosionada, caja y RGB
  ['exploded', 'glass', 'front', 'xray', 'cables', 'airflow', 'rgb'].forEach(name => click(document, `[data-mypc="${name}"]`));
  result.toggles = [fake.st.exploded, fake.st.glassOff, fake.st.frontOff, fake.st.xray, fake.st.cables, fake.st.airflow, fake.st.rgb];
  result.togglePressed = ['exploded', 'glass', 'front', 'xray', 'cables', 'airflow', 'rgb'].map(n => pressed(`[data-mypc="${n}"]`));
  click(document, '[data-mypc-color="red"]');
  result.color = [fake.st.rgb, fake.st.rgbColor, pressed('[data-mypc-color="red"]'), pressed('[data-mypc-color="accent"]')];
  // Efecto de luz: con el RGB apagado, elegir uno lo enciende
  click(document, '[data-mypc="rgb"]');
  click(document, '[data-mypc-effect="rainbow"]');
  result.effect = [fake.st.rgb, fake.st.rgbEffect, pressed('[data-mypc-effect="rainbow"]'), pressed('[data-mypc-effect="static"]')];
  // Cámaras
  ['front', 'side', 'back', 'top', 'inside', 'home'].forEach(v => click(document, `[data-mypc-view="${v}"]`));
  result.views = fake.calls.filter(c => c[0] === 'view').slice(-6).map(c => c[1]);
  // La guía lleva a su paso
  click(document, '#mypc-guide [data-mypc-goto="3"]');
  result.goto = fake.st.step;
  close();
  assert.deepEqual(errors, []);
  assert.deepEqual(result.enabled, ['next'], 'con el visor listo todo funciona; «Siguiente» no, porque ya está montado');
  assert.deepEqual(result.disassembled, [0, 0]);
  assert.deepEqual(result.stepper, [false, 'true', `Paso 0 de ${N}`, 'Todo desmontado']);
  assert.equal(result.prevDisabled, true);
  assert.deepEqual(result.next, [1, `Paso 1 de ${N}`, 'Procesador en el zócalo']);
  assert.equal(result.followed, true);
  assert.deepEqual(result.assembled, [N, 'Cerrar la caja', true]);
  assert.deepEqual(result.toggles, [true, true, true, true, false, true, false]);
  assert.deepEqual(result.togglePressed, ['true', 'true', 'true', 'true', 'false', 'true', 'false']);
  assert.deepEqual(result.color, [true, 'red', 'true', 'false'], 'elegir un color enciende el RGB');
  assert.deepEqual(result.effect, [true, 'rainbow', 'true', 'false'], 'elegir un efecto enciende el RGB');
  assert.deepEqual(result.views, ['front', 'side', 'back', 'top', 'inside', null]);
  assert.equal(result.goto, 3);
});

test('mi pc con «reducir movimiento»: montar y desmontar van de golpe, sin animación', async () => {
  const { window, document, errors, close } = await loadPage(PAGE, { lang: 'es', reducedMotion: true });
  const fake = connect(window, document);
  click(document, '[data-mypc="disassemble"]');
  const runs = fake.calls.filter(c => c[0] === 'run').length;
  const set = fake.calls.find(c => c[0] === 'set');
  close();
  assert.deepEqual(errors, []);
  assert.equal(runs, 0);
  assert.deepEqual([fake.st.step, set[2]], [0, true]);
});

test('XP de Mi PC: desmontarlo entero da XP una sola vez, compartir suma y el progreso guardado no se toca', async () => {
  const storage = { 'siliconhub-progress': JSON.stringify(SAVED_PROGRESS) };
  const { window, document, errors, close } = await loadPage(PAGE, { lang: 'es', storage });
  const fake = connect(window, document);
  const before = stateOf(window);
  click(document, '[data-mypc="disassemble"]');
  const first = stateOf(window);
  click(document, '[data-mypc="assemble"]');
  click(document, '[data-mypc="disassemble"]');
  const second = stateOf(window);
  // Explosionar con todo montado no cuenta como desmontarlo
  const exploded = fake.st.exploded;
  click(document, '#mypc-share');
  await delay(30);
  const shared = stateOf(window);
  const clip = window.__clipboard;
  const saved = JSON.parse(window.localStorage.getItem('siliconhub-progress'));
  close();
  assert.deepEqual(errors, []);
  assert.equal(before.pages.includes('my-pc'), true, 'la visita a la página cuenta');
  assert.equal(first.xp - before.xp, 50);
  assert.equal(first.once['mypc:disassembled'], 1);
  assert.equal(second.xp, first.xp, 'la segunda vez no da XP');
  assert.equal(exploded, false);
  assert.equal(shared.shares, 1);
  assert.equal(shared.once['share:my-pc'], 1);
  assert.ok(shared.xp - second.xp >= 10, 'compartir da XP (y el logro de la primera vez)');
  assert.equal(clip, `${ORIGIN}${PAGE}`, 'se copia la dirección sin parámetros');
  // Lo guardado antes sigue igual
  for (const key of Object.keys(SAVED_PROGRESS.once)) assert.equal(saved.once[key], 1, key);
  assert.equal(saved.xp, shared.xp);
  assert.ok(saved.xp >= 480 + 50 + 10);
  assert.equal(saved.streak.best, 5);
  assert.deepEqual(saved.viewed, ['RTX 5090']);
  assert.deepEqual(saved.layers, ['full']);
});

test('Mi PC en la barra de todas las páginas, en el buscador y destacada en la portada', async () => {
  for (const page of ['index.html', 'pages/gpu.html', 'pages/storage-hdd.html', PAGE]) {
    const { document, errors, close } = await loadPage(page, { lang: 'fr' });
    const link = document.querySelector('#nav-links a[href$="my-pc.html"]');
    const result = { link: !!link, label: text(link), current: link?.getAttribute('aria-current') };
    close();
    assert.deepEqual(errors, [], page);
    assert.equal(result.link, true, page);
    assert.equal(result.label, 'Mon PC', page);
    assert.equal(result.current, page === PAGE ? 'page' : null, page);
  }
});
