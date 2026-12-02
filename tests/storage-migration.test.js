// Cambio de nombre a SiliconHub: lo guardado con las claves del nombre anterior (gpu-universe-* y
// gpu_lang) pasa a las nuevas (siliconhub-*) al cargar cualquier página, sin perder nada. La migración
// está en el script de pre-pintado de partials/head.html, el primero que se ejecuta.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT, listPages, loadPage, delay } = require('./helpers/env');

const PAGES = listPages();
const NAMES = ['theme', 'accent', 'progress', 'favorites', 'compare', 'recent', 'mygpu', 'welcome', 'drawer-seen', 'lang'];
// Claves creadas después del cambio de nombre: nunca existieron con el nombre anterior y no se migran
const SINCE_RENAME = ['cpu-compare', 'mb-compare', 'ram-compare', 'storage-compare'];
const oldKey = name => (name === 'lang' ? 'gpu_lang' : `gpu-universe-${name}`);
const newKey = name => `siliconhub-${name}`;

// Un usuario con progreso de nivel 4 (480 XP: desbloquea el color ámbar), listas, su GPU, tema claro y alemán
const PROGRESS = {
  v: 1, xp: 480, viewed: ['RTX 5090', 'Radeon RX 7900 XTX'], pages: ['gaming', 'compare'], compares: [],
  games: { played: 3, best: { daily: 4 } }, streak: { count: 2, best: 5, last: '2026-11-28' }, once: [], achievements: []
};
const SAVED = {
  theme: 'light',
  accent: 'amber',
  lang: 'de',
  progress: JSON.stringify(PROGRESS),
  favorites: JSON.stringify(['RTX 5090', 'Arc B580']),
  compare: JSON.stringify(['RTX 5090', 'RTX 4090']),
  recent: JSON.stringify(['Radeon RX 7900 XTX']),
  mygpu: 'RTX 4090',
  welcome: '1',
  'drawer-seen': '1'
};
const OLD_STORAGE = Object.fromEntries(Object.entries(SAVED).map(([name, value]) => [oldKey(name), value]));

// El entorno de pruebas guarda por defecto la marca de bienvenida con la clave nueva: aquí no
const onlyOld = window => window.localStorage.removeItem(newKey('welcome'));
const snapshot = storage => Object.fromEntries(Array.from({ length: storage.length }, (_, i) => storage.key(i)).map(k => [k, storage.getItem(k)]));
const oldKeysLeft = storage => Object.keys(snapshot(storage)).filter(k => /^gpu-universe-|^gpu_lang$/.test(k));

test('con todo guardado con las claves antiguas no se pierde nada, en cualquier página', async () => {
  for (const page of PAGES) {
    const { window, document, errors, close } = await loadPage(page, { storage: OLD_STORAGE, beforeScripts: onlyOld });
    const s = window.localStorage;
    const root = document.documentElement;
    const result = {
      page,
      errors,
      oldKeys: oldKeysLeft(s),
      // Valores sin cambios con la clave nueva (las listas y el progreso se comprueban aparte, porque
      // la página puede añadirles algo al visitarla)
      plain: ['theme', 'accent', 'lang', 'mygpu', 'welcome', 'drawer-seen'].map(n => [n, s.getItem(newKey(n))]),
      // La web los usa: tema, color e idioma antes de pintar, listas, progreso y nivel
      theme: root.getAttribute('data-theme'),
      accent: root.getAttribute('data-accent'),
      lang: root.lang,
      favorites: [...window.GPUStore.get('favorites')],
      compare: [...window.GPUStore.get('compare')],
      recentKept: window.GPUStore.get('recent').includes('Radeon RX 7900 XTX'),
      xpKept: window.GPUProgress.getState().xp >= PROGRESS.xp,
      viewedKept: PROGRESS.viewed.every(n => window.GPUProgress.getState().viewed.includes(n)),
      level: window.GPUProgress.levelFor(window.GPUProgress.getState().xp) >= 4,
      gamesKept: window.GPUProgress.getState().games.played >= 3
    };
    close();
    assert.deepEqual(result, {
      page,
      errors: [],
      oldKeys: [],
      plain: ['theme', 'accent', 'lang', 'mygpu', 'welcome', 'drawer-seen'].map(n => [n, SAVED[n]]),
      theme: 'light',
      accent: 'amber',
      lang: 'de',
      favorites: ['RTX 5090', 'Arc B580'],
      compare: ['RTX 5090', 'RTX 4090'],
      recentKept: true,
      xpKept: true,
      viewedKept: true,
      level: true,
      gamesKept: true
    });
  }
});

test('si ya existe la clave nueva, manda la nueva y la antigua se borra', async () => {
  const storage = {
    'gpu-universe-theme': 'light', 'siliconhub-theme': 'dark',
    gpu_lang: 'fr', 'siliconhub-lang': 'it',
    'gpu-universe-favorites': JSON.stringify(['Arc B580']), 'siliconhub-favorites': JSON.stringify(['RTX 5090'])
  };
  const { window, document, errors, close } = await loadPage('index.html', { storage });
  const result = {
    errors,
    oldKeys: oldKeysLeft(window.localStorage),
    theme: document.documentElement.getAttribute('data-theme'),
    lang: document.documentElement.lang,
    favorites: [...window.GPUStore.get('favorites')]
  };
  close();
  assert.deepEqual(result, { errors: [], oldKeys: [], theme: 'dark', lang: 'it', favorites: ['RTX 5090'] });
});

test('la migración solo actúa una vez: la carga siguiente no cambia nada', async () => {
  const first = await loadPage('pages/tools.html', { storage: OLD_STORAGE, beforeScripts: onlyOld });
  const migrated = snapshot(first.window.localStorage);
  first.close();
  const second = await loadPage('pages/tools.html', { storage: migrated });
  const again = snapshot(second.window.localStorage);
  const errors = second.errors;
  second.close();
  assert.deepEqual(errors, []);
  assert.deepEqual(again, migrated);
});

test('valores hostiles con las claves antiguas se migran y se sanean igual que con las nuevas', async () => {
  const XSS = '<img src=x onerror="window.__xss=1"><svg onload="window.__xss=1"></svg>';
  const storage = {
    'gpu-universe-favorites': JSON.stringify([XSS, 'RTX 5090']),
    'gpu-universe-mygpu': XSS,
    'gpu-universe-progress': JSON.stringify({ v: 1, xp: XSS, viewed: XSS, pages: [XSS] }),
    gpu_lang: XSS,
    'gpu-universe-theme': XSS,
    'gpu-universe-accent': XSS
  };
  for (const page of ['pages/levels.html', 'pages/tools.html']) {
    const { window, document, errors, close } = await loadPage(page, { storage, wait: 150 });
    document.getElementById('level-chip').click(); // abre «Tu espacio» con las listas
    await delay(50);
    const handlers = [...document.querySelectorAll('*')].filter(el => [...el.attributes].some(a => /^on/i.test(a.name))).length;
    const result = {
      page,
      errors,
      oldKeys: oldKeysLeft(window.localStorage),
      handlers,
      xss: window.__xss,
      theme: document.documentElement.getAttribute('data-theme'),
      accent: document.documentElement.getAttribute('data-accent'),
      lang: document.documentElement.lang,
      favorites: [...window.GPUStore.get('favorites')]
    };
    close();
    assert.deepEqual(result, { page, errors: [], oldKeys: [], handlers: 0, xss: undefined, theme: 'dark', accent: null, lang: 'es', favorites: ['RTX 5090'] });
  }
});

test('si no se puede guardar la copia (sin espacio), la clave antigua no se borra y se migra en la carga siguiente', async () => {
  // Primera carga: escribir el progreso con la clave nueva falla, como con el almacenamiento lleno
  const full = window => {
    onlyOld(window);
    const setItem = window.Storage.prototype.setItem;
    window.Storage.prototype.setItem = function (key, value) {
      if (key === newKey('progress')) throw new window.DOMException('Sin espacio', 'QuotaExceededError');
      return setItem.call(this, key, value);
    };
  };
  const first = await loadPage('index.html', { storage: OLD_STORAGE, beforeScripts: full });
  const afterFailure = snapshot(first.window.localStorage);
  const firstErrors = first.errors;
  const theme = first.document.documentElement.getAttribute('data-theme');
  first.close();
  assert.deepEqual(firstErrors, []);
  assert.equal(afterFailure[oldKey('progress')], SAVED.progress, 'la clave antigua del progreso se conserva');
  assert.equal(afterFailure[newKey('progress')], undefined);
  assert.equal(theme, 'light', 'el tema se aplica igual');
  // Segunda carga, ya con espacio: se completa
  const second = await loadPage('index.html', { storage: afterFailure });
  const result = { errors: second.errors, oldKeys: oldKeysLeft(second.window.localStorage), xp: second.window.GPUProgress.getState().xp >= PROGRESS.xp };
  second.close();
  assert.deepEqual(result, { errors: [], oldKeys: [], xp: true });
});

test('la migración es el primer script de cada página y cubre todas las claves que usa la web', () => {
  const used = new Set();
  for (const file of fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(ROOT, 'js', file), 'utf8');
    for (const m of src.matchAll(/'siliconhub-([a-z-]+)'/g)) used.add(m[1]);
  }
  assert.deepEqual([...used].filter(n => !SINCE_RENAME.includes(n)).sort(), [...NAMES].sort(), 'cada clave de la web tiene su migración');
  for (const page of PAGES) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    const first = /<script\b[^>]*>([\s\S]*?)<\/script>/.exec(html);
    assert.ok(first && !/\ssrc=/.test(first[0]), `${page}: el primer script es el de pre-pintado`);
    NAMES.forEach(n => assert.ok(first[1].includes(`'${n}'`), `${page}: migra ${n}`));
    assert.match(first[1], /'gpu_lang'/, `${page}: migra el idioma`);
  }
});
