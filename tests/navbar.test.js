// Barra de navegación al cargar a media página: al recargar, el navegador restaura el scroll sin que
// la página reciba siempre un evento 'scroll' (Chrome) y, al volver atrás desde la caché (bfcache),
// la página no se vuelve a ejecutar. La barra tiene que salir opaca («scrolled») igualmente.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage } = require('./helpers/env');

// Carga la página con la ventana ya desplazada (como tras restaurar el scroll) y cuenta los eventos
// 'scroll' que recibe: ninguno, el entorno de pruebas no los lanza solo
async function loadScrolled(page, initialY) {
  const scroll = { y: initialY, events: 0 };
  const env = await loadPage(page, {
    lang: 'es',
    beforeScripts: window => {
      ['scrollY', 'pageYOffset'].forEach(p => Object.defineProperty(window, p, { configurable: true, get: () => scroll.y }));
      window.addEventListener('scroll', () => { scroll.events++; }, true);
    }
  });
  return { ...env, scroll, navbar: env.document.getElementById('navbar') };
}

test('cargada con scrollY > 60, la barra sale con «scrolled» sin ningún evento de scroll', async () => {
  const bad = [];
  for (const page of ['index.html', 'pages/gaming.html', 'pages/gpu.html', 'pages/cpu-desktop.html', 'pages/cpu-compare.html', 'pages/mb-desktop.html', 'pages/mb-tools.html', 'pages/ram-ddr5.html', 'pages/ram-tools.html', 'pages/storage-nvme.html', 'pages/storage-tools.html']) {
    const { navbar, scroll, errors, close } = await loadScrolled(page, 600);
    const result = { scrolled: navbar.classList.contains('scrolled'), events: scroll.events, errors };
    close();
    if (!result.scrolled || result.events || result.errors.length) bad.push(`${page}: ${JSON.stringify(result)}`);
  }
  assert.deepEqual(bad, []);
});

test('cargada arriba, la barra sigue transparente', async () => {
  const { navbar, close } = await loadScrolled('pages/cpu-desktop.html', 0);
  const scrolled = navbar.classList.contains('scrolled');
  close();
  assert.equal(scrolled, false);
});

test('al volver desde la caché (pageshow) la barra se recalcula con la posición de ese momento', async () => {
  const { window, navbar, scroll, close } = await loadScrolled('pages/cpu-desktop.html', 0);
  scroll.y = 800;
  window.dispatchEvent(new window.PageTransitionEvent('pageshow', { persisted: true }));
  const down = navbar.classList.contains('scrolled');
  scroll.y = 0;
  window.dispatchEvent(new window.PageTransitionEvent('pageshow', { persisted: true }));
  const up = navbar.classList.contains('scrolled');
  close();
  assert.deepEqual({ down, up }, { down: true, up: false });
});

test('después de cargar, el scroll sigue actualizando la barra', async () => {
  const { window, navbar, scroll, close } = await loadScrolled('pages/gaming.html', 0);
  scroll.y = 300;
  window.dispatchEvent(new window.Event('scroll'));
  await new Promise(resolve => window.requestAnimationFrame(() => resolve()));
  const after = navbar.classList.contains('scrolled');
  close();
  assert.equal(after, true);
});
