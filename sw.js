/* Service worker : permet l'utilisation hors connexion (cuisine sans réseau).
   - coquille de l'application : mise en cache, rafraîchie en arrière-plan ;
   - manifest.json du contenu : réseau d'abord (pour voir les mises à jour), cache en secours ;
   - data.enc et images chiffrées : cache d'abord (les URL changent à chaque révision) ;
   - admin.enc n'est jamais mis en cache. Tout ce qui est stocké reste chiffré. */
const VERSION = 'ff-v4';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'assets/css/app.css', 'assets/css/admin.css', 'assets/img/logo-lff.png', 'assets/img/icon-192.png', 'assets/js/lib/art.js', 'assets/js/lib/compose.js',
  'assets/js/main.js', 'assets/js/lib/crypto.js', 'assets/js/lib/bundle.js', 'assets/js/lib/db.js', 'assets/js/lib/text.js', 'assets/js/lib/dom.js',
  'assets/js/lib/icons.js', 'assets/js/lib/color.js', 'assets/js/lib/kv.js', 'assets/js/ui/common.js', 'assets/js/ui/reader.js', 'assets/js/ui/detail.js', 'assets/js/ui/favs.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const put = async (req, res) => { if (res && res.ok) (await caches.open(VERSION)).put(req, res.clone()); return res; };

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const path = url.pathname;
  if (path.endsWith('/admin.enc')) return;                       // jamais en cache
  if (path.endsWith('/manifest.json')) {                          // réseau d'abord
    e.respondWith(fetch(req).then((r) => put(new Request(url.origin + url.pathname), r)).catch(() => caches.match(new Request(url.origin + url.pathname))));
    return;
  }
  if (/\/content\/(data\.enc|img\/)/.test(path)) {                // contenu chiffré : cache d'abord
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => put(req, r))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => {   // coquille : cache + rafraîchissement
    const net = fetch(req).then((r) => put(req, r)).catch(() => hit);
    return hit || net;
  }));
});
