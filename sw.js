// Service worker de SiliconHub: la web sigue funcionando sin conexión.
// - Páginas, CSS, JS y manifest: primero la red (así siempre se ve lo último publicado) y, si no hay
//   conexión, la copia guardada.
// - Fuentes, imágenes, banderas e iconos: primero la copia guardada (no cambian) y, si no está, la red.
// - Noticias (news.json, del propio sitio): primero la red y, sin conexión, la última copia guardada,
//   marcada con la cabecera X-SiliconHub-Copy: offline para que la página lo diga. Va en una caché
//   aparte que no depende de VERSION, así la última copia sobrevive a las actualizaciones de la web.
// - Otros dominios no pasan por aquí (la web no pide nada fuera).
// Al cambiar la lista PRECACHE o los archivos que se sirven desde la caché, sube VERSION.
const VERSION = 'v13';
const CACHE = `siliconhub-${VERSION}`;
const NEWS_CACHE = 'siliconhub-news';
// Cachés con el nombre anterior del sitio: se borran al activarse (ver activate)
const OLD_PREFIX = 'gpu-universe-';
const OLD_NEWS_CACHE = `${OLD_PREFIX}news`;

const PRECACHE = [
  './',
  'index.html',
  '404.html',
  'pages/gaming.html',
  'pages/workstation.html',
  'pages/server.html',
  'pages/compare.html',
  'pages/history.html',
  'pages/learn.html',
  'pages/tools.html',
  'pages/levels.html',
  'pages/gpu.html',
  'pages/cpu.html',
  'pages/cpu-desktop.html',
  'pages/cpu-workstation.html',
  'pages/cpu-server.html',
  'pages/cpu-compare.html',
  'pages/cpu-history.html',
  'pages/cpu-learn.html',
  'pages/cpu-tools.html',
  'pages/mb.html',
  'pages/mb-desktop.html',
  'pages/mb-workstation.html',
  'pages/mb-compare.html',
  'pages/mb-history.html',
  'pages/mb-learn.html',
  'pages/mb-tools.html',
  'pages/ram.html',
  'pages/ram-ddr5.html',
  'pages/ram-ddr4.html',
  'pages/ram-compare.html',
  'pages/ram-history.html',
  'pages/ram-learn.html',
  'pages/ram-tools.html',
  'pages/storage.html',
  'pages/storage-nvme.html',
  'pages/storage-sata.html',
  'pages/storage-hdd.html',
  'pages/storage-compare.html',
  'pages/storage-history.html',
  'pages/storage-learn.html',
  'pages/storage-tools.html',
  'pages/my-pc.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/i18n.js',
  'js/data.js',
  'js/app.js',
  'js/progress.js',
  'js/features.js',
  'js/gpu.js',
  'js/compare.js',
  'js/tools.js',
  'js/levels.js',
  'js/learn-3d.js',
  'js/data-cpu.js',
  'js/cpu.js',
  'js/data-mb.js',
  'js/mb.js',
  'js/data-ram.js',
  'js/ram.js',
  'js/data-storage.js',
  'js/storage.js',
  'js/data-mypc.js',
  'js/mypc.js',
  'js/mypc-3d.js',
  'vendor/three/three-viewer.min.js',
  'assets/fonts/exo-2-latin.woff2',
  'assets/fonts/exo-2-latin-ext.woff2',
  'assets/fonts/exo-2-cyrillic.woff2',
  'assets/fonts/exo-2-cyrillic-ext.woff2',
  'assets/fonts/ibm-plex-sans-latin.woff2',
  'assets/fonts/ibm-plex-sans-latin-ext.woff2',
  'assets/fonts/ibm-plex-sans-cyrillic.woff2',
  'assets/fonts/ibm-plex-sans-cyrillic-ext.woff2',
  'assets/fonts/jetbrains-mono-latin.woff2',
  'assets/fonts/jetbrains-mono-latin-ext.woff2',
  'assets/fonts/jetbrains-mono-cyrillic.woff2',
  'assets/fonts/jetbrains-mono-cyrillic-ext.woff2',
  'assets/flags/es.svg',
  'assets/flags/us.svg',
  'assets/flags/fr.svg',
  'assets/flags/de.svg',
  'assets/flags/it.svg',
  'assets/flags/ru.svg',
  'assets/icons/icon.svg',
  'assets/icons/icon-192.png'
];

const NETWORK_FIRST = /\.(html|css|js|json|webmanifest)$|\/$/;
const NEWS = /\/news\.json$/;

self.addEventListener('install', event => {
  event.waitUntil(Promise.all([
    caches.open(CACHE).then(cache => cache.addAll(PRECACHE)),
    // La primera copia de las noticias (en la primera visita la página las pide antes de que este
    // service worker la controle). Si falla, se instala igual: las guardará la siguiente vez
    caches.open(NEWS_CACHE).then(cache => cache.add('news.json')).catch(() => {})
  ]).then(() => self.skipWaiting()));
});

// Si la caché nueva de noticias no tiene copia (la instalación no pudo descargarla), se queda con la
// última de la caché del nombre anterior, para no dejar sin noticias a quien esté sin conexión
async function keepOldNews(keys) {
  if (!keys.includes(OLD_NEWS_CACHE)) return;
  const [oldCache, newCache] = await Promise.all([caches.open(OLD_NEWS_CACHE), caches.open(NEWS_CACHE)]);
  if ((await newCache.keys()).length) return;
  const requests = await oldCache.keys();
  await Promise.all(requests.map(async request => newCache.put(request, await oldCache.match(request))));
}

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => keepOldNews(keys).catch(() => {}).then(() => keys))
      .then(keys => Promise.all(keys
        .filter(key => (key.startsWith('siliconhub-') || key.startsWith(OLD_PREFIX)) && key !== CACHE && key !== NEWS_CACHE)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const networkFirst = request.mode === 'navigate' || NETWORK_FIRST.test(url.pathname);
  event.respondWith(networkFirst ? fromNetwork(request, NEWS.test(url.pathname) ? NEWS_CACHE : CACHE) : fromCache(request));
});

async function fromNetwork(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') cache.put(request, response.clone());
    return response;
  } catch (err) {
    // Sin conexión: la copia guardada (sin tener en cuenta ?gpus=... ni #anclas)
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return markCopy(cached);
    if (request.mode === 'navigate') {
      const notFound = await cache.match('404.html');
      if (notFound) return notFound;
    }
    throw err;
  }
}

// La copia guardada lleva una marca para que la página sepa que no viene de la red
function markCopy(response) {
  const headers = new Headers(response.headers);
  headers.set('X-SiliconHub-Copy', 'offline');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function fromCache(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') cache.put(request, response.clone());
  return response;
}
