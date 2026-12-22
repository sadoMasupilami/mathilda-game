// Service Worker: macht das Spiel offline spielbar (z. B. im Auto).
// Netzwerk zuerst – online gibt es also immer die neueste Version, der Cache ist nur der Notfall.
// Alle Pfade sind relativ, damit es auch unter /mathilda-game/ (GitHub Pages) funktioniert.
// Bei größeren Änderungen VERSION hochzählen (alte Caches werden dann aufgeräumt).

const VERSION = 'flocke-v1';
const FILES = [
  './',
  'index.html',
  'style.css',
  'manifest.webmanifest',
  'js/main.js',
  'js/game.js',
  'js/player.js',
  'js/world.js',
  'js/levels.js',
  'js/art.js',
  'js/bg.js',
  'js/audio.js',
  'js/input.js',
  'js/util.js',
  'js/speech.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(VERSION)
      // Einzeln laden: fehlt eine Datei, klappt der Rest trotzdem
      .then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'no-cache' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('flocke-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const nav = req.mode === 'navigate';
  e.respondWith(
    // Immer beim Server nachfragen (no-cache), damit ein neues Update sofort ankommt
    fetch(nav ? req.url : req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches
            .open(VERSION)
            .then((c) => c.put(req, copy))
            .catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches
          .match(req, { ignoreSearch: true })
          .then((hit) => hit || (nav ? caches.match('index.html').then((h) => h || caches.match('./')) : undefined))
          .then((hit) => hit || Response.error())
      )
  );
});
