// Fase 3: páginas de memoria RAM (catálogos, ficha, comparador, historia, herramientas, recomendador,
// aprender) y su XP, sin tocar lo guardado de GPU, CPU y placas
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage, loadData, delay } = require('./helpers/env');

const ramData = loadData('data-ram.js');
const KITS = Array.from(ramData.RAM_KITS);
const DDR5 = KITS.filter(k => k.type === 'DDR5');
const OLDER = KITS.filter(k => k.type !== 'DDR5');
const latency = k => (k.cl * 2000) / k.speed;
const press = (window, el, keyName) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: keyName, bubbles: true }));
const stateOf = window => JSON.parse(JSON.stringify(window.GPUProgress.getState()));
const text = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
async function pick(window, inputId, query) {
  const input = window.document.getElementById(inputId);
  input.value = query;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  press(window, input, 'Enter');
  await delay(10);
}

// ---------- Portada y barra ----------
test('RAM: tarjeta activa en la portada y en el selector de componentes de la barra', async () => {
  const { document, errors, close } = await loadPage('index.html', { lang: 'es' });
  const card = document.querySelector('a.comp-card[href="pages/ram.html"]');
  const menu = [...document.querySelectorAll('#comp-menu a.comp-link')].map(a => a.getAttribute('href'));
  close();
  assert.deepEqual(errors, []);
  assert.ok(card, 'la tarjeta de memoria RAM enlaza a su resumen');
  assert.ok(menu.includes('pages/ram.html'));
});

// ---------- Resumen ----------
test('resumen de la RAM: cifras, generaciones de SDRAM a DDR5 y formatos de módulo', async () => {
  const { document, errors, close } = await loadPage('pages/ram.html', { lang: 'en' });
  const stats = Object.fromEntries(['kits', 'brands'].map(id => [id, text(document.querySelector(`[data-ram-stat="${id}"]`))]));
  const stat = id => stats[id];
  const heads = [...document.querySelectorAll('#ram-generations thead th[scope="col"]')].map(text).slice(1);
  const rows = document.querySelectorAll('#ram-generations tbody tr').length;
  const formats = [...document.querySelectorAll('#ram-formats h3')].map(text);
  const dimm = text(document.querySelector('#ram-formats .mb-format'));
  close();
  assert.deepEqual(errors, []);
  assert.equal(stat('kits'), String(KITS.length));
  assert.equal(stat('brands'), '3');
  assert.deepEqual(heads, ['SDR SDRAM', 'DDR', 'DDR2', 'DDR3', 'DDR4', 'DDR5']);
  assert.equal(rows, 7);
  assert.deepEqual(formats, ['DIMM (UDIMM)', 'SO-DIMM', 'CUDIMM', 'CAMM2']);
  assert.match(dimm, /133\.35 mm/, 'el número con el separador decimal del idioma');
});

// ---------- Catálogos y ficha ----------
test('catálogo DDR5: tarjetas, orden por latencia real, filtros desde la URL y búsqueda', async () => {
  const all = await loadPage('pages/ram-ddr5.html', { lang: 'es' });
  const cards = [...all.document.querySelectorAll('#ram-grid .ram-card')].map(c => c.dataset.openRam);
  const count = all.document.getElementById('results-count').textContent;
  const errors = all.errors;
  all.close();
  assert.deepEqual(errors, []);
  assert.equal(cards.length, Math.min(12, DDR5.length));
  assert.match(count, new RegExp(`de ${DDR5.length} kits`));
  const lat = cards.map(p => latency(KITS.find(k => k.part === p)));
  assert.deepEqual(lat, [...lat].sort((a, b) => a - b), 'por defecto, menos latencia real primero');

  const expo = await loadPage('pages/ram-ddr5.html', { lang: 'es', query: '?brand=gskill&profile=expo&capacity=32' });
  const expoParts = [...expo.document.querySelectorAll('#ram-grid .ram-card')].map(c => c.dataset.openRam);
  expo.close();
  assert.ok(expoParts.length > 0);
  assert.ok(expoParts.every(p => { const k = KITS.find(x => x.part === p); return k.brand === 'gskill' && k.expo && k.modules * k.moduleGb === 32; }));

  const forms = await loadPage('pages/ram-ddr5.html', { lang: 'es', query: '?form=cudimm&sort=speed' });
  const cudimm = [...forms.document.querySelectorAll('#ram-grid .ram-card')].map(c => c.dataset.openRam);
  forms.close();
  assert.deepEqual(cudimm.sort(), DDR5.filter(k => k.form === 'cudimm').map(k => k.part).sort());

  const search = await loadPage('pages/ram-ddr5.html', { lang: 'es', query: '?q=6000 cl28' });
  const found = [...search.document.querySelectorAll('#ram-grid .ram-card')].map(c => c.dataset.openRam);
  search.close();
  assert.deepEqual(found, ['F5-6000J2836G16GX2-TZ5NR']);

  // DDR4 incluye la DDR3, con su filtro
  const older = await loadPage('pages/ram-ddr4.html', { lang: 'es', query: '?type=DDR3' });
  const ddr3 = [...older.document.querySelectorAll('#ram-grid .ram-card')].map(c => c.dataset.openRam);
  older.close();
  assert.deepEqual(ddr3.sort(), OLDER.filter(k => k.type === 'DDR3').map(k => k.part).sort());
});

test('ficha de un kit: capacidad, tiempos, latencia real, arranque JEDEC, plataformas, fuentes y acciones', async () => {
  const { document, errors, close } = await loadPage('pages/ram-ddr5.html', { lang: 'es', query: '?kit=CP2K16G60C36U5B' });
  const modal = document.getElementById('gpu-modal');
  const body = text(document.getElementById('modal-body'));
  const result = {
    open: modal.classList.contains('active'),
    title: document.getElementById('modal-title').textContent,
    sources: [...modal.querySelectorAll('.modal-sources a')].map(a => a.href),
    compare: modal.querySelector('.btn-modal-compare').getAttribute('href'),
    tools: modal.querySelector('.btn-modal-secondary').getAttribute('href'),
    similar: modal.querySelectorAll('[data-open-ram]').length
  };
  close();
  assert.deepEqual(errors, []);
  assert.equal(result.open, true);
  assert.equal(result.title, 'Crucial Pro DDR5-6000 CL36 32 GB', 'sin repetir la marca');
  assert.match(body, /36-38-38-80/);
  assert.match(body, /12 ns/);
  assert.match(body, /5600 MT\/s · CL46 · 1,1 V/, 'arranque por defecto (JEDEC) de su ficha');
  assert.match(body, /AM5 · LGA 1851 · LGA 1700/);
  assert.match(body, /16 Gbit/);
  assert.equal(result.sources[0], 'https://www.crucial.com/memory/ddr5/cp2k16g60c36u5b');
  assert.ok(result.sources.every(u => u.startsWith('https://')));
  assert.match(result.compare, /ram-compare\.html\?add=CP2K16G60C36U5B/);
  assert.match(result.tools, /ram-tools\.html\?kit=CP2K16G60C36U5B#speed/);
  assert.ok(result.similar > 0);

  // Un kit SO-DIMM dice para qué es y un kit sin tiempos completos lo dice
  const so = await loadPage('pages/ram-ddr5.html', { lang: 'en', query: '?kit=CMSX32GX5M2A5600C48' });
  const soText = text(so.document.getElementById('modal-body'));
  so.close();
  assert.match(soText, /Laptops and mini PCs/);
  assert.match(soText, /only gives the CAS latency/);
});

// ---------- Comparador ----------
test('comparador de kits: ?kits= comparte, la lista se guarda aparte y se marca el mejor valor', async () => {
  const { window, document, errors, close } = await loadPage('pages/ram-compare.html', { lang: 'es', query: '?kits=CMK32GX5M2B6000C30,F5-6000J2836G16GX2-TZ5NR,CT2K16G56C46U5' });
  const heads = [...document.querySelectorAll('#ram-compare-table thead th')].map(th => th.textContent.trim());
  const verdicts = document.querySelectorAll('#ram-compare-verdict .verdict-card').length;
  const best = document.querySelectorAll('#ram-compare-table td.is-best').length;
  const winner = text(document.querySelector('#ram-compare-verdict .verdict-winner'));
  const stored = JSON.parse(window.localStorage.getItem('siliconhub-ram-compare'));
  const others = ['siliconhub-compare', 'siliconhub-cpu-compare', 'siliconhub-mb-compare'].map(k => window.localStorage.getItem(k));
  close();
  assert.deepEqual(errors, []);
  assert.equal(heads.length, 4);
  assert.ok(verdicts >= 3);
  assert.ok(best > 0);
  assert.equal(winner, 'G.Skill Trident Z5 Neo RGB DDR5-6000 CL28 32 GB', 'menor latencia real: CL28');
  assert.deepEqual(stored, ['CMK32GX5M2B6000C30', 'F5-6000J2836G16GX2-TZ5NR', 'CT2K16G56C46U5']);
  assert.deepEqual(others, [null, null, null], 'las comparaciones de GPU, CPU y placas no se tocan');

  const add = await loadPage('pages/ram-compare.html', { lang: 'es', query: '?add=F4-3200C16D-32GVK', storage: { 'siliconhub-ram-compare': JSON.stringify(['CMK32GX5M2B6000C30']) } });
  const list = JSON.parse(add.window.localStorage.getItem('siliconhub-ram-compare'));
  add.close();
  assert.deepEqual(list, ['CMK32GX5M2B6000C30', 'F4-3200C16D-32GVK']);

  const hostile = await loadPage('pages/ram-compare.html', { lang: 'es', storage: { 'siliconhub-ram-compare': '["<img src=x onerror=alert(1)>", 7, "CT2K16G56C46U5"]' } });
  const cleaned = JSON.parse(hostile.window.localStorage.getItem('siliconhub-ram-compare'));
  const injected = hostile.document.querySelector('img[src="x"]');
  hostile.close();
  assert.deepEqual(cleaned, ['CT2K16G56C46U5']);
  assert.equal(injected, null);
});

// ---------- Historia ----------
test('historia de la RAM: cronología y Salón de la Fama con los datos y traducidos', async () => {
  const { document, close } = await loadPage('pages/ram-history.html', { lang: 'it' });
  const items = document.querySelectorAll('#ram-timeline .timeline-item').length;
  const cards = document.querySelectorAll('#ram-hof-grid .hof-card').length;
  const firstDesc = document.querySelector('#ram-timeline .timeline-item p').textContent;
  close();
  assert.equal(items, ramData.RAM_TIMELINE.length);
  assert.equal(cards, ramData.RAM_HALL_OF_FAME.length);
  assert.equal(firstDesc, ramData.RAM_TIMELINE[0].desc.it);
});

// ---------- Herramientas ----------
test('herramientas: cuánta RAM según los requisitos oficiales de cada uso', async () => {
  const { window, document, errors, close } = await loadPage('pages/ram-tools.html', { lang: 'es' });
  const result = () => text(document.getElementById('ram-need-result'));
  const basic = result();
  document.querySelector('#ram-need-uses [data-use="gaming"]').click();
  const gaming = result();
  document.querySelector('#ram-need-type [data-value="DDR4"]').click();
  const ddr4 = result();
  document.querySelectorAll('#ram-need-uses [aria-pressed="true"]').forEach(b => b.click());
  const empty = result();
  const links = [...document.querySelectorAll('#ram-need-result a')].length;
  close();
  assert.deepEqual(errors, []);
  assert.match(basic, /Un kit de 16 GB DDR5/);
  assert.match(basic, /recomendado: —/, 'sin unidad cuando el dato no existe');
  assert.match(gaming, /Un kit de 32 GB DDR5/);
  assert.match(gaming, /Microsoft Flight Simulator 2024/);
  assert.match(ddr4, /Un kit de 32 GB DDR4/);
  assert.match(empty, /Marca al menos un uso/);
  assert.equal(links, 0);
});

test('herramientas: velocidad oficial con 2 y 4 módulos, comprobación de un kit y kits que encajan', async () => {
  const { window, document, errors, close } = await loadPage('pages/ram-tools.html', { lang: 'es', query: '?kit=F5-6000J3038F16GX2-TZ5NR', hash: '#speed' });
  const visible = !document.getElementById('panel-ram-speed').hidden;
  const kitValue = document.getElementById('ram-sp-kit').value;
  await pick(window, 'ram-sp-cpu', '9800x3d');
  const am5 = text(document.getElementById('ram-sp-result'));
  const verdict = document.querySelector('#ram-sp-result .mb-verdict').className;
  const memHiddenAm5 = document.getElementById('ram-sp-mem-field').hidden;
  await pick(window, 'ram-sp-chipset', 'a620');
  const a620 = text(document.getElementById('ram-sp-result'));
  document.querySelector('#ram-sp-modules [data-value="4"]').click();
  const four = text(document.getElementById('ram-sp-result'));
  await pick(window, 'ram-sp-cpu', '14400');
  const memHiddenLga = document.getElementById('ram-sp-mem-field').hidden;
  const chipsetCleared = document.getElementById('ram-sp-chipset').value;
  document.querySelector('#ram-sp-mem [data-value="DDR4"]').click();
  const lgaDdr4 = text(document.getElementById('ram-sp-result'));
  const api = window.RAMCompat.check('CT2K16G56C46S5', 'Core i5-14400');
  close();
  assert.deepEqual(errors, []);
  assert.equal(visible, true);
  assert.equal(kitValue, 'Trident Z5 Neo RGB DDR5-6000 CL30 32 GB', 'el kit de la ficha llega elegido');
  assert.match(am5, /2 módulos: DDR5-5600/);
  assert.match(am5, /4 módulos: DDR5-3600/);
  assert.match(am5, /Memoria máxima: 256 GB/);
  assert.match(am5, /6000 MT\/s es más que la oficial \(5600 MT\/s\)/);
  assert.match(am5, /Tiene EXPO, el perfil de AMD/);
  assert.match(verdict, /is-ok/);
  assert.equal(memHiddenAm5, true, 'AM5 solo es DDR5');
  assert.match(a620, /A620 permite overclocking de la memoria/);
  assert.match(four, /Con 4 módulos hay dos por canal/);
  assert.match(four, /4 módulos en 4 ranuras/);
  assert.equal(memHiddenLga, false, 'LGA 1700 puede ser DDR4 o DDR5');
  assert.equal(chipsetCleared, '', 'el chipset de otro zócalo se borra');
  assert.match(lgaDdr4, /2 módulos: DDR4-3200/);
  assert.match(lgaDdr4, /4 módulos: —/, 'Intel no publica la velocidad con 4 módulos en Raptor Lake');
  assert.match(lgaDdr4, /No encaja/, 'un kit DDR5 en una placa DDR4');
  assert.match(lgaDdr4, /sin velocidad oficial con 4 módulos/);
  assert.equal(api.status, 'fail', 'SO-DIMM en sobremesa');
});

test('herramientas: latencia real en nanosegundos, con los estándares de JEDEC como atajos', async () => {
  const { window, document, errors, close } = await loadPage('pages/ram-tools.html', { lang: 'de', hash: '#latency' });
  const bars = () => [...document.querySelectorAll('#ram-lat-result .ram-lat-value')].map(text);
  const first = bars();
  const presets = [...document.querySelectorAll('#ram-lat-presets [data-lat-preset]')].map(text);
  document.querySelector('#ram-lat-presets [data-lat-preset]').click();
  const row = document.querySelectorAll('[data-lat-row]')[2];
  const after = { speed: row.querySelector('[data-lat="speed"]').value, cl: row.querySelector('[data-lat="cl"]').value, bars: bars() };
  row.querySelector('[data-lat="cl"]').value = '0';
  row.querySelector('[data-lat="cl"]').dispatchEvent(new window.Event('input', { bubbles: true }));
  const invalid = bars()[2];
  close();
  assert.deepEqual(errors, []);
  assert.deepEqual(first, ['10 ns · 96 GB/s', '10 ns · 51,2 GB/s', '16,43 ns · 89,6 GB/s']);
  assert.equal(presets.length, 3);
  assert.match(presets[0], /DDR3-2133 CL14/);
  assert.deepEqual([after.speed, after.cl], ['2133', '14']);
  assert.match(after.bars[2], /13,13 ns/);
  assert.equal(invalid, 'Ungültige Werte');
});

// ---------- Recomendador ----------
test('recomendador de RAM: solo kits que encajan, con la capacidad del uso, como mucho 3 y con su iluminación', async () => {
  const { window, document, close } = await loadPage('pages/ram.html', { lang: 'es' });
  const cpuData = loadData('data-cpu.js');
  const cpus = Array.from(cpuData.DESKTOP_CPUS).map(c => c.name);
  const bad = [];
  let total = 0;
  for (const cpu of cpus) {
    for (const use of ['gaming', 'basic', 'dev', 'create', 'ai']) {
      for (const rgb of ['yes', 'no', 'any']) {
        const list = Array.from(window.RAMQuiz.recommend({ cpu, use, rgb }));
        total += list.length;
        if (list.length > 3) bad.push(`${cpu}/${use}/${rgb}: más de 3`);
        const need = window.RAMCompat.need([use]);
        list.forEach(({ kit }) => {
          const check = window.RAMCompat.check(kit.part, cpu);
          if (check.status !== 'ok') bad.push(`${cpu} + ${kit.part}: ${check.status}`);
          if (kit.form === 'sodimm') bad.push(`${cpu} + ${kit.part}: SO-DIMM`);
          if (kit.modules * kit.moduleGb < need.target) bad.push(`${cpu} + ${kit.part}: poca capacidad`);
          if (rgb !== 'any' && kit.rgb !== (rgb === 'yes')) bad.push(`${cpu} + ${kit.part}: iluminación`);
        });
      }
    }
  }
  const gaming = Array.from(window.RAMQuiz.recommend({ cpu: 'Ryzen 7 9800X3D', use: 'gaming', rgb: 'any' }));
  const basic = Array.from(window.RAMQuiz.recommend({ cpu: 'Core i5-14400', use: 'basic', rgb: 'any' }));
  // Se recorre con el teclado: el foco va al campo y después a cada pregunta
  document.querySelector('#ram-quiz-box [data-quiz-start]').click();
  const focusInput = document.activeElement.id;
  await pick(window, 'ram-quiz-cpu', '9800x3d');
  const focusQ2 = document.activeElement.textContent;
  document.querySelector('[data-quiz-key="use"][data-quiz-value="gaming"]').click();
  document.querySelector('[data-quiz-key="rgb"][data-quiz-value="any"]').click();
  const results = [...document.querySelectorAll('#ram-quiz-recommendations .rec-card')].map(b => b.dataset.openRam);
  const summary = text(document.querySelector('#ram-quiz-recommendations .mb-quiz-summary'));
  const active = document.querySelector('#ram-quiz-box .quiz-step.active').id;
  close();
  assert.deepEqual(bad, []);
  assert.ok(total > 0);
  assert.ok(gaming.every(r => r.kit.type === 'DDR5' && r.kit.modules * r.kit.moduleGb === 32 && r.kit.expo), '32 GB y EXPO para un Ryzen');
  assert.equal(basic[0].kit.spd.speed, basic[0].kit.speed, 'en uso básico, primero uno que va a su velocidad sin perfiles');
  assert.equal(focusInput, 'ram-quiz-cpu');
  assert.match(focusQ2, /^2\./);
  assert.ok(results.length > 0 && results.length <= 3);
  assert.match(summary, /Capacidad recomendada: 32 GB/);
  assert.equal(active, 'ram-quiz-results');
});

// ---------- Aprender ----------
test('aprender RAM: sin WebGL se leen las piezas y se cambian sus capas', async () => {
  const { document, errors, close } = await loadPage('pages/ram-learn.html', { lang: 'en' });
  const section = document.getElementById('learn-section');
  const chips = [...document.querySelectorAll('#part-list [data-part]')].map(b => b.dataset.part);
  document.querySelector('[data-part="pmic"]').click();
  const title = document.getElementById('part-title').textContent;
  const layer = document.querySelector('.layer-btn[aria-pressed="true"]').dataset.layer;
  const note = document.querySelector('#part-stats .part-note')?.textContent;
  document.querySelector('[data-part="contacts"]').click();
  const layer2 = document.querySelector('.layer-btn[aria-pressed="true"]').dataset.layer;
  document.querySelector('[data-part="pcb"]').click();
  const pcb = text(document.getElementById('part-stats'));
  document.querySelector('[data-layer="ram-full"]').click();
  const layer3 = document.querySelector('.layer-btn[aria-pressed="true"]').dataset.layer;
  close();
  assert.deepEqual(errors, []);
  assert.ok(section.classList.contains('no-webgl'));
  assert.deepEqual(chips, ['pcb', 'chips', 'pmic', 'spd', 'heatsink', 'notch', 'contacts', 'slot']);
  assert.equal(title, 'Voltage regulator (PMIC)');
  assert.equal(layer, 'ram-bare', 'el PMIC está debajo del disipador');
  assert.match(note, /CP2K16G60C36U5B/);
  assert.equal(layer2, 'ram-out', 'los contactos se ven con el módulo fuera de la ranura');
  assert.match(pcb, /133\.35 mm/);
  assert.equal(layer3, 'ram-full');
});

// ---------- XP ----------
const SAVED_PROGRESS = {
  v: 1, xp: 480, viewed: ['RTX 5090'], pages: ['gaming', 'compare'], compares: ['RTX 4090|RTX 5090'], layers: ['full'], tools: ['psu'],
  langs: ['es'], themes: ['dark'], once: { 'quiz:2026-11-01': 1, 'cpuview:Ryzen 5 7600': 1, 'mbview:B650': 1 }, achievements: ['first_view'], favPeak: 1, maxCompare: 2, quizCount: 1, shares: 0,
  streak: { count: 2, best: 5, last: '2026-11-28' }, games: { played: 3, best: { daily: 4 }, perfect: 0, dailyCount: 1, dailyDone: '' }
};

test('XP de la RAM: secciones, fichas, comparaciones, capas, herramientas y recomendador, sin tocar lo de GPU, CPU y placas', async () => {
  const storage = { 'siliconhub-progress': JSON.stringify(SAVED_PROGRESS) };
  const results = {};
  const today = window => window.GPUProgress.today();

  const catalog = await loadPage('pages/ram-ddr5.html', { lang: 'es', storage });
  const before = stateOf(catalog.window);
  const card = catalog.document.querySelector('#ram-grid .ram-card');
  card.click();
  const afterView = stateOf(catalog.window);
  catalog.window.closeGpuModal();
  card.click();
  const afterRepeat = stateOf(catalog.window);
  results.page = before.pages.includes('ram-ddr5');
  results.view = afterView.xp - before.xp;
  results.repeat = afterRepeat.xp - afterView.xp;
  results.viewedGpu = afterRepeat.viewed;
  results.kept = { xp: before.xp >= 480, cpu: !!before.once['cpuview:Ryzen 5 7600'], mb: !!before.once['mbview:B650'], streak: before.streak.best };
  storage['siliconhub-progress'] = catalog.window.localStorage.getItem('siliconhub-progress');
  catalog.close();

  const learn = await loadPage('pages/ram-learn.html', { lang: 'es', storage });
  const xp0 = stateOf(learn.window).xp;
  learn.document.querySelector('[data-layer="ram-out"]').click();
  const learnState = stateOf(learn.window);
  results.layer = learnState.xp - xp0;
  results.layers = learnState.layers;
  storage['siliconhub-progress'] = learn.window.localStorage.getItem('siliconhub-progress');
  learn.close();

  const tools = await loadPage('pages/ram-tools.html', { lang: 'es', storage, hash: '#speed' });
  await pick(tools.window, 'ram-sp-cpu', 'ryzen 5 7600');
  const toolsState = stateOf(tools.window);
  results.tool = !!toolsState.once[`tool:ram-speed:${today(tools.window)}`];
  results.tools = toolsState.tools;
  storage['siliconhub-progress'] = tools.window.localStorage.getItem('siliconhub-progress');
  tools.close();

  const hub = await loadPage('pages/ram.html', { lang: 'es', storage });
  hub.document.querySelector('#ram-quiz-box [data-quiz-start]').click();
  await pick(hub.window, 'ram-quiz-cpu', '7600');
  hub.document.querySelector('[data-quiz-key="use"][data-quiz-value="basic"]').click();
  hub.document.querySelector('[data-quiz-key="rgb"][data-quiz-value="no"]').click();
  const hubState = stateOf(hub.window);
  results.quiz = !!hubState.once[`quiz:ram:${today(hub.window)}`];
  results.quizCount = hubState.quizCount;
  storage['siliconhub-progress'] = hub.window.localStorage.getItem('siliconhub-progress');
  hub.close();

  const compare = await loadPage('pages/ram-compare.html', { lang: 'es', storage, query: '?kits=CT2K16G56C46U5,CP2K16G60C36U5B', wait: 750 });
  const cmpState = stateOf(compare.window);
  results.compare = !!cmpState.once['ramcmp:CP2K16G60C36U5B|CT2K16G56C46U5'];
  results.compares = cmpState.compares;
  compare.close();

  assert.deepEqual(results, {
    page: true, view: 5, repeat: 0, viewedGpu: ['RTX 5090'], kept: { xp: true, cpu: true, mb: true, streak: 5 },
    layer: 20, layers: ['full'],
    tool: true, tools: ['psu'],
    quiz: true, quizCount: 1,
    compare: true, compares: ['RTX 4090|RTX 5090']
  });
});
