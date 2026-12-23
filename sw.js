// Service Worker: macht das Spiel offline spielbar (z. B. im Auto).
// Netzwerk zuerst – online gibt es also immer die neueste Version, der Cache ist nur der Notfall.
// Der Notfall-Cache passt immer zusammen (nie neue Seite mit alten Skripten gemischt):
// – Er ist ein vollständiger „Satz“ aller Dateien (Cache „flocke-set-<Zeit>“). Ein neuer Satz gilt erst,
//   wenn ALLE Dateien darin sind (Merker zuletzt); bis dahin antwortet weiter der alte, ganze Satz.
// – Kommt die Seite aus dem Netz, kommen auch ihre Skripte aus dem Netz. Kommt sie aus dem Cache
//   (offline oder das Netz hängt), dann auch alle Skripte – aus demselben Satz.
// – Nach jedem Start wird im Hintergrund ein frischer Satz geladen: beim nächsten Start ist auch
//   offline die neue Version da.
// Alle Pfade sind relativ, damit es auch unter /mathilda-game/ (GitHub Pages) funktioniert.
// Neue Datei im Spiel? In FILES eintragen (der Test tests/specs/01-static.js prüft das).

const SET = 'flocke-set-';
const MARK = '__flocke-satz-komplett';
// So lange auf das Netz warten, bevor der Cache antwortet
const WAIT_PAGE = 3000; // die Seite selbst
const WAIT_FILE = 2500; // Dateien, solange unklar ist, woher die Seite kam
const WAIT_FILE_NET = 6000; // Dateien einer Seite aus dem Netz (lieber etwas warten als Versionen mischen)
// Kommt gar keine Antwort, die Anfrage nach 30 s aufgeben (sonst blockiert sie die Verbindung)
const GIVE_UP = 30000;
// Musste eine Datei aus dem Cache kommen (Netz hängt), startet die nächste Seite so lange gleich aus dem Cache:
// sonst bekäme sie wieder neue Seite + alte Dateien gemischt
const SLOW_FOR = 30000;
// Frischen Satz erst kurz nach dem Start laden (nicht gleichzeitig mit dem Spiel) und nicht doppelt bei schnellem Neuladen
const REFRESH_AFTER = 4000;
const REFRESH_MIN_AGE = 5000;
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

let slowUntil = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stampOf = (name) => Number(name.slice(SET.length)) || 0;

/** Name des neuesten vollständigen Satzes (oder null). */
async function currentSet() {
  const sets = (await caches.keys()).filter((k) => k.startsWith(SET)).sort((a, b) => stampOf(b) - stampOf(a));
  for (const k of sets) {
    if (await (await caches.open(k)).match(MARK)) return k;
  }
  return null;
}

/** Umgeleitete Antworten neu verpacken (sonst lehnt der Browser sie für die Seite selbst ab). */
async function plain(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

/** Datei ohne Zwischenspeicher im Tab weitergeben: sonst nimmt der Tab beim Neuladen alte Skripte aus seinem
 *  Speicher, ohne hier nachzufragen (GitHub Pages erlaubt 10 Minuten), und mischt sie mit der neuen Seite. */
function noStore(res) {
  if (!res || res.type === 'opaque' || res.type === 'error' || !res.status) return res;
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'no-store');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

/** Alte Sätze (und Caches älterer Versionen) löschen; neuere, noch unfertige Sätze bleiben. */
async function tidy(keep) {
  const keys = await caches.keys();
  const old = keys.filter((k) => k.startsWith('flocke-') && k !== keep && (!k.startsWith(SET) || stampOf(k) < stampOf(keep)));
  await Promise.all(old.map((k) => caches.delete(k)));
}

/** Neuen Satz anlegen: alle Dateien frisch laden. Fehlt eine, bleibt der alte Satz gültig. */
let building = null;
function buildSet() {
  if (building) return building;
  building = (async () => {
    const name = SET + Date.now();
    const c = await caches.open(name);
    try {
      await Promise.all(
        FILES.map(async (f) => {
          const res = await fetch(new Request(f, { cache: 'no-cache' }));
          if (!res.ok) throw new Error(`${f}: ${res.status}`);
          await c.put(f, await plain(res));
        })
      );
      await c.put(MARK, new Response(String(Date.now())));
    } catch (err) {
      await caches.delete(name);
      throw err;
    }
    await tidy(name);
    return name;
  })().finally(() => {
    building = null;
  });
  return building;
}

/** Nach einem Start im Hintergrund auffrischen (nicht, wenn der letzte Satz ganz neu ist). */
async function refresh() {
  await sleep(REFRESH_AFTER);
  const cur = await currentSet();
  if (cur && Date.now() - stampOf(cur) < REFRESH_MIN_AGE) return;
  await buildSet().catch(() => {});
}

self.addEventListener('install', (e) => {
  // Erst wenn ein ganzer Satz da ist, wird diese Version aktiv (sonst bleibt die alte im Einsatz)
  e.waitUntil(buildSet().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    currentSet()
      .then((cur) => cur && tidy(cur))
      .then(() => self.clients.claim())
  );
});

// Woher kam die Seite? 'net' (Netz) oder 'cache' (+ Satz). Pro Fenster; ohne Fenster-Kennung gilt die letzte Seite.
const pages = new Map();
let lastPage = null;
function remember(id, info) {
  info.at = Date.now();
  lastPage = info;
  if (id) pages.set(id, info);
  for (const [k, v] of pages) if (info.at - v.at > 600000) pages.delete(k);
}
function pageOf(e) {
  const p = (e.clientId && pages.get(e.clientId)) || (lastPage && Date.now() - lastPage.at < 30000 ? lastPage : null);
  return p || { mode: '' };
}

/** Datei aus einem Satz (für die Seite selbst notfalls index.html). */
async function fromSet(name, req, nav) {
  if (!name) return undefined;
  const c = await caches.open(name);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit || !nav) return hit;
  return (await c.match('index.html')) || c.match('./');
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const nav = req.mode === 'navigate';
  const page = nav ? null : pageOf(e);

  // Seite kam aus dem Cache: alle ihre Dateien aus demselben Satz (fehlt etwas, doch das Netz)
  if (page && page.mode === 'cache') {
    e.respondWith(fromSet(page.set, req, false).then((hit) => noStore(hit) || fetch(req).then(noStore)));
    return;
  }

  let answered = false;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const giveUp = ctl ? setTimeout(() => ctl.abort(), GIVE_UP) : 0;
  // Immer beim Server nachfragen (no-cache), damit ein neues Update sofort ankommt
  const net = fetch(nav ? req.url : req, { cache: 'no-cache', signal: ctl ? ctl.signal : undefined }).then((res) => {
    answered = true;
    clearTimeout(giveUp);
    return res;
  });
  // Wer zuerst antwortet (Netz oder Cache), bestimmt, woher diese Seite (bzw. ihre restlichen Dateien) kommt
  let decided = false;
  const decide = (mode, set) => {
    if (decided) return false;
    decided = true;
    if (nav) remember(e.resultingClientId, { mode, set });
    else if (mode === 'cache') Object.assign(page, { mode, set }); // der Rest dieser Seite aus demselben Satz
    return true;
  };
  const cached = () => currentSet().then((name) => fromSet(name, req, nav).then((hit) => ({ hit, name })));
  const fromNet = (res) => {
    decide('net');
    return res;
  };
  // Kein Netz (offline): der Cache
  const offline = () =>
    cached().then(({ hit, name }) => {
      if (hit) decide('cache', name);
      return hit || Response.error();
    });
  let answer;
  if (nav && Date.now() < slowUntil) {
    // Das Netz hing eben noch: die Seite gleich aus einem ganzen Satz starten (nicht wieder Neu und Alt mischen)
    answer = cached().then(({ hit, name }) => (hit && decide('cache', name) ? hit : net.then(fromNet, offline)));
  } else {
    const wait = nav ? WAIT_PAGE : page.mode === 'net' ? WAIT_FILE_NET : WAIT_FILE;
    answer = Promise.race([
      net.then(fromNet, offline),
      // Netz hängt: nach der Wartezeit der Cache (ist nichts im Cache, weiter auf das Netz warten)
      sleep(wait).then(() =>
        answered
          ? net
          : cached().then(({ hit, name }) => {
              if (!hit) return net;
              if (decide('cache', name)) slowUntil = Date.now() + SLOW_FOR;
              return hit;
            })
      ),
    ]);
  }
  answer = answer.catch(() => Response.error());
  e.respondWith(nav ? answer : answer.then(noStore));
  // Nach dem Start einen frischen, vollständigen Satz für das nächste Mal (offline) laden
  if (nav) e.waitUntil(answer.then(() => net).then(refresh, () => {}));
});
