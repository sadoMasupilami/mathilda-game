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

const partCache = {};
function partImage(id, scarf = progress.look.scarf) {
  const key = id === 'schal' ? `schal-${scarf}` : id;
  if (!partCache[key]) {
    const cv = document.createElement('canvas');
    cv.width = 112;
    cv.height = 112;
    const c = cv.getContext('2d');
    c.scale(2, 2);
    drawPart(c, id, 28, 28, 1.05, scarf);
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
  for (const s of screens) {
    s.classList.toggle('visible', s.id === id);
    if (s.id === id) s.scrollTop = 0; // jede Seite beginnt oben (nicht da, wo man zuletzt war)
  }
  body.dataset.screen = id ? id.replace('scr-', '') : 'game';
  // Im Pausenmenü ist der Pause-Knopf an derselben Stelle der Weiter-Knopf
  $('#btn-pause').setAttribute('aria-label', id === 'scr-pause' ? 'Weiter' : 'Pause');
  stopCelebration();
  // Musik: im Pausenmenü anhalten, sonst passend zum Bildschirm
  sound.setPaused?.(id === 'scr-pause');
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
}
updateMuteUI();

// Musik an/aus (getrennt vom Ton-Knopf). Ohne passende Ton-Funktion bleibt der Knopf weg.
function updateMusicUI() {
  const b = $('#btn-music');
  b.hidden = typeof sound.setMusicOn !== 'function';
  b.textContent = `♪ Musik: ${sound.musicOn === false ? 'aus' : 'an'}`;
  b.classList.toggle('off', sound.musicOn === false);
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
  $('#title-snowman').src = snowmanImage(ALL_PARTS, 1.75);
  show('scr-title');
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
    btn.setAttribute(
      'aria-label',
      `Level ${lvl.id}: ${lvl.name}${locked ? ' (noch gesperrt)' : ''}${gold ? ', Goldflocke gefunden' : ''}`
    );
    const stars = best ? best.stars : 0;
    btn.innerHTML = `
      ${i === nextIdx ? '<span class="next-tag">Hier weiter!</span>' : ''}
      ${locked ? '' : `<img class="lgold${gold ? '' : ' off'}" src="${goldImage(gold)}" alt="">`}
      <div class="num">${lvl.id}</div>
      <div class="name">${lvl.name}</div>
      <div class="icons">${lvl.parts.map((p) => `<img src="${partImage(p.id)}" alt="${PART_NAMES[p.id]}">`).join('')}</div>
      <div class="lstars">${[1, 2, 3].map((n) => `<span class="${n <= stars ? '' : 'off'}">★</span>`).join('')}</div>`;
    btn.addEventListener('click', () => {
      if (locked) {
        sound.sfx('deny');
        return;
      }
      sound.sfx('click');
      showIntro(i);
    });
    list.appendChild(btn);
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
  for (const b of document.querySelectorAll('#scarf-list .scarf')) b.classList.toggle('chosen', b.dataset.scarf === key);
  const img = $('#wardrobe-snowman');
  img.src = snowmanImage(ALL_PARTS, 1.6);
  img.classList.remove('hop');
  void img.offsetWidth;
  img.classList.add('hop');
}

function showIntro(i) {
  currentLevel = i;
  const lvl = LEVELS[i];
  $('#intro-num').textContent = `Level ${lvl.id} von ${LEVELS.length}`;
  $('#intro-name').textContent = lvl.name;
  $('#intro-tip').textContent = lvl.tip;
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
    show('scr-pause');
  }
}

function resume() {
  show(null);
  game.resume();
}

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

  if (stats.level === LEVELS.length - 1) {
    showFinale();
    return;
  }
  $('#complete-snowman').src = snowmanImage(stats.parts, 1.6);
  $('#complete-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stats.stars ? 'on' : ''}">★</span>`).join('');
  $('#complete-flakes').innerHTML =
    `❄ ${stats.flakes} von ${stats.total} Schneeflocken` +
    (stats.gold ? ` <img class="gold-got${newGold ? ' new' : ''}" src="${goldImage(true)}" alt="und die Goldflocke">` : '');
  const msgs = {
    1: 'Super! Sammle mehr Schneeflocken für mehr Sterne.',
    2: 'Toll gemacht! Schon über die Hälfte der Flocken!',
    3: 'Wahnsinn! Alle Sterne!',
  };
  $('#complete-msg').textContent = msgs[stats.stars] || msgs[1];

  // Alle Teile von Flocke: gefundene hell, neue hüpfen hinein
  const have = new Set(stats.parts);
  const fresh = new Set(lvl.parts.map((p) => p.id));
  $('#complete-parts').innerHTML = ALL_PARTS.map(
    (id) =>
      `<img class="${have.has(id) ? (fresh.has(id) ? 'got new' : 'got') : ''}" src="${partImage(id)}" alt="${
        have.has(id) ? PART_NAMES[id] : ''
      }">`
  ).join('');
  const nParts = ALL_PARTS.filter((id) => have.has(id)).length;
  $('#complete-parts-txt').textContent = `Flocke hat schon ${nParts} von ${ALL_PARTS.length} Teilen!`;

  // Neuer Rekord (nur wenn das Level schon einmal geschafft wurde)
  const record = played && (stats.stars > prev.stars || stats.flakes > prev.flakes);
  const rec = $('#complete-record');
  rec.hidden = !record;
  const starT = (n) => 300 + (n - 1) * 450; // passt zu den CSS-Verzögerungen der Sterne
  const recT = starT(stats.stars) + 450;
  rec.style.animationDelay = `${recT / 1000}s`;

  // Neuer Schal freigeschaltet?
  const newScarf = openScarves().filter((k) => !scarvesBefore.includes(k)).pop();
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
function showFinale() {
  const stars = starSum();
  const gold = goldSum();
  $('#final-snowman').src = snowmanImage(ALL_PARTS, 1.75);
  $('#final-stars').innerHTML = `<b class="st">★</b> ${stars} von ${MAX_STARS} Sternen`;
  $('#final-gold').innerHTML = `<img src="${goldImage(true)}" alt=""> Goldflocken: ${gold} von ${GOLD_TOTAL}`;
  let msg = `Schaffst du alle ${MAX_STARS} Sterne?`;
  if (stars >= MAX_STARS && gold >= GOLD_TOTAL) msg = 'Alles gefunden! Du bist ein echter Schneemann-Meister!';
  else if (stars >= MAX_STARS) msg = 'Alle Sterne! Findest du auch alle Goldflocken?';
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
        show('scr-story');
      } else {
        showIntro(Math.min(progress.unlocked, LEVELS.length) - 1);
      }
      break;
    case 'story-ok':
      progress.story = true;
      saveProgress();
      showIntro(0);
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
      startLevel(currentLevel);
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
  if (code === 'Escape' || code === 'KeyP') {
    if (game.state === 'play') showPause();
    else if (game.state === 'paused') resume();
  } else if (code === 'KeyM') {
    sound.setMuted(!sound.muted);
    updateMuteUI();
  } else if ((code === 'Enter' || code === 'NumpadEnter' || code === 'Space') && body.dataset.screen !== 'game') {
    // Kein zusätzlicher Browser-Klick auf den fokussierten Knopf (sonst doppelte Aktion)
    ev?.preventDefault();
    if (performance.now() < keyGuardUntil) return;
    const f = document.activeElement;
    // Fokus auf einem Knopf der sichtbaren Seite oder oben rechts (Ton, Weiter): genau den drücken
    const focused = f && f.tagName === 'BUTTON' && (f.closest('.screen.visible') || f.closest('#hud')) ? f : null;
    const target = focused || document.querySelector('.screen.visible .btn.primary');
    if (target) target.click();
  }
};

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

// Musik läuft nur, wenn wirklich gespielt wird bzw. ein Menü offen ist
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

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    showPause();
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
  keyGuardUntil = performance.now() + (big ? 1500 : scr === 'intro' ? 700 : 400);
  if (scr !== 'game') {
    body.classList.add('arming');
    clearTimeout(armTimer);
    armTimer = setTimeout(() => body.classList.remove('arming'), big ? 800 : 350);
  } else {
    body.classList.remove('arming');
  }
  Speech.stop();
  game.measureUI?.();
  checkRotate();
  syncAudioPause();
}
new MutationObserver(onScreenChange).observe(body, { attributes: true, attributeFilter: ['data-screen'] });

// ---------------------------------------------------------------------------
// Vorlesen (Geschichte und Level-Start) für Kinder, die noch nicht flüssig lesen
// ---------------------------------------------------------------------------
const SPOKEN_HELP = {
  touch: 'Tippe unten links, dann rollst du. Tippe unten rechts, dann springst du.',
  keys: 'Mit den Pfeiltasten rollst du. Mit Pfeil nach oben oder der Leertaste springst du.',
};

/** Den sichtbaren Text einer Karte in vorlesbare Sätze verwandeln. */
function cardText(card) {
  const out = [];
  for (const el of card.querySelectorAll('h1, h2, p, .part-row, .controls-help')) {
    if (!el.getClientRects().length) continue; // versteckt
    if (el.classList.contains('controls-help')) {
      out.push(body.classList.contains('touch') ? SPOKEN_HELP.touch : SPOKEN_HELP.keys);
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
  }
});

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
