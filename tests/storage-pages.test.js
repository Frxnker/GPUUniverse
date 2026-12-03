// Fase 4: páginas de almacenamiento (catálogos, ficha, comparador, historia, herramientas, recomendador,
// aprender) y su XP, sin tocar lo guardado de GPU, CPU, placas y RAM
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage, loadData, delay } = require('./helpers/env');

const stData = loadData('data-storage.js');
const DRIVES = Array.from(stData.STORAGE_DRIVES);
const byKind = kind => DRIVES.filter(d => d.kind === kind);
const find = id => DRIVES.find(d => d.id === id);
const maxGb = drive => Math.max(...Array.from(drive.variants).map(v => v.gb));
const press = (window, el, keyName) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: keyName, bubbles: true }));
const stateOf = window => JSON.parse(JSON.stringify(window.GPUProgress.getState()));
const text = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const cardsOf = document => [...document.querySelectorAll('#storage-grid .storage-card')].map(c => c.dataset.openStorage);
async function pick(window, inputId, query) {
  const input = window.document.getElementById(inputId);
  input.value = query;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  press(window, input, 'Enter');
  await delay(10);
}
function type(window, inputId, value) {
  const input = window.document.getElementById(inputId);
  input.value = value;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

// ---------- Portada y barra ----------
test('almacenamiento: tarjeta activa en la portada y en el selector de componentes de la barra', async () => {
  const { document, errors, close } = await loadPage('index.html', { lang: 'es' });
  const card = document.querySelector('a.comp-card[href="pages/storage.html"]');
  const menu = [...document.querySelectorAll('#comp-menu a.comp-link')].map(a => a.getAttribute('href'));
  close();
  assert.deepEqual(errors, []);
  assert.ok(card, 'la tarjeta de almacenamiento enlaza a su resumen');
  assert.ok(menu.includes('pages/storage.html'));
});

// ---------- Resumen ----------
test('resumen del almacenamiento: cifras, interfaces de SATA a PCIe 5.0 y formatos', async () => {
  const { document, errors, close } = await loadPage('pages/storage.html', { lang: 'en' });
  const stats = Object.fromEntries(['models', 'brands', 'largest'].map(id => [id, text(document.querySelector(`[data-storage-stat="${id}"]`))]));
  const heads = [...document.querySelectorAll('#storage-ifaces thead th[scope="col"]')].map(text).slice(1);
  const max = [...document.querySelectorAll('#storage-ifaces tbody tr')].map(text).find(r => r.startsWith('Usable maximum'));
  const formats = [...document.querySelectorAll('#storage-formats h3')].map(text);
  const m2 = text(document.querySelector('#storage-formats .storage-format'));
  close();
  assert.deepEqual(errors, []);
  assert.deepEqual(stats, { models: String(DRIVES.length), brands: '7', largest: '26 TB' });
  assert.deepEqual(heads, ['SATA 6 Gbit/s', 'PCIe 3.0 ×4', 'PCIe 4.0 ×4', 'PCIe 5.0 ×4']);
  assert.match(max, /600 MB\/s.*3,938 MB\/s.*7,877 MB\/s.*15,754 MB\/s/);
  assert.deepEqual(formats, ['M.2 2280', 'M.2 2242', 'M.2 2230', '2.5″', '3.5″']);
  assert.match(m2, /22 × 80 mm/);
});

// ---------- Catálogos y ficha ----------
test('catálogos de SSD NVMe, SSD SATA y HDD: tarjetas, orden, filtros desde la URL y búsqueda', async () => {
  const all = await loadPage('pages/storage-nvme.html', { lang: 'es' });
  const cards = cardsOf(all.document);
  const count = all.document.getElementById('results-count').textContent;
  const errors = all.errors;
  all.close();
  assert.deepEqual(errors, []);
  assert.equal(cards.length, 12);
  assert.match(count, new RegExp(`de ${byKind('nvme').length} modelos`));
  assert.ok(cards.every(id => find(id).kind === 'nvme'));

  const filtered = await loadPage('pages/storage-nvme.html', { lang: 'es', query: '?brand=samsung&pcie=4&dram=yes' });
  const ids = cardsOf(filtered.document);
  filtered.close();
  assert.ok(ids.length > 0);
  assert.deepEqual([...ids].sort(), byKind('nvme').filter(d => d.brand === 'samsung' && d.pcie === 4 && d.dram === true).map(d => d.id).sort());

  const small = await loadPage('pages/storage-nvme.html', { lang: 'es', query: '?form=2230' });
  const forms = cardsOf(small.document);
  small.close();
  assert.deepEqual(forms.sort(), byKind('nvme').filter(d => d.form === '2230').map(d => d.id).sort());

  const search = await loadPage('pages/storage-nvme.html', { lang: 'es', query: '?q=990 pro' });
  const found = cardsOf(search.document);
  search.close();
  assert.deepEqual(found, ['samsung-990-pro']);

  const sata = await loadPage('pages/storage-sata.html', { lang: 'de' });
  const sataIds = cardsOf(sata.document);
  sata.close();
  assert.deepEqual([...sataIds].sort(), byKind('sata').map(d => d.id).sort());

  const hdd = await loadPage('pages/storage-hdd.html', { lang: 'es', query: '?line=nas&rec=CMR&sort=capacity' });
  const hddIds = cardsOf(hdd.document);
  hdd.close();
  assert.ok(hddIds.length > 0);
  assert.ok(hddIds.every(id => find(id).line === 'nas'));
  const sizes = hddIds.map(id => maxGb(find(id)));
  assert.deepEqual(sizes, [...sizes].sort((a, b) => b - a), 'ordenados por capacidad');
});

test('ficha de una unidad: cifras, tabla por capacidad, fuentes y acciones', async () => {
  const { document, errors, close } = await loadPage('pages/storage-nvme.html', { lang: 'es', query: '?drive=samsung-990-pro' });
  const modal = document.getElementById('gpu-modal');
  const body = text(document.getElementById('modal-body'));
  const result = {
    open: modal.classList.contains('active'),
    title: document.getElementById('modal-title').textContent,
    rows: document.querySelectorAll('#modal-body .storage-variants tbody tr').length,
    sources: [...modal.querySelectorAll('.modal-sources a')].map(a => a.href),
    compare: modal.querySelector('.btn-modal-compare').getAttribute('href'),
    tools: modal.querySelector('.btn-modal-secondary').getAttribute('href'),
    similar: modal.querySelectorAll('[data-open-storage]').length
  };
  close();
  assert.deepEqual(errors, []);
  assert.equal(result.open, true);
  assert.equal(result.title, 'Samsung 990 PRO');
  assert.match(body, /PCIe 4\.0 ×4/);
  assert.match(body, /7450 MB\/s/);
  assert.match(body, /1\.600\.000 IOPS/);
  assert.match(body, /MZ-V9P4T0BW/);
  assert.equal(result.rows, 3, 'una fila por capacidad');
  assert.match(result.sources[0], /Samsung_NVMe_SSD_990_PRO_Datasheet/);
  assert.ok(result.sources.every(u => u.startsWith('https://')));
  assert.match(result.compare, /storage-compare\.html\?add=samsung-990-pro/);
  assert.match(result.tools, /storage-tools\.html\?drive=samsung-990-pro#board/);
  assert.ok(result.similar > 0);

  // En un disco duro: para qué es, grabación, carga de trabajo y «—» en lo que la ficha no da
  const hdd = await loadPage('pages/storage-hdd.html', { lang: 'es', query: '?drive=wd-purple' });
  const hddText = text(hdd.document.getElementById('modal-body'));
  hdd.close();
  assert.match(hddText, /Videovigilancia/);
  assert.match(hddText, /CMR/);
  assert.match(hddText, /180 TB al año/);
  assert.match(hddText, /Revoluciones—/);
});

// ---------- Comparador ----------
test('comparador de almacenamiento: ?drives= comparte, la lista se guarda aparte, se elige capacidad y se marca el mejor valor', async () => {
  const { window, document, errors, close } = await loadPage('pages/storage-compare.html', { lang: 'es', query: '?drives=samsung-990-pro,samsung-870-evo,wd-red-plus&gb=2000' });
  const heads = [...document.querySelectorAll('#storage-compare-table thead th')].map(text);
  const winner = text(document.querySelector('#storage-compare-verdict .verdict-winner'));
  const best = document.querySelectorAll('#storage-compare-table td.is-best').length;
  const body = text(document.getElementById('storage-compare-table'));
  const stored = JSON.parse(window.localStorage.getItem('siliconhub-storage-compare'));
  const others = ['siliconhub-compare', 'siliconhub-cpu-compare', 'siliconhub-mb-compare', 'siliconhub-ram-compare'].map(k => window.localStorage.getItem(k));
  close();
  assert.deepEqual(errors, []);
  assert.equal(heads.length, 4);
  assert.equal(winner, 'Samsung 990 PRO', 'lee más rápido');
  assert.ok(best > 0);
  assert.match(body, /1200 TBW/, 'cifras de 2 TB');
  assert.doesNotMatch(body, /2400 TBW/);
  assert.deepEqual(stored, ['samsung-990-pro', 'samsung-870-evo', 'wd-red-plus']);
  assert.deepEqual(others, [null, null, null, null], 'las demás comparaciones no se tocan');

  const add = await loadPage('pages/storage-compare.html', { lang: 'es', query: '?add=wd-red-plus', storage: { 'siliconhub-storage-compare': JSON.stringify(['samsung-870-evo']) } });
  const list = JSON.parse(add.window.localStorage.getItem('siliconhub-storage-compare'));
  add.close();
  assert.deepEqual(list, ['samsung-870-evo', 'wd-red-plus']);

  const hostile = await loadPage('pages/storage-compare.html', { lang: 'es', storage: { 'siliconhub-storage-compare': '["<img src=x onerror=alert(1)>", 7, "samsung-990-pro"]' } });
  const cleaned = JSON.parse(hostile.window.localStorage.getItem('siliconhub-storage-compare'));
  const injected = hostile.document.querySelector('img[src="x"]');
  hostile.close();
  assert.deepEqual(cleaned, ['samsung-990-pro']);
  assert.equal(injected, null);
});

// ---------- Historia ----------
test('historia del almacenamiento: cronología y Salón de la Fama con los datos y traducidos', async () => {
  const { document, close } = await loadPage('pages/storage-history.html', { lang: 'it' });
  const items = document.querySelectorAll('#storage-timeline .timeline-item').length;
  const cards = document.querySelectorAll('#storage-hof-grid .hof-card').length;
  const firstDesc = document.querySelector('#storage-timeline .timeline-item p').textContent;
  close();
  assert.equal(items, stData.STORAGE_TIMELINE.length);
  assert.equal(cards, stData.STORAGE_HALL_OF_FAME.length);
  assert.equal(firstDesc, stData.STORAGE_TIMELINE[0].desc.it);
});

// ---------- Herramientas ----------
test('herramientas: cuánto espacio según los programas, el vídeo, otros archivos y el margen', async () => {
  const { window, document, errors, close } = await loadPage('pages/storage-tools.html', { lang: 'es' });
  const result = () => text(document.getElementById('storage-sp-result'));
  const first = result();
  document.querySelector('#storage-sp-uses [data-app="cod"]').click();
  document.querySelector('#storage-sp-uses [data-app="bg3"]').click();
  type(window, 'storage-sp-hours', '10');
  document.querySelector('#storage-sp-video [data-value="4k60"]').click();
  type(window, 'storage-sp-other', '200');
  const full = result();
  const links = [...document.querySelectorAll('#storage-sp-result [data-open-storage]')].length;
  document.querySelectorAll('#storage-sp-uses [aria-pressed="true"]').forEach(b => b.click());
  type(window, 'storage-sp-hours', '0');
  type(window, 'storage-sp-other', '0');
  const empty = result();
  close();
  assert.deepEqual(errors, []);
  assert.match(first, /Un SSD de 250 GB/);
  assert.match(full, /Un SSD de 2 TB/);
  assert.match(full, /Ocupado: 835 GB/);
  assert.ok(links > 0, 'unidades del catálogo con esa capacidad');
  assert.doesNotMatch(empty, /Un SSD de/);
});

test('herramientas: qué interfaz admite la placa y si encaja una unidad', async () => {
  const { window, document, errors, close } = await loadPage('pages/storage-tools.html', { lang: 'es', query: '?drive=samsung-9100-pro', hash: '#board' });
  const visible = !document.getElementById('panel-storage-board').hidden;
  const driveValue = document.getElementById('storage-bd-drive').value;
  const result = () => text(document.getElementById('storage-bd-result'));
  await pick(window, 'storage-bd-chipset', 'b450');
  const b450 = result();
  const verdict = document.querySelector('#storage-bd-result .mb-verdict').className;
  await pick(window, 'storage-bd-drive', '860 evo m.2');
  const m2sata = result();
  const warn = document.querySelector('#storage-bd-result .mb-verdict').className;
  await pick(window, 'storage-bd-chipset', 'b650');
  await pick(window, 'storage-bd-drive', 'wd red plus');
  const hdd = result();
  const api = window.StorageCompat.check('samsung-9100-pro', 'B450');
  close();
  assert.deepEqual(errors, []);
  assert.equal(visible, true);
  assert.match(driveValue, /9100 PRO/, 'la unidad de la ficha llega elegida');
  assert.match(b450, /PCIe 3\.0 ×4, hasta 3938 MB\/s/);
  assert.match(b450, /funciona, pero no llega a sus 14\.800 MB\/s/);
  assert.match(verdict, /is-ok/);
  assert.match(m2sata, /860 EVO M\.2/);
  assert.match(warn, /is-warn/);
  assert.match(hdd, /PCIe 5\.0 ×4 \(opcional, según la placa\)/);
  assert.match(hdd, /necesita una bahía en la caja/);
  assert.equal(api.status, 'ok');
});

test('herramientas: cuánto tarda una copia y qué la limita', async () => {
  const { window, document, errors, close } = await loadPage('pages/storage-tools.html', { lang: 'de', hash: '#copy' });
  const main = () => text(document.querySelector('#storage-cp-result'));
  const first = main();
  type(window, 'storage-cp-size', '100');
  await pick(window, 'storage-cp-from', '870 evo');
  const sata = main();
  type(window, 'storage-cp-read', '1000');
  type(window, 'storage-cp-write', '500');
  const manual = main();
  type(window, 'storage-cp-size', '0');
  const invalid = main();
  document.querySelector('#storage-cp-presets [data-cp-preset]').click();
  const preset = document.getElementById('storage-cp-size').value;
  close();
  assert.deepEqual(errors, []);
  assert.match(first, /9 min 8 s/, 'de un BarraCuda de 3,5″ a un 990 PRO, 115 GB');
  assert.match(sata, /2 min 59 s/, '100 GB a 560 MB/s');
  assert.match(manual, /3 min 20 s/, '100 GB a 500 MB/s');
  assert.doesNotMatch(invalid, /min|\d s/);
  assert.ok(Number(preset) > 0);
});

// ---------- Recomendador ----------
test('recomendador de almacenamiento: solo unidades que encajan, con la capacidad pedida y como mucho 3', async () => {
  const { window, document, errors, close } = await loadPage('pages/storage.html', { lang: 'es' });
  const bad = [];
  let total = 0;
  for (const use of ['games', 'system', 'video', 'archive', 'nas']) {
    for (const slot of ['m5', 'm4', 'm3', 'sata', 'any']) {
      for (const gb of [500, 1000, 2000, 4000, 8000, 16000]) {
        const list = Array.from(window.StorageQuiz.recommend({ use, slot, gb: String(gb) }));
        const label = `${use}/${slot}/${gb}`;
        total += list.length;
        if (list.length > 3) bad.push(`${label}: más de 3`);
        list.forEach(({ drive, reasons }) => {
          if (maxGb(drive) < gb) bad.push(`${label} ${drive.id}: no llega a la capacidad`);
          if (Array.from(reasons).length > 3) bad.push(`${label} ${drive.id}: demasiados motivos`);
          if (use === 'archive' || use === 'nas') {
            if (drive.kind !== 'hdd' || drive.form !== '35') bad.push(`${label} ${drive.id}: no es un disco de 3,5″`);
            if (use === 'nas' && drive.line !== 'nas') bad.push(`${label} ${drive.id}: no es de NAS`);
          } else if (slot === 'sata' ? drive.kind !== 'sata' || drive.form !== '25' : drive.kind !== 'nvme' || drive.form !== '2280') bad.push(`${label} ${drive.id}: no encaja`);
        });
      }
    }
  }
  const first = answers => Array.from(window.StorageQuiz.recommend(answers)).map(r => r.drive)[0];
  const m4 = first({ use: 'games', slot: 'm4', gb: '2000' });
  const m5 = first({ use: 'games', slot: 'm5', gb: '2000' });
  const any = first({ use: 'system', slot: 'any', gb: '500' });
  const none = Array.from(window.StorageQuiz.recommend({ use: 'system', slot: 'm4', gb: '16000' }));
  // Se recorre con el teclado: el foco va a cada pregunta
  document.querySelector('#storage-quiz-box [data-quiz-start]').click();
  const focusQ1 = document.activeElement.textContent;
  document.querySelector('[data-quiz-key="use"][data-quiz-value="games"]').click();
  const focusQ2 = document.activeElement.textContent;
  document.querySelector('[data-quiz-key="slot"][data-quiz-value="m4"]').click();
  document.querySelector('[data-quiz-key="gb"][data-quiz-value="2000"]').click();
  const results = [...document.querySelectorAll('#storage-quiz-recommendations .rec-card')].map(b => b.dataset.openStorage);
  const active = document.querySelector('#storage-quiz-box .quiz-step.active').id;
  // Archivo y NAS van por SATA: no se pregunta por la ranura
  document.querySelector('#storage-quiz-box [data-quiz-reset]').click();
  document.querySelector('#storage-quiz-box [data-quiz-start]')?.click();
  document.querySelector('[data-quiz-key="use"][data-quiz-value="nas"]').click();
  const skipped = document.querySelector('#storage-quiz-box .quiz-step.active').id;
  document.querySelector('[data-quiz-key="gb"][data-quiz-value="8000"]').click();
  const nas = [...document.querySelectorAll('#storage-quiz-recommendations .rec-card')].map(b => b.dataset.openStorage);
  close();
  assert.deepEqual(errors, []);
  assert.deepEqual(bad, []);
  assert.ok(total > 0);
  assert.equal(m4.pcie, 4, 'en una ranura PCIe 4.0, primero un SSD PCIe 4.0');
  assert.equal(m5.pcie, 5);
  assert.equal(any.pcie, 4, 'sin saber la ranura, un PCIe 4.0');
  assert.deepEqual(none, [], 'no hay SSD M.2 de 16 TB en el catálogo');
  assert.match(focusQ1, /Para qué lo quieres/);
  assert.notEqual(focusQ2, focusQ1);
  assert.ok(results.length > 0 && results.length <= 3);
  assert.equal(active, 'storage-quiz-results');
  assert.equal(skipped, 'storage-step-3');
  assert.ok(nas.length > 0 && nas.every(id => find(id).line === 'nas'));
});

// ---------- Aprender ----------
test('aprender almacenamiento: sin WebGL se leen las piezas y se cambian sus capas', async () => {
  const { document, errors, close } = await loadPage('pages/storage-learn.html', { lang: 'en' });
  const section = document.getElementById('learn-section');
  const chips = [...document.querySelectorAll('#part-list [data-part]')].map(b => b.dataset.part);
  const layer = () => document.querySelector('.layer-btn[aria-pressed="true"]').dataset.layer;
  document.querySelector('[data-part="ctrl"]').click();
  const ctrl = { title: document.getElementById('part-title').textContent, layer: layer(), stats: text(document.getElementById('part-stats')) };
  document.querySelector('[data-part="motor"]').click();
  const motorLayer = layer();
  document.querySelector('[data-part="cover"]').click();
  const coverLayer = layer();
  document.querySelector('[data-layer="st-exploded"]').click();
  const manual = layer();
  close();
  assert.deepEqual(errors, []);
  assert.ok(section.classList.contains('no-webgl'));
  assert.deepEqual([...chips].sort(), ['arm', 'board', 'cover', 'ctrl', 'dram', 'head', 'heatsink', 'm2', 'motor', 'nand', 'platter']);
  assert.match(ctrl.title, /[Cc]ontroller/);
  assert.equal(ctrl.layer, 'st-open', 'el controlador está debajo del disipador');
  assert.match(ctrl.stats, /PCIe 4\.0 ×4 · NVMe 2\.0/);
  assert.match(ctrl.stats, /990 PRO/, 'se dice de qué modelo son las cifras de ejemplo');
  assert.equal(motorLayer, 'st-exploded');
  assert.equal(coverLayer, 'st-full');
  assert.equal(manual, 'st-exploded');
});

test('aprender almacenamiento: las cifras de ejemplo son las del catálogo', async () => {
  const { document, close } = await loadPage('pages/storage-learn.html', { lang: 'es' });
  const stats = part => { document.querySelector(`[data-part="${part}"]`).click(); return text(document.getElementById('part-stats')); };
  const result = { ctrl: stats('ctrl'), dram: stats('dram'), board: stats('board'), platter: stats('platter') };
  close();
  const pro = find('samsung-990-pro');
  const red = Array.from(find('wd-red-plus').variants).find(v => v.gb === 12000);
  assert.ok(result.ctrl.includes(`${stData.storageFigure(pro, 'read', 2000)} MB/s`), result.ctrl);
  assert.ok(result.ctrl.includes(`${stData.storageFigure(pro, 'write', 2000)} MB/s`), result.ctrl);
  assert.ok(result.dram.includes(`${stData.storageFigure(pro, 'cache', 2000) / 1024} GB`), result.dram);
  assert.ok(result.board.includes(`${red.rate} MB/s`) && result.board.includes(`${red.cache} MB`), result.board);
  assert.ok(result.platter.includes(red.rec), result.platter);
});

// ---------- XP ----------
const SAVED_PROGRESS = {
  v: 1, xp: 480, viewed: ['RTX 5090'], pages: ['gaming', 'compare'], compares: ['RTX 4090|RTX 5090'], layers: ['full'], tools: ['psu'],
  langs: ['es'], themes: ['dark'], once: { 'quiz:2026-11-01': 1, 'cpuview:Ryzen 5 7600': 1, 'mbview:B650': 1, 'ramview:CMK32GX5M2B6000C30': 1 }, achievements: ['first_view'], favPeak: 1, maxCompare: 2, quizCount: 1, shares: 0,
  streak: { count: 2, best: 5, last: '2026-11-28' }, games: { played: 3, best: { daily: 4 }, perfect: 0, dailyCount: 1, dailyDone: '' }
};

test('XP del almacenamiento: secciones, fichas, comparaciones, capas, herramientas y recomendador, sin tocar lo demás', async () => {
  const storage = { 'siliconhub-progress': JSON.stringify(SAVED_PROGRESS) };
  const results = {};
  const today = window => window.GPUProgress.today();
  const keep = page => { storage['siliconhub-progress'] = page.window.localStorage.getItem('siliconhub-progress'); page.close(); };

  const catalog = await loadPage('pages/storage-nvme.html', { lang: 'es', storage });
  const before = stateOf(catalog.window);
  const card = catalog.document.querySelector('#storage-grid .storage-card');
  card.click();
  const afterView = stateOf(catalog.window);
  catalog.window.closeGpuModal();
  card.click();
  const afterRepeat = stateOf(catalog.window);
  results.page = before.pages.includes('storage-nvme');
  results.view = afterView.xp - before.xp;
  results.repeat = afterRepeat.xp - afterView.xp;
  results.viewedGpu = afterRepeat.viewed;
  results.kept = { xp: before.xp >= 480, cpu: !!before.once['cpuview:Ryzen 5 7600'], mb: !!before.once['mbview:B650'], ram: !!before.once['ramview:CMK32GX5M2B6000C30'], streak: before.streak.best };
  keep(catalog);

  const learn = await loadPage('pages/storage-learn.html', { lang: 'es', storage });
  const xp0 = stateOf(learn.window).xp;
  learn.document.querySelector('[data-layer="st-open"]').click();
  const learnState = stateOf(learn.window);
  results.layer = learnState.xp - xp0;
  results.layers = learnState.layers;
  keep(learn);

  const tools = await loadPage('pages/storage-tools.html', { lang: 'es', storage, hash: '#board' });
  await pick(tools.window, 'storage-bd-chipset', 'b650');
  const toolsState = stateOf(tools.window);
  results.tool = !!toolsState.once[`tool:storage-board:${today(tools.window)}`];
  results.tools = toolsState.tools;
  keep(tools);

  const hub = await loadPage('pages/storage.html', { lang: 'es', storage });
  hub.document.querySelector('#storage-quiz-box [data-quiz-start]').click();
  hub.document.querySelector('[data-quiz-key="use"][data-quiz-value="archive"]').click();
  hub.document.querySelector('[data-quiz-key="gb"][data-quiz-value="4000"]').click();
  const hubState = stateOf(hub.window);
  results.quiz = !!hubState.once[`quiz:storage:${today(hub.window)}`];
  results.quizCount = hubState.quizCount;
  keep(hub);

  const compare = await loadPage('pages/storage-compare.html', { lang: 'es', storage, query: '?drives=wd-red-plus,samsung-870-evo', wait: 750 });
  const cmpState = stateOf(compare.window);
  results.compare = !!cmpState.once['storagecmp:samsung-870-evo|wd-red-plus'];
  results.compares = cmpState.compares;
  compare.close();

  assert.deepEqual(results, {
    page: true, view: 5, repeat: 0, viewedGpu: ['RTX 5090'], kept: { xp: true, cpu: true, mb: true, ram: true, streak: 5 },
    layer: 20, layers: ['full'],
    tool: true, tools: ['psu'],
    quiz: true, quizCount: 1,
    compare: true, compares: ['RTX 4090|RTX 5090']
  });
});
