// Un efecto decorativo nunca puede romper la web.
// Caso real (01/10/2026, en producción): con 0 px de ancho (iframe oculto, navegador integrado en una
// app, panel que se abre animado) el fondo de circuitos dibujaba un lienzo de 0 px, el navegador lanzaba
// InvalidStateError en drawImage y app.js se cortaba antes de definir window.tr: features.js fallaba
// en cadena y no había textos dinámicos, catálogo ni funciones hasta recargar.
// jsdom no tiene canvas: tests/helpers/env.js simula el lienzo y su drawImage lanza el mismo error
// que un navegador real cuando el origen mide 0 px.
const test = require('node:test');
const assert = require('node:assert/strict');
const { listPages, loadPage, loadTranslations, loadData, delay } = require('./helpers/env');

const PAGES = listPages();
const DE = loadTranslations().de;

// Lo que otros scripts necesitan de app.js, features.js y progress.js, y una muestra de texto dinámico
function health(window, document) {
  const chip = document.querySelector('.level-chip-label');
  return {
    tr: typeof window.tr,
    escapeHtml: typeof window.escapeHtml,
    formatPrice: typeof window.formatPrice,
    GPUStore: typeof window.GPUStore,
    GPUProgress: typeof window.GPUProgress,
    lang: document.documentElement.lang,
    // El chip de nivel lo pinta features.js con window.tr: si sale en alemán, la cadena entera funciona
    chipTranslated: !!chip && chip.textContent.startsWith(DE.fx.level_short)
  };
}
const HEALTHY = { tr: 'function', escapeHtml: 'function', formatPrice: 'function', GPUStore: 'object', GPUProgress: 'object', lang: 'de', chipTranslated: true };

for (const page of PAGES) {
  test(`${page}: con la ventana a 0 × 0 px carga entera, traducida y sin errores`, async () => {
    const { window, document, errors, close } = await loadPage(page, { lang: 'de', viewport: { width: 0, height: 0 } });
    const result = { ...health(window, document), errors: Array.from(errors) };
    close();
    assert.deepEqual(result, { ...HEALTHY, errors: [] });
  });
}

test('el fondo de circuitos aparece al pasar de 0 px a un tamaño válido y sigue animándose', async () => {
  const { window, document, errors, close } = await loadPage('index.html', { lang: 'es', viewport: { width: 0, height: 0 } });
  const canvas = document.getElementById('particles-canvas');
  const before = canvas.__draws || 0;
  window.__setViewport(1280, 800);
  await delay(350);
  const drawn = canvas.__draws || 0;
  await delay(150);
  const later = canvas.__draws || 0;
  const size = [canvas.width, canvas.height];
  close();
  assert.deepEqual(errors, []);
  assert.equal(before, 0, 'con 0 px no se dibuja nada');
  assert.ok(drawn > 0, 'al agrandar la ventana se dibuja el fondo');
  assert.ok(later > drawn, 'y se anima');
  assert.ok(size[0] > 0 && size[1] > 0);
});

test('el fondo de circuitos conserva las pausas: pestaña oculta y movimiento reducido', async () => {
  // Pestaña oculta: deja de dibujar; visible otra vez: sigue
  let page = await loadPage('index.html', { lang: 'es', viewport: { width: 0, height: 0 } });
  let canvas = page.document.getElementById('particles-canvas');
  page.window.__setViewport(1280, 800);
  await delay(300);
  Object.defineProperty(page.document, 'hidden', { configurable: true, get: () => true });
  page.document.dispatchEvent(new page.window.Event('visibilitychange'));
  await delay(50);
  const hiddenStart = canvas.__draws;
  await delay(150);
  const hiddenEnd = canvas.__draws;
  Object.defineProperty(page.document, 'hidden', { configurable: true, get: () => false });
  page.document.dispatchEvent(new page.window.Event('visibilitychange'));
  await delay(150);
  const visibleAgain = canvas.__draws;
  assert.deepEqual(page.errors, []);
  page.close();
  assert.equal(hiddenEnd, hiddenStart, 'oculta: sin fotogramas');
  assert.ok(visibleAgain > hiddenEnd, 'visible: vuelve a animarse');

  // Movimiento reducido: al agrandar se dibuja un único fotograma fijo
  page = await loadPage('index.html', { lang: 'es', reducedMotion: true, viewport: { width: 0, height: 0 } });
  canvas = page.document.getElementById('particles-canvas');
  page.window.__setViewport(1280, 800);
  await delay(350);
  const still = canvas.__draws || 0;
  await delay(200);
  const stillLater = canvas.__draws || 0;
  assert.deepEqual(page.errors, []);
  page.close();
  assert.ok(still > 0, 'hay un fotograma fijo');
  assert.equal(stillLater, still, 'y no se anima');
});

test('si un efecto decorativo falla, se desactiva solo ese efecto y el error queda en la consola', async () => {
  // El lienzo del fondo falla siempre al dibujar (no por tamaño: cualquier error inesperado)
  const beforeScripts = window => {
    const original = window.HTMLCanvasElement.prototype.getContext;
    window.HTMLCanvasElement.prototype.getContext = function (type) {
      const ctx = original.call(this, type);
      if (this.id !== 'particles-canvas' || !ctx) return ctx;
      return new Proxy(ctx, { get: (obj, prop) => (prop === 'drawImage' ? () => { throw new Error('fallo simulado del lienzo'); } : obj[prop]) });
    };
  };
  // El fondo de circuitos solo está en la portada, Niveles y la 404 (desde la Fase 3b, las páginas de GPU
  // tampoco lo llevan, como las de CPU, placas y RAM)
  for (const page of ['index.html', 'pages/levels.html']) {
    const { window, document, errors, close } = await loadPage(page, { lang: 'de', beforeScripts });
    const result = health(window, document);
    const content = page === 'index.html' ? document.querySelectorAll('.comp-card').length : document.querySelectorAll('#main h1').length;
    const logged = Array.from(errors);
    close();
    assert.deepEqual(result, HEALTHY, page);
    assert.equal(logged.length, 1, `${page}: un único error registrado\n${logged.join('\n')}`);
    assert.match(logged[0], /fallo simulado del lienzo/);
    assert.ok(content > 0, `${page}: el contenido se pinta`);
  }
});

// Las cifras del resumen de GPU (pages/gpu.html) son fijas desde la Fase 3b, como las de CPU, placas y RAM:
// salen con su valor final desde el primer pintado (antes subían desde 0 y «2026» se veía como «1199»)
test('resumen de GPU: las cifras salen con su valor final y no se animan', async () => {
  const { DATA_META, DESKTOP_GPUS } = loadData();
  const { document, errors, close } = await loadPage('pages/gpu.html', { lang: 'es' });
  const read = () => Object.fromEntries([...document.querySelectorAll('[data-gpu-stat]')].map(el => [el.dataset.gpuStat, el.textContent]));
  const first = read();
  await delay(300);
  const later = read();
  close();
  assert.deepEqual(errors, []);
  assert.deepEqual(later, first, 'no cambian con el tiempo');
  assert.ok(Number(first.models) > DESKTOP_GPUS.length, JSON.stringify(first));
  assert.match(first.vram, /^\d+ GB$/);
  assert.ok(Number(first.archs) > 10);
  assert.match(first.reviewed, new RegExp(String(DATA_META.reviewed).slice(0, 4)));
});
