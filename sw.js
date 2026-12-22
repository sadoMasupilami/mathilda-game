// Service Worker: macht das Spiel offline spielbar (z. B. im Auto).
// Netzwerk zuerst – online gibt es also immer die neueste Version, der Cache ist nur der Notfall.
// Hängt das Netz (ein Balken Empfang), antwortet nach kurzer Wartezeit der Cache; die neue Datei
// wird trotzdem im Hintergrund fertig geladen und für das nächste Mal gespeichert.
// Alle Pfade sind relativ, damit es auch unter /mathilda-game/ (GitHub Pages) funktioniert.
// Bei größeren Änderungen VERSION hochzählen (alte Caches werden dann aufgeräumt).

const VERSION = 'flocke-v2';
// So lange auf das Netz warten, bevor der Cache antwortet (Seite etwas länger als einzelne Dateien)
const WAIT_PAGE = 3000;
const WAIT_FILE = 2500;
// Nach einer Zeitüberschreitung gilt das Netz kurz als „hängt“: dann antwortet der Cache sofort,
// damit nicht jede Datei des Spiels einzeln wieder Sekunden wartet.
const SLOW_FOR = 15000;
// Kommt gar keine Antwort, die Anfrage nach 30 s aufgeben (sonst blockiert sie die Verbindung)
const GIVE_UP = 30000;
let slowUntil = 0;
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Passende Datei aus dem Cache (für die Seite selbst notfalls index.html). */
function fromCache(req, nav) {
  return caches
    .match(req, { ignoreSearch: true })
    .then((hit) => hit || (nav ? caches.match('index.html').then((h) => h || caches.match('./')) : undefined));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const nav = req.mode === 'navigate';
  let answered = false;
  let saved = Promise.resolve();
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const giveUp = ctl ? setTimeout(() => ctl.abort(), GIVE_UP) : 0;
  // Immer beim Server nachfragen (no-cache), damit ein neues Update sofort ankommt
  const net = fetch(nav ? req.url : req, { cache: 'no-cache', signal: ctl ? ctl.signal : undefined }).then((res) => {
    answered = true;
    clearTimeout(giveUp);
    if (res && res.ok && res.type === 'basic') {
      const copy = res.clone();
      saved = caches
        .open(VERSION)
        .then((c) => c.put(req, copy))
        .catch(() => {});
    }
    return res;
  });
  // Auch wenn schon der Cache geantwortet hat: die Datei aus dem Netz noch fertig speichern
  e.waitUntil(net.then(() => saved, () => {}));
  const wait = Date.now() < slowUntil ? 0 : nav ? WAIT_PAGE : WAIT_FILE;
  e.respondWith(
    Promise.race([
      // Kein Netz (offline): sofort der Cache
      net.catch(() => fromCache(req, nav).then((hit) => hit || Response.error())),
      // Netz hängt: nach der Wartezeit der Cache (ist nichts im Cache, weiter auf das Netz warten)
      sleep(wait).then(() =>
        answered
          ? net
          : fromCache(req, nav).then((hit) => {
              if (!hit) return net;
              slowUntil = Date.now() + SLOW_FOR;
              return hit;
            })
      ),
    ]).catch(() => Response.error())
  );
});
