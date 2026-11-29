// Fase 2: páginas de placas base (catálogos, ficha, comparador, historia, herramientas, recomendador,
// aprender) y su XP, sin tocar lo guardado de GPU y CPU
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage, loadData, delay } = require('./helpers/env');

const mbData = loadData('data-mb.js');
const DESKTOP = Array.from(mbData.MB_CHIPSETS).filter(c => c.segment === 'desktop');
const WORK = Array.from(mbData.MB_CHIPSETS).filter(c => c.segment === 'workstation');
const press = (window, el, keyName) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: keyName, bubbles: true }));
const stateOf = window => JSON.parse(JSON.stringify(window.GPUProgress.getState()));
async function pick(window, inputId, query) {
  const input = window.document.getElementById(inputId);
  input.value = query;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  press(window, input, 'Enter');
  await delay(10);
}

// ---------- Portada y barra ----------
test('placas: tarjeta activa en la portada y en el selector de componentes de la barra', async () => {
  const { document, errors, close } = await loadPage('index.html', { lang: 'es' });
  const card = document.querySelector('a.comp-card[href="pages/mb.html"]');
  const menu = [...document.querySelectorAll('#comp-menu a.comp-link')].map(a => a.getAttribute('href'));
  close();
  assert.deepEqual(errors, []);
  assert.ok(card, 'la tarjeta de placas base enlaza a su resumen');
  assert.ok(menu.includes('pages/mb.html'));
});

// ---------- Catálogos y ficha ----------
test('catálogo de chipsets de escritorio: tarjetas, filtros desde la URL y búsqueda', async () => {
  const all = await loadPage('pages/mb-desktop.html', { lang: 'es' });
  const shown = all.document.querySelectorAll('#mb-grid .mb-card').length;
  const count = all.document.getElementById('results-count').textContent;
  const first = all.document.querySelector('#mb-grid .mb-card').dataset.openMb;
  const errors = all.errors;
  all.close();
  assert.deepEqual(errors, []);
  assert.equal(shown, Math.min(12, DESKTOP.length));
  assert.match(count, new RegExp(`de ${DESKTOP.length} chipsets`));
  assert.ok(['B850', 'B840', 'B860', 'H810'].includes(first), 'por defecto, los más recientes primero');

  const am4 = await loadPage('pages/mb-desktop.html', { lang: 'es', query: '?socket=AM4&sort=sata' });
  const names = [...am4.document.querySelectorAll('#mb-grid .mb-card')].map(c => c.dataset.openMb);
  am4.close();
  assert.deepEqual(names.slice(0, 2), ['X570', 'X370'], 'ordenado por puertos SATA (12 y 8)');
  assert.ok(names.every(n => DESKTOP.find(c => c.name === n).socket === 'AM4'));

  const ddr4 = await loadPage('pages/mb-desktop.html', { lang: 'es', query: '?memory=DDR4&oc=yes' });
  const ddr4Names = [...ddr4.document.querySelectorAll('#mb-grid .mb-card')].map(c => c.dataset.openMb);
  ddr4.close();
  assert.ok(ddr4Names.includes('Z790') && ddr4Names.includes('X570'), 'DDR4: AM4 y LGA 1700');
  assert.ok(!ddr4Names.includes('A520') && !ddr4Names.includes('B760'), 'sin overclocking del procesador, fuera');

  const search = await loadPage('pages/mb-desktop.html', { lang: 'es', query: '?q=b650' });
  const found = [...search.document.querySelectorAll('#mb-grid .mb-card')].map(c => c.dataset.openMb).sort();
  search.close();
  assert.deepEqual(found, ['B650', 'B650E']);
});

test('ficha de chipset: procesadores compatibles, placas de ejemplo con su enlace, fuentes y acciones', async () => {
  const { document, errors, close } = await loadPage('pages/mb-desktop.html', { lang: 'es', query: '?chipset=X870E' });
  const modal = document.getElementById('gpu-modal');
  const result = {
    open: modal.classList.contains('active'),
    title: document.getElementById('modal-title').textContent,
    series: [...modal.querySelectorAll('.mb-support-item')].map(li => li.querySelector('.mb-support-name').textContent),
    boards: [...modal.querySelectorAll('.mb-board-name')].map(a => a.href),
    cpuLinks: [...modal.querySelectorAll('a.similar-item')].map(a => a.getAttribute('href')),
    sources: [...modal.querySelectorAll('.modal-sources a')].map(a => a.href),
    compare: modal.querySelector('.btn-modal-compare').getAttribute('href'),
    text: modal.textContent
  };
  close();
  assert.deepEqual(errors, []);
  assert.equal(result.open, true);
  assert.equal(result.title, 'AMD X870E');
  assert.deepEqual(result.series, ['Ryzen 7000', 'Ryzen 8000', 'Ryzen 9000']);
  assert.equal(result.boards.length, 3);
  assert.ok(result.boards.every(u => /^https:\/\/rog\.asus\.com\//.test(u)));
  assert.ok(result.cpuLinks.length > 0 && result.cpuLinks.every(h => /cpu-desktop\.html\?cpu=/.test(h)), 'enlaza a las fichas de CPU');
  assert.ok(result.sources.length >= 2 && result.sources.every(u => u.startsWith('https://')));
  assert.match(result.compare, /mb-compare\.html\?add=X870E/);
  assert.match(result.text, /DDR5-5600/, 'velocidad oficial máxima según los procesadores del catálogo');
  assert.match(result.text, /1×16 \/ 2×8 PCIe 5\.0/);

  // Workstation y una placa sin M.2 del procesador (H610: «No tiene»)
  const ws = await loadPage('pages/mb-workstation.html', { lang: 'en', query: '?chipset=WRX90' });
  const wsText = ws.document.getElementById('modal-body').textContent;
  const wsCards = ws.document.querySelectorAll('#mb-grid .mb-card').length;
  ws.close();
  assert.match(wsText, /128 × PCIe 5\.0/);
  assert.match(wsText, /Threadripper PRO 9000 WX/);
  assert.equal(wsCards, WORK.length);
  const h610 = await loadPage('pages/mb-desktop.html', { lang: 'es', query: '?chipset=H610' });
  const h610Text = h610.document.getElementById('modal-body').textContent;
  h610.close();
  assert.match(h610Text, /No tiene/);
});

// ---------- Comparador ----------
test('comparador de chipsets: ?chipsets= comparte, la lista se guarda aparte y se marca el mejor valor', async () => {
  const { window, document, errors, close } = await loadPage('pages/mb-compare.html', { lang: 'es', query: '?chipsets=X870E,Z890,B650' });
  const heads = [...document.querySelectorAll('#mb-compare-table thead th')].map(th => th.textContent.trim());
  const verdicts = document.querySelectorAll('#mb-compare-verdict .verdict-card').length;
  const best = document.querySelectorAll('#mb-compare-table td.is-best').length;
  const stored = JSON.parse(window.localStorage.getItem('siliconhub-mb-compare'));
  const others = [window.localStorage.getItem('siliconhub-compare'), window.localStorage.getItem('siliconhub-cpu-compare')];
  close();
  assert.deepEqual(errors, []);
  assert.equal(heads.length, 4);
  assert.ok(heads[1].includes('X870E') && heads[2].includes('Z890') && heads[3].includes('B650'));
  assert.ok(verdicts >= 3);
  assert.ok(best > 0);
  assert.deepEqual(stored, ['X870E', 'Z890', 'B650']);
  assert.deepEqual(others, [null, null], 'las comparaciones de GPU y CPU no se tocan');

  const add = await loadPage('pages/mb-compare.html', { lang: 'es', query: '?add=B850', storage: { 'siliconhub-mb-compare': JSON.stringify(['X570', 'B550']) } });
  const list = JSON.parse(add.window.localStorage.getItem('siliconhub-mb-compare'));
  add.close();
  assert.deepEqual(list, ['X570', 'B550', 'B850']);

  const hostile = await loadPage('pages/mb-compare.html', { lang: 'es', storage: { 'siliconhub-mb-compare': '["<img src=x onerror=alert(1)>", 7, "Z790"]' } });
  const cleaned = JSON.parse(hostile.window.localStorage.getItem('siliconhub-mb-compare'));
  const injected = hostile.document.querySelector('img[src="x"]');
  hostile.close();
  assert.deepEqual(cleaned, ['Z790']);
  assert.equal(injected, null);
});

// ---------- Historia ----------
test('historia de las placas: cronología y Salón de la Fama con los datos y traducidos', async () => {
  const { document, close } = await loadPage('pages/mb-history.html', { lang: 'de' });
  const items = document.querySelectorAll('#mb-timeline .timeline-item').length;
  const cards = document.querySelectorAll('#mb-hof-grid .hof-card').length;
  const firstDesc = document.querySelector('#mb-timeline .timeline-item p').textContent;
  close();
  assert.equal(items, mbData.MB_TIMELINE.length);
  assert.equal(cards, mbData.MB_HALL_OF_FAME.length);
  assert.equal(firstDesc, mbData.MB_TIMELINE[0].desc.de);
});

// ---------- Herramientas ----------
test('herramientas: compatibilidad CPU ↔ placa (zócalo, chipset, BIOS y memoria)', async () => {
  const { window, document, errors, close } = await loadPage('pages/mb-tools.html', { lang: 'es' });
  const verdict = () => document.querySelector('#mb-cp-result .mb-verdict')?.className;
  await pick(window, 'mb-cp-cpu', 'ryzen 5 3600');
  await pick(window, 'mb-cp-chipset', 'b450');
  const ok = verdict();
  await pick(window, 'mb-cp-chipset', 'x870e');
  const fail = verdict();
  const failText = document.getElementById('mb-cp-result').textContent;
  await pick(window, 'mb-cp-cpu', '5600x');
  await pick(window, 'mb-cp-chipset', 'b350');
  const warn = verdict();
  const memHiddenAm4 = document.getElementById('mb-cp-mem-field').hidden;
  await pick(window, 'mb-cp-cpu', '14900k');
  await pick(window, 'mb-cp-chipset', 'z690');
  const memHiddenLga = document.getElementById('mb-cp-mem-field').hidden;
  document.querySelector('#mb-cp-mem [data-value="DDR4"]').click();
  const lgaText = document.getElementById('mb-cp-result').textContent;
  close();
  assert.deepEqual(errors, []);
  assert.match(ok, /is-ok/);
  assert.match(fail, /is-fail/);
  assert.match(failText, /El procesador es AM4 y la placa, AM5: no encaja/);
  assert.match(warn, /is-warn/, 'Ryzen 5000 en B350: BIOS beta');
  assert.equal(memHiddenAm4, true, 'AM4 solo es DDR4: no se pregunta la memoria');
  assert.equal(memHiddenLga, false, 'LGA 1700 puede ser DDR4 o DDR5');
  assert.match(lgaText, /actualizar antes la BIOS/);
  assert.match(lgaText, /DDR4, la que admite el procesador/);
});

test('herramientas: procesadores que admite una placa, con enlace desde la ficha (?chipset=…#upgrade)', async () => {
  const { window, document, errors, close } = await loadPage('pages/mb-tools.html', { lang: 'es', query: '?chipset=B450', hash: '#upgrade' });
  const visible = !document.getElementById('panel-mb-upgrade').hidden;
  const names = [...document.querySelectorAll('#mb-up-result .tool-item-name')].map(a => a.textContent);
  const value = document.getElementById('mb-up-chipset').value;
  const api = window.MBCompat.cpusFor('B450').map(x => x.name);
  close();
  assert.deepEqual(errors, []);
  assert.equal(visible, true);
  assert.equal(value, 'B450');
  assert.ok(names.includes('Ryzen 9 5950X') && names.includes('Ryzen 5 3600'));
  assert.ok(!names.includes('Ryzen 7 1800X'), 'según AMD, el B450 ya no admite los Ryzen 1000');
  assert.deepEqual([...names].sort(), [...api].sort());
});

// ---------- Recomendador ----------
test('recomendador de placas: solo chipsets compatibles, como mucho 3, y overclocking cuando se pide', async () => {
  const { window, document, close } = await loadPage('pages/mb.html', { lang: 'es' });
  const cpuData = loadData('data-cpu.js');
  const cpus = [...cpuData.DESKTOP_CPUS, ...cpuData.WORKSTATION_CPUS].map(c => c.name);
  const bad = [];
  let total = 0;
  for (const cpu of cpus) {
    for (const use of ['gaming', 'oc', 'create', 'basic']) {
      for (const format of ['atx', 'matx', 'itx']) {
        const list = Array.from(window.MBQuiz.recommend({ cpu, use, format }));
        total += list.length;
        if (list.length > 3) bad.push(`${cpu}/${use}/${format}: más de 3`);
        list.forEach(({ chipset }) => {
          const check = window.MBCompat.check(cpu, chipset.name);
          if (check.status === 'fail') bad.push(`${cpu} + ${chipset.name}: incompatible`);
          if (use === 'oc' && chipset.ocCpu !== true) bad.push(`${cpu} + ${chipset.name}: sin overclocking`);
        });
      }
    }
  }
  const atx = Array.from(window.MBQuiz.recommend({ cpu: 'Ryzen 7 9800X3D', use: 'gaming', format: 'itx' }));
  // Se recorre con el teclado: el foco va al campo y después a cada pregunta
  document.querySelector('#mb-quiz-box [data-quiz-start]').click();
  const focusInput = document.activeElement.id;
  await pick(window, 'mb-quiz-cpu', '9800x3d');
  const focusQ2 = document.activeElement.textContent;
  document.querySelector('[data-quiz-key="use"][data-quiz-value="gaming"]').click();
  document.querySelector('[data-quiz-key="format"][data-quiz-value="itx"]').click();
  const results = [...document.querySelectorAll('#mb-quiz-recommendations .rec-card')].map(b => b.dataset.openMb);
  const active = document.querySelector('#mb-quiz-box .quiz-step.active').id;
  close();
  assert.deepEqual(bad, []);
  assert.ok(total > 0);
  assert.ok(atx.every(r => r.chipset.socket === 'AM5'));
  assert.ok(atx[0].boards.length > 0, 'con una placa Mini-ITX de ejemplo verificada, primero');
  assert.equal(focusInput, 'mb-quiz-cpu');
  assert.match(focusQ2, /^2\./);
  assert.ok(results.length > 0 && results.length <= 3);
  assert.equal(active, 'mb-quiz-results');
});

// ---------- Aprender ----------
test('aprender placa base: sin WebGL se leen las piezas y se cambian sus capas', async () => {
  const { document, errors, close } = await loadPage('pages/mb-learn.html', { lang: 'en' });
  const section = document.getElementById('learn-section');
  const chips = [...document.querySelectorAll('#part-list [data-part]')].map(b => b.dataset.part);
  document.querySelector('[data-part="vrm"]').click();
  const title = document.getElementById('part-title').textContent;
  const layer = document.querySelector('.layer-btn[aria-pressed="true"]').dataset.layer;
  document.querySelector('[data-part="dimm"]').click();
  const note = document.querySelector('#part-stats .part-note')?.textContent;
  const layer2 = document.querySelector('.layer-btn[aria-pressed="true"]').dataset.layer;
  document.querySelector('[data-layer="mb-build"]').click();
  const layer3 = document.querySelector('.layer-btn[aria-pressed="true"]').dataset.layer;
  close();
  assert.deepEqual(errors, []);
  assert.ok(section.classList.contains('no-webgl'));
  assert.deepEqual(chips, ['pcb', 'socket', 'vrm', 'heatsink', 'dimm', 'pcie', 'm2', 'chipset', 'atx24', 'eps', 'io', 'sata']);
  assert.equal(title, 'Processor power delivery (VRM)');
  assert.equal(layer, 'mb-bare', 'el VRM está debajo de su disipador');
  assert.match(note, /X870E Hero/);
  assert.equal(layer2, 'mb-full');
  assert.equal(layer3, 'mb-build');
});

// ---------- XP ----------
const SAVED_PROGRESS = {
  v: 1, xp: 480, viewed: ['RTX 5090'], pages: ['gaming', 'compare'], compares: ['RTX 4090|RTX 5090'], layers: ['full'], tools: ['psu'],
  langs: ['es'], themes: ['dark'], once: { 'quiz:2026-11-01': 1, 'cpuview:Ryzen 5 7600': 1 }, achievements: ['first_view'], favPeak: 1, maxCompare: 2, quizCount: 1, shares: 0,
  streak: { count: 2, best: 5, last: '2026-11-28' }, games: { played: 3, best: { daily: 4 }, perfect: 0, dailyCount: 1, dailyDone: '' }
};

test('XP de placas: secciones, fichas, comparaciones, capas, herramientas y recomendador, sin tocar lo de GPU y CPU', async () => {
  const storage = { 'siliconhub-progress': JSON.stringify(SAVED_PROGRESS) };
  const results = {};
  const today = window => window.GPUProgress.today();

  const desktop = await loadPage('pages/mb-desktop.html', { lang: 'es', storage });
  const before = stateOf(desktop.window);
  const card = desktop.document.querySelector('#mb-grid .mb-card');
  card.click();
  const afterView = stateOf(desktop.window);
  desktop.window.closeGpuModal();
  card.click();
  const afterRepeat = stateOf(desktop.window);
  results.page = before.pages.includes('mb-desktop');
  results.view = afterView.xp - before.xp;
  results.repeat = afterRepeat.xp - afterView.xp;
  results.viewedGpu = afterRepeat.viewed;
  results.kept = { xp: before.xp >= 480, cpu: !!before.once['cpuview:Ryzen 5 7600'], streak: before.streak.best };
  storage['siliconhub-progress'] = desktop.window.localStorage.getItem('siliconhub-progress');
  desktop.close();

  const learn = await loadPage('pages/mb-learn.html', { lang: 'es', storage });
  const xp0 = stateOf(learn.window).xp;
  learn.document.querySelector('[data-layer="mb-bare"]').click();
  const learnState = stateOf(learn.window);
  results.layer = learnState.xp - xp0;
  results.layers = learnState.layers;
  storage['siliconhub-progress'] = learn.window.localStorage.getItem('siliconhub-progress');
  learn.close();

  const tools = await loadPage('pages/mb-tools.html', { lang: 'es', storage });
  await pick(tools.window, 'mb-cp-cpu', 'ryzen 5 3600');
  await pick(tools.window, 'mb-cp-chipset', 'b550');
  const toolsState = stateOf(tools.window);
  results.tool = !!toolsState.once[`tool:mb-compat:${today(tools.window)}`];
  results.tools = toolsState.tools;
  storage['siliconhub-progress'] = tools.window.localStorage.getItem('siliconhub-progress');
  tools.close();

  const hub = await loadPage('pages/mb.html', { lang: 'es', storage });
  hub.document.querySelector('#mb-quiz-box [data-quiz-start]').click();
  await pick(hub.window, 'mb-quiz-cpu', '7600');
  hub.document.querySelector('[data-quiz-key="use"][data-quiz-value="basic"]').click();
  hub.document.querySelector('[data-quiz-key="format"][data-quiz-value="matx"]').click();
  const hubState = stateOf(hub.window);
  results.quiz = !!hubState.once[`quiz:mb:${today(hub.window)}`];
  results.quizCount = hubState.quizCount;
  storage['siliconhub-progress'] = hub.window.localStorage.getItem('siliconhub-progress');
  hub.close();

  const compare = await loadPage('pages/mb-compare.html', { lang: 'es', storage, query: '?chipsets=B850,B860', wait: 750 });
  const cmpState = stateOf(compare.window);
  results.compare = !!cmpState.once['mbcmp:B850|B860'];
  results.compares = cmpState.compares;
  compare.close();

  assert.deepEqual(results, {
    page: true, view: 5, repeat: 0, viewedGpu: ['RTX 5090'], kept: { xp: true, cpu: true, streak: 5 },
    layer: 20, layers: ['full'],
    tool: true, tools: ['psu'],
    quiz: true, quizCount: 1,
    compare: true, compares: ['RTX 4090|RTX 5090']
  });
});
