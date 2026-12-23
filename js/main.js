// Start: verbindet Spiel, Menüs, Speicherstand und Steuerung.
import { Game } from './game.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { LEVELS, PART_NAMES } from './levels.js';
import { drawSnowman, drawPart, flakePath } from './art.js';
import { setBgQuality } from './bg.js';
import { Speech } from './speech.js';

const SAVE_KEY = 'flocke-rollt-los-v1';
const ALL_PARTS = LEVELS.flatMap((l) => l.parts.map((p) => p.id));
const MAX_STARS = LEVELS.length * 3;
const GOLD_TOTAL = LEVELS.length; // eine Goldflocke pro Level

// Schals im Kleiderschrank: stars = nötige Sterne, gold = nötige Goldflocken
const SCARVES = [
  { key: 'red', name: 'Rot' },
  { key: 'blue', name: 'Blau', stars: 3 },
  { key: 'green', name: 'Grün', stars: 6 },
  { key: 'purple', name: 'Lila', stars: 9 },
  { key: 'rainbow', name: 'Regenbogen', stars: MAX_STARS },
  { key: 'gold', name: 'Gold', gold: GOLD_TOTAL },
];

// Speicher, der nie abstürzt (gesperrte Cookies, privater Modus, voller Speicher)
const store = {
  get(k) {
    try {
      return window.localStorage.getItem(k);
    } catch (_) {
      return null;
    }
  },
  set(k, v) {
    try {
      window.localStorage.setItem(k, v);
    } catch (_) {
      /* privater Modus – egal */
    }
  },
};

// Einstellungen (Vertrag 1): stehen im Spielstand, bleiben beim Löschen des Spielstands aber erhalten
function cleanSettings(v) {
  const s = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  return {
    ...s,
    assist: s.assist === true,
    calm: ['auto', 'on', 'off'].includes(s.calm) ? s.calm : 'auto',
    lefty: s.lefty === true,
    autoRead: s.autoRead === true,
  };
}

/** Aus einem alten Spielstand ableiten, was das Kind schon kann (Grube in Level 1, Feuer in Level 2, Goldflocken). */
function learnedFrom(best, gold) {
  const l = {};
  if (best[1]) l.pit = true;
  if (best[2]) l.fire = true;
  if (Object.keys(gold).length) l.gold = true;
  return l;
}

function loadProgress() {
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  let d = {};
  try {
    d = obj(JSON.parse(store.get(SAVE_KEY) || '{}'));
  } catch (_) {
    d = {};
  }
  const look = obj(d.look);
  const best = {};
  for (const [id, b] of Object.entries(obj(d.best))) {
    if (b && typeof b === 'object') best[id] = { ...b, stars: Number(b.stars) || 0, flakes: Number(b.flakes) || 0 };
  }
  return {
    ...d,
    unlocked: Math.min(LEVELS.length, Math.max(1, Math.floor(Number(d.unlocked)) || 1)),
    best,
    gold: obj(d.gold),
    story: !!d.story,
    look: { ...look, scarf: SCARVES.some((s) => s.key === look.scarf) ? look.scarf : 'red' },
    settings: cleanSettings(d.settings),
    // Alter Spielstand (Runde 1) ohne „learned“: was das Kind schon geschafft hat, muss es nicht neu lernen
    learned: d.learned ? obj(d.learned) : learnedFrom(best, obj(d.gold)),
  };
}
const progress = loadProgress();
const saveProgress = () => store.set(SAVE_KEY, JSON.stringify(progress));

const starSum = () => LEVELS.reduce((s, l) => s + (Number(progress.best[l.id]?.stars) || 0), 0);
const goldSum = () => LEVELS.filter((l) => progress.gold[l.id]).length;
const scarfOpen = (sc, stars = starSum(), gold = goldSum()) => stars >= (sc.stars || 0) && gold >= (sc.gold || 0);
const openScarves = () => SCARVES.filter((sc) => scarfOpen(sc)).map((sc) => sc.key);

const $ = (s) => document.querySelector(s);
const body = document.body;

// ---------------------------------------------------------------------------
// Bilder für die Menüs (werden mit denselben Zeichenfunktionen erzeugt)
// ---------------------------------------------------------------------------
function snowmanImage(parts, scale = 1.7, scarf = progress.look.scarf) {
  const w = 220;
  const h = 290;
  const cv = document.createElement('canvas');
  cv.width = w * 2;
  cv.height = h * 2;
  const c = cv.getContext('2d');
  c.scale(2, 2);
  c.fillStyle = 'rgba(70,110,170,0.18)';
  c.beginPath();
  c.ellipse(w / 2, h - 26, 62, 10, 0, 0, Math.PI * 2);
  c.fill();
  c.translate(w / 2 - 6, h - 26 - 24 * scale);
  c.scale(scale, scale);
  drawSnowman(c, { parts: new Set(parts), look: 0.35, t: 0.4, lean: 0, wob: 0, roll: 0.5, scarf });
  return cv.toDataURL('image/png');
}

// Kleine Teile (Augen, Mund, Knöpfe …) in den Menü-Symbolen größer zeichnen, damit man sie erkennt
const ICON_SCALE = { bauch: 1.25, kopf: 1.45, augen: 1.7, mund: 1.5, knoepfe: 1.35, nase: 1.3, armL: 1.25, armR: 1.25 };

const partCache = {};
function partImage(id, scarf = progress.look.scarf) {
  const key = id === 'schal' ? `schal-${scarf}` : id;
  if (!partCache[key]) {
    const cv = document.createElement('canvas');
    cv.width = 112;
    cv.height = 112;
    const c = cv.getContext('2d');
    c.scale(2, 2);
    drawPart(c, id, 28, 28, 1.05 * (ICON_SCALE[id] || 1), scarf);
    partCache[key] = cv.toDataURL('image/png');
  }
  return partCache[key];
}

// Großes Schal-Bild für den Kleiderschrank (füllt das Bild besser aus als partImage)
const scarfCache = {};
function scarfImage(key = progress.look.scarf) {
  if (!scarfCache[key]) {
    const cv = document.createElement('canvas');
    cv.width = 112;
    cv.height = 112;
    const c = cv.getContext('2d');
    c.scale(2, 2);
    drawPart(c, 'schal', 26.5, 24.5, 1.4, key);
    scarfCache[key] = cv.toDataURL('image/png');
  }
  return scarfCache[key];
}

// Goldene Schneeflocke (got=false: nur ein Schatten)
const goldCache = {};
function goldImage(got = true) {
  const key = got ? 'on' : 'off';
  if (!goldCache[key]) {
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 64;
    const c = cv.getContext('2d');
    c.scale(2, 2);
    if (got) {
      const g = c.createRadialGradient(16, 16, 2, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,230,120,0.9)');
      g.addColorStop(1, 'rgba(255,215,80,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 32, 32);
    }
    flakePath(c, 16, 16, 12, Math.PI / 6);
    c.lineCap = 'round';
    if (got) {
      c.strokeStyle = '#e09a00';
      c.lineWidth = 4.2;
      c.stroke();
      c.strokeStyle = '#fff1a0';
      c.lineWidth = 1.7;
      c.stroke();
    } else {
      // noch nicht gefunden: nur ein dunkler, durchsichtiger Schatten
      c.strokeStyle = 'rgba(20,35,70,0.3)';
      c.lineWidth = 3.4;
      c.stroke();
    }
    goldCache[key] = cv.toDataURL('image/png');
  }
  return goldCache[key];
}

const LOCK_SVG =
  '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke-width="2.6" /></svg>';

// Flocke auf dem Level-Start: so, wie er gerade aussieht (alle Teile aus den Levels davor)
const introCache = {};
function introImage(parts, scarf = progress.look.scarf) {
  const key = `${parts.join()}|${scarf}`;
  if (!introCache[key]) {
    const cv = document.createElement('canvas');
    cv.width = 260;
    cv.height = 300;
    const c = cv.getContext('2d');
    c.scale(2, 2);
    c.fillStyle = 'rgba(70,110,170,0.18)';
    c.beginPath();
    c.ellipse(65, 138, 40, 7, 0, 0, Math.PI * 2);
    c.fill();
    const s = parts.includes('kopf') ? 1.2 : 1.6;
    c.translate(62, 138 - 24 * s);
    c.scale(s, s);
    drawSnowman(c, { parts: new Set(parts), look: 0.35, t: 0.4, lean: 0, wob: 0, roll: 0.5, scarf });
    introCache[key] = cv.toDataURL('image/png');
  }
  return introCache[key];
}

// Vorschaubilder der Welten (echte Landschaft) für Levelkarte und Level-Start.
// Werden nach und nach im Hintergrund gezeichnet (nie mitten im Spiel) und dann gemerkt.
// Bildausschnitt je Welt: x = Kamera links, ground = Höhe der Bodenlinie (Eissee: mehr Wasser zeigen)
const THUMBS = [{ x: 380 }, { x: 300 }, { x: 2250, ground: 0.62 }, { x: 540 }, { x: 6300 }]; // Hütte, Lagerfeuer, Eisschollen, Kristalle, Iglu
const thumbCache = {};
const thumbJobs = [];
let thumbBusy = false;
function levelThumb(i, kind) {
  const key = `${kind}${i}`;
  if (thumbCache[key] === undefined) {
    try {
      const th = THUMBS[i] || {};
      const cv =
        kind === 'strip'
          ? game.levelThumb(i, 1200, 220, { x: (th.x ?? 300) - 345, h: 250, ground: th.ground ?? 0.8 })
          : game.levelThumb(i, 384, 216, th);
      thumbCache[key] = cv.toDataURL('image/jpeg', 0.86);
    } catch (err) {
      console.warn('Vorschaubild', err);
      thumbCache[key] = ''; // Ersatz: der Farbverlauf der Welt bleibt stehen
    }
  }
  return thumbCache[key];
}
/** Bild sofort setzen, wenn es schon da ist; sonst bald im Hintergrund zeichnen. */
function setThumb(el, i, kind) {
  const url = thumbCache[`${kind}${i}`];
  if (url !== undefined) {
    el.style.backgroundImage = url ? `url(${url})` : '';
    return;
  }
  el.style.backgroundImage = '';
  thumbJobs.push(() => {
    const u = levelThumb(i, kind);
    if (u && el.isConnected) el.style.backgroundImage = `url(${u})`;
  });
  runThumbJobs();
}
function runThumbJobs(delay = 0) {
  if (thumbBusy) return;
  thumbBusy = true;
  const step = () => {
    // Im Spiel nichts zeichnen (kein Ruckeln) – beim nächsten Menü geht es weiter
    const scr = body.dataset.screen;
    if (!thumbJobs.length || scr === 'game' || scr === 'finale') {
      thumbBusy = false;
      return;
    }
    thumbJobs.shift()();
    setTimeout(step, 40);
  };
  setTimeout(step, delay);
}
/** Alle Vorschaubilder schon auf dem Titelbild vorbereiten (dann ist die Karte sofort fertig). */
function warmThumbs() {
  for (let i = 0; i < LEVELS.length; i++) {
    for (const kind of ['tile', 'strip']) {
      if (thumbCache[`${kind}${i}`] === undefined) thumbJobs.push(() => levelThumb(i, kind));
    }
  }
  runThumbJobs(900);
}

// ---------------------------------------------------------------------------
// Lebendige Bilder auf Titel und Geschichte (eigene kleine Schleife, nur dort aktiv)
// ---------------------------------------------------------------------------
const ALL_SET = new Set(ALL_PARTS);
const STORM_PARTS = ['kopf', 'hut', 'nase', 'schal', 'besen', 'augen', 'armL', 'mund', 'bauch', 'armR', 'knoepfe'];
const calmNow = () => game.calm ?? !!game.motionMQ?.matches;
const env = (x, a, b) => Math.max(0, Math.min(1, x / a, (b - x) / a)); // weich ein- und ausblenden
let titleAct = { kind: '', t: -9, n: 0 };

/** Flocke auf dem Titel: blinzelt, winkt, lüftet den Hut – und jubelt, wenn man ihn antippt. */
function drawTitleFlocke(now) {
  const cv = $('#title-snowman');
  const c = cv?.getContext?.('2d');
  if (!c) return;
  const calm = calmNow();
  const t = calm ? 0.4 : now;
  const cyc = now % 6;
  const since = now - titleAct.t;
  const tap = (kind) => (titleAct.kind === kind ? env(since, 0.12, 1.1) : 0);
  let wave = calm ? 0 : cyc > 1 && cyc < 2.6 ? env(cyc - 1, 0.2, 1.6) : 0;
  let hatLift = calm ? 0 : cyc > 4 && cyc < 4.9 ? Math.sin(((cyc - 4) / 0.9) * Math.PI) : 0;
  const cheer = tap('cheer');
  wave = Math.max(wave * (1 - cheer), tap('wave'));
  hatLift = Math.max(hatLift, tap('hat') > 0 ? Math.sin(Math.min(1, since / 1.1) * Math.PI) : 0);
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.clearRect(0, 0, 240, 240);
  c.fillStyle = 'rgba(70,110,170,0.18)';
  c.beginPath();
  c.ellipse(86, 232, 62, 10, 0, 0, Math.PI * 2);
  c.fill();
  c.translate(86, 190);
  c.scale(1.75, 1.75);
  drawSnowman(c, {
    parts: ALL_SET,
    t,
    scarf: progress.look.scarf,
    look: calm ? 0.35 : 0.35 + 0.25 * Math.sin(now * 0.7),
    lean: calm ? 0 : 0.03 * Math.sin(now * 1.3),
    roll: 0.5,
    speed: calm ? 0 : 120,
    wave,
    hatLift,
    cheer,
    happy: cheer > 0.3 || (titleAct.kind && since < 1.1),
    blink: !calm && now % 3.1 < 0.12,
  });
}

/** Antippen: Flocke reagiert – abwechselnd jubeln, Hut lüften, winken. */
function pokeTitleFlocke() {
  const now = performance.now() / 1000;
  if (now - titleAct.t < 0.5) return; // nicht zu hektisch
  const kinds = ['cheer', 'hat', 'wave'];
  titleAct = { kind: kinds[titleAct.n % 3], t: now, n: titleAct.n + 1 };
  sound.sfx(titleAct.kind === 'cheer' ? 'jump' : 'pop');
  const cv = $('#title-snowman');
  if (!calmNow()) {
    cv.classList.remove('hop');
    void cv.offsetWidth; // Hüpf-Animation neu starten
    cv.classList.add('hop');
  }
}

/** Geschichte: Der Sturm wirbelt Flockes Teile durch die Luft, die einsame Kugel schaut besorgt zu. */
function drawStoryArt(now) {
  const cv = $('#story-art');
  const c = cv?.getContext?.('2d');
  if (!c) return;
  const t = calmNow() ? 0.6 : now;
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.clearRect(0, 0, 300, 200);
  // Schneehügel
  c.fillStyle = '#e6f0fb';
  c.beginPath();
  c.ellipse(150, 204, 170, 30, 0, Math.PI, 0);
  c.fill();
  // Wind-Wirbel
  c.save();
  c.strokeStyle = 'rgba(90,162,230,0.55)';
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.setLineDash([26, 14]);
  c.lineDashOffset = -t * 70;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.ellipse(190, 72, 56 + i * 26, 24 + i * 11, -0.12, Math.PI * (1.05 + i * 0.1), Math.PI * (2.6 + i * 0.1));
    c.stroke();
  }
  c.restore();
  // Die Teile fliegen im Kreis
  STORM_PARTS.forEach((id, i) => {
    const a = (i / STORM_PARTS.length) * Math.PI * 2 + t * 0.9;
    const x = 190 + Math.cos(a) * (86 + 8 * Math.sin(t * 0.7 + i));
    const y = 72 + Math.sin(a) * 48;
    c.save();
    c.translate(x, y);
    c.rotate(t * 2 + i);
    drawPart(c, id, 0, 0, id === 'bauch' || id === 'kopf' ? 0.78 : 1.02 * (ICON_SCALE[id] || 1), progress.look.scarf);
    c.restore();
  });
  // Die einsame unterste Kugel
  c.fillStyle = 'rgba(70,110,170,0.18)';
  c.beginPath();
  c.ellipse(60, 190, 42, 7, 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.translate(60, 154);
  c.scale(1.5, 1.5);
  drawSnowman(c, { parts: new Set(), t, look: 0.5 + Math.sin(t * 1.5) * 0.3, roll: Math.sin(t * 1.5) * 0.2, teeter: 0.6, worry: 0.8 });
  c.restore();
}

let menuAnimOn = false;
function menuAnim() {
  const scr = body.dataset.screen;
  if (scr !== 'title' && scr !== 'story') {
    menuAnimOn = false;
    return;
  }
  try {
    const now = performance.now() / 1000;
    if (scr === 'title') drawTitleFlocke(now);
    else drawStoryArt(now);
  } catch (err) {
    menuAnimOn = false; // lieber ein stilles Bild als ein Fehler in jedem Frame
    console.error(err);
    return;
  }
  requestAnimationFrame(menuAnim);
}
function startMenuAnim() {
  if (menuAnimOn) return;
  menuAnimOn = true;
  menuAnim(); // sofort ein Bild zeigen, dann jeden Frame
}

// ---------------------------------------------------------------------------
// Spiel aufsetzen
// ---------------------------------------------------------------------------
const canvas = $('#game');
const input = new Input($('#touch'));
const sound = new Sound();

const ui = {
  levelComplete(stats) {
    onLevelComplete(stats);
  },
  // Vertrag 2: Das Kind hat etwas gelernt (z. B. 'pit', 'fire') – einmal merken, auch über das Neuladen hinaus
  learned(type) {
    if (!type || progress.learned[type]) return;
    progress.learned[type] = true;
    saveProgress();
  },
  // ui.say(text, kind) und ui.announce(text) kommen weiter unten (Abschnitt „Vorlesen im Spiel“)
};
const game = new Game(canvas, input, sound, ui);
window.__flocke = game; // praktisch zum Testen
// Für Flockes Goldflocken-Rätsel bei Wiederholung: Level schon geschafft? Goldflocke schon gefunden?
ui.levelInfo = (i) => ({ played: !!progress.best[LEVELS[i]?.id], gold: !!progress.gold[LEVELS[i]?.id] });

// Gewählten Schal ans Spiel geben (Objekt behalten, falls das Spiel es schon hat)
function applyLook() {
  if (!game.look) game.look = { scarf: 'red' };
  game.look.scarf = progress.look.scarf;
}
applyLook();
game.learned = progress.learned; // Vertrag 2: das Spiel liest this.learned?.[type]

let currentLevel = 0;

function setTouch(on) {
  if (on && !body.classList.contains('touch')) {
    body.classList.add('touch');
    game.isTouch = true;
  }
}
if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) setTouch(true);
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') setTouch(true);
});

const screens = [...document.querySelectorAll('.screen')];
const MENU_SCREENS = ['title', 'story', 'map', 'wardrobe'];
function show(id) {
  // Weicher Wechsel: die alte Karte schrumpft kurz weg, während die neue erscheint (kein Blinken)
  const old = document.querySelector('.screen.visible');
  if (old && old.id !== id) {
    old.classList.add('leaving');
    old.inert = true;
    setTimeout(() => {
      old.classList.remove('leaving');
      old.inert = false;
    }, 200);
  }
  // Langsame Geräte: keine teure Milchglas-Unschärfe hinter den Karten
  body.classList.toggle('lowq', (game.quality ?? 2) < 2);
  // Ruhige Bilder: ohne eigene Einstellung dem System folgen (die Einstellungen setzen game.calm)
  if (game.calm === undefined) body.classList.toggle('calm', !!game.motionMQ?.matches);
  // Im Spiel liegengebliebene Vorschaubilder im nächsten Menü fertig zeichnen
  if (id && thumbJobs.length) runThumbJobs(300);
  for (const s of screens) {
    s.classList.toggle('visible', s.id === id);
    if (s.id === id) {
      s.classList.remove('leaving');
      s.inert = false;
      s.scrollTop = 0; // jede Seite beginnt oben (nicht da, wo man zuletzt war)
    }
  }
  body.dataset.screen = id ? id.replace('scr-', '') : 'game';
  // Im Pausenmenü ist der Pause-Knopf an derselben Stelle der Weiter-Knopf
  $('#btn-pause').setAttribute('aria-label', id === 'scr-pause' ? 'Weiter' : 'Pause');
  stopCelebration();
  // Musik passend zum Bildschirm (ob sie pausiert, entscheidet allein syncAudioPause)
  if (MENU_SCREENS.includes(body.dataset.screen)) sound.setTheme?.('menu');
  else if (body.dataset.screen === 'intro' || body.dataset.screen === 'game') sound.setTheme?.(LEVELS[currentLevel].theme);
}

// Verzögerte Jubel-Effekte (Sterne, Rekord) – beim Bildschirmwechsel abbrechen
let celebrateTimers = [];
function later(ms, fn) {
  celebrateTimers.push(setTimeout(fn, ms));
}
function stopCelebration() {
  for (const t of celebrateTimers) clearTimeout(t);
  celebrateTimers = [];
}

function updateMuteUI() {
  body.classList.toggle('muted', sound.muted);
  $('#btn-sound').setAttribute('aria-pressed', String(!sound.muted));
  if (sound.muted) Speech.stop(); // Ton aus heißt: auch nichts vorlesen
  renderSettings();
}
updateMuteUI();

// Musik an/aus (getrennt vom Ton-Knopf). Ohne passende Ton-Funktion bleibt der Knopf weg.
function updateMusicUI() {
  const b = $('#btn-music');
  b.hidden = typeof sound.setMusicOn !== 'function';
  b.textContent = `♪ Musik: ${sound.musicOn === false ? 'aus' : 'an'}`;
  b.classList.toggle('off', sound.musicOn === false);
  renderSettings();
}
updateMusicUI();

// Ton freischalten beim ersten Antippen / Tastendruck
const unlock = () => {
  sound.unlock();
  sound.startMusic();
};
window.addEventListener('pointerdown', unlock, { passive: true });
window.addEventListener('keydown', unlock);
// iOS erlaubt Audio oft erst beim Loslassen des Fingers
window.addEventListener('touchend', unlock, { passive: true });
window.addEventListener('pointerup', unlock, { passive: true });

// ---------------------------------------------------------------------------
// Bildschirme
// ---------------------------------------------------------------------------
function showTitle() {
  game.setMenuScene(0);
  show('scr-title');
  startMenuAnim();
  warmThumbs();
}

// Titel: Logo aus einzelnen hüpfenden Buchstaben; Flocke reagiert aufs Antippen
function setupTitle() {
  const h1 = $('#scr-title h1');
  if (h1 && !h1.querySelector('.ch')) {
    const txt = h1.textContent.trim();
    let n = 0;
    h1.setAttribute('aria-label', txt);
    h1.innerHTML = txt
      .split(' ')
      .map((w) => `<span class="w" aria-hidden="true">${[...w].map((ch) => `<span class="ch" style="--i:${n++}">${ch}</span>`).join('')}</span>`)
      .join(' ');
  }
  $('#title-snowman')?.addEventListener('pointerdown', pokeTitleFlocke);
}
setupTitle();

function showStory() {
  show('scr-story');
  startMenuAnim();
}

function showMap() {
  // Kopf: Flocke mit allen bisher gefundenen Teilen + Sterne/Goldflocken gesamt
  const found = LEVELS.filter((l) => progress.best[l.id]).flatMap((l) => l.parts.map((p) => p.id));
  $('#map-snowman').src = snowmanImage(found, 1.6);
  $('#map-stars').innerHTML = `<b class="st" aria-label="Sterne:">★</b> ${starSum()} von ${MAX_STARS}`;
  $('#map-gold').innerHTML = `<img src="${goldImage(true)}" alt="Goldflocken:"> ${goldSum()} von ${GOLD_TOTAL}`;
  $('#wardrobe-ico').src = scarfImage();
  $('#btn-wardrobe .new-dot').hidden = openScarves().length <= (Number(progress.scarvesSeen) || 1);
  // Nächstes Level, das noch nie geschafft wurde: „Hier weiter!“
  const nextIdx = LEVELS.findIndex((l, i) => i < progress.unlocked && !progress.best[l.id]);

  const list = $('#level-list');
  list.innerHTML = '';
  LEVELS.forEach((lvl, i) => {
    const locked = i + 1 > progress.unlocked;
    const best = progress.best[lvl.id];
    const gold = !!progress.gold[lvl.id];
    const btn = document.createElement('button');
    btn.className = `level theme-${lvl.theme}${locked ? ' locked' : ''}${i === nextIdx ? ' next' : ''}`;
    const stars = best ? best.stars : 0;
    btn.setAttribute(
      'aria-label',
      `Level ${lvl.id}: ${lvl.name}${locked ? ', noch gesperrt' : `, ${stars} von 3 Sternen`}` +
        `${gold ? ', Goldflocke gefunden' : ''}${i === nextIdx ? ', hier weiter' : ''}`
    );
    btn.innerHTML = `
      ${i === nextIdx ? '<span class="next-tag">Hier weiter!</span>' : ''}
      <span class="pic theme-${lvl.theme}"><span class="num">${lvl.id}</span>${
      locked ? '' : `<img class="lgold${gold ? '' : ' off'}" src="${goldImage(gold)}" alt="">`
    }</span>
      <div class="name">${lvl.name}</div>
      <div class="icons">${lvl.parts.map((p) => `<img src="${partImage(p.id)}" alt="${PART_NAMES[p.id]}">`).join('')}</div>
      <div class="lstars" aria-hidden="true">${[1, 2, 3].map((n) => `<span class="${n <= stars ? '' : 'off'}">★</span>`).join('')}</div>`;
    btn.addEventListener('click', () => {
      if (locked) {
        sound.sfx('deny');
        return;
      }
      sound.sfx('click');
      showIntro(i);
    });
    list.appendChild(btn);
    setThumb(btn.querySelector('.pic'), i, 'tile');
  });
  game.setMenuScene(Math.min(progress.unlocked, LEVELS.length) - 1);
  show('scr-map');
}

// ---------------------------------------------------------------------------
// Kleiderschrank: Schal-Farben, freigeschaltet durch Sterne und Goldflocken
// ---------------------------------------------------------------------------
function showWardrobe() {
  const stars = starSum();
  const gold = goldSum();
  $('#ward-have').innerHTML =
    `<span><b class="st">★</b> ${stars}</span>` + `<span><img src="${goldImage(true)}" alt="Goldflocken:"> ${gold}</span>`;
  $('#wardrobe-snowman').src = snowmanImage(ALL_PARTS, 1.6);
  const list = $('#scarf-list');
  list.innerHTML = '';
  for (const sc of SCARVES) {
    const open = scarfOpen(sc, stars, gold);
    const btn = document.createElement('button');
    btn.className = `scarf${open ? '' : ' locked'}${progress.look.scarf === sc.key ? ' chosen' : ''}`;
    btn.dataset.scarf = sc.key;
    btn.setAttribute('aria-pressed', String(progress.look.scarf === sc.key)); // Bildschirmleser: welcher Schal gewählt ist
    const need = sc.gold
      ? `<img src="${goldImage(true)}" alt="Goldflocken:">${sc.gold}`
      : `<b class="st" aria-label="Sterne:">★</b>${sc.stars}`;
    btn.setAttribute('aria-label', `Schal ${sc.name}${open ? '' : ' (noch gesperrt)'}`);
    btn.innerHTML = `
      <img class="sc-img" src="${scarfImage(sc.key)}" alt="">
      <span class="sc-name">${sc.name}</span>
      ${open ? '' : `<span class="need">${LOCK_SVG}${need}</span>`}`;
    btn.addEventListener('click', () => {
      if (!open) {
        sound.sfx('deny');
        btn.classList.remove('nope');
        void btn.offsetWidth; // Wackel-Animation neu starten
        btn.classList.add('nope');
        return;
      }
      sound.sfx('pop');
      chooseScarf(sc.key);
    });
    list.appendChild(btn);
  }
  progress.scarvesSeen = openScarves().length;
  saveProgress();
  show('scr-wardrobe');
}

function chooseScarf(key) {
  progress.look.scarf = key;
  saveProgress();
  applyLook();
  for (const b of document.querySelectorAll('#scarf-list .scarf')) {
    b.classList.toggle('chosen', b.dataset.scarf === key);
    b.setAttribute('aria-pressed', String(b.dataset.scarf === key));
  }
  const img = $('#wardrobe-snowman');
  img.src = snowmanImage(ALL_PARTS, 1.6);
  img.classList.remove('hop');
  void img.offsetWidth;
  img.classList.add('hop');
}

// Was Flocke vor jedem Level sagt (seine eigene Stimme, gern mit Witz).
// Ein Feld „say“ im Level (levels.js) hat Vorrang.
const INTRO_SAY = [
  'Wo sind mein Bauch und mein Kopf? Los, wir rollen!',
  'Ohne Nase rieche ich keine Kekse! Ab in den Wald!',
  'Brrr, mir ist kalt am Hals! Wo ist mein Schal?',
  'Ohne Arme kann ich nicht winken. Ab in die Höhle!',
  'Nur noch Hut und Besen! Dann bin ich wieder ganz.',
];

function showIntro(i) {
  currentLevel = i;
  const lvl = LEVELS[i];
  $('#intro-num').textContent = `Level ${lvl.id} von ${LEVELS.length}`;
  $('#intro-name').textContent = lvl.name;
  $('#intro-tip').textContent = lvl.say || INTRO_SAY[i] || lvl.tip;
  // Flocke so, wie er jetzt aussieht: mit allen Teilen aus den Levels davor
  $('#intro-snowman').src = introImage(LEVELS.slice(0, i).flatMap((l) => l.parts.map((p) => p.id)));
  const pic = $('#intro-pic');
  pic.className = `intro-pic theme-${lvl.theme}`;
  setThumb(pic, i, 'strip');
  $('#intro-parts').innerHTML = lvl.parts
    .map((p) => `<div class="part"><img src="${partImage(p.id)}" alt="">${PART_NAMES[p.id]}</div>`)
    .join('');
  game.setMenuScene(i);
  show('scr-intro');
}

function startLevel(i) {
  currentLevel = i;
  show(null);
  game.startLevel(i);
}

function showPause() {
  if (game.pause()) {
    updateMusicUI();
    updateAssistUI();
    show('scr-pause');
  }
}

function resume() {
  show(null);
  game.resume();
}

let completeArm = 800; // so lange sind die Knöpfe auf „Geschafft!“ gesperrt (ms)
function onLevelComplete(stats) {
  const lvl = LEVELS[stats.level];
  const scarvesBefore = openScarves();
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, stats.level + 2));
  const played = !!progress.best[lvl.id];
  const prev = progress.best[lvl.id] || { stars: 0, flakes: 0 };
  progress.best[lvl.id] = { stars: Math.max(prev.stars, stats.stars), flakes: Math.max(prev.flakes, stats.flakes) };
  const newGold = !!stats.gold && !progress.gold[lvl.id];
  if (stats.gold) progress.gold[lvl.id] = true;
  saveProgress();

  // Neuer Rekord (nur wenn das Level schon einmal geschafft wurde) und neuer Schal – auch nach dem letzten Level
  const record = played && (stats.stars > prev.stars || stats.flakes > prev.flakes);
  const newScarf = openScarves().filter((k) => !scarvesBefore.includes(k)).pop();

  if (stats.level === LEVELS.length - 1) {
    showFinale(newScarf, record);
    return;
  }
  // Alle Teile, die Flocke schon hat: aus diesem Lauf und aus allen schon geschafften Levels (auch bei Wiederholung)
  const owned = LEVELS.filter((l) => progress.best[l.id]).flatMap((l) => l.parts.map((p) => p.id));
  const have = new Set([...stats.parts, ...owned]);
  $('#complete-snowman').src = snowmanImage([...have], 1.6);
  $('#complete-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stats.stars ? 'on' : ''}">★</span>`).join('');
  // Bildschirmleser und Vorlesen: Sterne als Satz
  const starsEl = $('#complete-stars');
  starsEl.setAttribute('role', 'img');
  starsEl.setAttribute('aria-label', `${stats.stars} von 3 Sternen`);
  starsEl.dataset.say = `Du hast ${stats.stars} von 3 Sternen.`;
  // Goldflocke: Name, Zähler und (beim Finden) wofür sie gut ist
  const gs = goldSum();
  let goldTxt = `<span>Goldflocke! ${gs} von ${GOLD_TOTAL}</span>`;
  if (newGold) {
    goldTxt =
      gs >= GOLD_TOTAL
        ? `<span>Alle ${GOLD_TOTAL} Goldflocken!</span>`
        : `<span>Goldflocke ${gs} von ${GOLD_TOTAL}!</span> <span>Sammle alle für den Gold-Schal.</span>`;
  }
  $('#complete-flakes').innerHTML =
    `❄ ${stats.flakes} von ${stats.total} Schneeflocken` +
    (stats.gold
      ? `<span class="gold-note${newGold ? ' new' : ''}"><img class="gold-got" src="${goldImage(true)}" alt=""><span class="gtxt">${goldTxt}</span></span>`
      : '');
  $('#complete-flakes').dataset.say = `${stats.flakes} von ${stats.total} Schneeflocken.` + (stats.gold ? ' ' + goldTxt.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '');
  // Die Nachricht erklärt die Regel: die Hälfte der Flocken = 2 Sterne, fast alle = 3 Sterne
  const msgs = {
    1: 'Super! Sammle die Hälfte der Flocken für 2 Sterne.',
    2: 'Toll! Mit fast allen Flocken gibt es 3 Sterne.',
    3: 'Wahnsinn! Alle Sterne!',
  };
  $('#complete-msg').textContent = msgs[stats.stars] || msgs[1];

  // Alle Teile von Flocke: gefundene hell, neue hüpfen hinein
  const fresh = new Set(lvl.parts.map((p) => p.id));
  $('#complete-parts').innerHTML = ALL_PARTS.map(
    (id) =>
      `<img class="${have.has(id) ? (fresh.has(id) ? 'got new' : 'got') : ''}" src="${partImage(id)}" alt="${
        have.has(id) ? PART_NAMES[id] : ''
      }">`
  ).join('');
  const nParts = ALL_PARTS.filter((id) => have.has(id)).length;
  $('#complete-parts-txt').textContent =
    nParts >= ALL_PARTS.length ? 'Flocke ist schon ganz!' : `Flocke hat schon ${nParts} von ${ALL_PARTS.length} Teilen!`;

  const rec = $('#complete-record');
  rec.hidden = !record;
  const starT = (n) => 300 + (n - 1) * 450; // passt zu den CSS-Verzögerungen der Sterne
  const recT = starT(stats.stars) + 450;
  rec.style.animationDelay = `${recT / 1000}s`;
  // Knöpfe erst freigeben, wenn die Sterne (und der Rekord) zu sehen waren
  completeArm = Math.min(2000, Math.max(800, (record ? recT : starT(stats.stars)) + 400));

  // Neuer Schal freigeschaltet?
  const ns = $('#complete-scarf');
  ns.hidden = !newScarf;
  if (newScarf) ns.querySelector('img').src = scarfImage(newScarf);

  setTimeout(() => {
    show('scr-complete');
    sound.duck?.(2.5);
    for (let n = 1; n <= stats.stars; n++) later(starT(n), () => sound.sfx('star', n));
    if (record) later(recT, () => sound.sfx('record'));
  }, 150);
}

// Finale nach dem letzten Level: erst das große Fest im Spiel, dann die Abschlusskarte
function showFinale(newScarf, record) {
  const stars = starSum();
  const gold = goldSum();
  $('#final-snowman').src = snowmanImage(ALL_PARTS, 1.75);
  // Auch hier: neuer Rekord, neuer Schal (und der rote Punkt am Schals-Knopf)
  $('#final-record').hidden = !record;
  const ns = $('#final-scarf');
  ns.hidden = !newScarf;
  if (newScarf) ns.querySelector('img').src = scarfImage(newScarf);
  $('#final-wardrobe .new-dot').hidden = openScarves().length <= (Number(progress.scarvesSeen) || 1);
  $('#final-stars').innerHTML = `<b class="st">★</b> ${stars} von ${MAX_STARS} Sternen`;
  $('#final-gold').innerHTML = `<img src="${goldImage(true)}" alt=""> Goldflocken: ${gold} von ${GOLD_TOTAL}`;
  // Ein klares nächstes Ziel: erst die Goldflocken, dann die Sterne für den Regenbogen-Schal
  const n = MAX_STARS - stars;
  let msg = 'Alles gefunden! Du bist ein echter Schneemann-Meister!';
  if (gold < GOLD_TOTAL) msg = 'Psst! In jedem Level ist eine Goldflocke versteckt. Findest du alle?';
  else if (n > 0) msg = `Noch ${n} ${n === 1 ? 'Stern' : 'Sterne'} bis zum Regenbogen-Schal!`;
  $('#final-flakes').textContent = msg;
  if (typeof game.startFinale === 'function') {
    body.dataset.screen = 'finale'; // Spiel-Knöpfe ausblenden, Ton-Knopf bleibt
    game.startFinale(() => show('scr-final'));
  } else {
    setTimeout(() => show('scr-final'), 150);
  }
}

// ---------------------------------------------------------------------------
// Knöpfe
// ---------------------------------------------------------------------------
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act !== 'fullscreen') sound.sfx('click');
  switch (act) {
    case 'play':
      if (!progress.story) {
        showStory();
      } else {
        showIntro(Math.min(progress.unlocked, LEVELS.length) - 1);
      }
      break;
    case 'story':
      showStory(); // Geschichte noch einmal ansehen
      break;
    case 'story-ok':
      progress.story = true;
      saveProgress();
      // weiter beim letzten offenen Level (auch wer zuerst über „Levels“ gespielt hat)
      showIntro(Math.min(progress.unlocked, LEVELS.length) - 1);
      break;
    case 'map':
      showMap();
      break;
    case 'wardrobe':
      showWardrobe();
      break;
    case 'music':
      sound.unlock();
      sound.setMusicOn?.(sound.musicOn === false);
      updateMusicUI();
      break;
    case 'title':
      showTitle();
      break;
    case 'start':
      if (wantsReading()) Speech.prime?.(); // iOS: Vorlesen im Spiel braucht einmal einen Fingertipp
      startLevel(currentLevel);
      break;
    case 'settings':
      openSettings();
      break;
    case 'settings-done':
      closeSettings();
      break;
    case 'assist':
      toggleSetting('assist');
      break;
    case 'reset-ask':
      askReset(true);
      break;
    case 'reset-no':
      askReset(false);
      break;
    case 'reset-yes':
      // Mit Maus/Finger muss man 2 s gedrückt halten (siehe „Spielstand löschen“ unten); Tastatur: Enter auf dem Knopf
      if (e.detail === 0) resetProgress();
      break;
    case 'resume':
      resume();
      break;
    case 'restart':
      startLevel(currentLevel);
      break;
    case 'again':
      startLevel(currentLevel);
      break;
    case 'next':
      showIntro(Math.min(currentLevel + 1, LEVELS.length - 1));
      break;
    case 'rotate-ok':
      body.classList.add('rotate-ok');
      break;
    case 'fullscreen':
      toggleFullscreen();
      break;
    default:
      break;
  }
});

// Nochmal auf dieselbe Stelle tippen = weiterspielen (nicht aus Versehen den Ton ausschalten)
$('#btn-pause').addEventListener('click', () => {
  sound.sfx('click');
  if (game.state === 'paused') resume();
  else showPause();
});
$('#btn-sound').addEventListener('click', () => {
  sound.unlock();
  sound.setMuted(!sound.muted);
  updateMuteUI();
});

// Enter/Leertaste in Menüs erst kurz nach dem Erscheinen eines Bildschirms annehmen,
// damit Hämmern (z. B. beim Springen ins Iglu) den Geschafft-Bildschirm nicht überspringt.
let keyGuardUntil = 0;

input.onKey = (code, ev) => {
  const scr = body.dataset.screen;
  if (code === 'Escape' && scr === 'settings') {
    // erst die Lösch-Frage schließen, dann zurück (aus der Pause bleibt das Spiel pausiert)
    if (performance.now() >= keyGuardUntil) {
      if (!$('#reset-confirm').hidden) askReset(false);
      else closeSettings();
    }
  } else if (code === 'Escape' || code === 'KeyP') {
    if (game.state === 'play') showPause();
    else if (game.state === 'paused' && scr !== 'settings') resume();
    else if (code === 'Escape' && performance.now() >= keyGuardUntil) {
      // Escape = zurück in den Menüs
      const back = { map: 'title', story: 'title', intro: 'map', wardrobe: 'map', complete: 'map', final: 'title' }[scr];
      if (back) {
        sound.sfx('click');
        if (back === 'title') showTitle();
        else showMap();
      }
    }
  } else if (code === 'KeyM') {
    sound.setMuted(!sound.muted);
    updateMuteUI();
  } else if (ARROWS[code] && ARROW_SCREENS.includes(scr)) {
    // Pfeiltasten in Menüs: Fokus zum nächsten/vorigen Knopf (nicht gleich nach dem Erscheinen eines Bildschirms)
    if (performance.now() >= keyGuardUntil) moveFocus(ARROWS[code]);
  } else if ((code === 'Enter' || code === 'NumpadEnter' || code === 'Space') && body.dataset.screen !== 'game') {
    // Kein zusätzlicher Browser-Klick auf den fokussierten Knopf (sonst doppelte Aktion)
    ev?.preventDefault();
    if (performance.now() < keyGuardUntil) return;
    const f = document.activeElement;
    // Fokus auf einem Knopf der sichtbaren Seite oder oben rechts (Ton, Weiter): genau den drücken
    const focused = f && f.tagName === 'BUTTON' && (f.closest('.screen.visible') || f.closest('#hud')) ? f : null;
    // nur sichtbare Hauptknöpfe (z. B. nicht „Nein, behalten“ einer geschlossenen Frage); Karte: „Hier weiter!“
    const target = focused || defaultButton();
    if (target) target.click();
  }
};

/** Fokus in der sichtbaren Seite einen Knopf weiter (dir = 1) oder zurück (dir = -1), am Ende wieder von vorn. */
const ARROWS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
// Nur in reinen Menüs. Auf Geschichte, Level-Start, Pause, Geschafft und Finale bleiben die Pfeile ohne Wirkung:
// Dort kommt das Kind direkt vom Spielen (Finger auf ← → ↑), und Leertaste/Enter soll der Hauptknopf bleiben
// (sonst wird aus „↑ + Leertaste“ schnell „Level neu starten“).
const ARROW_SCREENS = ['title', 'map', 'wardrobe', 'settings'];
function moveFocus(dir) {
  const scr = document.querySelector('.screen.visible');
  if (!scr) return;
  const list = [...scr.querySelectorAll('button')].filter((b) => shown(b) && !b.disabled && !b.closest('[hidden], [inert]'));
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  const next = i < 0 ? defaultButton() || list[0] : list[(i + dir + list.length) % list.length];
  next?.focus({ preventScroll: false });
}

// Nach einem Maus-/Fingerklick den Fokus vom Knopf nehmen (sonst löst Enter ihn später erneut aus)
document.addEventListener('click', (e) => {
  if (e.detail > 0) e.target.closest?.('button')?.blur();
});

function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement) {
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) {
      Promise.resolve(req.call(el))
        .then(() => screen.orientation?.lock?.('landscape'))
        .catch(() => {});
    }
  } else {
    (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
  }
}
if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) {
  $('#btn-fs').style.display = 'none';
}

// ---------------------------------------------------------------------------
// Pause bei Tab-Wechsel und Hochformat, Musik pausieren
// ---------------------------------------------------------------------------
const portraitMQ = window.matchMedia ? window.matchMedia('(orientation: portrait)') : null;

/** Ist gerade der Hinweis „Dreh dein Gerät quer“ zu sehen (bzw. wäre er im Spiel zu sehen)? */
function rotateBlocked() {
  return !!(portraitMQ && portraitMQ.matches) && body.classList.contains('touch') && !body.classList.contains('rotate-ok');
}

/** Spiel anhalten, wenn das Gerät im Level ins Hochformat gedreht wird. */
function checkRotate() {
  if (game.state === 'play' && rotateBlocked()) {
    input.clear();
    showPause();
  }
}

// Musik läuft nur, wenn wirklich gespielt wird bzw. ein Menü offen ist.
// Einzige Stelle, die die Musik-Pause setzt (Pause – auch mit offenen Einstellungen –, verstecktes Tab, Drehen-Hinweis).
let audioPaused = false;
function syncAudioPause() {
  const scr = body.dataset.screen;
  const p = document.hidden || game.state === 'paused' || (rotateBlocked() && (scr === 'game' || scr === 'pause'));
  if (p === audioPaused) return;
  audioPaused = p;
  if (sound.setPaused) sound.setPaused(p);
  else if (sound.ctx && document.hidden) sound.ctx.suspend?.().catch?.(() => {});
  else if (sound.ctx && !p && sound.ctx.state !== 'running') sound.ctx.resume?.().catch?.(() => {});
}

// Pausenmenü öffnen und Vorlesen beenden (audio.js hat einen eigenen Handler, der das AudioContext schlafen legt)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    showPause();
    sayReset();
    Speech.stop();
  }
  syncAudioPause();
});

// Größe erst im nächsten Frame anpassen (mehrere Ereignisse beim Drehen werden zusammengefasst)
let needResize = false;
const queueResize = () => {
  needResize = true;
};
window.addEventListener('resize', queueResize);
// iOS meldet nach dem Drehen anfangs noch die alte Größe
window.addEventListener('orientationchange', () => {
  queueResize();
  setTimeout(queueResize, 350);
});
if (portraitMQ) {
  const onOrient = () => {
    queueResize();
    checkRotate();
  };
  if (portraitMQ.addEventListener) portraitMQ.addEventListener('change', onOrient);
  else if (portraitMQ.addListener) portraitMQ.addListener(onOrient);
}

function doResize() {
  needResize = false;
  game.resize();
  // Kamera sofort an die neue Größe anpassen, statt herüberzuschwingen
  if (game.player && game.state !== 'menu') game.updateCamera(0, true);
}

// ---------------------------------------------------------------------------
// Grafikqualität: auf langsamen Geräten einmalig herunterschalten (nie wieder hoch)
// ---------------------------------------------------------------------------
function setQuality(q) {
  game.quality = q;
  game.dprCap = q >= 2 ? 2 : q === 1 ? 1.5 : 1;
  setBgQuality(q);
  needResize = true;
}
let slowT = 0;
// ?hq in der Adresse schaltet das automatische Herunterschalten ab (z. B. für Screenshots)
game.autoQuality = !/[?&]hq\b/.test(location.search);
function watchSpeed(raw) {
  if (!game.autoQuality || game.state !== 'play' || document.hidden || raw > 0.25 || game.quality <= 0) {
    return;
  }
  // Stufe 2 → 1 unter ca. 42 fps, Stufe 1 → 0 erst unter ca. 26 fps (30-Hz-Stromsparmodus bleibt bei 1)
  const limit = game.quality >= 2 ? 0.024 : 0.038;
  slowT = raw > limit ? slowT + Math.min(raw, 0.1) : Math.max(0, slowT - raw * 0.5);
  if (slowT > 1.5) {
    slowT = 0;
    setQuality(game.quality - 1);
  }
}

// ---------------------------------------------------------------------------
// Bildschirmwechsel: Tasten-Sperre, kurze Tipp-Sperre, Vorlesen beenden, HUD neu messen
// ---------------------------------------------------------------------------
let armTimer = 0;
function onScreenChange() {
  const scr = body.dataset.screen;
  const big = scr === 'complete' || scr === 'final';
  const armMs = scr === 'complete' ? completeArm : big ? 800 : 350;
  keyGuardUntil = performance.now() + (big ? Math.max(1500, armMs) : scr === 'intro' ? 700 : 400);
  if (scr !== 'game') {
    body.classList.add('arming');
    clearTimeout(armTimer);
    armTimer = setTimeout(() => body.classList.remove('arming'), armMs);
  } else {
    body.classList.remove('arming');
  }
  sayReset();
  Speech.stop();
  game.measureUI?.();
  checkRotate();
  syncAudioPause();
  focusDefault();
}
new MutationObserver(onScreenChange).observe(body, { attributes: true, attributeFilter: ['data-screen'] });

// ---------------------------------------------------------------------------
// Vorlesen (Geschichte und Level-Start) für Kinder, die noch nicht flüssig lesen
// ---------------------------------------------------------------------------
const SPOKEN_HELP = {
  touch: 'Tippe unten links, dann rollst du. Tippe unten rechts, dann springst du.',
  touchLefty: 'Tippe unten rechts, dann rollst du. Tippe unten links, dann springst du.',
  keys: 'Mit den Pfeiltasten rollst du. Mit Pfeil nach oben oder der Leertaste springst du.',
};

/** Den sichtbaren Text einer Karte in vorlesbare Sätze verwandeln. */
function cardText(card) {
  const out = [];
  for (const el of card.querySelectorAll('h1, h2, p, .part-row, .controls-help, [data-say], .record, .new-scarf, .fstat')) {
    if (!el.getClientRects().length) continue; // versteckt
    if (el.classList.contains('controls-help')) {
      const lefty = body.classList.contains('lefty');
      out.push(body.classList.contains('touch') ? SPOKEN_HELP[lefty ? 'touchLefty' : 'touch'] : SPOKEN_HELP.keys);
    } else if (el.dataset.say) {
      out.push(el.dataset.say);
    } else if (el.closest('.controls-help')) {
      continue;
    } else if (el.classList.contains('part-row')) {
      const names = [...el.querySelectorAll('.part')].map((p) => p.textContent.trim()).filter(Boolean);
      if (names.length > 1) out.push(`${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`);
      else if (names.length) out.push(names[0]);
    } else {
      out.push(el.textContent.trim());
    }
  }
  return out
    .filter(Boolean)
    .map((s) => (/[.!?:]$/.test(s) ? s : `${s}.`))
    .join(' ');
}

if (Speech.ok) Speech.init((on) => body.classList.toggle('can-speak', on));
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-act="speak"]');
  if (!b) return;
  sayReset();
  if (b.classList.contains('speaking')) {
    Speech.stop();
    return;
  }
  const text = cardText(b.closest('.card') || document.body);
  // Ende, Abbruch (zweiter Tipp, Seitenwechsel, Tab weg): Musik sofort wieder laut
  const ok = Speech.say(text, () => {
    b.classList.remove('speaking');
    sound.duck?.(0);
  });
  if (ok) {
    b.classList.add('speaking');
    sound.duck?.(Math.min(20, 1 + text.length * 0.075)); // Musik leiser, solange vorgelesen wird
    // wer „Vorlesen“ benutzt, bekommt in dieser Sitzung auch die Schilder im Spiel vorgelesen
    // (außer der Schalter „Vorlesen im Spiel“ wurde in dieser Sitzung schon von Hand gestellt)
    if (!readPicked) readSigns = true;
  }
});

// ---------------------------------------------------------------------------
// Vorlesen im Spiel (Vertrag 2): Schilder, gefundene Teile, Hinweise.
// Flocke liest vor, wenn „Vorlesen im Spiel“ an ist oder das Kind in dieser Sitzung schon „Vorlesen“ benutzt hat.
// ---------------------------------------------------------------------------
let readSigns = false;
let readPicked = false; // Schalter „Vorlesen im Spiel“ in dieser Sitzung von Hand gestellt
const SAY_PRIO = { sign: 1, banner: 1, hint: 2, part: 2, gold: 2 };
let sayNow = null; // was gerade gesprochen wird
let sayQ = []; // was danach drankommt
let sayTok = 0;
let lastSaid = { text: '', t: -1e9 };

function wantsReading() {
  return !!(progress.settings.autoRead || readSigns);
}

/** Pfeile und Knopf-Zeichen in Wörter verwandeln (sonst liest die Stimme „Springen: drücken“). */
function speakable(text) {
  return String(text || '')
    .replace(/\n+/g, ' ')
    .replace(/mit\s+←\s*→/g, 'mit den Pfeiltasten')
    .replace(/←\s*→/g, 'die Pfeiltasten')
    .replace(/mit\s+↑/g, 'mit Pfeil nach oben')
    .replace(/mit\s+←/g, 'mit Pfeil nach links')
    .replace(/mit\s+→/g, 'mit Pfeil nach rechts')
    .replace(/zurück\s*←/g, 'zurück') // „Roll zurück ←“
    .replace(/↑/g, 'Pfeil nach oben') // „Drück ↑ …“, „Halte → gedrückt“
    .replace(/→/g, 'Pfeil nach rechts')
    .replace(/←/g, 'Pfeil nach links')
    .replace(/◀\s*▶/g, 'die Pfeil-Knöpfe')
    .replace(/mit\s+◀/g, 'mit dem linken Pfeil')
    .replace(/mit\s+▶/g, 'mit dem rechten Pfeil')
    .replace(/◀/g, 'den linken Pfeil')
    .replace(/▶/g, 'den rechten Pfeil')
    .replace(/mit\s+⬆/g, 'mit dem Sprung-Knopf')
    .replace(/⬆/g, 'den Sprung-Knopf')
    .replace(/\s+/g, ' ')
    .trim();
}

function sayStart(it) {
  const tok = ++sayTok;
  const ok = Speech.say(it.text, () => {
    if (tok === sayTok) sayDone();
  });
  sayNow = ok ? { ...it, started: performance.now() } : null;
  if (ok) sound.duck?.(Math.min(12, 1 + it.text.length * 0.075)); // Musik leiser, solange Flocke spricht
}

function sayDone() {
  sayNow = null;
  sound.duck?.(0);
  // Ton gerade ausgeschaltet (oder Vorlesen aus)? Dann nicht mit dem nächsten Satz weitermachen
  if (sound.muted || !wantsReading()) {
    sayQ = [];
    return;
  }
  const now = performance.now();
  while (sayQ.length) {
    const it = sayQ.shift();
    if (now - it.t < 8000) {
      sayStart(it);
      return;
    }
  }
}

/** Vorlesen im Spiel abbrechen (Bildschirmwechsel, Karte vorlesen, Tab weg). */
function sayReset() {
  sayQ = [];
  sayTok++;
  if (sayNow) {
    sayNow = null;
    sound.duck?.(0);
  }
}

// Bildschirmleser: wichtige Meldungen aus dem Canvas (Banner, Schilder) in eine Live-Region schreiben
let lastAnnounce = { text: '', t: -1e9 };
ui.announce = (text) => {
  const el = $('#sr-live');
  const t = speakable(text)
    .replace(/[←→↑↓]/g, '')
    .trim();
  const now = performance.now();
  if (!el || !t || (t === lastAnnounce.text && now - lastAnnounce.t < 3000)) return;
  lastAnnounce = { text: t, t: now };
  el.textContent = '';
  setTimeout(() => {
    el.textContent = t;
  }, 50);
};

/** Vertrag 2: Das Spiel meldet wichtigen Text; kind: 'sign' | 'part' | 'hint' | 'gold' | 'banner'. */
ui.say = (text, kind = 'hint') => {
  const t = speakable(text);
  if (!t) return;
  if (kind === 'sign') ui.announce(t); // Banner meldet showBanner selbst
  if (!wantsReading() || sound.muted || !Speech.available) return;
  const now = performance.now();
  // doppelt gemeldet (z. B. Banner und Hinweis mit demselben Text)? Nur einmal sprechen
  if ((t === lastSaid.text && now - lastSaid.t < 4000) || sayQ.some((q) => q.text === t)) return;
  lastSaid = { text: t, t: now };
  const it = { text: t, kind, prio: SAY_PRIO[kind] || 1, t: now };
  // Hängt die Stimme (Ende-Ereignis kam nie), nicht ewig warten
  const stuck = sayNow && now - sayNow.started > 4000 + sayNow.text.length * 120;
  if (!sayNow || !Speech.speaking || stuck) {
    sayStart(it);
    return;
  }
  // Sonst warten: Wichtiges (Teil gefunden) kommt als Nächstes, von Schildern nur das neueste
  sayQ = sayQ.filter((q) => q.kind !== kind || kind === 'part');
  if (it.prio > sayNow.prio) sayQ.unshift(it);
  else sayQ.push(it);
  if (sayQ.length > 3) sayQ.length = 3;
};

// ---------------------------------------------------------------------------
// Tastatur: Fokus zeigt, was Enter drückt (nur wenn zuletzt die Tastatur benutzt wurde)
// ---------------------------------------------------------------------------
let lastInputKey = false;
window.addEventListener('keydown', () => (lastInputKey = true), true);
window.addEventListener('pointerdown', () => (lastInputKey = false), true);

const shown = (el) => !!el && el.getClientRects().length > 0;

/** Der Knopf, den Enter ohne Fokus drückt: sichtbarer Hauptknopf; auf der Karte „Hier weiter!“ bzw. das letzte offene Level. */
function defaultButton() {
  const scr = document.querySelector('.screen.visible');
  if (!scr) return null;
  if (scr.id === 'scr-map') {
    const open = [...scr.querySelectorAll('.level:not(.locked)')];
    return scr.querySelector('.level.next') || open[open.length - 1] || null;
  }
  return [...scr.querySelectorAll('.btn.primary')].find(shown) || null;
}

function focusDefault() {
  if (!lastInputKey) return;
  const scr = document.querySelector('.screen.visible');
  if (!scr || scr.contains(document.activeElement)) return;
  const el = scr.id === 'scr-settings' ? [...scr.querySelectorAll('.set')].find(shown) : defaultButton();
  el?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------------------
// Einstellungen (Vertrag 1): Musik, Ton, Vorlesen im Spiel, Leicht-Modus, Ruhige Bilder, Linkshänder
// ---------------------------------------------------------------------------
const calmMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const osCalm = () => !!(calmMQ && calmMQ.matches);
// 'auto' folgt der Geräte-Einstellung „Bewegung reduzieren“
const calmOn = () => (progress.settings.calm === 'auto' ? osCalm() : progress.settings.calm === 'on');

/** Einstellungen auf Spiel und Seite anwenden (beim Start und nach jeder Änderung). */
function applySettings() {
  const s = progress.settings;
  game.assist = !!s.assist;
  if (game.player) game.player.assist = game.assist;
  const calm = calmOn();
  const calmChanged = game.calm !== calm;
  game.calm = calm;
  body.classList.toggle('calm', calm);
  body.classList.toggle('lefty', !!s.lefty);
  if (calmChanged) game.initSnow?.(); // weniger Schneeflocken bei ruhigen Bildern
  // Hilfe-Text auf der Geschichte-Karte passt zur Seite der Knöpfe
  const mv = $('.touch-help .th-move');
  const jp = $('.touch-help .th-jump');
  if (mv) mv.textContent = s.lefty ? 'Unten rechts' : 'Unten links';
  if (jp) jp.textContent = s.lefty ? 'Unten links' : 'Unten rechts';
  updateAssistUI();
}

/** Leicht-Modus-Knopf im Pausenmenü. */
function updateAssistUI() {
  const b = $('#btn-assist');
  if (!b) return;
  const on = !!progress.settings.assist;
  b.textContent = `Leicht-Modus: ${on ? 'an' : 'aus'}`;
  b.setAttribute('aria-pressed', String(on));
  b.classList.toggle('on', on);
}

/** Schalter auf dem Einstellungs-Bildschirm auf den aktuellen Stand bringen. */
function renderSettings() {
  if (body.dataset.screen !== 'settings') return;
  const vals = {
    music: sound.musicOn !== false,
    sound: !sound.muted,
    autoRead: wantsReading(), // was wirklich gilt (auch „Vorlesen“ auf einer Karte schaltet es für diese Sitzung an)
    assist: !!progress.settings.assist,
    calm: calmOn(),
    lefty: !!progress.settings.lefty,
  };
  for (const b of document.querySelectorAll('#scr-settings .set[data-set]')) {
    const on = !!vals[b.dataset.set];
    b.setAttribute('aria-checked', String(on));
    const v = b.querySelector('.set-val');
    if (v) v.textContent = on ? 'An' : 'Aus';
  }
  const mu = $('#scr-settings [data-set="music"]');
  if (mu) mu.hidden = typeof sound.setMusicOn !== 'function';
}

function toggleSetting(key) {
  const s = progress.settings;
  if (key === 'sound') {
    sound.unlock();
    sound.setMuted(!sound.muted);
    updateMuteUI();
    return;
  }
  if (key === 'music') {
    sound.unlock();
    sound.setMusicOn?.(sound.musicOn === false);
    updateMusicUI();
    return;
  }
  if (key === 'calm') {
    const next = !calmOn();
    // Gleich wie am Gerät eingestellt? Dann wieder dem Gerät folgen
    s.calm = next === osCalm() ? 'auto' : next ? 'on' : 'off';
  } else if (key === 'autoRead') {
    // Der Schalter zeigt und steuert, was wirklich gilt
    const next = !wantsReading();
    s.autoRead = next;
    readSigns = next;
    readPicked = true;
  } else if (key === 'assist' || key === 'lefty') {
    s[key] = !s[key];
  } else {
    return;
  }
  saveProgress();
  applySettings();
  renderSettings();
  // Kurze Probe (und auf iOS die Freischaltung der Stimme durch diesen Tipp)
  if (key === 'autoRead' && s.autoRead && !sound.muted) Speech.say('Ich lese dir jetzt die Schilder vor.');
}

let settingsFrom = 'title';
function openSettings() {
  settingsFrom = game.state === 'paused' ? 'pause' : 'title';
  // Aus der Pause kein „Spielstand löschen“: das laufende Level würde den Stand gleich wieder füllen
  $('#scr-settings').classList.toggle('from-pause', settingsFrom === 'pause');
  askReset(false);
  $('#reset-done').hidden = true;
  show('scr-settings');
  renderSettings();
}

function closeSettings() {
  askReset(false);
  if (settingsFrom === 'pause' && game.state === 'paused') {
    updateMusicUI();
    updateAssistUI();
    show('scr-pause');
  } else {
    showTitle();
  }
}

// Spielstand löschen: erst fragen; „Löschen“ muss man 2 Sekunden gedrückt halten (Kinder tippen es nicht aus Versehen)
const HOLD_MS = 2000;
let holdTimer = 0;
function cancelHold() {
  clearTimeout(holdTimer);
  holdTimer = 0;
  $('#btn-reset-yes')?.classList.remove('holding');
}

function askReset(open) {
  const box = $('#reset-confirm');
  if (!box) return;
  const was = !box.hidden;
  box.hidden = !open;
  $('#scr-settings .settings-card')?.classList.toggle('confirming', open);
  cancelHold();
  if (open) {
    $('#reset-done').hidden = true;
    $('[data-act="reset-no"]')?.focus({ preventScroll: true });
  } else if (was && lastInputKey) {
    $('[data-act="reset-ask"]')?.focus({ preventScroll: true });
  }
}

function resetProgress() {
  const keep = progress.settings;
  store.set(SAVE_KEY, JSON.stringify({ settings: keep }));
  for (const k of Object.keys(progress)) delete progress[k];
  Object.assign(progress, loadProgress());
  progress.settings = keep; // auch wenn der Speicher gesperrt ist
  game.learned = progress.learned;
  // Merker der Sitzung auch zurücksetzen: Das nächste Kind trifft Pieps wieder und hört, wofür Goldflocken gut sind
  game.piepsMet = false;
  game.goldTold = false;
  applyLook();
  askReset(false);
  sound.sfx('pop');
  $('#reset-done').hidden = false;
  if (lastInputKey) $('[data-act="settings-done"]')?.focus({ preventScroll: true });
}

const holdBtn = $('#btn-reset-yes');
if (holdBtn) {
  holdBtn.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    cancelHold();
    holdBtn.classList.add('holding');
    holdTimer = setTimeout(() => {
      cancelHold();
      resetProgress();
    }, HOLD_MS);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) holdBtn.addEventListener(ev, cancelHold);
  holdBtn.addEventListener('contextmenu', (e) => e.preventDefault()); // langes Drücken öffnet kein Menü
}

// Schalter antippen
document.addEventListener('click', (e) => {
  const st = e.target.closest?.('#scr-settings .set[data-set]');
  if (!st) return;
  sound.sfx('click');
  toggleSetting(st.dataset.set);
});

if (calmMQ) {
  const onCalm = () => {
    applySettings();
    renderSettings();
  };
  if (calmMQ.addEventListener) calmMQ.addEventListener('change', onCalm);
  else if (calmMQ.addListener) calmMQ.addListener(onCalm);
}
applySettings();

// ---------------------------------------------------------------------------
// Hauptschleife
// ---------------------------------------------------------------------------
let last = performance.now();
let loopErrors = 0;
let badFrames = 0; // so viele Bilder hintereinander mit Fehler
const loopErrorLog = (window.__flockeErrors = []); // letzte Fehler (für Tests und zur Fehlersuche)
function frame(now) {
  // Zuerst den nächsten Frame anmelden: ein Fehler darf das Spiel nicht einfrieren
  requestAnimationFrame(frame);
  const raw = Math.max(0, (now - last) / 1000);
  last = now;
  try {
    if (needResize) doResize();
    checkRotate();
    syncAudioPause();
    watchSpeed(raw);
    game.update(raw);
    game.render();
    badFrames = 0;
  } catch (err) {
    if (loopErrors++ < 3) console.error(err);
    loopErrorLog.push(String((err && err.message) || err));
    if (loopErrorLog.length > 5) loopErrorLog.shift();
    // Ein einzelner Fehler darf passieren; hängt das Spiel aber fest (ca. 0,5 s lang jedes Bild), „Hoppla! Neu laden“
    if (++badFrames === 30) window.__oops?.('error');
  }
}

showTitle();
requestAnimationFrame(frame);
// Spiel bereit: Knöpfe an, Ladehinweis weg (eine „dauert lange“-Meldung auch); ab jetzt Hoppla nur noch bei Absturz
body.classList.add('ready');
window.__oopsReady?.();

// ---------------------------------------------------------------------------
// Offline spielen: Service Worker (Netzwerk zuerst, Cache nur als Notfall)
// ---------------------------------------------------------------------------
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
