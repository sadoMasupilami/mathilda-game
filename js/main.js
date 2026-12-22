// Start: verbindet Spiel, Menüs, Speicherstand und Steuerung.
import { Game } from './game.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { LEVELS, PART_NAMES } from './levels.js';
import { drawSnowman, drawPart } from './art.js';
import { setBgQuality } from './bg.js';
import { Speech } from './speech.js';

const SAVE_KEY = 'flocke-rollt-los-v1';
const ALL_PARTS = LEVELS.flatMap((l) => l.parts.map((p) => p.id));

function loadProgress() {
  const base = { unlocked: 1, best: {}, story: false };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') };
  } catch (_) {
    return base;
  }
}
const progress = loadProgress();
const saveProgress = () => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch (_) {
    /* privater Modus – egal */
  }
};

const $ = (s) => document.querySelector(s);
const body = document.body;

// ---------------------------------------------------------------------------
// Bilder für die Menüs (werden mit denselben Zeichenfunktionen erzeugt)
// ---------------------------------------------------------------------------
function snowmanImage(parts, scale = 1.7) {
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
  drawSnowman(c, { parts: new Set(parts), look: 0.35, t: 0.4, lean: 0, wob: 0, roll: 0.5 });
  return cv.toDataURL('image/png');
}

const partCache = {};
function partImage(id) {
  if (!partCache[id]) {
    const cv = document.createElement('canvas');
    cv.width = 112;
    cv.height = 112;
    const c = cv.getContext('2d');
    c.scale(2, 2);
    drawPart(c, id, 28, 28, 1.05);
    partCache[id] = cv.toDataURL('image/png');
  }
  return partCache[id];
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
};
const game = new Game(canvas, input, sound, ui);
window.__flocke = game; // praktisch zum Testen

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
function show(id) {
  for (const s of screens) s.classList.toggle('visible', s.id === id);
  body.dataset.screen = id ? id.replace('scr-', '') : 'game';
}

function updateMuteUI() {
  body.classList.toggle('muted', sound.muted);
}
updateMuteUI();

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
  const list = $('#level-list');
  list.innerHTML = '';
  LEVELS.forEach((lvl, i) => {
    const locked = i + 1 > progress.unlocked;
    const best = progress.best[lvl.id];
    const btn = document.createElement('button');
    btn.className = `level theme-${lvl.theme}${locked ? ' locked' : ''}`;
    btn.setAttribute('aria-label', `Level ${lvl.id}: ${lvl.name}${locked ? ' (noch gesperrt)' : ''}`);
    const stars = best ? best.stars : 0;
    btn.innerHTML = `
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
  if (game.pause()) show('scr-pause');
}

function resume() {
  show(null);
  game.resume();
}

function onLevelComplete(stats) {
  const lvl = LEVELS[stats.level];
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, stats.level + 2));
  const prev = progress.best[lvl.id] || { stars: 0, flakes: 0 };
  progress.best[lvl.id] = { stars: Math.max(prev.stars, stats.stars), flakes: Math.max(prev.flakes, stats.flakes) };
  saveProgress();

  if (stats.level === LEVELS.length - 1) {
    const total = LEVELS.reduce((s, l) => s + (progress.best[l.id]?.flakes || 0), 0);
    $('#final-snowman').src = snowmanImage(ALL_PARTS, 1.75);
    $('#final-flakes').textContent = `Du hast insgesamt ${total} Schneeflocken gesammelt!`;
    setTimeout(() => show('scr-final'), 150);
    return;
  }
  $('#complete-snowman').src = snowmanImage(stats.parts, 1.6);
  $('#complete-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stats.stars ? 'on' : ''}">★</span>`).join('');
  $('#complete-flakes').textContent = `❄ ${stats.flakes} von ${stats.total} Schneeflocken`;
  const msgs = {
    1: 'Super! Sammle mehr Schneeflocken für mehr Sterne.',
    2: 'Toll gemacht! Fast alle Flocken!',
    3: 'Wahnsinn! Alle Sterne!',
  };
  $('#complete-msg').textContent = msgs[stats.stars];
  setTimeout(() => show('scr-complete'), 150);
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

$('#btn-pause').addEventListener('click', () => {
  sound.sfx('click');
  showPause();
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
    const focused = f && f.tagName === 'BUTTON' && f.closest('.screen.visible') ? f : null;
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
  const ok = Speech.say(text, () => b.classList.remove('speaking'));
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
  } catch (err) {
    if (loopErrors++ < 3) console.error(err);
  }
}

showTitle();
requestAnimationFrame(frame);

// ---------------------------------------------------------------------------
// Offline spielen: Service Worker (Netzwerk zuerst, Cache nur als Notfall)
// ---------------------------------------------------------------------------
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
