// Offline support for Beam.
// The page itself is fetched fresh whenever there is a connection, so an update shows up on the
// very next launch; the saved copy is used only offline or when the network is very slow.
// Icons and fonts are answered from the cache at once and refreshed behind it.
// Bump VERSION when files are added or removed.
const VERSION = 'stp-13';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './icon-maskable-512.png', './apple-touch-icon.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin;
  if (!own && !FONT_HOSTS.includes(url.hostname)) return;
  const page = own && (req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname));
  e.respondWith(caches.open(VERSION).then(async cache => {
    const key = page ? './index.html' : req;
    const hit = await cache.match(key);
    // The app's own files skip the browser's short-term cache, so a new version is never missed.
    const fresh = (own ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req)).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(key, res.clone());
      return res;
    });
    if (page) {
      // Network first for the page: wait up to 4 seconds for the new copy, else use the saved one.
      const slow = new Promise(r => setTimeout(() => r(null), 4000));
      const res = await Promise.race([fresh.catch(() => null), slow]);
      return res || hit || fresh;
    }
    // Everything else: saved copy at once, refreshed behind it.
    fresh.catch(() => {});
    return hit || fresh.catch(() => hit);
  }));
});
