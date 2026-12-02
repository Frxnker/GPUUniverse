// Fase 3b: las páginas de GPU tienen el mismo diseño y la misma estructura que las de CPU, placas y RAM
// (cabecera, cifras, filtros, tarjetas, ficha y recomendador), sin cambiar sus URL ni sus datos
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const { ROOT, loadPage, loadData, loadTranslations, delay } = require('./helpers/env');

const data = loadData();
const DE = loadTranslations().de;
const ALL = [...data.DESKTOP_GPUS, ...data.MOBILE_GPUS, ...data.WORKSTATION_GPUS, ...data.SERVER_GPUS];
const PAIRS = [
  ['gpu', 'cpu'], ['gaming', 'cpu-desktop'], ['workstation', 'cpu-workstation'], ['server', 'cpu-server'],
  ['compare', 'cpu-compare'], ['history', 'cpu-history'], ['learn', 'cpu-learn'], ['tools', 'cpu-tools']
];
const staticDoc = page => new JSDOM(fs.readFileSync(path.join(ROOT, 'pages', `${page}.html`), 'utf8')).window.document;
const key = (window, type, value) => window.document.querySelector(`[data-type="${type}"][data-value="${value}"]`);
const press = (window, el, keyName) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: keyName, bubbles: true }));

// Esqueleto de la cabecera de una página: qué piezas tiene y en qué orden, sin textos ni colores. La miga de
// pan se resume como «inicio / resumen del componente / página»
function headerShape(document) {
  const main = document.getElementById('main');
  const first = main.firstElementChild;
  const crumbs = [...main.querySelectorAll('.breadcrumb > a, .breadcrumb > [aria-current]')]
    .map(el => (el.hasAttribute('aria-current') ? 'actual' : /index\.html$/.test(el.getAttribute('href')) ? 'inicio' : 'resumen'));
  const h1 = main.querySelector('h1');
  const stats = main.querySelector('.page-stats');
  return {
    container: `${first.tagName.toLowerCase()}.${[...first.classList].filter(c => c !== 'reveal').sort().join('.')}`,
    accent: !!first.querySelector(':scope > .section-bg-accent'),
    crumbs,
    label: !!main.querySelector('.section-label'),
    h1Parts: h1 ? [...h1.children].map(span => (/gradient-text/.test(span.className) ? 'resaltado' : 'texto')) : null,
    lead: !!main.querySelector('.page-hero-lead, .section-header > p'),
    actions: main.querySelectorAll('.page-hero .hero-actions.cpu-hub-actions > a').length,
    stats: stats ? [...stats.children].map(s => `${s.className}:${s.querySelector('dt') ? 'dt' : ''}${s.querySelector('dd') ? 'dd' : ''}`) : [],
    // Dibujo hecho con CSS a la derecha (chip de CPU, tarjeta gráfica…), sin imágenes
    art: !!main.querySelector('.page-hero .cpu-hero-art[aria-hidden="true"] > div'),
    images: main.querySelectorAll('.page-hero img, .page-hero picture').length,
    h1Count: document.querySelectorAll('h1').length
  };
}

test('las páginas de GPU usan la misma estructura de cabecera que sus equivalentes de CPU', () => {
  for (const [gpu, cpu] of PAIRS) {
    const g = staticDoc(gpu);
    const c = staticDoc(cpu);
    assert.deepEqual(headerShape(g), headerShape(c), `${gpu}.html frente a ${cpu}.html`);
    // La miga de pan enlaza el resumen de su componente
    const hub = g.querySelector('.breadcrumb a[href="gpu.html"]');
    if (gpu !== 'gpu' && gpu !== 'learn') assert.ok(hub, `${gpu}.html: «Tarjetas gráficas» en la miga de pan`);
    // Mismo atributo de página en <body> que data-cpu-page
    assert.equal(g.body.dataset.gpuPage !== undefined, c.body.dataset.cpuPage !== undefined, `${gpu}.html: data-gpu-page`);
  }
  // El visor 3D: mismo marcado, con su modelo en data-model
  assert.equal(staticDoc('learn').getElementById('learn-section').dataset.model, 'gpu');
});

test('no queda nada del diseño antiguo de GPU en las páginas', () => {
  const OLD = /id="hero"|hero-badge|hero-stats|hero-gpu-img|floating-chip|scroll-indicator|server-showcase|server-card|value-filter-btn|gpu-card-3d|particles-canvas|style="(height|padding-top)|data-href=|quiz\.js|gaming\.js/;
  for (const page of ['gpu', 'gaming', 'workstation', 'server', 'compare', 'history', 'learn', 'tools']) {
    const html = fs.readFileSync(path.join(ROOT, 'pages', `${page}.html`), 'utf8');
    assert.doesNotMatch(html, OLD, `${page}.html`);
  }
  // Las categorías del resumen son enlaces que se alcanzan con Tab, como en CPU
  const hub = staticDoc('gpu');
  assert.deepEqual([...hub.querySelectorAll('.categories-grid > *')].map(el => `${el.tagName}:${el.getAttribute('href')}`),
    ['A:gaming.html', 'A:workstation.html', 'A:server.html']);
  // Ningún archivo borrado sigue enlazado (fotos generadas con IA, scripts antiguos)
  for (const file of ['js/gaming.js', 'js/quiz.js', 'assets/gpu_hero-960.jpg', 'assets/gaming_gpu-960.jpg']) {
    assert.equal(fs.existsSync(path.join(ROOT, file)), false, file);
  }
});

// ---------- Resumen ----------
test('resumen de GPU: cifras, tipos de memoria calculados con el catálogo y recomendador', async () => {
  const { window, document, errors, close } = await loadPage('pages/gpu.html', { lang: 'es' });
  const stat = name => document.querySelector(`[data-gpu-stat="${name}"]`).textContent;
  const models = stat('models');
  const rows = [...document.querySelectorAll('#gpu-memory tbody tr')].map(tr => [tr.querySelector('th').textContent, Number(tr.querySelector('td').textContent)]);
  const types = Array.from(window.GPUMemory.types());
  const total = window.getAllGpus().length;
  // Cada modelo de la tabla abre su ficha
  document.querySelector('#gpu-memory [data-open-gpu]').click();
  const modalOpen = document.getElementById('gpu-modal').classList.contains('active');
  close();
  assert.deepEqual(errors, []);
  assert.equal(Number(models.replace(/\D/g, '')), total, 'todas las GPU del catálogo');
  assert.ok(rows.length >= 8, JSON.stringify(rows));
  assert.equal(rows[0][0], 'GDDR5');
  assert.equal(rows[rows.length - 1][0], 'HBM4');
  assert.ok(modalOpen, 'la tabla abre la ficha');

  // Los datos de la tabla salen del catálogo: se comprueban a mano con js/data.js
  const typeOf = g => String(g.vram || '').replace(/^[\d.,]+\s*GB\s*/i, '').trim();
  const bw = g => parseFloat(String(g.bandwidth || '')) || 0;
  for (const row of types) {
    const list = ALL.filter(g => typeOf(g) === row.type);
    assert.equal(row.count, new Set(list.map(g => g.name)).size, `${row.type}: modelos`);
    if (row.fastest) assert.equal(bw(row.fastest), Math.max(...list.map(bw)), `${row.type}: más ancho de banda`);
    if (row.first) assert.equal(row.first.year, Math.min(...list.filter(g => g.year).map(g => g.year)), `${row.type}: primera del catálogo`);
  }
  // La memoria unificada de Apple no es VRAM y no sale en la tabla
  assert.ok(!types.some(t => t.type === 'UMA'));
});

test('recomendador de GPU: mismo recorrido y textos que el de CPU, y siempre con precio verificado', async () => {
  const { window, document, close } = await loadPage('pages/gpu.html', { lang: 'de' });
  const click = sel => document.querySelector(sel).click();
  click('#gpu-quiz-box [data-quiz-start]');
  const step1 = document.querySelector('#gpu-quiz-box .quiz-step.active').id;
  click('[data-quiz-key="use"][data-quiz-value="mobile"]');
  click('[data-quiz-key="budget"][data-quiz-value="low"]');
  const budgetText = document.querySelector('[data-quiz-key="budget"][data-quiz-value="low"] .opt-text').textContent;
  click('[data-quiz-key="perf"][data-quiz-value="1080"]');
  const results = document.querySelectorAll('#gpu-quiz-recommendations .rec-card').length;
  const resetLabel = document.querySelector('#gpu-quiz-box [data-quiz-reset]').textContent.trim();
  const bad = [];
  for (const use of ['gaming', 'work', 'mobile']) {
    for (const budget of ['low', 'mid', 'high']) {
      for (const perf of ['1080', '1440', '4k']) {
        const recs = Array.from(window.GPUQuiz.recommend({ use, budget, perf }));
        if (recs.length > 3) bad.push(`${use}/${budget}/${perf}: más de 3`);
        if (use !== 'mobile') recs.forEach(g => { if (!(window.gpuPrice(g) > 0)) bad.push(`${use}/${budget}/${perf}: ${g.name} sin precio`); });
      }
    }
  }
  close();
  assert.equal(step1, 'gpu-step-1');
  // Los presupuestos van en dólares (antes salían en euros y rublos en otros idiomas)
  assert.equal(budgetText, 'Bis 400 $');
  assert.ok(results >= 1 && results <= 3);
  assert.equal(resetLabel, `↻ ${DE.cpu_quiz.btn_reset}`, 'mismo botón que el de CPU');
  assert.deepEqual(bad, []);
});

// ---------- Catálogos ----------
test('catálogos de workstation y servidor: cabecera con cifras, filtros desde la URL, contador y restablecer', async () => {
  const ws = await loadPage('pages/workstation.html', { lang: 'es', query: '?brand=amd&sort=price&dir=asc' });
  const cards = [...ws.document.querySelectorAll('#workstation-grid .gpu-card')].map(c => c.dataset.openGpu);
  const brands = new Set(cards.map(n => data.WORKSTATION_GPUS.find(g => g.name === n).brand));
  const prices = cards.map(n => data.WORKSTATION_GPUS.find(g => g.name === n).msrp);
  const count = ws.document.getElementById('results-count').textContent;
  const resetHidden = ws.document.getElementById('btn-reset').hidden;
  const badge = ws.document.getElementById('filters-badge').textContent;
  const stats = ['count', 'years', 'brands', 'top'].map(id => ws.document.getElementById(`gpu-stat-${id}`).textContent);
  ws.document.getElementById('btn-reset').click();
  const afterReset = ws.document.querySelectorAll('#workstation-grid .gpu-card').length;
  const url = ws.window.location.search;
  // Sin año verificado, una GPU no entra en el filtro de año
  key(ws.window, 'era', '0-2024').click();
  const byYear = [...ws.document.querySelectorAll('#workstation-grid .gpu-card')].map(c => data.WORKSTATION_GPUS.find(g => g.name === c.dataset.openGpu));
  const errors = ws.errors;
  ws.close();
  assert.deepEqual(errors, []);
  assert.deepEqual([...brands], ['amd']);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b), 'ordenado por precio ascendente');
  assert.match(count, new RegExp(`de ${cards.length} GPUs`));
  assert.equal(resetHidden, false);
  assert.equal(badge, '1');
  assert.equal(stats[0], String(data.WORKSTATION_GPUS.length));
  assert.match(stats[1], /^\d{4}–\d{4}$/);
  assert.match(stats[3], /RTX PRO 6000 Blackwell · 96 GB/, 'la de más memoria dedicada (no la unificada de Apple)');
  assert.equal(afterReset, data.WORKSTATION_GPUS.length);
  assert.equal(url, '');
  assert.ok(byYear.length > 0 && byYear.every(g => g.year && g.year <= 2024));

  const sv = await loadPage('pages/server.html', { lang: 'en', query: '?use=hpc' });
  const svCards = [...sv.document.querySelectorAll('#server-grid .gpu-card')].map(c => data.SERVER_GPUS.find(g => g.name === c.dataset.openGpu));
  const ai = svCards.map(g => g.ai);
  const platform = sv.document.querySelector('#server-grid .cpu-card-platform')?.textContent;
  const sortPressed = key(sv.window, 'sort', 'ai').getAttribute('aria-pressed');
  sv.document.querySelector('#server-grid .gpu-card').click();
  const modalTitle = sv.document.getElementById('modal-title').textContent;
  const svErrors = sv.errors;
  sv.close();
  assert.deepEqual(svErrors, []);
  assert.ok(svCards.length > 0 && svCards.every(g => g.workloads.includes('hpc')));
  assert.deepEqual(ai, [...ai].sort((a, b) => b - a), 'por defecto, por cifra de IA');
  assert.equal(sortPressed, 'true');
  assert.match(platform, /HPC/);
  assert.equal(modalTitle, svCards[0].name);
});

test('catálogo de gaming: pestañas, misma tarjeta que la de CPU y la ficha con índice', async () => {
  const { window, document, errors, close } = await loadPage('pages/gaming.html', { lang: 'es', query: '?tab=laptop&brand=apple' });
  const laptopSelected = document.getElementById('tab-laptop').getAttribute('aria-selected');
  const apple = [...document.querySelectorAll('#mobile-grid .gpu-card')].length;
  const tab = document.getElementById('tab-desktop');
  tab.click();
  const card = document.querySelector('#gaming-grid .gpu-card');
  const parts = {
    tag: !!card.querySelector('.gpu-card-badges .cpu-socket-tag'),
    specs: card.querySelectorAll('.gpu-specs .spec-item').length,
    perf: !!card.querySelector('.gpu-perf-bar'),
    fingers: !!card.querySelector('.gpu-card-fingers')
  };
  card.click();
  const modalTag = !!document.querySelector('#gpu-modal .modal-badges .cpu-socket-tag');
  const rank = !!document.querySelector('#gpu-modal .modal-perf-rank');
  const stats = ['desktop', 'laptop', 'years', 'top'].map(id => document.getElementById(`gpu-stat-${id}`).textContent);
  close();
  assert.deepEqual(errors, []);
  assert.equal(laptopSelected, 'true');
  assert.ok(apple > 0, 'Apple solo en portátiles');
  assert.deepEqual(parts, { tag: true, specs: 4, perf: true, fingers: false });
  assert.ok(modalTag && rank);
  assert.equal(stats[3], 'RTX 5090');
  assert.ok(stats.every(s => s !== '—'));
});

// ---------- Comparador, historia y herramientas ----------
test('rey del valor: control segmentado con flechas, como las métricas del comparador', async () => {
  const { window, document, errors, close } = await loadPage('pages/compare.html', { lang: 'es' });
  const group = document.getElementById('value-filters');
  const checked = () => group.querySelector('[aria-checked="true"]').dataset.value;
  const names = () => [...document.querySelectorAll('#value-ranking-list .value-name')].map(b => b.dataset.openGpu);
  const role = group.getAttribute('role');
  const before = [checked(), names().length];
  press(window, group.querySelector('[aria-checked="true"]'), 'ArrowRight');
  const gaming = [checked(), names()];
  press(window, group.querySelector('[aria-checked="true"]'), 'ArrowRight');
  const work = [checked(), names()];
  close();
  assert.deepEqual(errors, []);
  assert.equal(role, 'radiogroup');
  assert.deepEqual(before, ['all', 10]);
  assert.equal(gaming[0], 'gaming');
  assert.ok(gaming[1].every(n => data.DESKTOP_GPUS.some(g => g.name === n)));
  assert.equal(work[0], 'workstation');
  assert.ok(work[1].every(n => data.WORKSTATION_GPUS.some(g => g.name === n)));
});

test('historia, herramientas y aprender de GPU: mismas clases que las de CPU y sin estilos en línea', async () => {
  const history = await loadPage('pages/history.html', { lang: 'ru' });
  const section = history.document.getElementById('history');
  const shape = {
    cls: section.className,
    inline: section.getAttribute('style'),
    labelled: history.document.getElementById(section.getAttribute('aria-labelledby'))?.tagName,
    timeline: history.document.querySelectorAll('#timeline-container .timeline-item').length > 0,
    hof: history.document.querySelectorAll('#hof-grid .hof-card .gpu-art-label').length,
    arch: history.document.querySelectorAll('#arch-map-container .arch-node').length > 0
  };
  const errors = history.errors;
  history.close();
  assert.deepEqual(errors, []);
  assert.deepEqual(shape, { cls: 'cpu-history', inline: null, labelled: 'H1', timeline: true, hof: data.HALL_OF_FAME.length, arch: true });

  const tools = await loadPage('pages/tools.html', { lang: 'es', hash: '#vram' });
  const visible = !tools.document.getElementById('panel-vram').hidden;
  const crumb = tools.document.querySelector('.breadcrumb a[href="gpu.html"]')?.textContent;
  tools.close();
  assert.ok(visible);
  assert.equal(crumb, 'Tarjetas gráficas');
});

test('las cifras y textos nuevos de GPU no dejan restos en español en otros idiomas', async () => {
  for (const [page, lang] of [['gpu', 'it'], ['server', 'fr'], ['workstation', 'ru']]) {
    const { document, errors, close } = await loadPage(`pages/${page}.html`, { lang });
    await delay(50);
    const texts = [...document.querySelectorAll('.page-hero h1, .page-hero-lead, .page-stat dt, .section-header h2')].map(el => el.textContent.trim());
    close();
    assert.deepEqual(errors, []);
    for (const t of texts) assert.doesNotMatch(t, /\b(Tarjetas gráficas|Fabricantes|Memoria gráfica|Años cubiertos|del gaming a la IA)\b/, `${page} (${lang}): ${t}`);
  }
});

// ---------- Fase A: lo que aún se veía distinto de CPU ----------
// Texto tal cual de una tarjeta: [etiqueta, valor] de cada dato
const specsOf = card => [...card.querySelectorAll('.spec-item')].map(i => [i.querySelector('label').textContent.trim(), i.querySelector('span').textContent.trim()]);

test('las cifras de GPU salen con el formato del idioma y la unidad separada, como las de CPU', async () => {
  for (const [lang, decimal] of [['es', ','], ['de', ','], ['en', '.']]) {
    const { window, document, close } = await loadPage('pages/gaming.html', { lang });
    const bad = [];
    ALL.forEach(g => ['vram', 'bandwidth', 'tdp', 'tflops'].forEach(field => {
      const text = window.gpuSpec(g, field);
      if (!g[field]) { if (text !== '') bad.push(`${g.name}.${field}: ${text}`); return; }
      // El número es el mismo que el del dato, con el separador decimal del idioma
      const [int, frac] = text.split(' ')[0].split(decimal);
      if (Number(`${int.replace(/\D/g, '')}.${frac || 0}`) !== parseFloat(g[field])) bad.push(`${g.name}.${field}: ${text} no es ${g[field]}`);
      if (field === 'tdp' && !/\d W$/.test(text)) bad.push(`${g.name}.tdp: ${text}`);
    }));
    const decimals = window.gpuSpec({ bandwidth: '716.8 GB/s' }, 'bandwidth');
    const card = specsOf(document.querySelector('#gaming-grid .gpu-card'));
    close();
    assert.deepEqual(bad, [], lang);
    assert.equal(decimals, `716${decimal}8 GB/s`);
    assert.ok(card.some(([, v]) => /\d W$/.test(v)), `${lang}: consumo con la unidad separada`);
  }
});

test('tarjeta y ficha de GPU como las de CPU: sin iconos en los datos, segmento, mes de lanzamiento y precio al final', async () => {
  const { window, document, close } = await loadPage('pages/gaming.html', { lang: 'es' });
  const card = document.querySelector('#gaming-grid .gpu-card');
  const icons = card.querySelectorAll('.gpu-specs .info-icon, .gpu-card-footer .info-icon').length;
  const indexIcon = card.querySelectorAll('.perf-label .info-icon').length;
  window.openGpuModal('RTX 5090');
  const badges = [...document.querySelectorAll('#modal-body .modal-badges > *')].map(e => e.textContent.trim());
  const subtitle = document.querySelector('#modal-body .modal-subtitle').textContent;
  const last = [...document.querySelectorAll('#modal-body .modal-grid .modal-item')].at(-1).textContent;
  // Un dato pendiente lleva su explicación, como en CPU
  window.openGpuModal('RTX 5090 Laptop');
  const pendingTitle = document.querySelector('#modal-body .modal-grid .spec-pending')?.title;
  const laptopTag = document.querySelector('#modal-body .modal-badges .cpu-socket-tag').textContent;
  close();
  const cpu = await loadPage('pages/cpu-desktop.html', { lang: 'es' });
  cpu.document.querySelector('#cpu-grid .gpu-card').click();
  const cpuLast = [...cpu.document.querySelectorAll('#modal-body .modal-grid .modal-item')].at(-1).querySelector('label').textContent.trim();
  cpu.close();
  assert.equal(icons, 0, 'los datos y el precio de la tarjeta, sin icono de ayuda');
  assert.equal(indexIcon, 1, 'el índice gaming conserva su explicación');
  assert.deepEqual(badges, ['NVIDIA', 'Escritorio', 'Entusiasta']);
  assert.equal(subtitle, 'Blackwell / GB202 · ene 2025');
  assert.ok(last.includes(cpuLast), `el precio va al final, como en CPU (${last})`);
  assert.ok(pendingTitle, 'dato pendiente con explicación');
  assert.equal(laptopTag, 'Portátil');
});

test('comparador de GPU: mes de lanzamiento, cifras con formato y sin celdas vacías', async () => {
  const { document, errors, close } = await loadPage('pages/compare.html', { lang: 'es', query: '?gpus=RTX 5090,H100 SXM5' });
  const rows = [...document.querySelectorAll('#compare-table tbody tr')];
  const cells = rows.flatMap(r => [...r.querySelectorAll('td')].map(td => td.textContent.trim()));
  const first = re => rows.find(r => re.test(r.querySelector('th').textContent.trim())).querySelector('td').textContent;
  const [year, tdp] = [first(/^Año/), first(/TDP/)];
  // Rey del valor: los puntos también con la coma decimal
  const score = document.querySelector('#value-ranking-list .value-score').textContent.trim();
  const stats = document.querySelector('#value-ranking-list .value-stats').textContent;
  close();
  assert.deepEqual(errors, []);
  assert.deepEqual(cells.filter(c => !c), []);
  assert.equal(year, 'ene 2025');
  assert.match(tdp, /^575 W/);
  assert.match(score, /^\d+,\d pts$/);
  assert.match(stats, /^\d+(,\d+)? TFLOPS · /);
});

test('recomendador de GPU: cada resultado dice por qué, como el de CPU', async () => {
  for (const use of ['gaming', 'work', 'mobile']) {
    const { document, close } = await loadPage('pages/gpu.html', { lang: 'es' });
    document.querySelector('#gpu-quiz-box [data-quiz-start]').click();
    [['use', use], ['budget', 'high'], ['perf', '4k']].forEach(([k, v]) => document.querySelector(`[data-quiz-key="${k}"][data-quiz-value="${v}"]`).click());
    const whys = [...document.querySelectorAll('#gpu-quiz-recommendations .rec-card')].map(c => c.querySelectorAll('.rec-arch')[1]?.textContent || '');
    close();
    assert.ok(whys.length > 0, use);
    whys.forEach(w => assert.match(w, use === 'work'
      ? /^De las más potentes de tu presupuesto · [\d.,]+ TFLOPS$/
      : /^De las más potentes de tu presupuesto · (Índice gaming [\d.,]+|[\d.,]+ TFLOPS)$/));
  }
});

test('js/data.js no guarda los campos del diseño antiguo (img y cssClass)', () => {
  assert.ok(!data.HALL_OF_FAME.some(h => 'img' in h));
  assert.ok(!ALL.some(g => 'cssClass' in g));
});
