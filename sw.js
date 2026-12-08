// Offline support for Shape the Pose.
// The app's own files are kept on the phone so it opens without a connection;
// each launch also fetches fresh copies in the background, so an update shows up the next time.
// Bump VERSION when files are added or removed.
const VERSION = 'stp-2';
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
  // Stale-while-revalidate: answer from the cache at once, refresh the cache behind it.
  e.respondWith(caches.open(VERSION).then(async cache => {
    const key = own && req.mode === 'navigate' ? './index.html' : req;
    const hit = await cache.match(key);
    // The app's own files skip the browser's short-term cache, so a new version is never missed.
    const fresh = (own ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req)).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(key, res.clone());
      return res;
    }).catch(() => hit);
    return hit || fresh;
  }));
});
