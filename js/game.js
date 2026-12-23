// Das eigentliche Spiel: Spielschleife, Regeln, Kamera und Zeichnen.
import { World } from './world.js';
import { Player, PHYS } from './player.js';
import { LEVELS, PART_NAMES, PART_QUOTES, PART_ACC, MISHAP_LINES, IDLE_LINES } from './levels.js';
import * as A from './art.js';
import { buildBackground, drawBackground } from './bg.js';
import { clamp, TAU, dist2 } from './util.js';

const STEP = 1 / 120;
const FLY_T = 0.75; // so lange fliegt ein gefundenes Teil in sein HUD-Fach
const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", "Trebuchet MS", "Segoe UI", sans-serif';

const GROUND_STYLES = {
  snow: { body: ['#d6e5f6', '#a9c3e1'], band: '#fbfdff', bandH: 16, edge: 'rgba(150,180,215,0.7)', top: '#ffffff', dot: 'rgba(255,255,255,0.55)' },
  ice: { body: ['#a3d6f2', '#4b8fc4'], band: '#e4f7ff', bandH: 10, edge: 'rgba(70,140,200,0.65)', top: '#ffffff', dot: 'rgba(255,255,255,0.35)' },
  rock: { body: ['#4e5588', '#2a2f57'], band: '#e3eafb', bandH: 12, edge: 'rgba(30,40,80,0.7)', top: '#ffffff', dot: 'rgba(255,255,255,0.09)' },
  night: { body: ['#a7b2e0', '#5d6aa6'], band: '#eef1ff', bandH: 16, edge: 'rgba(90,105,170,0.7)', top: '#ffffff', dot: 'rgba(255,255,255,0.3)' },
};
// Schneeschichten im Boden: [Licht, Schatten] (Fels in der Höhle bekommt keine)
const GROUND_STRATA = {
  snow: ['rgba(255,255,255,0.5)', 'rgba(110,140,190,0.16)'],
  night: ['rgba(255,255,255,0.35)', 'rgba(50,60,120,0.2)'],
  ice: ['rgba(255,255,255,0.35)', 'rgba(30,90,150,0.18)'],
};

// Kleine Teile (Augen, Mund …) werden als Sammel-Objekt größer und in einer Schneeblase gezeigt.
const SMALL_PARTS = { augen: 1.8, mund: 1.7, knoepfe: 1.45, nase: 1.45, armL: 1.3, armR: 1.3 };

// Lern-Bremse: Flocke wartet an der ersten Grube / am ersten Feuer ([Touch, Tastatur])
const TEACH_SAY = {
  pit: ['Huch! Tipp auf ⬆ und spring rüber!', 'Huch! Drück ↑ und spring rüber!'],
  fire: ['Halt, heiß! Tipp auf ⬆ und spring drüber!', 'Halt, heiß! Drück ↑ und spring drüber!'],
};
// Abwechslung bei Missgeschicken: nie zweimal hintereinander derselbe Spruch
// (water/chasm/fire/icicle/back stehen als MISHAP_LINES in levels.js)
const LINES = {
  bubble: ['Hoppla!', 'Huch, eine Blase!', 'Blubb!'],
  bump: ['Zisch! Zu heiß!', 'Uff, heiß!'],
};
// Tipp, wenn es an derselben Stelle mehrmals nicht klappt ([Touch, Tastatur])
const TIPS = {
  pit: ['Halte ▶ und spring an der Kante!', 'Halte → und spring an der Kante!'],
  floe: ['Warte auf die Scholle – dann spring!'],
  cloud: ['Warte auf die Wolke – dann spring!'],
  fire: ['Erst Anlauf, dann springen!'],
  icicle: ['Schnell drunter durchrollen!'],
};

const hitCircles = (circles, x, y, r) => {
  for (const c of circles) if (dist2(c.x, c.y, x, y) < (c.r + r) * (c.r + r)) return true;
  return false;
};

const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export class Game {
  constructor(canvas, input, sound, ui) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = input;
    this.sound = sound;
    this.ui = ui;
    this.state = 'menu';
    this.t = 0;
    this.acc = 0;
    this.particles = [];
    this.snow = [];
    this.cam = { x: 0, y: 0 };
    this.isTouch = false;
    this.fade = 0;
    // Flocke: Aussehen, Spielgefühl (Trefferpause, Wackeln), Sprechblase
    this.look = { scarf: 'red' };
    this.hitstop = 0;
    this.shake = 0;
    this.flyers = [];
    this.slotPop = [];
    this.starPop = [0, 0, 0];
    this.bannerQ = [];
    this.say = null;
    this.fin = null;
    // Ruhige Bilder (Vertrag 1): main.js setzt this.calm aus den Einstellungen, bis dahin gilt die Geräte-Einstellung
    this.calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    // Bildschirm/Bedienung (Vertrag 2): UI-Faktor, Safe-Area, Unterkante der HTML-Knöpfe
    this.uiK = 1;
    this.safe = { l: 0, r: 0, t: 0, b: 0 };
    this.hudBottom = 70;
    // Grafikqualität: 2 = voll, 1 = sparsam, 0 = langsames Gerät (wird nur heruntergestuft)
    this.quality = 2;
    this.dprCap = 2;
    this.resize();
    this.setMenuScene(0);
  }

  // ---------------------------------------------------------------------
  // Größe & Szenen
  // ---------------------------------------------------------------------
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.dprCap || 2);
    // iOS meldet beim Drehen kurz 0 – nie durch 0 teilen
    const w = Math.max(1, window.innerWidth || 0);
    const h = Math.max(1, window.innerHeight || 0);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    // Nur neu anlegen, wenn sich die Größe wirklich ändert (sonst unnötig leeren)
    if (this.cv.width !== cw) this.cv.width = cw;
    if (this.cv.height !== ch) this.cv.height = ch;
    const minW = w < h ? 520 : 760;
    let scale = h / 540;
    if (w / scale < minW) scale = w / minW;
    this.scale = scale;
    this.dpr = dpr;
    this.W = w / scale;
    this.H = h / scale;
    // Auf Handys ist alles klein: Texte/HUD im Canvas entsprechend größer zeichnen
    this.uiK = clamp(0.85 / scale, 1, 1.5);
    A.setSpriteScale(scale * dpr);
    this.initSnow();
    this.measureUI();
  }

  /** Safe-Area (Notch) und Unterkante der Ton-/Pause-Knöpfe in Spiel-Einheiten messen. */
  measureUI() {
    if (typeof document === 'undefined') return;
    const s = this.scale || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    let l = 0;
    let r = 0;
    let t = 0;
    let b = 0;
    const probe = document.getElementById('safe');
    const pr = probe && probe.getBoundingClientRect();
    if (pr && pr.width > 0 && pr.height > 0) {
      l = Math.max(0, pr.left);
      t = Math.max(0, pr.top);
      r = Math.max(0, w - pr.right);
      b = Math.max(0, h - pr.bottom);
    }
    this.safe = { l: l / s, r: r / s, t: t / s, b: b / s };
    let bottom = 0;
    for (const id of ['btn-pause', 'btn-sound']) {
      const el = document.getElementById(id);
      const br = el && el.getBoundingClientRect();
      if (br && br.height > 0 && br.top < h / 2) bottom = Math.max(bottom, br.bottom);
    }
    // Knöpfe gerade unsichtbar (Menü): Lage aus dem CSS (#hud: top 12px + Safe-Area, 52px hoch)
    if (!bottom) bottom = t + 12 + 52;
    this.hudBottom = bottom / s;
    // Touch: Höhe der Daumen-Knöpfe unten (nur messen, wenn sie gerade zu sehen sind)
    const jb = document.querySelector('#touch [data-btn=jump]');
    const jr = jb && jb.getBoundingClientRect();
    if (jr && jr.height > 0) {
      this.touchBand = clamp((h - jr.top) / s, 0, 100);
      this.touchTop = jr.top / s;
    }
  }

  setMenuScene(idx) {
    // Dieselbe Welt ist schon im Hintergrund (z. B. Karte → Level-Start): nichts neu bauen,
    // sonst springt die Kamera hinter der Karte zurück.
    if (this.state === 'menu' && this.menuIdx === idx && this.world) return;
    const def = LEVELS[idx];
    this.world = new World(def);
    this.bg = buildBackground(def.theme, def.length, def.id * 101);
    this.player = null;
    this.state = 'menu';
    this.cam.y = this.camLimits().max;
    this.menuX = 200;
    this.particles = [];
    this.initSnow();
    this.menuIdx = idx;
    // Weicher Übergang: die neue Welt taucht kurz aus Schnee-Weiß auf (statt hart umzuspringen)
    this.fade = Math.max(this.fade, 0.7);
    this.fadeDir = -1;
  }

  /**
   * Kleines Vorschaubild einer Welt für die Menüs (Levelkarte, Level-Start).
   * Zeichnet die echte Welt in ein eigenes Canvas und stellt danach alles wieder her.
   * o.x = Kamera links (Welt), o.h = sichtbare Höhe (Welt), o.ground = Bodenlinie (0..1 von oben).
   */
  levelThumb(idx, pw = 384, ph = 216, o = {}) {
    const keys = ['ctx', 'W', 'H', 'dpr', 'scale', 'world', 'bg', 'state', 'player', 'snow', 'particles', 'fade', 'shake', 'thumbMode'];
    const save = {};
    for (const k of keys) save[k] = this[k];
    const camX = this.cam.x;
    const camY = this.cam.y;
    const cv = document.createElement('canvas');
    cv.width = pw;
    cv.height = ph;
    try {
      const def = LEVELS[idx];
      const wh = o.h || 380;
      this.ctx = cv.getContext('2d');
      this.H = wh;
      this.W = (wh * pw) / ph;
      this.scale = ph / wh;
      this.dpr = 1;
      this.world = new World(def);
      this.bg = buildBackground(def.theme, def.length, def.id * 101);
      // Geheimnisse nicht verraten: Goldflocke und Teile bleiben unsichtbar
      if (this.world.gold) this.world.gold.got = true;
      for (const pt of this.world.parts) pt.got = true;
      this.state = 'menu';
      this.player = null;
      this.snow = [];
      this.particles = [];
      this.fade = 0;
      this.shake = 0;
      this.thumbMode = true; // für andere Zeichenfunktionen: nur ein Standbild
      const cx = o.x ?? 300;
      this.cam.x = clamp(cx, 0, Math.max(0, this.world.length - this.W));
      this.cam.y = (this.world.ground.heightAt(this.cam.x + this.W * 0.5) ?? 440) - (o.ground ?? 0.78) * this.H;
      this.render();
    } finally {
      for (const k of keys) this[k] = save[k];
      this.cam.x = camX;
      this.cam.y = camY;
    }
    return cv;
  }

  initSnow() {
    const kind = this.bg ? this.bg.th.particles : 'snow';
    let n = kind === 'snow' ? 110 : kind === 'sparkle' ? 50 : 70;
    if (this.calm) n = Math.round(n * 0.5);
    this.snow = [];
    for (let i = 0; i < n; i++) {
      this.snow.push({
        x: Math.random() * (this.W || 1000),
        y: Math.random() * (this.H || 540),
        z: 0.3 + Math.random() * 0.9,
        p: Math.random() * TAU,
      });
    }
  }

  startLevel(idx) {
    const def = LEVELS[idx];
    this.levelIdx = idx;
    this.world = new World(def);
    this.bg = buildBackground(def.theme, def.length, def.id * 101);
    const parts = [];
    for (let i = 0; i < idx; i++) parts.push(...LEVELS[i].parts.map((p) => p.id));
    this.player = new Player(parts);
    this.respawnX = def.start;
    this.placePlayer(def.start);
    this.flakesGot = 0;
    this.flakesTotal = this.world.flakes.length;
    this.particles = [];
    this.banner = null;
    this.msgCooldown = 0;
    this.puffT = 0;
    this.levelT = 0;
    this.deaths = 0;
    this.rescue = null;
    this.afterFail = null;
    this.teachHold = false;
    this.exitT = 0;
    this.acc = 0;
    this.state = 'play';
    this.fade = 1;
    this.fadeDir = -1;
    this.input.clear();
    this.updateCamera(0, true);
    this.initSnow();
    this.resetJuice();
    this.sound.setTheme?.(def.theme);
    this.sound.sfx('jingle');
    this.showBanner(`Level ${def.id}: ${def.name}`, 2.8);
  }

  placePlayer(x) {
    const p = this.player;
    p.reset(x, 0);
    const t = p.groundTarget(this.world.ground);
    p.y = t ? t.y : 300;
    p.onGround = !!t;
    p.support = t ? 'ground' : null;
  }

  pause() {
    if (this.state === 'play') {
      this.state = 'paused';
      this.input.clear();
      return true;
    }
    return false;
  }

  resume() {
    if (this.state === 'paused') {
      this.state = 'play';
      this.acc = 0;
      this.input.clear();
    }
  }

  allParts() {
    return this.world.parts.every((p) => p.got);
  }

  /** queue: warten, bis das aktuelle Banner fertig ist (z. B. Stern nach Teil). */
  showBanner(text, dur = 2.4, icon = null, queue = false) {
    const b = { text, t: 0, dur, icon };
    if (queue && this.banner && this.banner.t < this.banner.dur - 0.6) this.bannerQ.push(b);
    else this.banner = b;
    this.ui?.announce?.(text); // Bildschirmleser (Live-Region)
  }

  // ---------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------
  update(dt) {
    dt = Math.min(dt, 0.1);
    this.t += dt;
    if (this.state === 'menu') {
      this.menuX += dt * 45;
      const span = Math.max(1, this.world.length - this.W - 200);
      const m = this.menuX % (span * 2);
      this.cam.x = 100 + (m < span ? m : span * 2 - m);
      this.cam.y = this.camLimits().max;
      this.updateSnow(dt, 0);
      if (this.fadeDir) {
        this.fade = clamp(this.fade + this.fadeDir * dt * 2.2, 0, 1);
        if (this.fade === 0 && this.fadeDir < 0) this.fadeDir = 0;
      }
      return;
    }
    if (this.state === 'finale') {
      this.updateFinale(dt);
      return;
    }
    if (this.state === 'paused' || this.state === 'complete') {
      this.updateSnow(dt, 0);
      return;
    }
    if (this.hitstop > 0) {
      // kurze Trefferpause: Physik steht, Animationen laufen weiter
      this.hitstop -= dt;
    } else if (dt > 0) {
      // Halb-fester Zeitschritt: jeder Frame wird in n gleich große Schritte <= STEP geteilt.
      // Bei 60 Hz genau 2 × 1/120 s (wie bisher), bei 90/120/144 Hz ruckelfrei ohne Leer-Frames.
      const n = Math.max(1, Math.ceil(dt / STEP - 1e-6));
      const h = dt / n;
      for (let i = 0; i < n; i++) this.fixed(h);
    }

    const p = this.player;
    p.animate(dt, this.world, this.input.left || this.input.right || this.input.jumpHeld);
    this.updateJuice(dt);
    this.updateTalk(dt);
    this.updatePieps(dt);
    const camX0 = this.cam.x;
    this.updateCamera(dt);
    this.updateSnow(dt, this.cam.x - camX0);
    this.updateParticles(dt);
    this.updateSetPieceFx(dt);
    // Das Rätsel zur Goldflocke geht vor: Schilder warten, bis Flocke es gesagt hat
    const hold = !!(this.say && this.say.prio);
    for (const s of this.world.signs) {
      const near = Math.abs(p.x - s.x) < (s.range || 150) && p.state === 'play' && !(p.y > s.maxY) && !hold;
      s.show = clamp(s.show + (near ? dt * 5 : -dt * 4), 0, 1);
      if (s.show > 0.5 && !s.spoken) {
        s.spoken = true;
        this.ui.say?.((this.isTouch && s.sayTouch) || s.say || (this.isTouch && s.touch) || s.text, 'sign');
      }
    }
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    this.msgCooldown -= dt;
    if (this.fadeDir) {
      this.fade = clamp(this.fade + this.fadeDir * dt * 2.2, 0, 1);
      if (this.fade === 0 && this.fadeDir < 0) this.fadeDir = 0;
    }
  }

  fixed(dt) {
    const w = this.world;
    const p = this.player;
    this.levelT += dt;
    w.time += dt;
    w.updatePlatforms(w.time, p);
    w.updateWind(p.x, p.state === 'play' && this.state === 'play');
    const inp = {
      left: this.input.left,
      right: this.input.right,
      jumpHeld: this.input.jumpHeld,
      jump: this.input.takeJump(),
    };
    p.assist = !!this.assist;
    this.rideLock(inp, dt);
    p.step(dt, inp, w);
    this.handleEvents();
    if (this.state === 'exiting') this.updateExit(dt);
    else if (p.state === 'play') this.interact(dt);
    else this.updateDeath(dt);
    this.updateCrows(dt);
    this.updateIcicles(dt);
    for (const s of w.springs) s.sq = Math.max(0, s.sq - dt * 4);
    for (const pt of w.parts) if (pt.fly) pt.fly += dt;
    this.updateSetPieces(dt);
  }

  handleEvents() {
    const p = this.player;
    for (const e of p.events) {
      if (e.type === 'jump') {
        this.sound.sfx('jump');
        this.puffs(p.x, p.y + PHYS.R - 2, 5, 60);
      } else if (e.type === 'land') {
        if (e.impact > 420) {
          this.sound.sfx('land');
          this.puffs(p.x, p.y + PHYS.R - 2, 8, 90);
        }
        if (e.impact > 900) this.addShake(4);
      } else if (e.type === 'plat') {
        this.ringCrystal(e.p);
      }
    }
    p.events.length = 0;
  }

  interact(dt) {
    const p = this.player;
    const w = this.world;
    const R = PHYS.R;
    const def = w.def;

    // Fällt Flocke unrettbar in eine Grube? Dann pfeift es (einmal pro Sturz).
    if (!this.assist && !w.fallWhistle && !p.onGround && p.vy > 0 && this.fallingIntoPit(p)) {
      w.fallWhistle = true;
      this.sound.sfx('whistle');
    }
    if (p.y > def.waterY + (def.pit === 'water' ? 6 : 70)) {
      // Leicht-Modus: eine Blase trägt Flocke zurück zur letzten Laterne
      if (this.assist) this.startRescue();
      else this.kill('sink');
      return;
    }
    // Kopf an die Höhlendecke gestoßen
    if (p.bonk) {
      p.bonk = false;
      this.sound.sfx('bump');
      this.puffs(p.x, p.topY(), 6, 80, '#c9d6f0');
    }
    for (const pl of w.platforms) if (pl.grow < 1) pl.grow = Math.min(1, pl.grow + dt / 0.6);
    this.updateTeach(dt);
    this.updateJumpHint();
    const circles = p.circles();

    for (const f of w.flakes) {
      if (!f.got && hitCircles(circles, f.x, f.y, 14)) {
        f.got = true;
        this.flakesGot++;
        // Flocken-Kette: schnell hintereinander -> Ton steigt
        this.combo = this.levelT - this.lastFlakeT < 0.45 ? this.combo + 1 : 0;
        this.lastFlakeT = this.levelT;
        this.flakePop = 1;
        this.sound.sfx('flake', Math.min(this.combo, 7));
        this.sparkle(f.x, f.y, 7, '#bfe6ff');
        this.checkStars();
      }
    }
    for (const pt of w.parts) {
      if (pt.follow && !pt.got) this.updateFollow(pt, dt);
      if (!pt.got && hitCircles(circles, pt.x, pt.y, this.assist ? 40 : 24)) this.collectPart(pt);
    }
    // Teil übersehen? Freundlich erinnern (einmal pro Teil), der Pfeil zeigt zurück.
    for (const pt of w.parts) {
      if (!pt.got && !pt.nudged && p.x > pt.x + 300) {
        pt.nudged = true;
        this.showBanner(`Huch, ${PART_ACC[pt.id]} vergessen! Roll zurück ←`, 3.2, pt.id);
        this.ui.say?.(`Huch, ${PART_ACC[pt.id]} vergessen! Roll zurück.`, 'banner');
        this.sound.sfx('pop');
      }
    }
    // Geheime Goldflocke
    const gd = w.gold;
    if (gd && !gd.got && hitCircles(circles, gd.x, gd.y, 16)) {
      gd.got = true;
      p.happy = 1.4;
      this.sound.sfx('gold');
      this.sparkle(gd.x, gd.y, 30, '#ffd24a');
      this.sparkle(gd.x, gd.y, 12, '#ffffff');
      this.showBanner('Goldflocke gefunden!', 2.8, 'gold');
      this.addShake?.(3);
      this.goldFound();
    }
    for (const c of w.checkpoints) {
      if (!c.lit && p.x > c.x - 10) {
        c.lit = true;
        this.respawnX = c.x + 30;
        this.sound.sfx('checkpoint');
        this.sparkle(c.x + 15, c.y - 60, 14, '#ffe08a');
      }
    }
    for (const s of w.springs) {
      const bottom = p.y + R;
      if (Math.abs(p.x - s.x) < 25 && (p.onGround || p.vy >= -20) && bottom >= s.y - 24 && bottom <= s.y + 8) {
        p.bounce(PHYS.SPRING_V, true);
        s.sq = 1;
        this.sound.sfx('spring');
        this.sparkle(s.x, s.y - 20, 8, '#ffffff');
      }
    }
    this.updateRamps(dt);
    for (const fi of w.fires) {
      if (fi.out) {
        fi.outT = Math.min(1, (fi.outT || 0) + dt / 0.8);
        continue;
      }
      if (fi.bumpT > 0) {
        fi.bumpT -= dt;
        continue;
      }
      if (hitCircles(circles, fi.x, fi.y - 18, 17)) {
        // Leicht-Modus: nur zurückschubsen statt schmelzen
        if (this.assist) {
          this.fireBump(fi);
          continue;
        }
        this.kill('melt', 'fire', fi);
        return;
      }
    }
    for (const c of w.crows) {
      if (c.state !== 'walk') continue;
      const cx = c.x;
      const cy = c.y - 20;
      const ball = circles[0];
      if (p.vy > 40 && p.y < cy - 4 && dist2(ball.x, ball.y, cx, cy) < (R + 17) * (R + 17)) {
        c.state = 'fly';
        c.vx = (p.x < cx ? 1 : -1) * 160;
        c.vy = -260;
        c.dir = Math.sign(c.vx);
        p.bounce(PHYS.STOMP_V);
        this.sound.sfx('stomp');
        this.addShake(3);
        this.puffs(cx, cy, 10, 120, '#3a3e4f');
        this.floatText('Krah!', cx, cy - 40);
      } else if (p.inv <= 0 && hitCircles(circles, cx, cy, 15)) {
        const d = Math.sign(p.x - cx) || -1;
        p.knock(d);
        // Nie in eine Grube oder ins Feuer schubsen – dann nur hochhüpfen
        if (this.knockUnsafe(p.x, d)) p.vx = d * 110;
        c.dir = -d;
        // Nach dem dritten Zusammenstoß hat die Krähe genug und fliegt weg
        c.bumps = (c.bumps || 0) + 1;
        if (c.bumps >= 3) {
          c.state = 'fly';
          c.vx = -d * 160;
          c.vy = -260;
          c.dir = -d;
          this.floatText('Krah!', cx, cy - 40);
        }
        this.sound.sfx('bump');
        this.puffs(p.x, p.y, 8, 120);
      }
    }
    for (const ic of w.icicles) {
      if (ic.state !== 'fall') continue;
      if (hitCircles(circles, ic.x, ic.y + ic.len - 8, 8)) {
        ic.state = 'broken';
        ic.timer = 2.5;
        this.shards(ic.x, ic.y + ic.len);
        // Leicht-Modus: Der Zapfen zerbricht auf Flockes Kopf – nur ein Schubs
        if (this.assist) {
          const d = Math.sign(p.x - ic.x) || p.facing || 1;
          p.knock(d);
          if (this.knockUnsafe(p.x, d)) p.vx = d * 110;
          this.sound.sfx('crack');
          this.floatText(this.line('icicle'), p.x, p.y - 110);
          this.noteFail('icicle', ic);
          this.giveFailFeedback(0.9);
          continue;
        }
        this.kill('melt', 'icicle', ic);
        return;
      }
    }
    // Ziel
    const ex = w.exit;
    if (p.x > ex.x - 18) {
      if (this.allParts()) {
        this.beginExit();
      } else {
        p.x = ex.x - 18;
        if (p.vx > 0) p.vx = -60;
        // Hilfe: Beim 2. Besuch ohne alle Teile (Leicht-Modus: beim 1.) fliegen sie Flocke nach
        if (!ex.atDoor) {
          ex.atDoor = true;
          ex.visits = (ex.visits || 0) + 1;
          if (ex.visits >= (this.assist ? 1 : 2)) this.partsFollow();
        }
        if (this.msgCooldown <= 0) {
          const miss = w.parts.filter((q) => !q.got);
          const n = miss.length;
          const txt = n === 1 ? `Flocke braucht noch ${PART_ACC[miss[0].id]}!` : `Flocke braucht noch ${['', 'ein', 'zwei', 'drei'][n] || n} Teile!`;
          this.showBanner(txt, 2.8, miss[0].id);
          this.ui.say?.(txt, 'banner');
          this.sound.sfx('deny');
          this.msgCooldown = 3;
        }
      }
    } else if (ex.atDoor && p.x < ex.x - 300) ex.atDoor = false;
    // Schnee-Wölkchen beim Rollen
    this.puffT -= dt;
    if (p.onGround && Math.abs(p.vx) > 170 && this.puffT <= 0) {
      this.puffT = 0.05;
      const col = p.surface === 'ice' ? '#e8f8ff' : '#ffffff';
      this.particles.push({
        x: p.x - Math.sign(p.vx) * 12,
        y: p.y + R - 3,
        vx: -p.vx * 0.15 + (Math.random() - 0.5) * 30,
        vy: -40 - Math.random() * 50,
        g: 200,
        life: 0.45,
        max: 0.45,
        size: 3 + Math.random() * 3,
        color: col,
        kind: 'dot',
      });
    }
  }

  collectPart(pt) {
    const p = this.player;
    pt.got = true;
    p.parts.add(pt.id);
    p.happy = 2.2;
    p.wobV -= 220;
    this.sound.sfx('part');
    this.sparkle(pt.x, pt.y, 26, '#fff3a8');
    this.sparkle(pt.x, pt.y, 14, '#bfe6ff');
    // großer Moment: kurz anhalten, Ring an der Stelle am Körper, Hüpfer, Spruch
    this.hitstop = 0.22;
    this.addShake(3);
    const [ax, ay] = this.partAnchor(pt.id);
    const bx = p.x + (pt.id === 'nase' && p.look < 0 ? -ax : ax);
    const by = p.y + ay;
    this.particles.push({ x: bx, y: by, vx: 0, vy: 0, g: 0, life: 0.55, max: 0.55, size: 10, grow: this.calm ? 20 : 46, color: '#fff3a8', kind: 'ring' });
    if (!this.calm) this.particles.push({ x: bx, y: by, vx: 0, vy: 0, g: 0, life: 0.4, max: 0.4, size: 70, color: 'rgba(255,250,210,0.9)', kind: 'flash' });
    this.sparkle(bx, by, 18, '#fff3a8');
    if (p.onGround) {
      p.vy = -380;
      p.onGround = false;
      p.support = null;
      p.springing = true;
    }
    // Arme: Winken geht nur mit dem rechten Arm; der Spruch zählt die Arme (egal, welcher zuerst kommt)
    const arm = pt.id === 'armL' || pt.id === 'armR';
    const react = arm ? (p.parts.has('armR') ? 'wave' : null) : { hut: 'hat', besen: 'sweep' }[pt.id];
    if (react) p.playAct(react);
    const quote = arm ? PART_QUOTES[p.parts.has('armL') && p.parts.has('armR') ? 'armR' : 'armL'] : PART_QUOTES[pt.id];
    if (quote) this.say = { text: quote, t: -0.3, dur: 2.6 };
    this.piepsCheer('part');
    // Teil fliegt in sein Fach oben im HUD
    this.flyers.push({ id: pt.id, slot: this.world.parts.indexOf(pt), sx: pt.x - this.cam.x, sy: pt.y - this.cam.y, t: 0 });
    const left = this.world.parts.filter((q) => !q.got).length;
    const extra = left === 0 ? ' Jetzt ab ins Iglu!' : '';
    this.showBanner(`${PART_NAMES[pt.id]} gefunden!${extra}`, 3, pt.id);
    this.ui.say?.([`${PART_NAMES[pt.id]} gefunden!`, quote, extra.trim()].filter(Boolean).join(' '), 'part');
  }

  /** Goldflocke gefunden: Flocke staunt, Pieps jubelt auf seinem Kopf; beim ersten Mal sagt ein Banner, wofür sie gut ist. */
  goldFound() {
    const pieps = this.piepsCheer('gold');
    const met = this.piepsMet || !!this.learned?.pieps;
    const text = pieps && !met ? 'Wow! Danke, Pieps!' : 'Wow, die glänzt ja!';
    if (pieps && !met) this.piepsMeet();
    this.say = { text, t: 0.2, dur: 2.4 };
    let spoken = 'Goldflocke gefunden!';
    if (!this.goldTold && !this.learned?.gold) {
      this.goldTold = true;
      const n = LEVELS.filter((l) => l.gold).length;
      const tip = `Sammle alle ${n} für den Gold-Schal!`;
      this.showBanner(tip, 2.8, 'gold', true);
      spoken += ` ${tip}`;
      this.ui.learned?.('gold');
    }
    this.ui.say?.(spoken, 'gold');
  }

  /** Stelle am Körper, an der ein Teil sitzt (relativ zur Mitte der unteren Kugel). */
  partAnchor(id) {
    const p = this.player;
    const mid = p.parts.has('bauch');
    const hy = mid ? -61 : -31;
    const A0 = {
      bauch: [0, -35],
      kopf: [0, hy],
      augen: [0, hy - 4],
      nase: [8, hy],
      mund: [0, hy + 5],
      knoepfe: [0, -35],
      schal: [0, hy + 13],
      armL: [-30, -42],
      armR: [30, -46],
      hut: [0, hy - 22],
      besen: [34, -56],
    };
    return A0[id] || [0, -30];
  }

  // ---------------------------------------------------------------------
  // Flocke: Spielgefühl (Trefferpause, Wackeln, Sterne), Sprechblase, Finale
  // ---------------------------------------------------------------------
  resetJuice() {
    this.stopFinaleInput();
    this.fin = null;
    this.hitstop = 0;
    this.shake = 0;
    this.flyers = [];
    this.slotPop = this.world.parts.map(() => 0);
    this.starPop = [0, 0, 0];
    this.bannerQ = [];
    this.say = null;
    this.sayRect = null;
    this.signRects = [];
    this.combo = 0;
    this.lastFlakeT = -9;
    this.flakePop = 0;
    this.windK = 0;
    this.lastStars = this.starsFor(0, this.flakesTotal);
  }

  /** Ist gerade ein Hinweisschild zu lesen? Schilder gehen vor Flockes Sprech- und Denkblase. */
  signUp() {
    return this.world.signs.some((s) => s.show > 0.3);
  }

  /** Liegt ein Bildschirm-Rechteck (Mitte cx, Oberkante y, halbe Breite hw, Höhe h) auf Flockes Körper? */
  coversFlocke(cx, y, hw, h) {
    const p = this.player;
    if (!p || p.alpha <= 0) return false;
    const px = p.x - this.cam.x;
    return cx + hw > px - PHYS.R && cx - hw < px + PHYS.R && y + h > p.topY() - this.cam.y && y < p.y + PHYS.R - this.cam.y;
  }

  /** Unterkante des Banners oben in der Mitte (Bildschirm). */
  bannerBottom() {
    const k = this.uiK || 1;
    const sf = this.safe || {};
    return Math.max(12 + (sf.t || 0) + 60 * k, this.hudBottom || 0) + 12 + 56 * k;
  }

  /** Bildschirm wackeln lassen (nicht bei „Ruhige Bilder“). */
  addShake(a) {
    if (this.calm) return;
    this.shake = Math.max(this.shake || 0, a);
  }

  starsFor(got, total) {
    const r = total ? got / total : 1;
    return 1 + (r >= 0.5 ? 1 : 0) + (r >= 0.9 ? 1 : 0);
  }

  checkStars() {
    const st = this.starsFor(this.flakesGot, this.flakesTotal);
    if (st <= this.lastStars) return;
    this.lastStars = st;
    this.starPop[st - 1] = 1;
    this.sound.sfx('star', st);
    this.showBanner(st >= 3 ? 'Alle Sterne! Super!' : 'Neuer Stern!', 2, 'star', true);
  }

  /** Läuft jedes Bild (auch in der Trefferpause). */
  updateJuice(dt) {
    this.shake = this.shake > 0.05 ? this.shake * Math.exp(-dt * 12) : 0;
    this.flakePop = Math.max(0, (this.flakePop || 0) - dt * 5);
    for (let i = 0; i < 3; i++) this.starPop[i] = Math.max(0, this.starPop[i] - dt * 1.6);
    for (let i = 0; i < this.slotPop.length; i++) this.slotPop[i] = Math.max(0, this.slotPop[i] - dt);
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      f.t += dt;
      if (f.t >= FLY_T) {
        this.flyers.splice(i, 1);
        this.slotPop[f.slot] = 0.35;
        this.sound.sfx('pop');
      }
    }
    const p = this.player;
    if (this.say) {
      const sy = this.say;
      if (p && sy.x0 === undefined) sy.x0 = p.x;
      if (this.signUp() && !sy.prio) {
        // Schilder gehen vor: War der Spruch schon zu lesen, ist er vorbei.
        // Sonst wartet er (höchstens 4 s) und kommt danach von vorn.
        if (sy.t > 0.5) this.say = null;
        else {
          if (sy.t > 0) {
            sy.t = 0;
            sy.side = 0;
            sy.seen = true;
          }
          sy.wait = (sy.wait || 0) + dt;
          if (sy.wait > 4) this.say = null;
        }
      } else {
        sy.t += dt;
        if (sy.t > sy.dur) this.say = null;
      }
      // Wartet der Spruch noch, aber Flocke ist längst weitergerollt: Dann passt er nicht mehr
      // (schon kurz gezeigt: nicht weit weg noch einmal von vorn)
      if (this.say && sy.t <= 0 && p && Math.abs(p.x - sy.x0) > (sy.seen ? 300 : 500)) this.say = null;
    }
    if (!this.banner && this.bannerQ.length) this.banner = this.bannerQ.shift();
    if (!p || p.state !== 'play' || this.state !== 'play') return;
    if (p.idleSay) {
      this.floatText(p.idleSay, p.x - 30, p.topY() - 20);
      p.idleSay = null;
    }
    if (p.act && p.act.name === 'sweep' && Math.random() < dt * 14) this.puffs(p.x + 52, p.y + 8, 2, 70);
    for (const fi of this.world.fires) {
      if (!fi.warned && !fi.out && Math.abs(p.x - fi.x) < 110 && Math.abs(p.y - fi.y) < 170) {
        fi.warned = true;
        this.floatText('Puh, heiß!', p.x, p.topY() - 30);
      }
    }
  }

  /** Zufälliger Spruch aus MISHAP_LINES[key], LINES[key] oder IDLE_LINES ('idle') – nie zweimal hintereinander derselbe. */
  line(key) {
    const list = key === 'idle' ? IDLE_LINES : MISHAP_LINES[key] || LINES[key];
    if (!list || !list.length) return '';
    const last = (this.lastLine || (this.lastLine = {}))[key];
    let s = list[Math.floor(Math.random() * list.length)];
    if (list.length > 1 && s === last) s = list[(list.indexOf(s) + 1) % list.length];
    this.lastLine[key] = s;
    return s;
  }

  /**
   * Flocke redet von sich aus (sparsam): Sprüche an bestimmten Orten (mit Höhlen-Echo), nach langem
   * Stillstand, und bei Wiederholung eines Levels flüstert er das Rätsel zur Goldflocke.
   */
  updateTalk(dt) {
    const p = this.player;
    const w = this.world;
    if (!p || !w || this.state !== 'play') return;
    const tk = w.talk || (w.talk = { echo: [], riddle: false, idle: false });
    // Echo in der Höhle: kommt etwas später und weiter hinten leiser zurück
    for (let i = tk.echo.length - 1; i >= 0; i--) {
      const e = tk.echo[i];
      e.t -= dt;
      if (e.t > 0) continue;
      tk.echo.splice(i, 1);
      const k = this.uiK || 1;
      this.particles.push({ x: p.x + e.dx, y: p.topY() - 50, vx: 0, vy: -25, g: 0, life: 1.4, max: 1.4, size: Math.round(e.size * k), color: 'rgba(225,235,255,0.85)', kind: 'text', text: e.text });
    }
    if (p.state !== 'play') return;
    const free = !this.say && !this.signUp();
    // Rätsel zur Goldflocke, wenn das Level schon geschafft ist, die Goldflocke aber noch fehlt:
    // Flocke flüstert es, sobald er in die Nähe der Goldflocke kommt (L1: gleich am Anfang).
    const gd = w.gold;
    // Kam ein anderer Spruch dazwischen, bevor das Rätsel richtig zu lesen war? Dann später noch einmal.
    if (tk.riddleSay && this.say !== tk.riddleSay) {
      if (tk.riddleSay.t < 1.5) tk.riddle = false;
      tk.riddleSay = null;
    }
    if (!tk.riddle && gd && p.x > gd.x - 700) {
      const info = this.ui.levelInfo?.(this.levelIdx);
      const hint = w.def.goldHint;
      if (!info || !info.played || info.gold || !hint || gd.got || p.x > gd.x + 450) tk.riddle = true;
      else if (!this.say) {
        tk.riddle = true;
        // Vorrang vor Schildern (die blenden kurz aus und warten); beim Level-Start erst, wenn das Bild da ist
        this.say = { text: hint, t: Math.min(-0.2, this.levelT - 0.6), dur: 3.4, prio: true };
        tk.riddleSay = this.say;
        this.ui.say?.(hint, 'gold');
      }
    }
    for (const q of w.quips || []) {
      if (q.done || p.x < q.x) continue;
      // falsches Teil oder schon zu weit weg: dann passt der Spruch nicht mehr
      if ((q.has && !p.parts.has(q.has)) || p.x > q.x + 260) q.done = true;
      if (q.done || !free) continue;
      q.done = true;
      this.say = { text: q.text, t: 0, dur: 2.2, wait: 3 };
      if (q.echo) tk.echo = [{ t: 0.9, dx: 150, size: 19, text: 'Hallo-o-o …' }, { t: 1.7, dx: 270, size: 15, text: '… o-o-o …' }];
    }
    // Lange nichts los? Flocke meldet sich (einmal pro Pause)
    if (p.idleT < 1) tk.idle = false;
    else if (p.idleT > 15 && !tk.idle && free) {
      tk.idle = true;
      this.say = { text: this.line('idle'), t: 0, dur: 2.6 };
    }
  }

  /** Feuerwerk-Rakete platzt. */
  firework(x, y, quiet) {
    const pal = ['#ff6b6b', '#ffd93b', '#6bd88a', '#5ab0ff', '#c58bff', '#ff9ad5'];
    const c1 = pal[Math.floor(Math.random() * pal.length)];
    const c2 = pal[Math.floor(Math.random() * pal.length)];
    const n = this.calm ? 24 : 44; // Ruhige Bilder: weniger Funken, kein heller Blitz
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.12;
      const sp = (i % 2 ? 230 : 150) + Math.random() * 80;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: 55,
        drag: 1.5,
        life: 1.4,
        max: 1.4,
        size: 4 + Math.random() * 4,
        color: i % 3 ? c1 : c2,
        kind: 'spark',
      });
    }
    if (!this.calm) this.particles.push({ x, y, vx: 0, vy: 0, g: 0, life: 0.4, max: 0.4, size: 130, color: 'rgba(255,250,220,0.9)', kind: 'flash' });
    this.particles.push({ x, y, vx: 0, vy: 0, g: 0, life: 0.55, max: 0.55, size: 8, grow: this.calm ? 60 : 110, color: c1, kind: 'ring' });
    if (!quiet) this.sound.sfx('firework');
  }

  /** Großes Finale nach dem letzten Level (Vertrag 5). onDone() kommt nach ~6 s oder beim Antippen. */
  startFinale(onDone) {
    const w = this.world;
    const ex = w.exit;
    const all = LEVELS.flatMap((l) => l.parts.map((q) => q.id));
    for (const q of w.parts) q.got = true;
    this.player = new Player(all);
    const p = this.player;
    this.placePlayer(ex.x - 115);
    p.state = 'finale';
    p.happy = 99;
    p.look = 0.3;
    this.resetJuice();
    this.state = 'finale';
    this.acc = 0;
    this.banner = null;
    for (const s of w.signs) s.show = 0;
    const fin = { t: 0, onDone, done: false, hop: 0.9, fw: 0.3, act: 0.2, n: 0, gy: p.y, rockets: [], said: false, down: null };
    // Nur ein frischer Druck nach 1,5 s beendet das Finale: keine gehaltene Taste,
    // kein Loslassen des Sprung-Fingers, kein Tipp auf den Ton-Knopf.
    fin.skip = (e) => {
      if (this.fin !== fin || fin.done || this.state !== 'finale') return;
      if (e.type === 'keydown') {
        if (e.repeat || fin.t < 1.5 || !['Enter', 'NumpadEnter', 'Space', 'Escape'].includes(e.code)) return;
        this.endFinale();
      } else if (e.type === 'pointerdown') {
        const onButton = e.target && e.target.closest && e.target.closest('button, #hud');
        fin.down = fin.t >= 1.5 && !onButton ? e.pointerId : null;
      } else if (fin.down !== null && e.pointerId === fin.down) {
        // nach dem Loslassen kurz warten, damit derselbe Tipp keinen Knopf auf der nächsten Seite trifft
        fin.down = null;
        setTimeout(() => this.fin === fin && this.endFinale(), 150);
      }
    };
    this.fin = fin;
    window.addEventListener('pointerdown', fin.skip);
    window.addEventListener('pointerup', fin.skip);
    window.addEventListener('keydown', fin.skip);
    this.cam.x = clamp(p.x - this.W * 0.5, 0, Math.max(0, w.length - this.W));
    const lim = this.camLimits();
    this.cam.y = clamp(p.y - this.H * 0.62, lim.min, lim.max);
    this.fade = 1;
    this.fadeDir = -1;
    this.showBanner('Hurra! Flocke ist wieder ganz!', 5.4);
    this.sound.duck?.(6.5);
    this.sound.sfx('fanfare');
    this.sparkle(p.x, p.y - 50, 30, '#fff3a8');
  }

  updateFinale(dt) {
    const f = this.fin;
    const p = this.player;
    if (!f || !p) return;
    f.t += dt;
    // vor Freude hüpfen
    if (p.onGround) {
      f.hop -= dt;
      if (f.hop <= 0) {
        f.hop = 1.2;
        p.vy = -420;
        p.onGround = false;
      }
    } else {
      p.vy += PHYS.GRAV * dt;
      p.y += p.vy * dt;
      if (p.y >= f.gy) {
        p.y = f.gy;
        p.vy = 0;
        p.onGround = true;
        this.puffs(p.x, p.y + PHYS.R - 2, 6, 80);
      }
    }
    p.cheer += ((p.onGround ? 0 : 1) - p.cheer) * Math.min(1, dt * 10);
    f.act -= dt;
    if (f.act <= 0) {
      f.act = 1.9;
      p.playAct(['wave', 'hat', 'wave', 'sweep'][f.n++ % 4]);
    }
    p.facing = Math.sin(f.t * 1.2 + 0.6) >= 0 ? 1 : -1;
    p.animate(dt, null, true);
    this.updatePieps(dt);
    // Raketen steigen auf und platzen
    f.fw -= dt;
    if (f.fw <= 0) {
      f.fw = f.done ? 1.1 : 0.45;
      // abwechselnd links und rechts neben Flocke (nicht auf ihm), und unter dem „Hurra!“-Banner statt dahinter
      let side = (f.side = -(f.side || 1));
      const lo = this.cam.x + 40;
      const hi = this.cam.x + this.W - 40;
      if ((side > 0 ? hi - p.x : p.x - lo) < 190) side = -side; // auf dieser Seite ist kein Platz
      const rx = clamp(p.x + side * (150 + Math.random() * this.W * 0.3), lo, hi);
      const gy = this.world.ground.heightAt(rx);
      const top = this.banner ? Math.max(this.bannerBottom() + 40, this.H * 0.12) : this.H * 0.08;
      f.rockets.push({
        x: rx,
        y: Math.min(gy ?? Infinity, this.cam.y + this.H + 10),
        ty: this.cam.y + top + Math.random() * this.H * (this.banner ? 0.2 : 0.3),
        vy: -720 - Math.random() * 160,
      });
    }
    for (let i = f.rockets.length - 1; i >= 0; i--) {
      const r = f.rockets[i];
      r.y += r.vy * dt;
      this.particles.push({ x: r.x + (Math.random() - 0.5) * 3, y: r.y, vx: (Math.random() - 0.5) * 24, vy: 40, g: 0, life: 0.22, max: 0.22, size: 2.4, color: '#fff3c0', kind: 'dot' });
      if (r.y <= r.ty) {
        f.rockets.splice(i, 1);
        this.firework(r.x, r.ty, f.done);
      }
    }
    if (!f.said && f.t > 2.2) {
      f.said = true;
      this.say = { text: 'Danke fürs Helfen! Juhu!', t: 0, dur: 3 };
    }
    this.updateParticles(dt);
    this.updateSnow(dt, 0);
    this.updateJuice(dt);
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    if (this.fadeDir) {
      this.fade = clamp(this.fade + this.fadeDir * dt * 2.2, 0, 1);
      if (this.fade === 0 && this.fadeDir < 0) this.fadeDir = 0;
    }
    if (!f.done && f.t > 6.2) this.endFinale();
  }

  endFinale() {
    const f = this.fin;
    if (!f || f.done) return;
    f.done = true;
    this.stopFinaleInput();
    this.banner = null;
    this.say = null;
    const cb = f.onDone;
    f.onDone = null;
    if (cb) cb();
  }

  stopFinaleInput() {
    const f = this.fin;
    if (f && f.skip) {
      window.removeEventListener('pointerdown', f.skip);
      window.removeEventListener('pointerup', f.skip);
      window.removeEventListener('keydown', f.skip);
      f.skip = null;
    }
  }

  /** Bildschirm-Position von HUD-Fach i (für fliegende Teile). */
  slotPos(i) {
    const k = this.uiK || 1;
    const sf = this.safe || {};
    return { x: 12 + (sf.l || 0) + (20 + i * 46) * k, y: 12 + (sf.t || 0) + 30 * k, k };
  }

  /** Fünfzackiger Stern (wie auf dem Geschafft-Bildschirm). */
  star5(ctx, x, y, r, fill, stroke = null) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.47 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  /** Fliegende Teile, Flockes Sprech- und Denkblase, Hinweis im Finale (Bildschirm-Koordinaten). */
  drawJuice(ctx) {
    const k = this.uiK || 1;
    const scarf = this.look && this.look.scarf;
    for (const f of this.flyers) {
      // erst kurz hochhüpfen, dann ins Fach sausen
      const u = clamp(f.t / FLY_T, 0, 1);
      const e = u * u * (3 - 2 * u);
      const to = this.slotPos(f.slot);
      const x = f.sx + (to.x - f.sx) * e;
      const y = f.sy + (to.y - f.sy) * u * u - 60 * Math.sin(Math.PI * u);
      const s = 1.25 + (0.78 * to.k - 1.25) * e;
      A.glow(ctx, x, y, 46 * s, 'rgba(255,245,180,0.9)', 1 - u * 0.5);
      A.drawPart(ctx, f.id, x, y, s, scarf);
    }
    const p = this.player;
    this.sayRect = null;
    if (!p || p.alpha <= 0) return;
    const signUp = this.signUp();
    if (this.say && this.say.t > 0 && !signUp && p.state !== 'sink' && p.state !== 'melt' && p.state !== 'rescue') {
      const sy = this.say;
      const a = clamp(Math.min(sy.t / 0.15, (sy.dur - sy.t) / 0.3), 0, 1);
      const pop = sy.t < 0.25 && !this.calm ? 0.7 + 0.3 * Math.sin((sy.t / 0.25) * Math.PI * 0.5) * 1.06 : 1;
      // einmal neben Flocke gerückt, bleibt der Spruch dort (kein Hin- und Herspringen)
      sy.side = this.drawBubble(ctx, sy.text, null, a, pop, k, sy.side);
    } else if (this.state === 'play' && p.state === 'play' && p.idleT > 6 && this.world.parts.some((q) => !q.got) && !signUp) {
      // Denkblase: Welches Teil fehlt noch? (das nächste)
      let best = null;
      for (const q of this.world.parts) if (!q.got && (!best || Math.abs(q.x - p.x) < Math.abs(best.x - p.x))) best = q;
      this.drawBubble(ctx, null, best.id, clamp((p.idleT - 6) / 0.4, 0, 1), 1, k);
    }
    const f = this.fin;
    if (this.state === 'finale' && f && !f.done && f.t > 1.5) {
      const sf = this.safe || {};
      ctx.save();
      ctx.globalAlpha = Math.min(1, (f.t - 1.5) / 0.5) * (this.calm ? 1 : 0.75 + 0.25 * Math.sin(this.t * 4));
      ctx.font = `bold ${Math.round(16 * k)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(30,45,95,0.9)';
      const txt = this.isTouch ? 'Tippen zum Weitermachen' : 'Leertaste zum Weitermachen';
      const ty = this.H - 26 * k - (sf.b || 0);
      ctx.strokeText(txt, this.W / 2, ty);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(txt, this.W / 2, ty);
      ctx.restore();
    }
  }

  /**
   * Blase über Flocke: Sprechblase (text) oder Denkblase (Teil + „?“).
   * Passt sie nicht über seinen Kopf (z. B. unter dem Banner), sitzt sie neben ihm (side ±1) – nie auf ihm.
   * Gibt die benutzte Seite zurück (0 = über dem Kopf).
   */
  drawBubble(ctx, text, partId, a, pop, k, side = 0) {
    const p = this.player;
    const sf = this.safe || {};
    const think = !text;
    ctx.save();
    ctx.font = `bold 17px ${FONT}`;
    const w = think ? 76 : ctx.measureText(text).width + 28;
    const h = think ? 46 : 38;
    const px = p.x - this.cam.x;
    const top = p.topY() - this.cam.y - (this.piepsOnHead() ? 26 : 0);
    const hudB = Math.max(12 + (sf.t || 0) + 60 * k, this.hudBottom || 0);
    const minY = (this.banner ? this.bannerBottom() : hudB) + 8;
    const above = top - (think ? 30 : 18) * k - h * k;
    const lo = (w * k) / 2 + 8 + (sf.l || 0);
    const hi = this.W - (w * k) / 2 - 8 - (sf.r || 0);
    if (!side && above < minY) side = px < this.W / 2 ? 1 : -1;
    const cx = clamp(side ? px + side * (PHYS.R + 12 + (w * k) / 2) : px + (think ? 34 * k : 0), lo, hi);
    const cy = side ? clamp(top + (h * k) / 2, minY + (h * k) / 2, this.H - (h * k) / 2 - 8) : above + (h * k) / 2;
    // merken (Welt-Koordinaten, mit Spitze): Schwebetexte weichen der Blase aus
    this.sayRect = { x0: cx - (w * k) / 2 + this.cam.x, x1: cx + (w * k) / 2 + this.cam.x, y0: cy - (h * k) / 2 + this.cam.y, y1: cy + (h * k) / 2 + 12 * k + this.cam.y };
    ctx.globalAlpha = a;
    ctx.translate(cx, cy);
    ctx.scale(k * pop, k * pop);
    const tx = clamp((px - cx) / (k * pop), -w / 2 + 14, w / 2 - 14);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#7aa3d6';
    ctx.fillStyle = 'rgba(255,255,255,0.97)';
    if (think) {
      // Wolke aus Kreisen, dazu kleine Bläschen zum Kopf hin
      const blobs = [[-22, 2, 16], [0, -8, 19], [22, 1, 16], [-8, 10, 14], [12, 11, 14]];
      for (const [bx, by, r] of blobs) {
        A.circle(ctx, bx, by, r);
        ctx.stroke();
      }
      for (const [bx, by, r] of blobs) {
        A.circle(ctx, bx, by, r);
        ctx.fill();
      }
      const dy = (top - cy) / (k * pop);
      const hx = (px - cx) / (k * pop) + side * 18;
      const hy = (top + 14 * k - cy) / (k * pop);
      for (const [f, r] of [[0.45, 5], [0.75, 3.5]]) {
        if (side) A.circle(ctx, (-side * w) / 2 + (hx + (side * w) / 2) * f, hy * f, r);
        else A.circle(ctx, tx * f * 0.6 - 8 * f, h / 2 + (dy - h / 2) * f, r);
        ctx.fill();
        ctx.stroke();
      }
      A.drawPart(ctx, partId, -8, 2, 0.6, this.look && this.look.scarf);
      ctx.fillStyle = '#3a6fb8';
      ctx.font = `bold 22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 22, 2);
    } else {
      A.rr(ctx, -w / 2, -h / 2, w, h, 16);
      ctx.fill();
      ctx.stroke();
      // Spitze zeigt zu Flocke: nach unten – oder von der Seite zu seinem Kopf
      const ty = clamp((top + 16 * k - cy) / (k * pop), -h / 2 + 12, h / 2 - 12);
      const tail = (d) => {
        ctx.beginPath();
        if (side) {
          ctx.moveTo((-side * w) / 2 + side * d, ty - 8);
          ctx.lineTo((-side * w) / 2 - side * 11, ty);
          ctx.lineTo((-side * w) / 2 + side * d, ty + 8);
        } else {
          ctx.moveTo(tx - 8, h / 2 - d);
          ctx.lineTo(tx, h / 2 + 11);
          ctx.lineTo(tx + 8, h / 2 - d);
        }
      };
      tail(1);
      ctx.closePath();
      ctx.fill();
      tail(0);
      ctx.stroke();
      ctx.fillStyle = '#244a78';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 1);
    }
    ctx.restore();
    return side;
  }

  /** obj: das Feuer bzw. der Eiszapfen, an dem es passiert ist (für Tipp und Hilfe). */
  kill(type, cause = '', obj = null) {
    const p = this.player;
    const def = this.world.def;
    p.state = type;
    p.stateT = 0;
    p.vx = 0;
    p.vy = 0;
    p.onGround = false;
    p.support = null;
    this.deaths++;
    // Kein fröhlicher Teile-Spruch über dem Platsch
    this.say = null;
    if (this.world.jumpHint) this.world.jumpHint.jumped = false;
    this.setJumpHint(false);
    if (type === 'sink') {
      const gp = this.world.gaps.find((q) => p.x > q.x0 - 40 && p.x < q.x1 + 40);
      if (gp) this.noteFail('pit', gp);
      if (def.pit === 'water') {
        this.splash(p.x, def.waterY);
        this.sound.sfx('splash');
        this.floatText(this.line('water'), p.x, def.waterY - 60);
      } else {
        // Der Pfiff beim Fallen (interact) ist hier der Ton – kein zusätzlicher „falsch“-Ton
        if (!this.world.fallWhistle) this.sound.sfx('whistle');
        this.floatText(this.line('chasm'), p.x, p.y - 160);
      }
    } else {
      if (obj) this.noteFail(cause === 'icicle' ? 'icicle' : 'fire', obj);
      // „Puh, heiß!“ nicht unter „Autsch, zu heiß!“ stehen lassen
      this.particles = this.particles.filter((q) => !(q.kind === 'text' && q.text === 'Puh, heiß!'));
      this.sound.sfx(cause === 'icicle' ? 'crack' : 'sizzle');
      this.steam(p.x, p.y);
      this.floatText(this.line(cause === 'icicle' ? 'icicle' : 'fire'), p.x, p.y - 110);
    }
  }

  /**
   * Fehlversuch an einer Stelle (Grube, Feuer, Eiszapfen) zählen – Vertrag 3.
   * Normal: 1. Mal „Nochmal!“, 2. Mal ein Tipp, 3. Mal Hilfe. Leicht-Modus: 1. Mal Tipp, 2. Mal Hilfe.
   * Hilfe: Schneebrücke über kleine Gruben, Schollen/Wolken halten still, Feuer geht aus, Zapfen ist weg.
   */
  noteFail(kind, obj) {
    const need = this.assist ? 2 : 3;
    const n = (obj.fails = (obj.fails || 0) + 1);
    let help = null;
    let tip = kind;
    if (kind === 'pit') {
      const over = this.world.platforms.filter((q) => !q.bridge && q.bx < obj.x1 && q.bx + q.w > obj.x0);
      if (!over.length && obj.x1 - obj.x0 <= 320) help = 'bridge';
      else if (over.some((q) => q.move)) help = 'still';
      if (over.some((q) => q.kind === 'cloud')) tip = 'cloud';
      else if (over.some((q) => q.kind === 'floe' || q.kind === 'iceblock')) tip = 'floe';
    } else help = kind === 'fire' ? 'out' : 'off';
    if (help && n >= need && !obj.helped) {
      obj.helped = true;
      this.afterFail = { help, obj };
    } else if (n === need - 1 || (n >= need && (n - need) % 2 === 0)) this.afterFail = { tip };
    else this.afterFail = { back: true };
  }

  /** Nach dem Wiedererscheinen (oder beim Schubser – dann wartet der Tipp, bis „Zisch!“ weg ist). */
  giveFailFeedback(wait = 0) {
    const f = this.afterFail;
    this.afterFail = null;
    if (!f) return;
    if (f.help) {
      this.applyHelp(f.help, f.obj);
    } else if (f.tip) {
      const list = TIPS[f.tip] || TIPS.pit;
      const text = list[this.isTouch ? 0 : 1] || list[0];
      this.say = { text, t: 0.1 - wait, dur: 3.4 };
      this.ui.say?.(text, 'hint');
    } else {
      this.say = { text: this.line('back'), t: 0.2, dur: 1.6 };
    }
  }

  applyHelp(help, obj) {
    const w = this.world;
    let text = '';
    let hx = obj.x;
    let hy = obj.y - 30;
    if (help === 'bridge') {
      const y = Math.min(obj.y0, obj.y1);
      const x = obj.x0 - 8;
      w.platforms.push({ x, y, w: obj.x1 - obj.x0 + 16, kind: 'bridge', bridge: true, grow: 0, bx: x, by: y, px: x, py: y, dx: 0, dy: 0 });
      obj.bridge = true;
      text = 'Eine Schneebrücke für dich!';
      hx = (obj.x0 + obj.x1) / 2;
      hy = y - 16;
    } else if (help === 'still') {
      const over = w.platforms.filter((q) => q.move && q.bx < obj.x1 && q.bx + q.w > obj.x0);
      for (const q of over) q.still = true;
      text = over.some((q) => q.kind === 'cloud') ? 'Die Wolken halten jetzt still!' : 'Die Schollen halten jetzt still!';
      hx = (obj.x0 + obj.x1) / 2;
      hy = Math.min(obj.y0, obj.y1);
    } else if (help === 'out') {
      obj.out = true;
      obj.outT = 0;
      text = 'Der Wind hat das Feuer ausgepustet!';
      this.puffs(obj.x - 30, obj.y - 30, 14, 160);
      this.steam(obj.x, obj.y - 10, 10);
    } else if (help === 'off') {
      obj.off = true;
      if (obj.state !== 'broken') {
        obj.state = 'broken';
        this.shards(obj.x, obj.top + obj.len);
      }
      text = 'Der Eiszapfen ist weg!';
      hy = obj.top + 30;
    }
    // Die Hilfe ersetzt den Tipp (der passt jetzt nicht mehr)
    this.say = null;
    this.sound.sfx('rescue');
    this.sparkle(hx, hy, 18, '#ffffff');
    this.showBanner(text, 3.2);
    this.ui.say?.(text, 'banner');
  }

  /** Leicht-Modus: Flocke fällt nicht hinein, eine Blase trägt ihn zur letzten Laterne zurück. */
  startRescue() {
    const p = this.player;
    const w = this.world;
    const def = w.def;
    const gp = w.gaps.find((q) => p.x > q.x0 - 40 && p.x < q.x1 + 40);
    if (gp) this.noteFail('pit', gp);
    const tx = this.respawnX;
    const tg = p.groundTarget.call({ x: tx }, w.ground);
    p.state = 'rescue';
    p.stateT = 0;
    p.vx = 0;
    p.vy = 0;
    p.onGround = false;
    p.support = null;
    p.carry = 0;
    this.rescue = { x0: p.x, y0: p.y, x1: tx, y1: tg ? tg.y : p.y, t: 0, dur: clamp(Math.abs(tx - p.x) / 900, 0.9, 1.6) };
    this.say = null;
    if (w.jumpHint) w.jumpHint.jumped = false;
    this.setJumpHint(false);
    if (def.pit === 'water') {
      this.splash(p.x, def.waterY);
      this.sound.sfx('splash');
    }
    this.sound.sfx('bubble');
    this.floatText(this.line('bubble'), p.x, Math.min(p.y, def.waterY) - 90);
  }

  updateRescue(dt) {
    const p = this.player;
    const r = this.rescue;
    if (!r) {
      this.placePlayer(this.respawnX);
      return;
    }
    r.t += dt;
    const u = clamp(r.t / r.dur, 0, 1);
    const e = u * u * (3 - 2 * u);
    p.x = r.x0 + (r.x1 - r.x0) * e;
    // Ruhige Bewegung (calm): flacher Bogen
    p.y = r.y0 + (r.y1 - r.y0) * e - (this.calm ? 30 : 110) * Math.sin(Math.PI * u);
    if (u >= 1) {
      this.rescue = null;
      this.placePlayer(r.x1);
      p.inv = 1;
      p.freeze = PHYS.FREEZE;
      p.wobV -= 200;
      this.world.fallWhistle = false;
      // Blase platzt
      this.sound.sfx('pop');
      this.particles.push({ x: p.x, y: p.y - 20, vx: 0, vy: 0, g: 0, life: 0.35, max: 0.35, size: 40, grow: 40, color: '#ffffff', kind: 'ring' });
      this.sparkle(p.x, p.y - 30, 16, '#ffffff');
      this.giveFailFeedback();
    }
  }

  /** Seifenblase um Flocke (Weltkoordinaten, nach Flocke gezeichnet). */
  drawRescue(ctx, p) {
    const r = this.rescue;
    if (!r) return;
    const top = p.topY();
    const k = clamp(r.t / 0.2, 0, 1);
    const rad = ((p.y + PHYS.R - top) / 2 + 14) * (0.6 + 0.4 * k);
    A.rescueBubble(ctx, p.x, (p.y + PHYS.R + top) / 2, rad, this.t, k);
  }

  /** Leicht-Modus: Das Feuer schubst Flocke nur zurück. */
  fireBump(fi) {
    const p = this.player;
    const d = Math.sign(p.x - fi.x) || -1;
    p.knock(d);
    p.vx = d * 300;
    if (this.knockUnsafe(p.x, d)) p.vx = d * 110;
    fi.bumpT = 0.6;
    this.particles = this.particles.filter((q) => !(q.kind === 'text' && q.text === 'Puh, heiß!'));
    this.sound.sfx('sizzle');
    this.steam(p.x, p.y, 8);
    // Mit gehaltenem ▶ rollt Flocke gleich wieder hin: Das zählt erst nach einer Weile als neuer Versuch
    // (sonst kommt die Hilfe, bevor der Tipp zu lesen war, und die Texte stapeln sich)
    if (this.levelT - (fi.failT ?? -9) < 1.6) return;
    fi.failT = this.levelT;
    this.floatText(this.line('bump'), p.x, p.y - 110);
    this.noteFail('fire', fi);
    this.giveFailFeedback(0.9);
  }

  /** Hilfe: Fehlende Teile fliegen Flocke bis kurz vor das Iglu nach. */
  partsFollow() {
    const w = this.world;
    const ex = w.exit;
    const miss = w.parts.filter((q) => !q.got && !q.follow);
    if (!miss.length) return;
    miss.forEach((pt, i) => {
      const x = ex.x - 140 - i * 60;
      const gy = w.ground.heightAt(x) ?? ex.y;
      pt.follow = { x0: pt.x, y0: pt.y, x1: x, y1: gy - 60, t: 0, dur: clamp(Math.abs(x - pt.x) / 1500, 0.9, 2) };
    });
    const plural = miss.length > 1 || miss[0].id === 'augen' || miss[0].id === 'knoepfe';
    const text = `Hui! ${miss.map((q) => PART_NAMES[q.id]).join(' und ')} ${plural ? 'fliegen' : 'fliegt'} dir nach!`;
    this.showBanner(text, 3.2, miss[0].id);
    this.ui.say?.(text, 'hint');
    this.sound.sfx('rescue');
    this.msgCooldown = 3.5;
  }

  updateFollow(pt, dt) {
    const f = pt.follow;
    if (f.t >= f.dur) return;
    f.t = Math.min(f.dur, f.t + dt);
    const u = f.t / f.dur;
    const e = u * u * (3 - 2 * u);
    pt.x = f.x0 + (f.x1 - f.x0) * e;
    pt.y = f.y0 + (f.y1 - f.y0) * e - (this.calm ? 30 : 120) * Math.sin(Math.PI * u);
    if (Math.random() < dt * 30) this.sparkle(pt.x, pt.y, 1, '#fff3a8');
  }

  updateDeath(dt) {
    const p = this.player;
    if (p.state === 'rescue') {
      this.updateRescue(dt);
      return;
    }
    p.stateT += dt;
    if (p.state === 'sink') {
      p.y += 70 * dt;
      p.alpha = Math.max(0, 1 - p.stateT * 2);
    } else if (p.state === 'melt' && Math.random() < 0.3) {
      this.steam(p.x, p.y, 1);
    }
    if (p.stateT > 1.05) {
      this.placePlayer(this.respawnX);
      p.inv = 1.4;
      p.freeze = PHYS.FREEZE; // gehaltene Taste rollt nicht sofort wieder los
      p.alpha = 1;
      p.wobV -= 200;
      this.world.fallWhistle = false;
      this.sound.sfx('respawn');
      this.sparkle(p.x, p.y - 30, 16, '#ffffff');
      this.giveFailFeedback();
    }
  }

  /** Ist Flocke über einer Grube schon unter die Kante gefallen (und keine Plattform darunter)? */
  fallingIntoPit(p) {
    const w = this.world;
    const g = w.gaps.find((q) => p.x > q.x0 && p.x < q.x1);
    if (!g || p.y < Math.max(g.y0, g.y1) + 6) return false;
    const R = PHYS.R;
    return !w.platforms.some((pl) => p.x > pl.x - R * 0.5 && p.x < pl.x + pl.w + R * 0.5 && pl.y > p.y);
  }

  /** Würde ein Krähen-Schubser Flocke in eine Grube oder ins Feuer werfen? */
  knockUnsafe(x, d) {
    const w = this.world;
    for (let k = 40; k <= 240; k += 40) if (w.ground.heightAt(x + d * k) === null) return true;
    return w.fires.some((f) => (f.x - x) * d > 0 && (f.x - x) * d < 280);
  }

  /**
   * Lern-Bremse: An der ersten Grube (L1) und am ersten Feuer (L2) hält Flocke auf dem Boden kurz davor an,
   * bis das Kind einmal drübergesprungen ist (danach nie wieder, auch nicht beim Wiederholen).
   */
  updateTeach(dt) {
    const p = this.player;
    const tc = this.world.teach;
    this.teachHold = false;
    if (!tc || tc.done) return;
    if (this.learned?.[tc.type] || (tc.gap && tc.gap.bridge) || (tc.fire && tc.fire.out)) {
      tc.done = true;
      return;
    }
    if (p.x > tc.cross) {
      tc.done = true;
      (this.learned || (this.learned = {}))[tc.type] = true;
      this.ui.learned?.(tc.type);
      // Der Hinweis ist erledigt: weg damit (kurzes Lob, wenn gleich kein eigener Spruch kommt)
      if (this.say && this.say.teach) {
        const quip = (this.world.quips || []).some((q) => !q.done && q.x > p.x - 50 && q.x < p.x + 500);
        this.say = quip ? null : { text: 'Super gesprungen!', t: 0, dur: 1.4, wait: 4 };
      }
      return;
    }
    const gx = tc.x - tc.stop;
    // Sprung an der Haltestelle heißt „rüber!“: Flocke nimmt Schwung mit, auch wenn nur ⬆ gedrückt wurde
    if (tc.caught && p.jumpT === 0 && !p.onGround && Math.abs(p.x - gx) < 20 && !this.input.left) {
      p.vx = Math.max(p.vx, 200);
      p.carry = 1;
    }
    if (p.onGround && p.x > gx && p.x < tc.x) {
      // nie weiter nach vorn, sanft zurück zur Haltestelle (ein Sprung von hier klappt ganz normal)
      if (p.vx > 0) p.vx = 0;
      p.x = Math.max(gx, p.x - 240 * dt);
      if (!tc.caught) {
        tc.caught = true;
        tc.waitT = 0;
        p.wobV -= 150;
        if (tc.fire) tc.fire.warned = true;
        const text = TEACH_SAY[tc.type][this.isTouch ? 0 : 1];
        this.say = { text, t: 0.1, dur: 3.5, teach: true };
        this.ui.say?.(text, 'hint');
        this.sound.sfx('pop');
      }
    }
    if (tc.caught && p.x > gx - 150) {
      this.teachHold = true;
      // Steht Flocke weiter da, kommt der Hinweis nach ein paar Sekunden noch einmal
      tc.waitT += dt;
      if (!this.say && tc.waitT > 5) {
        tc.waitT = 0;
        this.say = { text: TEACH_SAY[tc.type][this.isTouch ? 0 : 1], t: 0.1, dur: 3, teach: true };
      }
    }
  }

  /** Sprung-Tutorial: Sprungknopf pulsiert, bis Flocke vor der ersten Grube springt (und solange die Lern-Bremse hält). */
  updateJumpHint() {
    const p = this.player;
    const w = this.world;
    const zone = w.def.jumpHint;
    if (!zone) {
      this.setJumpHint(!!this.teachHold);
      return;
    }
    const h = w.jumpHint || (w.jumpHint = { jumped: false, done: false });
    // nur Sprünge in der Lern-Zone zählen (nicht der Sprung zur goldenen Flocke am Start)
    if (p.jumpT < 0.1 && p.x > zone.from) h.jumped = true;
    if (p.x > zone.to) h.done = true;
    this.setJumpHint(!!this.teachHold || (!h.done && !h.jumped && p.x > zone.from && p.state === 'play'));
  }

  setJumpHint(on) {
    if (this.jumpHintOn === on) return;
    this.jumpHintOn = on;
    if (typeof document !== 'undefined') document.body.classList.toggle('hint-jump', on);
  }

  beginExit() {
    const p = this.player;
    this.state = 'exiting';
    p.state = 'exit';
    p.happy = 5;
    this.exitT = 0;
    this.exitK = 1; // nicht mit der Größe vom letzten Iglu anfangen
    // Level zu Ende: auch wartende Banner und Flockes Spruch weg
    this.banner = null;
    this.bannerQ = [];
    this.say = null;
    this.sound.sfx('win');
    const ex = this.world.exit;
    for (let i = 0; i < 60; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
      const sp = 200 + Math.random() * 300;
      this.particles.push({
        x: ex.x + 40,
        y: ex.y - 70,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: 380,
        life: 1.8,
        max: 1.8,
        size: 4 + Math.random() * 3,
        color: ['#ff6b6b', '#ffd93b', '#6bd88a', '#5ab0ff', '#c58bff'][i % 5],
        kind: 'confetti',
        rot: Math.random() * TAU,
      });
    }
  }

  updateExit(dt) {
    const p = this.player;
    const ex = this.world.exit;
    if (this.exitT === 0) {
      this.exitFrom = p.x;
      this.exitFromY = p.y;
    }
    this.exitT += dt;
    // Flocke rollt durch die Tür ins Iglu: zur Türmitte und dabei kleiner (er rollt nach hinten hinein)
    const u = clamp(this.exitT / 0.7, 0, 1);
    const e = u * u * (3 - 2 * u);
    const nx = this.exitFrom + (ex.x - 4 - this.exitFrom) * e;
    p.roll += (nx - p.x) / PHYS.R + dt * 4 * (1 - u);
    p.x = nx;
    p.y = this.exitFromY + (ex.y - PHYS.R - this.exitFromY) * e; // auch nach einem Sprung: hinunter zur Tür
    p.vx = 120 * (1 - u);
    // Ins Iglu gesprungen? Dann schwebt Flocke dabei hinunter zur Tür (nicht im Himmel stehen bleiben)
    const doorY = (this.world.ground.heightAt(ex.x - 4) ?? ex.y) - PHYS.R;
    p.y = this.exitFromY + (doorY - this.exitFromY) * e;
    p.vy = 0;
    const kEnd = Math.min(0.6, 32 / Math.max(1, p.y + PHYS.R - p.topY()));
    this.exitK = 1 - (1 - kEnd) * e;
    if (this.exitT > 0.75) p.alpha = Math.max(0, 1 - (this.exitT - 0.75) * 3);
    // Drinnen angekommen: das Iglu leuchtet auf
    if (this.exitT >= 0.9 && this.exitT - dt < 0.9) this.sparkle(ex.x - 4, ex.y - 38, 6, '#ffe08a');
    if (this.exitT > 1.7 && this.state === 'exiting') {
      this.state = 'complete';
      const ratio = this.flakesTotal ? this.flakesGot / this.flakesTotal : 1;
      const stars = 1 + (ratio >= 0.5 ? 1 : 0) + (ratio >= 0.9 ? 1 : 0);
      this.ui.levelComplete({
        level: this.levelIdx,
        flakes: this.flakesGot,
        total: this.flakesTotal,
        stars,
        time: this.levelT,
        parts: [...this.player.parts],
        gold: !!(this.world.gold && this.world.gold.got),
      });
    }
  }

  updateCrows(dt) {
    const w = this.world;
    const p = this.player;
    for (const c of w.crows) {
      c.t += dt;
      // Krähe in Sicht: einmal laut krächzen, damit Kinder sie bemerken
      if (c.state === 'walk' && p && p.state === 'play') {
        const d = Math.abs(c.x - p.x);
        if (!c.cawed && d < 330) {
          c.cawed = true;
          this.sound.sfx('caw');
          this.floatText('Krah!', c.x, c.y - 70);
        } else if (c.cawed && d > 650) c.cawed = false;
      }
      if (c.state === 'walk') {
        c.x += c.dir * 36 * dt;
        if (c.x > c.x2) {
          c.x = c.x2;
          c.dir = -1;
        }
        if (c.x < c.x1) {
          c.x = c.x1;
          c.dir = 1;
        }
        c.y = w.ground.heightAt(c.x) ?? c.y;
      } else if (c.state === 'fly') {
        c.vy -= 120 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.y < this.cam.y - 300) c.state = 'gone';
      }
    }
  }

  // ---------------------------------------------------------------------
  // Pieps, das Rotkehlchen: Flockes Freund. Sitzt bei der Goldflocke und zeigt sie, wenn Flocke
  // in der Nähe ist, jubelt bei Teilen und Goldflocke, wartet dann auf dem Iglu und landet im Finale
  // auf Flockes Hut. Nur Optik: keine Berührung, versperrt nichts.
  // ---------------------------------------------------------------------
  /** Ist ein Weltpunkt im Bild? m > 0: auch knapp daneben, m < 0: deutlich drin. */
  piepsInView(x, y, m = 0) {
    return x > this.cam.x - m && x < this.cam.x + this.W + m && y > this.cam.y - m && y < this.cam.y + this.H + m;
  }

  /** Wo Pieps auf Flocke sitzt: oben auf Kopf oder Hut – so, wie Flocke gerade gezeichnet wird. */
  piepsSeat(p) {
    const R = PHYS.R;
    const has = (id) => p.parts.has(id);
    const wob = p.wob || 0;
    const midC = -14 + wob * 0.5;
    const headC = has('bauch') ? midC - 26 + wob * 0.5 : -10 + wob * 0.5;
    let lx = 0;
    let ly = 0;
    let ox = 0;
    let oy = -R + 1;
    if (has('kopf') || has('bauch')) {
      if (!has('kopf')) ly = midC - 17;
      else if (has('hut')) {
        lx = (p.look || 0) * 1.5 + (p.hatLift || 0) * 3;
        ly = headC - 28 - (p.hatLift || 0) * 10;
      } else ly = headC - 13;
      // Oberkörper ist um den Drehpunkt über der Kugel geneigt (wie in drawSnowman)
      const c = Math.cos(p.lean || 0);
      const s = Math.sin(p.lean || 0);
      ox = lx * c - ly * s;
      oy = -R + 3 + lx * s + ly * c;
    }
    const sq = p.state === 'melt' ? 0 : p.sq || 0;
    return { x: p.x + ox * (1 - sq * 0.6), y: p.y + R + (oy - R) * (1 + sq) };
  }

  /** Pieps fliegt im Bogen zu (tx, ty); seat = Ziel ist Flockes Kopf (bewegt sich mit). */
  piepsFly(pi, tx, ty, next, seat = false, speed = 330) {
    if (seat) ({ x: tx, y: ty } = this.piepsSeat(this.player));
    const d = Math.hypot(tx - pi.x, ty - pi.y);
    pi.mode = 'fly';
    pi.hop = 0;
    pi.fl = { sx: pi.x, sy: pi.y, tx, ty, cx: (pi.x + tx) / 2, cy: Math.min(pi.y, ty) - 40 - d * 0.15, u: 0, dur: clamp(d / speed, 0.45, 2.2), next, seat };
  }

  /** Pieps fliegt voraus zum Iglu: erst schräg nach oben aus dem Bild, dann wartet er dort. */
  piepsAhead(pi) {
    if (!this.piepsInView(pi.x, pi.y, 40)) {
      this.piepsLand(pi, 'off');
      return;
    }
    // erst flach über Flocke hinweg, dann rechts oben aus dem Bild – das Kind sieht, wohin es geht
    this.piepsFly(pi, Math.max(pi.x + 420, this.player.x + this.W * 0.6), this.cam.y - 60, 'off', false, 520);
    pi.fl.cx = pi.fl.tx - 160;
    pi.fl.cy = Math.min(pi.y, this.player.topY() - 40);
  }

  /** Flug zu Ende: je nach Ziel weiter kreisen, sitzen oder auf Flocke landen. */
  piepsLand(pi, next) {
    const gd = this.world.gold;
    pi.hop = 0;
    if (next === 'circle' && gd && !gd.got) {
      pi.mode = 'circle';
      pi.ct = 0;
      pi.ca = Math.atan2(pi.y - gd.y - 10, pi.x - gd.x);
    } else if (next === 'head') {
      pi.mode = 'head';
      pi.headT = 2.6;
      this.sound.sfx('pieps', 1);
    } else if (next === 'hat') {
      pi.mode = 'hat';
      this.sound.sfx('pieps', 1);
      this.piepsText('Tschilp!', pi.x, pi.y - 56);
    } else if (next === 'off' && this.piepsInView(pi.x, pi.y, 10)) {
      // noch zu sehen (Kamera ist mitgekommen): weiter nach oben aus dem Bild
      this.piepsFly(pi, pi.x + 300, this.cam.y - 120, 'off');
    } else if (next === 'off' && this.piepsInView(pi.ix, pi.iy, 80)) {
      // Iglu schon im Bild: von oben rechts einfliegen statt aufzutauchen
      pi.x = pi.ix + 260;
      pi.y = this.cam.y - 60;
      this.piepsFly(pi, pi.ix, pi.iy, 'igloo');
    } else if (next === 'off' || next === 'igloo') {
      Object.assign(pi, { mode: 'sit', at: 'igloo', x: pi.ix, y: pi.iy, dir: -1, greeted: false });
    } else {
      // zurück auf seinen Platz bei der Goldflocke; nach zwei Runden länger Pause
      Object.assign(pi, { mode: 'sit', at: 'home', x: pi.hx, y: pi.hy });
      pi.cd = pi.shows >= 2 ? 14 : 5;
    }
  }

  /** Pieps' kleiner Ruf als Schwebetext über ihm (nicht auf Flocke), immer ganz im Bild. */
  piepsText(text, x, y) {
    const k = this.uiK || 1;
    const m = 30 + text.length * 6 * k;
    const p = this.player;
    if (p && Math.abs(p.x - x) < 60) x += (x >= p.x ? 1 : -1) * 40;
    this.particles.push({ x: clamp(x, this.cam.x + m, this.cam.x + this.W - m), y, vx: 0, vy: -30, g: 0, life: 1.4, max: 1.4, size: Math.round(18 * k), color: '#ffe2cc', kind: 'text', text });
  }

  /** Flocke und Pieps lernen sich kennen (einmal; main.js merkt es sich über ui.learned). */
  piepsMeet() {
    this.piepsMet = true;
    this.ui.learned?.('pieps');
  }

  /** Pieps jubelt: bei einem Teil hüpft er (wenn er zu sehen ist), bei der Goldflocke landet er auf Flocke. */
  piepsCheer(what) {
    const pi = this.world && this.world.robin;
    const p = this.player;
    if (!pi || !p || !['sit', 'fly', 'circle', 'head'].includes(pi.mode)) return false;
    if (what === 'gold') {
      if (!this.piepsInView(pi.x, pi.y, 250)) return false;
      pi.cheer = 2.6;
      pi.chirpIn = 0.35;
      if (pi.mode !== 'head') this.piepsFly(pi, 0, 0, 'head', true);
      return true;
    }
    if (!this.piepsInView(pi.x, pi.y, -10)) return false;
    pi.cheer = 1.4;
    pi.chirpIn = 0.5;
    return true;
  }

  updatePieps(dt) {
    const pi = this.world && this.world.robin;
    const p = this.player;
    if (!pi || !p) return;
    pi.t += dt;
    pi.cd = Math.max(0, pi.cd - dt);
    pi.cheer = Math.max(0, pi.cheer - dt);
    if (pi.chirpIn > 0) {
      pi.chirpIn -= dt;
      if (pi.chirpIn <= 0) this.sound.sfx('pieps', 1);
    }
    if (this.state === 'finale') {
      this.piepsFinale(pi, p, dt);
      return;
    }
    const w = this.world;
    const gd = w.gold;
    // Flocke rollt ins Iglu: Pieps fliegt jubelnd davon
    if (this.state === 'exiting' && ['sit', 'fly', 'circle', 'head'].includes(pi.mode) && (pi.mode === 'head' || this.exitT > 0.3)) {
      pi.mode = 'away';
      pi.dir = 1;
      if (this.piepsInView(pi.x, pi.y, 20)) this.sound.sfx('pieps', 1);
    }
    switch (pi.mode) {
      case 'sit': {
        const view = this.piepsInView(pi.x, pi.y, -20);
        const near = Math.abs(p.x - pi.x) < 300 && Math.abs(p.y - pi.y) < 320;
        if (near) pi.dir = p.x < pi.x ? -1 : 1;
        // Hüpfen: aufgeregt beim Jubeln oder wenn Flocke mit allen Teilen zum Iglu kommt, sonst ab und zu
        const excited = pi.cheer > 0 || (pi.at === 'igloo' && near && this.allParts());
        pi.hop = excited ? Math.abs(Math.sin(pi.t * 8)) * 0.6 : Math.pow(Math.max(0, Math.sin(pi.t * 2.2)), 12) * 0.6;
        if (p.state !== 'play' || this.state !== 'play') break;
        // Flocke kommt vorbei: Pieps ruft, und beim allerersten Mal sagt Flocke Hallo
        if (!pi.greeted && view && near && !this.signUp()) {
          pi.greeted = true;
          pi.cheer = Math.max(pi.cheer, 1);
          pi.cd = Math.max(pi.cd, 1.2);
          this.sound.sfx('pieps');
          this.piepsText('Tschilp!', pi.x, pi.y - 56);
          if (!this.piepsMet && !this.learned?.pieps && !this.say) {
            this.piepsMeet();
            this.say = { text: 'Hallo, Pieps!', t: 0.3, dur: 2, wait: 3.2 };
          }
        }
        const open = gd && !gd.got;
        if (pi.at === 'home') {
          const close = Math.abs(p.x - pi.x) < 520 && Math.abs(p.y - pi.y) < 330;
          if (open && close && pi.cd <= 0 && this.levelT > 1.5 && this.piepsInView(gd.x, gd.y, -30)) {
            // Zeigen, wo die Goldflocke ist: hinfliegen, zweimal drumherum, zurück
            pi.shows++;
            this.sound.sfx('pieps');
            if (pi.shows === 1 && !this.signUp()) this.piepsText('Tschilp!', pi.x, pi.y - 56);
            this.piepsFly(pi, gd.x + 34, gd.y + 12, 'circle');
          } else if (!open || p.x > pi.hx + 450 || (p.x > pi.hx + 200 && !this.piepsInView(gd.x, gd.y, -30))) {
            // Flocke rollt weiter: Pieps fliegt voraus zum Iglu
            this.piepsAhead(pi);
          }
        } else if (open && pi.hx !== pi.ix && p.x < pi.hx + 300 && !view && !this.piepsInView(pi.hx, pi.hy, 60)) {
          // Flocke ist zur Goldflocke zurückgerollt: Pieps wartet wieder dort (unbemerkt umgesetzt)
          Object.assign(pi, { at: 'home', x: pi.hx, y: pi.hy, greeted: false });
        }
        break;
      }
      case 'fly': {
        const f = pi.fl;
        if (f.seat) ({ x: f.tx, y: f.ty } = this.piepsSeat(p));
        f.u = Math.min(1, f.u + dt / f.dur);
        const e = f.u * f.u * (3 - 2 * f.u);
        const a = 1 - e;
        const nx = a * a * f.sx + 2 * a * e * f.cx + e * e * f.tx;
        if (Math.abs(nx - pi.x) > 0.3) pi.dir = nx > pi.x ? 1 : -1;
        pi.x = nx;
        pi.y = a * a * f.sy + 2 * a * e * f.cy + e * e * f.ty;
        if (f.seat && p.state !== 'play' && p.state !== 'finale') this.piepsAhead(pi);
        else if (f.u >= 1) this.piepsLand(pi, f.next);
        break;
      }
      case 'circle': {
        if (!gd || gd.got) {
          this.piepsAhead(pi);
          break;
        }
        // zwei Runden um die Goldflocke (flach, damit er sie nicht verdeckt), ganz im Bild
        pi.ct += dt;
        const ang = pi.ca + pi.ct * (this.calm ? 6 : 9);
        const nx = clamp(gd.x, this.cam.x + 56, this.cam.x + this.W - 56) + Math.cos(ang) * 34;
        pi.dir = nx >= pi.x ? 1 : -1;
        pi.x = nx;
        pi.y = gd.y + 12 + Math.sin(ang) * 20;
        if (pi.ct >= (this.calm ? 2.1 : 1.4)) this.piepsFly(pi, pi.hx, pi.hy, 'home');
        break;
      }
      case 'head': {
        ({ x: pi.x, y: pi.y } = this.piepsSeat(p));
        pi.dir = p.facing;
        pi.hop = pi.cheer > 0 ? Math.abs(Math.sin(pi.t * 9)) * 0.35 : 0;
        pi.headT -= dt;
        if (p.state !== 'play' || pi.headT <= 0) {
          this.sound.sfx('pieps');
          this.piepsAhead(pi);
        }
        break;
      }
      case 'away':
        pi.x += 190 * dt;
        pi.y -= 230 * dt;
        if (!this.piepsInView(pi.x, pi.y, 120)) pi.mode = 'gone';
        break;
      default:
        break;
    }
  }

  /** Finale: Pieps fliegt herbei, landet auf Flockes Hut und erschrickt, als Flocke niest. */
  piepsFinale(pi, p, dt) {
    const f = this.fin;
    if (!f) return;
    if (!pi.fin) {
      pi.fin = true;
      pi.mode = 'wait';
      pi.flut = 0;
      pi.sneeze = false;
    }
    if (pi.mode === 'wait') {
      if (f.t < 1) return;
      pi.x = this.cam.x + this.W + 40;
      pi.y = this.cam.y + 60;
      this.piepsFly(pi, 0, 0, 'hat', true);
      pi.fl.dur = 1.2;
    }
    if (pi.mode === 'fly') {
      const fl = pi.fl;
      ({ x: fl.tx, y: fl.ty } = this.piepsSeat(p));
      fl.u = Math.min(1, fl.u + dt / fl.dur);
      const e = fl.u * fl.u * (3 - 2 * fl.u);
      const a = 1 - e;
      pi.dir = -1;
      pi.x = a * a * fl.sx + 2 * a * e * (p.x + 160) + e * e * fl.tx;
      pi.y = a * a * fl.sy + 2 * a * e * (this.cam.y + 20) + e * e * fl.ty;
      if (fl.u >= 1) this.piepsLand(pi, 'hat');
      return;
    }
    if (pi.mode !== 'hat') return;
    // Hatschi! Der Hut hüpft, Pieps flattert kurz hoch und landet wieder
    if (!pi.sneeze && f.t > 5.25) {
      pi.sneeze = true;
      pi.flut = 0.9;
      p.playAct('hat');
      f.act = Math.max(f.act, 1.35);
      this.floatText('Hatschi!', p.x + 46 * (p.facing || 1), p.topY() + 30);
      this.sound.sfx('pieps', 1);
    }
    pi.flut = Math.max(0, pi.flut - dt);
    const s = this.piepsSeat(p);
    pi.x = s.x;
    pi.y = s.y - Math.sin(Math.PI * (pi.flut / 0.9)) * 34;
    pi.dir = p.facing || 1;
    pi.hop = 0;
  }

  updateIcicles(dt) {
    const w = this.world;
    const p = this.player;
    for (const ic of w.icicles) {
      switch (ic.state) {
        case 'hang': {
          // Vorführ-Zapfen: fällt einmal harmlos, während Flocke noch weit weg ist
          const demo = ic.demoAt != null && !ic.demoDone && p.x > ic.demoAt && ic.x < this.cam.x + this.W - 40;
          if (p.state === 'play' && (Math.abs(p.x - ic.x) < 105 || demo)) {
            ic.demo = demo && Math.abs(p.x - ic.x) >= 105;
            ic.demoDone = true;
            ic.state = 'shake';
            ic.timer = 0.35;
            ic.crumbT = 0;
            this.sound.sfx('shake');
            this.sound.sfx('tinkle');
          }
          break;
        }
        case 'shake':
          ic.timer -= dt;
          ic.crumbT -= dt;
          if (ic.crumbT <= 0) {
            // Eiskrümel rieseln als Warnung herunter
            ic.crumbT = 0.08;
            this.particles.push({
              x: ic.x + (Math.random() - 0.5) * 10,
              y: ic.top + 4,
              vx: 0,
              vy: 40,
              g: 600,
              life: 0.5,
              max: 0.5,
              size: 2,
              color: '#e8f4ff',
              kind: 'dot',
            });
          }
          if (ic.timer <= 0) {
            ic.state = 'fall';
            ic.y = ic.top;
            ic.vy = 0;
          }
          break;
        case 'fall': {
          ic.vy += 1700 * dt;
          ic.y += ic.vy * dt;
          const gy = w.ground.heightAt(ic.x) ?? w.def.waterY;
          if (ic.y + ic.len >= gy) {
            ic.state = 'broken';
            ic.timer = 2.5;
            this.shards(ic.x, gy);
            if (Math.abs(p.x - ic.x) < 500) this.sound.sfx('crack');
            if (ic.demo) {
              ic.demo = false;
              this.floatText('Klirr!', ic.x, gy - 50);
            }
            if (Math.abs(p.x - ic.x) < 300) this.addShake(5);
          }
          break;
        }
        case 'broken':
          if (ic.off) break; // Hilfe: dieser Zapfen wächst nicht nach
          ic.timer -= dt;
          if (ic.timer <= 0) {
            ic.state = 'grow';
            ic.grow = 0;
          }
          break;
        case 'grow':
          ic.grow += dt / 0.8;
          if (ic.grow >= 1) {
            ic.grow = 1;
            ic.state = 'hang';
          }
          break;
        default:
          break;
      }
    }
  }

  // ---------------------------------------------------------------------
  // Erlebnisse in den Welten: Schanze, Seilbahn, Kristall-Glockenspiel, Sturm
  // ---------------------------------------------------------------------
  /** Schanze: Rollt Flocke über die Kante, fliegt er hoch und weit über das Wasser. */
  updateRamps(dt) {
    const p = this.player;
    for (const r of this.world.ramps) {
      r.cool = Math.max(0, r.cool - dt);
      if (r.cool > 0 || !p.onGround || p.support !== 'ground' || p.vx <= 15 || p.x < r.x - 8 || p.x > r.x + 16) continue;
      p.vy = -r.v;
      p.vx = Math.max(p.vx, r.vx);
      p.onGround = false;
      p.support = null;
      p.springing = true; // volle Flugbahn, auch ohne gehaltene Sprungtaste
      p.coyote = 0;
      p.jumpBuf = 0;
      p.happy = 1.2;
      p.wobV -= 160;
      r.cool = 0.6;
      this.sound.sfx('whoosh');
      this.puffs(p.x, p.y + PHYS.R - 2, 12, 140);
      this.floatText('Juhuuu!', p.x, p.y - 110);
    }
  }

  /** Seilbahn: Während der Fahrt sitzt Flocke still in der Mitte (kein Rollen, kein Springen). */
  rideLock(inp, dt) {
    const p = this.player;
    const g = p.state === 'play' && p.onGround && p.support && p.support.ride ? p.support : null;
    if (!g || g.rs >= 1) return;
    inp.left = false;
    inp.right = false;
    inp.jumpHeld = false;
    inp.jump = false;
    p.vx = 0;
    p.x += (g.x + g.w / 2 - p.x) * Math.min(1, dt * 12);
  }

  /** Läuft in jedem Physik-Schritt: Seilbahn-Abfahrt/-Ankunft, Kristalle klingen aus. */
  updateSetPieces(dt) {
    const p = this.player;
    for (const pl of this.world.platforms) {
      if (pl.ring) pl.ring = Math.max(0, pl.ring - dt * 2);
      if (!pl.ride) continue;
      const rider = p.state === 'play' && p.onGround && p.support === pl;
      const prev = pl.rsPrev ?? 0;
      if (rider && prev === 0 && pl.rs > 0) {
        this.sound.sfx('gondola');
        // unter der Gondel, etwas zurück (über Flocke steht noch das Seilbahn-Schild)
        const dir = Math.sign(pl.ride.to[0] - pl.bx) || 1;
        this.floatText("Los geht's!", pl.x + pl.w / 2 - dir * 50, pl.y + 44);
      }
      if (rider && prev < 1 && pl.rs >= 1) {
        p.freeze = 0.4; // gehaltene Taste rollt nicht sofort vom Brett
        this.sound.sfx('gondola', 1);
        this.floatText('Angekommen!', p.x, p.topY() - 30);
      }
      // Endstation: Bleibt Flocke stehen (oder hüpft nur auf der Stelle), schubst die Gondel ihn sanft hinunter
      if (pl.rs >= 1 && p.state === 'play' && p.x > pl.x - 10 && p.x < pl.x + pl.w + 10 && Math.abs(p.vx) < 40) {
        pl.stay = (pl.stay || 0) + dt;
        if (pl.stay > 0.9 && rider) {
          p.vx = 230 * (Math.sign(pl.ride.to[0] - pl.bx) || 1);
          pl.stay = 0;
        }
      } else pl.stay = 0;
      pl.rsPrev = pl.rs;
    }
  }

  /**
   * Kristall-Glockenspiel: Landet Flocke auf einem Kristall, klingt ein Ton.
   * Auf der Treppe (Kristalle mit note) spielt jeder Hüpfer den nächsten Ton von „Alle meine Entchen“
   * (G A H C D) – egal, welche Stufe er trifft. So klingt das Lied immer richtig.
   */
  ringCrystal(pl) {
    if (!pl || pl.kind !== 'crystal') return;
    const w = this.world;
    const p = this.player;
    const song = pl.note !== undefined && !w.bellsDone;
    if (song) w.songI = (w.songI || 0) + 1;
    this.sound.sfx('chime', song ? w.songI - 1 : (pl.note ?? w.platforms.indexOf(pl) % 5));
    pl.ring = 1;
    this.sparkle(pl.x + pl.w / 2, pl.y, 8, '#d9ccff');
    this.floatText('♪', p.x + 30, p.topY() - 6);
    if (!song || w.songI < 5) return;
    // Alle fünf Töne gespielt: Das Lied klingt weiter („… Ent-chen, schwimmen auf dem See“)
    w.bellsDone = true;
    this.sound.sfx('entchen');
    p.happy = 2.5;
    this.floatText('Alle meine Entchen!', p.x, p.topY() - 50);
    for (const q of w.platforms) {
      if (q.note === undefined) continue;
      q.ring = 1.5;
      this.sparkle(q.x + q.w / 2, q.y, 10, '#fff3a8');
    }
  }

  /**
   * Läuft jedes Bild: Sturm sichtbar und hörbar machen (Streifen und Rauschen schon VOR jeder Böe),
   * Flockes Sprüche dazu, und Tempo-Striche, wenn Flocke sehr schnell ist (Schanze, Rodelhang).
   */
  updateSetPieceFx(dt) {
    const p = this.player;
    const w = this.world;
    if (!p || !w.winds) return;
    const calm = !!this.calm;
    const playing = this.state === 'play' && p.state === 'play';
    let k = 0;
    let dir = -1;
    for (const z of w.winds) {
      const v = Math.max(z.gust, z.warnK ? 0.3 + 0.35 * z.warnK : 0);
      if (v > k) {
        k = v;
        dir = z.dir || -1;
      }
      if (!playing) continue;
      // Neue Böe kündigt sich an: Rauschen schwillt an, bevor der Wind schiebt
      const key = `${z.t0}:${z.n}`;
      if (z.t0 !== null && z.warnK > 0 && key !== z.seenKey) {
        z.seenKey = key;
        this.sound.sfx('wind', z.warn ?? 0.8);
      }
      const inZone = p.x > z.x1; // auch schon hinter dem Sturm, aber noch vor dem Iglu
      // Wo stand Flocke, als die Böe anfing? (Hat er ihr standgehalten?)
      if (z.gust > 0 && z.gx === undefined) z.gx = p.x;
      if (z.gust > 0.5 && !z.saidHui) {
        z.saidHui = true;
        this.say = { text: 'Huiii! Der Sturm ist zurück!', t: 0, dur: 2.2 };
      } else if (z.gust === 0 && z.gx !== undefined) {
        // Böe vorbei: Hat Flocke mitten im Sturm standgehalten, trotzt er ihm – sonst ein Tipp (einmal)
        const held = p.x >= z.gx - 20;
        if (z.saidHui && !z.saidWin && inZone && held && p.x > z.x1 + 80) {
          z.saidWin = true;
          this.say = { text: 'Diesmal pustest du mich nicht weg!', t: 0, dur: 2.8 };
        } else if (z.saidHui && !z.saidWin && !z.saidTip && !held) {
          z.saidTip = true;
          this.say = { text: this.isTouch ? 'Huch! Halte ▶ gedrückt!' : 'Huch! Halte → gedrückt!', t: 0, dur: 2.6, wait: 4 };
        }
        z.gx = undefined;
      }
    }
    this.windK = (this.windK || 0) + ((playing ? k : 0) - (this.windK || 0)) * Math.min(1, dt * 6);
    if (this.windK < 0.01) this.windK = 0;
    this.windDir = dir;
    const wk = this.windK;
    if (wk > 0.05 && Math.random() < dt * (calm ? 10 : 40) * wk) {
      const len = 40 + Math.random() * 50;
      this.particles.push({
        x: dir < 0 ? this.cam.x + this.W + 20 : this.cam.x - 20 - len,
        y: this.cam.y + Math.random() * this.H * 0.85,
        vx: dir * (calm ? 420 + Math.random() * 120 : 700 + Math.random() * 300),
        vy: 0,
        g: 0,
        life: calm ? 2.4 : 1.4,
        max: calm ? 2.4 : 1.4,
        size: len,
        alpha: calm ? 0.35 : 0.55,
        color: '#ffffff',
        kind: 'streak',
      });
    }
    // Tempo-Striche hinter Flocke (nicht bei ruhigen Bildern)
    this.speedT = (this.speedT || 0) - dt;
    if (playing && !calm && Math.abs(p.vx) > 420 && this.speedT <= 0) {
      this.speedT = 0.04;
      const sd = Math.sign(p.vx);
      this.particles.push({
        x: p.x - sd * (30 + 26),
        y: p.y - 10 + Math.random() * 30,
        vx: -p.vx * 0.2,
        vy: 0,
        g: 0,
        life: 0.25,
        max: 0.25,
        size: 26,
        alpha: 0.7,
        color: '#ffffff',
        kind: 'streak',
      });
    }
  }

  // ---------------------------------------------------------------------
  // Kamera
  // ---------------------------------------------------------------------
  camLimits() {
    const def = this.world.def;
    const viewBottom = def.waterY + (def.pit === 'water' ? 70 : 60);
    // Touch: etwas tiefer schauen, damit Landeplätze nicht unter den Daumen liegen (nicht in der Höhle: Zapfen oben)
    const band = this.isTouch && this.player && !this.world.ceiling && this.state !== 'menu' && this.state !== 'finale' ? this.touchBand || 0 : 0;
    const max = viewBottom + band - this.H;
    const min = Math.min(def.top, max);
    return { min, max };
  }

  updateCamera(dt, snap = false) {
    const p = this.player;
    const w = this.world;
    const lim = this.camLimits();
    const tx = clamp(p.x - this.W * 0.4 + p.facing * this.W * 0.06, 0, Math.max(0, w.length - this.W));
    let ty = p.y - this.H * 0.6;
    // Touch (kleine Handys): Flocke nicht hinter die Daumen-Knöpfe rutschen lassen
    const thumbs = this.isTouch && this.touchTop && !w.ceiling;
    const feetY = p.y + PHYS.R + 14 - this.touchTop;
    if (thumbs) ty = Math.max(ty, feetY);
    const top = p.topY();
    // Kopf nicht unter das Banner: dann mehr Platz oben, und steckt er schon darunter, schneller nachziehen
    const m = this.banner ? this.bannerBottom() + 12 : 80;
    if (top - ty < m) ty = top - m;
    ty = clamp(ty, lim.min, lim.max);
    if (snap) {
      this.cam.x = tx;
      this.cam.y = ty;
    } else {
      this.cam.x += (tx - this.cam.x) * (1 - Math.exp(-dt * 5));
      this.cam.y += (ty - this.cam.y) * (1 - Math.exp(-dt * (this.banner && top - this.cam.y < m ? 9 : 3.5)));
      // … auch nicht, während die Kamera nach einem Hüpfer noch nachzieht
      if (thumbs && p.state === 'play') this.cam.y = Math.min(lim.max, Math.max(this.cam.y, feetY));
    }
  }

  // ---------------------------------------------------------------------
  // Partikel
  // ---------------------------------------------------------------------
  puffs(x, y, n, sp, color = '#ffffff') {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp * (0.4 + Math.random()),
        vy: Math.sin(a) * sp * (0.4 + Math.random()),
        g: 260,
        life: 0.5,
        max: 0.5,
        size: 3 + Math.random() * 4,
        color,
        kind: 'dot',
      });
    }
  }

  sparkle(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = 60 + Math.random() * 160;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: 40,
        life: 0.7,
        max: 0.7,
        size: 3 + Math.random() * 4,
        color,
        kind: 'spark',
        rot: Math.random() * TAU,
      });
    }
  }

  splash(x, y) {
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const sp = 150 + Math.random() * 250;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: 900,
        life: 0.9,
        max: 0.9,
        size: 3 + Math.random() * 3,
        color: Math.random() < 0.5 ? '#bfe6ff' : '#7cc0ec',
        kind: 'dot',
      });
    }
  }

  steam(x, y, n = 14) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 40,
        y: y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 40,
        vy: -60 - Math.random() * 60,
        g: -20,
        life: 1,
        max: 1,
        size: 8 + Math.random() * 8,
        color: 'rgba(230,240,255,0.7)',
        kind: 'steam',
      });
    }
  }

  shards(x, y) {
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const sp = 100 + Math.random() * 200;
      this.particles.push({
        x,
        y: y - 4,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: 1000,
        life: 0.7,
        max: 0.7,
        size: 3 + Math.random() * 3,
        color: '#c9ecff',
        kind: 'shard',
        rot: Math.random() * TAU,
      });
    }
  }

  floatText(text, x, y) {
    this.particles.push({ x, y, vx: 0, vy: -40, g: 0, life: 1.3, max: 1.3, size: Math.round(22 * (this.uiK || 1)), color: '#ffffff', kind: 'text', text });
  }

  updateParticles(dt) {
    const ps = this.particles;
    // Schwebetexte („Tschilp!“, „Uff, heiß!“ …) nie auf Flockes Sprechblase oder ein Schild (Rechtecke vom letzten Bild)
    const boxes = (this.signRects || []).slice();
    if (this.sayRect) boxes.push(this.sayRect);
    for (let i = ps.length - 1; i >= 0; i--) {
      const q = ps[i];
      q.life -= dt;
      if (q.life <= 0) {
        ps.splice(i, 1);
        continue;
      }
      if (q.kind === 'text' && boxes.length) this.dodgeBoxes(q, boxes);
      q.vy += q.g * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.kind === 'confetti') {
        q.vx *= Math.exp(-dt * 1.5);
        q.rot += dt * 8;
      }
      if (q.drag) {
        q.vx *= Math.exp(-dt * q.drag);
        q.vy *= Math.exp(-dt * q.drag);
      }
      if (q.rot !== undefined) q.rot += dt * 4;
    }
    if (ps.length > 500) ps.splice(0, ps.length - 500);
  }

  /**
   * Text-Teilchen q liegt auf einer Blase (boxes)? Neue Texte rücken darüber (nicht unter das Banner),
   * ältere blenden schnell aus.
   */
  dodgeBoxes(q, boxes) {
    if (q.hw === undefined) {
      this.ctx.font = `bold ${q.size}px ${FONT}`;
      q.hw = this.ctx.measureText(q.text).width / 2 + 4;
    }
    const hh = q.size * 0.6;
    for (const r of boxes) {
      if (q.x + q.hw <= r.x0 || q.x - q.hw >= r.x1 || q.y + hh <= r.y0 || q.y - hh >= r.y1) continue;
      const y = r.y0 - hh - 2;
      if (q.life > q.max - 0.05 && y - hh - this.cam.y > (this.banner ? this.bannerBottom() : 0)) q.y = y;
      else q.life = Math.min(q.life, 0.12);
    }
  }

  updateSnow(dt, camDX) {
    const kind = this.bg.th.particles;
    const W = this.W;
    const H = this.H;
    for (const s of this.snow) {
      if (kind === 'sparkle') {
        s.y -= 8 * s.z * dt;
        s.x += Math.sin(this.t * 0.6 + s.p) * 6 * dt - camDX * s.z * 0.5;
      } else {
        const sp = kind === 'snow' ? 34 : 24;
        s.y += (sp + 30 * s.z) * s.z * dt;
        s.x += Math.sin(this.t * 1.2 + s.p) * 14 * dt - camDX * s.z * 0.6 - 6 * dt;
        if (this.windK) s.x += (this.windDir || -1) * 420 * this.windK * s.z * dt * (this.calm ? 0.4 : 1);
      }
      if (s.y > H + 10) {
        s.y = -10;
        s.x = Math.random() * W;
      }
      if (s.y < -10) s.y = H + 10;
      if (s.x < -10) s.x += W + 20;
      if (s.x > W + 10) s.x -= W + 20;
    }
  }

  // ---------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------
  render() {
    const ctx = this.ctx;
    const k = this.dpr * this.scale;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const W = this.W;
    const H = this.H;
    const cam = this.cam;
    const t = this.t;
    drawBackground(ctx, this.bg, cam, W, H, t);
    this.drawSnow(ctx, false);

    ctx.save();
    const sh = this.shake || 0;
    ctx.translate(-cam.x + (hash(t * 61) - 0.5) * 2 * sh, -cam.y + (hash(t * 67) - 0.5) * 2 * sh);
    const x0 = cam.x;
    const x1 = cam.x + W;
    const w = this.world;

    if (w.ceiling) this.drawCeiling(ctx, x0, x1);
    this.drawPits(ctx, x0, x1);
    for (const d of w.decor) {
      if (d.x < x0 - 220 || d.x > x1 + 220) continue;
      this.drawDecor(ctx, d, t);
    }
    this.drawGround(ctx, x0, x1);
    this.drawSetPieces(ctx, x0, x1, t);
    for (const pl of w.platforms) if (pl.x + pl.w >= x0 - 50 && pl.x <= x1 + 50) A.platformRopes(ctx, pl);
    for (const pl of w.platforms) {
      if (pl.x + pl.w < x0 - 50 || pl.x > x1 + 50) continue;
      A.platformArt(ctx, pl, t);
    }
    const ex = w.exit;
    if (ex.x > x0 - 300 && ex.x < x1 + 100) {
      const open = this.state !== 'menu' && this.allParts();
      const inside = this.state === 'exiting' || this.state === 'complete';
      A.igloo(ctx, ex.x, ex.y + 3, open, t, inside ? clamp((this.exitT - 0.9) / 0.4, 0, 1) : 0);
    }
    for (const c of w.checkpoints) if (c.x > x0 - 100 && c.x < x1 + 100) A.lanternPost(ctx, c.x, c.y + 3, c.lit, t);
    for (const s of w.signs) if (s.x > x0 - 80 && s.x < x1 + 80) A.signPost(ctx, s.x, s.y + 3, s.icon || '!');
    for (const s of w.springs) if (s.x > x0 - 80 && s.x < x1 + 80) A.trampoline(ctx, s.x, s.y + 2, s.sq);
    for (const f of w.fires) if (f.x > x0 - 120 && f.x < x1 + 120) A.campfire(ctx, f.x, f.y + 2, t, f.out ? f.outT ?? 1 : 0);

    for (const f of w.flakes) {
      if (f.got || f.x < x0 - 30 || f.x > x1 + 30) continue;
      A.drawFlake(ctx, f.x, f.y + Math.sin(t * 2.2 + f.phase) * 3, 9, t * 0.7 + f.phase);
    }
    if (w.gold && !w.gold.got) this.drawGold(ctx, w.gold, t, x0, x1);
    for (const pt of w.parts) {
      if (pt.got || pt.x < x0 - 80 || pt.x > x1 + 80) continue;
      this.drawPartPickup(ctx, pt, t);
    }
    // In dunklen Welten bekommen Krähen einen hellen Rand, sonst sind sie kaum zu sehen
    const crowRim = w.def.theme === 'cave' || w.def.theme === 'summit' ? 'rgba(200,215,255,0.85)' : null;
    for (const c of w.crows) {
      if (c.state === 'gone' || c.x < x0 - 60 || c.x > x1 + 60) continue;
      const hop = c.state === 'walk' ? Math.abs(Math.sin(c.t * 7)) * 4 : 0;
      A.crow(ctx, c.x, c.y + 2 - hop, c.dir, c.t, c.state === 'fly', crowRim);
    }
    if (w.icicles.length) this.drawIcicles(ctx, x0, x1, t);

    const p = this.player;
    if (p) {
      const entering = p.state === 'exit' && (this.state === 'exiting' || this.state === 'complete');
      if (entering) this.enterIgloo(ctx, p);
      else this.drawIceReflection(ctx, p, t);
      this.drawShadow(ctx, p);
      p.draw(ctx, t, this.look);
      if (p.state === 'rescue') this.drawRescue(ctx, p);
      if (entering) ctx.restore();
    }
    this.drawPieps(ctx, t);
    this.drawParticles(ctx);
    ctx.restore();

    this.drawSnow(ctx, true);
    if (this.state !== 'menu') {
      this.drawSignBubbles(ctx);
      this.drawArrow(ctx);
      this.drawHUD(ctx);
      this.drawBanner(ctx);
      this.drawJuice(ctx);
    }
    if (this.fade > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.fade.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  drawSnow(ctx, front) {
    const kind = this.bg.th.particles;
    if (kind === 'sparkle') {
      if (front) return;
      for (const s of this.snow) {
        const a = 0.3 + 0.5 * Math.sin(this.t * 2 + s.p);
        ctx.fillStyle = `rgba(170,220,255,${Math.max(0, a).toFixed(3)})`;
        A.circle(ctx, s.x, s.y, 1 + s.z);
        ctx.fill();
      }
      return;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const s of this.snow) {
      const isFront = s.z > 0.95;
      if (isFront !== front) continue;
      A.circle(ctx, s.x, s.y, front ? 2.6 * s.z : 0.8 + s.z * 1.5);
      ctx.fill();
    }
  }

  drawShadow(ctx, p) {
    if (p.alpha <= 0) return;
    const gy = this.world.ground.heightAt(p.x);
    let sy = gy;
    for (const pl of this.world.platforms) {
      if (p.x >= pl.x && p.x <= pl.x + pl.w && pl.y >= p.y && (sy === null || pl.y < sy)) sy = pl.y;
    }
    if (sy === null) return;
    const h = sy - (p.y + PHYS.R);
    if (h < -4 || h > 300) return;
    const k = 1 - h / 300;
    ctx.fillStyle = `rgba(60,90,140,${(0.22 * k * p.alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(p.x, sy + 1, 24 * (0.6 + 0.4 * k), 5 * (0.6 + 0.4 * k), 0, 0, TAU);
    ctx.fill();
  }

  /**
   * Beim Hineinrollen (mit ctx.restore() beenden): Flocke wird zur Tür hin kleiner, und sobald er
   * hineinpasst, ist er nur noch in der Türöffnung (und links davon) zu sehen.
   */
  enterIgloo(ctx, p) {
    const x = this.world.exit.x;
    const y = this.world.exit.y + 3;
    const left = this.cam.x - 100;
    ctx.save();
    if (this.exitT > 0.6) {
      ctx.beginPath();
      ctx.rect(left, this.cam.y - 800, Math.max(0, x - 20 - left), this.H + 1600);
      ctx.moveTo(x - 20, y + 20);
      ctx.lineTo(x - 20, y - 22);
      ctx.quadraticCurveTo(x - 20, y - 38, x - 4, y - 38);
      ctx.quadraticCurveTo(x + 12, y - 38, x + 12, y - 22);
      ctx.lineTo(x + 12, y + 20);
      ctx.closePath();
      ctx.clip();
    }
    const k = this.exitK ?? 1;
    const fy = p.y + PHYS.R;
    ctx.translate(p.x, fy);
    ctx.scale(k, k);
    ctx.translate(-p.x, -fy);
  }

  /** Spiegelbild auf dem glatten Eis (Flocke und Krähen). */
  drawIceReflection(ctx, p, t) {
    const w = this.world;
    const mirror = (x, bottom, draw) => {
      const seg = w.ground.segAt(x);
      if (!seg || seg.type !== 'ice') return;
      const gy = seg.eval(x).y;
      if (gy - bottom > 220) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(seg.x0, gy + 2, seg.x1 - seg.x0, 400);
      ctx.clip();
      ctx.globalAlpha = 0.28;
      ctx.translate(0, 2 * gy);
      ctx.scale(1, -1);
      draw();
      ctx.restore();
    };
    for (const c of w.crows) {
      if (c.state !== 'walk' || c.x < this.cam.x - 60 || c.x > this.cam.x + this.W + 60) continue;
      const hop = Math.abs(Math.sin(c.t * 7)) * 4;
      mirror(c.x, c.y, () => A.crow(ctx, c.x, c.y + 2 - hop, c.dir, c.t, false));
    }
    if (p.alpha > 0) mirror(p.x, p.y + PHYS.R, () => p.draw(ctx, t));
  }

  drawPartPickup(ctx, pt, t) {
    const bob = Math.sin(t * 2.4 + pt.x) * 5;
    const y = pt.y + bob;
    A.glow(ctx, pt.x, y, 60, 'rgba(255,245,180,0.75)', 0.8 + 0.2 * Math.sin(t * 4));
    ctx.save();
    ctx.translate(pt.x, y);
    ctx.rotate(t * 0.6);
    ctx.fillStyle = 'rgba(255,255,230,0.35)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-5, -50);
      ctx.lineTo(5, -50);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const small = SMALL_PARTS[pt.id];
    if (small) {
      // glänzende Schneeblase, damit kleine Teile gut zu erkennen sind
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      A.circle(ctx, pt.x, y, 30);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(pt.x, y, 22, 3.6, 4.5);
      ctx.stroke();
      ctx.restore();
    }
    A.drawPart(ctx, pt.id, pt.x, y, small || 1.25, this.look && this.look.scarf);
    // kleines Glitzern
    const sp = (t * 1.3 + pt.x * 0.01) % 1;
    ctx.save();
    ctx.globalAlpha = Math.sin(sp * Math.PI);
    this.star(ctx, pt.x + 20, y - 22, 6, '#ffffff');
    ctx.restore();
  }

  /** Geheime goldene Schneeflocke: größer, golden, mit Leuchten und Glitzern. */
  drawGold(ctx, gd, t, x0, x1) {
    if (gd.x < x0 - 60 || gd.x > x1 + 60) return;
    const y = gd.y + Math.sin(t * 2) * 4;
    A.glow(ctx, gd.x, y, 48, 'rgba(255,215,80,0.6)', 0.75 + 0.25 * Math.sin(t * 3.3));
    A.drawFlake(ctx, gd.x, y, 13, t * 0.9, true);
    const sp = (t * 1.1) % 1;
    ctx.save();
    ctx.globalAlpha = Math.sin(sp * Math.PI);
    this.star(ctx, gd.x + 15, y - 15, 5, '#fffbe0');
    ctx.restore();
  }

  /** Pieps zeichnen (im Menü-Hintergrund sitzt er immer auf dem Iglu). */
  drawPieps(ctx, t) {
    const pi = this.world && this.world.robin;
    if (!pi || pi.mode === 'gone' || pi.mode === 'wait') return;
    let { x, y, hop } = pi;
    let fly = pi.mode === 'fly' || pi.mode === 'circle' || pi.mode === 'away' || pi.flut > 0;
    let dir = pi.dir;
    if (this.state === 'menu') {
      x = pi.ix;
      y = pi.iy;
      hop = Math.pow(Math.max(0, Math.sin(t * 2.2)), 12) * 0.6;
      fly = false;
      dir = -1;
    }
    if (x < this.cam.x - 60 || x > this.cam.x + this.W + 60) return;
    A.robin(ctx, x, y, dir, t, fly, hop || 0);
  }

  /** Sitzt Pieps (gleich) auf Flockes Kopf? Dann rücken Flockes Blasen etwas höher. */
  piepsOnHead() {
    const pi = this.world && this.world.robin;
    if (!pi) return false;
    return pi.mode === 'head' || pi.mode === 'hat' || (pi.mode === 'fly' && pi.fl && pi.fl.seat && pi.fl.u > 0.5);
  }

  star(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rr = i % 2 ? r * 0.3 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }

  drawCeiling(ctx, x0, x1) {
    const c = this.world.ceiling;
    const top = this.cam.y - 20;
    const cy = (x) => c.eval(clamp(x, c.x0, c.x1)).y;
    const g = ctx.createLinearGradient(0, top, 0, 90);
    g.addColorStop(0, '#1a1f3d');
    g.addColorStop(1, '#3a4478');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 - 20, top);
    for (let x = x0 - 20; x <= x1 + 20; x += 10) ctx.lineTo(x, cy(x));
    ctx.lineTo(x1 + 20, top);
    ctx.closePath();
    ctx.fill();
    // kleine Zapfen (nur Deko) – blasser und kürzer als die gefährlichen
    ctx.fillStyle = 'rgba(120,150,205,0.6)';
    const start = Math.floor(x0 / 55) * 55;
    for (let x = start; x < x1 + 60; x += 55) {
      if (this.world.icicles.some((ic) => Math.abs(ic.x - x) < 30)) continue;
      const len = 8 + hash(x) * 14;
      const y = cy(x) - 2;
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(200,225,255,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = x0 - 20; x <= x1 + 20; x += 10) ctx.lineTo(x, cy(x) - 1);
    ctx.stroke();
  }

  /** Schanze (Fahne, Schlitten) und Seilbahn (Seil, Räder, Mast) – hinter den Plattformen. */
  drawSetPieces(ctx, x0, x1, t) {
    const w = this.world;
    const gy = (x) => w.ground.heightAt(x) ?? 440;
    for (const r of w.ramps) {
      if (r.x > x0 - 120 && r.x < x1 + 120) A.skiJump(ctx, r.x, r.y, t);
      if (r.sled != null && r.sled > x0 - 80 && r.sled < x1 + 80) A.sled(ctx, r.sled, gy(r.sled));
    }
    for (const pl of w.platforms) {
      if (!pl.ride || Math.min(pl.bx, pl.ride.to[0]) - 120 > x1 || Math.max(pl.bx, pl.ride.to[0]) + pl.w + 220 < x0) continue;
      A.cableway(ctx, pl, t, gy);
    }
  }

  drawIcicles(ctx, x0, x1, t) {
    const w = this.world;
    for (const ic of w.icicles) {
      if (ic.x < x0 - 60 || ic.x > x1 + 60) continue;
      const iw = ic.w || 14;
      // Schatten am Boden: Hier fällt gleich etwas herunter!
      const gy = w.ground.heightAt(ic.x);
      if (gy !== null && ic.state !== 'broken') {
        let rx = 20;
        let a = 0.32;
        if (ic.state === 'grow') {
          rx = 20 * ic.grow;
          a = 0.32 * ic.grow;
        } else if (ic.state === 'shake') {
          rx = 22;
          a = this.calm ? 0.55 : 0.45 + 0.2 * Math.sin(t * 30);
        } else if (ic.state === 'fall') {
          const k = clamp((ic.y + ic.len - ic.top) / Math.max(1, gy - ic.top), 0, 1);
          rx = 14 + 14 * k;
          a = 0.45 + 0.35 * k;
        }
        ctx.fillStyle = `rgba(20,25,70,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(ic.x, gy + 3, rx, 5.5, 0, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(ic.x, gy + 3, rx * 0.55, 3, 0, 0, TAU);
        ctx.fill();
        if (ic.state === 'shake') {
          // Warnring: dunkel und gelb gestrichelt – auch bei Rot-Grün-Schwäche gut zu sehen
          ctx.beginPath();
          ctx.ellipse(ic.x, gy + 3, rx + 5, 8, 0, 0, TAU);
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = '#1b2050';
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.lineDashOffset = 5;
          ctx.strokeStyle = '#ffd84a';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
        }
      }
      if (ic.state === 'hang') {
        // ab und zu ein kurzes Zittern – der Zapfen sitzt locker
        const jig = (t * 0.8 + ic.x * 0.01) % 3 < 0.25 ? Math.sin(t * 40) * 1.2 : 0;
        A.icicle(ctx, ic.x + jig, ic.top, ic.len, iw, true);
      } else if (ic.state === 'shake') A.icicle(ctx, ic.x + Math.sin(t * 90) * 2, ic.top, ic.len, iw, true);
      else if (ic.state === 'fall') A.icicle(ctx, ic.x, ic.y, ic.len, iw, true);
      else if (ic.state === 'grow') A.icicle(ctx, ic.x, ic.top, ic.len * ic.grow, iw * Math.max(0.3, ic.grow), true);
    }
  }

  drawPits(ctx, x0, x1) {
    const w = this.world;
    const def = w.def;
    const bottom = this.cam.y + this.H + 20;
    for (const g of w.gaps) {
      if (g.x1 < x0 - 20 || g.x0 > x1 + 20) continue;
      if (def.pit === 'water') {
        const wy = def.waterY;
        const cave = def.theme === 'cave';
        const lip = Math.min(g.y0, g.y1);
        const rg = ctx.createLinearGradient(0, lip, 0, wy);
        rg.addColorStop(0, cave ? 'rgba(10,14,40,0)' : 'rgba(110,150,205,0)');
        rg.addColorStop(1, cave ? 'rgba(10,14,40,0.6)' : 'rgba(95,135,195,0.5)');
        ctx.fillStyle = rg;
        ctx.fillRect(g.x0 - 2, lip, g.x1 - g.x0 + 4, wy - lip);
        const grad = ctx.createLinearGradient(0, wy, 0, wy + 140);
        grad.addColorStop(0, cave ? '#4a6ab8' : '#5aaee0');
        grad.addColorStop(1, cave ? '#151c40' : '#1d4f86');
        ctx.fillStyle = grad;
        ctx.fillRect(g.x0 - 2, wy, g.x1 - g.x0 + 4, bottom - wy);
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let x = g.x0; x <= g.x1; x += 8) {
          const y = wy + Math.sin(x * 0.05 + this.t * 3) * 2;
          if (x === g.x0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        // kleine Eisstücke
        ctx.fillStyle = 'rgba(240,250,255,0.9)';
        for (let x = g.x0 + 30; x < g.x1 - 20; x += 70) {
          const y = wy + 4 + Math.sin(this.t * 2 + x) * 1.5;
          ctx.beginPath();
          ctx.ellipse(x + hash(x) * 20, y, 8 + hash(x + 1) * 8, 3, 0, 0, TAU);
          ctx.fill();
        }
      } else {
        const ty = Math.min(g.y0, g.y1) + 40;
        const grad = ctx.createLinearGradient(0, ty, 0, ty + 300);
        grad.addColorStop(0, 'rgba(30,38,90,0)');
        grad.addColorStop(0.4, 'rgba(20,26,66,0.85)');
        grad.addColorStop(1, '#0b0f2a');
        ctx.fillStyle = grad;
        ctx.fillRect(g.x0 - 2, ty, g.x1 - g.x0 + 4, bottom - ty);
        // weicher Nebel tief unten (ohne harte Kanten – sieht nicht nach Trittsteinen aus)
        for (let i = 0; i < 3; i++) {
          const x = g.x0 + ((g.x1 - g.x0) * (i + 0.5)) / 3 + Math.sin(this.t * 0.5 + i) * 20;
          const y = ty + 200 + i * 6;
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(1, 0.25);
          const mg = ctx.createRadialGradient(0, 0, 0, 0, 0, 110);
          mg.addColorStop(0, 'rgba(200,215,255,0.2)');
          mg.addColorStop(1, 'rgba(200,215,255,0)');
          ctx.fillStyle = mg;
          ctx.fillRect(-110, -110, 220, 220);
          ctx.restore();
        }
      }
    }
  }

  drawGround(ctx, x0, x1) {
    const w = this.world;
    const bottom = this.cam.y + this.H + 20;
    const themeGround = this.bg.th.ground;
    for (const s of w.ground.segs) {
      if (s.x1 < x0 - 10 || s.x0 > x1 + 10) continue;
      const style = GROUND_STYLES[s.type === 'snow' ? themeGround : s.type] || GROUND_STYLES.snow;
      const a = Math.max(s.x0, x0 - 12);
      const b = Math.min(s.x1, x1 + 12);
      const pts = [];
      for (let x = a; x < b; x += 8) pts.push(x, s.eval(x).y);
      pts.push(b, s.eval(b).y);
      const n = pts.length;

      ctx.beginPath();
      ctx.moveTo(a, bottom);
      for (let i = 0; i < n; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.lineTo(b, bottom);
      ctx.closePath();
      // Verlauf am höchsten Punkt des ganzen Bodenstücks verankert: die Farbe wandert beim Scrollen nicht mit
      ctx.fillStyle = this.groundGrad(ctx, s, style);
      ctx.fill();

      // Punkte im Boden
      ctx.fillStyle = style.dot;
      for (let x = Math.ceil(a / 46) * 46; x < b; x += 46) {
        const y = s.eval(x).y;
        A.circle(ctx, x + hash(x) * 20, y + style.bandH + 16 + hash(x + 7) * 70, 2 + hash(x + 3) * 3);
        ctx.fill();
      }

      // Weiche Schneeschichten im Boden (Tiefe statt einer flachen Fläche; nur bei voller Qualität)
      const strata = this.quality > 1 && GROUND_STRATA[s.type === 'snow' ? themeGround : s.type];
      if (strata) this.drawStrata(ctx, strata, a, b, (x) => s.eval(x).y);

      // Schneedecke
      ctx.beginPath();
      for (let i = 0; i < n; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      for (let i = n - 2; i >= 0; i -= 2) {
        const bump = Math.sin(pts[i] * 0.09) * 2.5;
        ctx.lineTo(pts[i], pts[i + 1] + style.bandH + bump);
      }
      ctx.closePath();
      ctx.fillStyle = style.band;
      ctx.fill();
      ctx.strokeStyle = style.edge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < n; i += 2) {
        const bump = Math.sin(pts[i] * 0.09) * 2.5;
        ctx.lineTo(pts[i], pts[i + 1] + style.bandH + bump);
      }
      ctx.stroke();
      ctx.strokeStyle = style.top;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < n; i += 2) ctx.lineTo(pts[i], pts[i + 1] + 1);
      ctx.stroke();

      // dunklere Kante an Abgründen
      for (const [ex, dirx] of [
        [s.x0, 1],
        [s.x1, -1],
      ]) {
        if (ex < a - 1 || ex > b + 1 || w.ground.segAt(ex - dirx * 3)) continue;
        const ey = s.eval(ex).y + style.bandH;
        const chasm = w.def.pit === 'chasm';
        const ew = chasm ? 26 : 14;
        const eg = ctx.createLinearGradient(ex, 0, ex + dirx * ew, 0);
        eg.addColorStop(0, chasm ? 'rgba(30,40,100,0.38)' : 'rgba(40,70,120,0.28)');
        eg.addColorStop(1, 'rgba(40,70,120,0)');
        ctx.fillStyle = eg;
        ctx.fillRect(Math.min(ex, ex + dirx * ew), ey - 4, ew, bottom - ey);
        if (chasm) {
          // Felsschichten an der Klippe und kleine Zapfen unter der Schneekante
          ctx.strokeStyle = 'rgba(60,70,130,0.35)';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (const [dy, len] of [
            [30, 24],
            [75, 18],
            [125, 26],
          ]) {
            ctx.moveTo(ex, ey + dy);
            ctx.lineTo(ex + dirx * len, ey + dy + 4);
          }
          ctx.stroke();
          for (let i = 0; i < 2; i++) A.icicle(ctx, ex + dirx * (6 + 10 * i), ey - 2, 12 + 6 * i, 6);
        }
      }

      if (s.type === 'ice') {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = Math.ceil(a / 90) * 90; x < b - 20; x += 90) {
          const y = s.eval(x).y;
          ctx.moveTo(x, y + 3);
          ctx.lineTo(x + 14, y + 8);
          ctx.moveTo(x + 22, y + 3);
          ctx.lineTo(x + 28, y + 6);
        }
        ctx.stroke();
      }
    }
    this.drawShores(ctx, x0, x1, bottom);
  }

  /** Zwei weiche Schichtlinien (Schatten, dann Licht) unter der Oberfläche surfaceY(x), von x a bis b. */
  drawStrata(ctx, strata, a, b, surfaceY) {
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [d, amp] of [
      [46, 5],
      [108, 8],
    ]) {
      for (const [col, off] of [
        [strata[1], 3],
        [strata[0], 0],
      ]) {
        ctx.strokeStyle = col;
        ctx.beginPath();
        for (let x = a; ; x = Math.min(x + 10, b)) {
          const y = surfaceY(x) + d + off + Math.sin(x * 0.012 + d) * amp;
          if (x === a) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          if (x >= b) break;
        }
        ctx.stroke();
      }
    }
  }

  /** Körper-Verlauf eines Bodenstücks, fest am höchsten Punkt des Stücks verankert (nicht am sichtbaren Teil). */
  groundGrad(ctx, s, style) {
    const g = ctx.createLinearGradient(0, s.topY, 0, s.topY + 240);
    g.addColorStop(0, style.body[0]);
    g.addColorStop(1, style.body[1]);
    return g;
  }

  /** Wo Schnee an Eis stößt: schräges Schneeufer unter dem Eis und eine kleine Schneewehe statt einer senkrechten Naht. */
  drawShores(ctx, x0, x1, bottom) {
    const segs = this.world.ground.segs;
    const themeGround = this.bg.th.ground;
    for (const s of segs) {
      if (s.type !== 'snow') continue;
      for (const o of segs) {
        if (o.type !== 'ice') continue;
        let jx;
        let dir;
        if (Math.abs(o.x0 - s.x1) < 1) {
          jx = s.x1;
          dir = 1;
        } else if (Math.abs(o.x1 - s.x0) < 1) {
          jx = s.x0;
          dir = -1;
        } else continue;
        if (jx < x0 - 140 || jx > x1 + 140) continue;
        const style = GROUND_STYLES[themeGround] || GROUND_STYLES.snow;
        const y = s.eval(jx).y;
        const bank = () => {
          ctx.moveTo(jx - dir * 2, y + 8);
          ctx.bezierCurveTo(jx + dir * 30, y + 14, jx + dir * 50, y + 60, jx + dir * 120, bottom);
        };
        ctx.beginPath();
        bank();
        ctx.lineTo(jx - dir * 2, bottom);
        ctx.closePath();
        ctx.fillStyle = this.groundGrad(ctx, s, style);
        ctx.fill();
        // die Schneeschichten laufen im Ufer weiter (nicht mitten im Schnee abgeschnitten)
        const strata = this.quality > 1 && GROUND_STRATA[themeGround];
        if (strata) {
          ctx.save();
          ctx.clip();
          this.drawStrata(ctx, strata, Math.min(jx - dir * 20, jx + dir * 140), Math.max(jx - dir * 20, jx + dir * 140), () => y);
          ctx.restore();
        }
        ctx.beginPath();
        bank();
        ctx.strokeStyle = 'rgba(70,140,200,0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
        // kleine Schneewehe genau auf der Kante
        ctx.fillStyle = style.band;
        ctx.beginPath();
        ctx.ellipse(jx + dir * 6, y + 2, 34, 9, 0, Math.PI, 0);
        ctx.fill();
      }
    }
  }

  drawDecor(ctx, d, t) {
    const theme = this.world.def.theme;
    switch (d.type) {
      case 'pine':
        A.drawSprite(ctx, A.pineSprite(70 * d.s, theme === 'summit' ? '#2d4a63' : '#3d7360'), d.x, d.y, d.flip);
        break;
      case 'bigpine':
        A.drawSprite(ctx, A.pineSprite(150 * d.s, '#2f6250'), d.x, d.y, d.flip);
        break;
      case 'snowpine':
        A.drawSprite(ctx, A.pineSprite(95 * d.s, '#4a7d6c'), d.x, d.y, d.flip);
        break;
      case 'bush':
        A.bush(ctx, d.x, d.y, d.s);
        break;
      case 'rock':
        A.rock(ctx, d.x, d.y, d.s, theme === 'summit' ? '#5d6794' : '#8792a8');
        break;
      case 'fence':
        A.fence(ctx, d.x, d.y, d.s);
        break;
      case 'stump':
        A.stump(ctx, d.x, d.y, d.s);
        break;
      case 'reeds':
        A.reeds(ctx, d.x, d.y, d.s);
        break;
      case 'crystal':
        A.crystal(ctx, d.x, d.y, d.s, d.hue, t);
        break;
      case 'stalagmite':
        A.stalagmite(ctx, d.x, d.y, d.s * 1.2);
        break;
      case 'lantern':
        A.lanternDecor(ctx, d.x, d.y, t);
        break;
      case 'hut':
        A.hut(ctx, d.x, d.y, d.s, t);
        break;
      default:
        break;
    }
  }

  drawParticles(ctx) {
    for (const q of this.particles) {
      const a = clamp(q.life / q.max, 0, 1);
      ctx.globalAlpha = q.kind === 'text' ? Math.min(1, a * 2) : a;
      switch (q.kind) {
        case 'dot':
          ctx.fillStyle = q.color;
          A.circle(ctx, q.x, q.y, q.size);
          ctx.fill();
          break;
        case 'steam':
          ctx.fillStyle = q.color;
          A.circle(ctx, q.x, q.y, q.size * (1.6 - a * 0.6));
          ctx.fill();
          break;
        case 'spark':
          this.star(ctx, q.x, q.y, q.size, q.color);
          break;
        case 'shard':
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(q.rot);
          ctx.fillStyle = q.color;
          ctx.beginPath();
          ctx.moveTo(-q.size, 0);
          ctx.lineTo(0, -q.size * 0.6);
          ctx.lineTo(q.size, 0);
          ctx.lineTo(0, q.size * 0.6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          break;
        case 'confetti':
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(q.rot);
          ctx.fillStyle = q.color;
          ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2);
          ctx.restore();
          break;
        case 'ring':
          ctx.strokeStyle = q.color;
          ctx.lineWidth = 1 + 4 * a;
          A.circle(ctx, q.x, q.y, q.size + (1 - a) * q.grow);
          ctx.stroke();
          break;
        case 'flash':
          A.glow(ctx, q.x, q.y, q.size * (0.6 + 0.4 * (1 - a)), q.color, 1);
          break;
        case 'streak':
          // Wind-/Tempo-Streifen: kurzer Strich, blendet am Ende aus
          ctx.globalAlpha = Math.min(1, (2 * q.life) / q.max) * (q.alpha ?? 0.55);
          ctx.strokeStyle = q.color;
          ctx.lineWidth = q.lw || 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(q.x, q.y);
          ctx.lineTo(q.x + q.size * (q.vx < 0 ? 1 : -1), q.y + Math.sin(q.life * 9) * 3);
          ctx.stroke();
          break;
        case 'text':
          ctx.font = `bold ${q.size}px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 5;
          ctx.strokeStyle = 'rgba(40,70,120,0.85)';
          ctx.strokeText(q.text, q.x, q.y);
          ctx.fillStyle = q.color;
          ctx.fillText(q.text, q.x, q.y);
          break;
        default:
          break;
      }
    }
    ctx.globalAlpha = 1;
  }

  drawSignBubbles(ctx) {
    const k = this.uiK || 1;
    const safe = this.safe || { l: 0, r: 0, t: 0, b: 0 };
    const p = this.player;
    this.signRects = [];
    // Die Blase sitzt über Flockes Kopf (er wächst mit jedem Teil), nie darauf.
    const tall = p ? p.y + PHYS.R - p.topY() : 48;
    let topMin = Math.max(this.hudBottom || 70, safe.t + 12 + 60 * k) + 10;
    // Nie unter das Banner (es würde das Schild verdecken): Die Blase gleitet mit ihm hinunter und wieder hinauf
    const b = this.banner;
    if (b) topMin += Math.max(0, this.bannerBottom() + 8 - topMin) * clamp(Math.min(b.t / 0.3, (b.dur - b.t) / 0.4), 0, 1);
    for (const s of this.world.signs) {
      if (s.show <= 0.01) {
        s.side = 0;
        continue;
      }
      const text = (this.isTouch && s.touch) || s.text;
      const lines = text.split('\n');
      ctx.font = `bold 17px ${FONT}`;
      let tw = 0;
      for (const l of lines) tw = Math.max(tw, ctx.measureText(l).width);
      const bw = tw + 28;
      const bh = lines.length * 22 + 18;
      const hw = (bw * k) / 2;
      const lo = safe.l + hw + 8;
      const hi = this.W - safe.r - hw - 8;
      const anchorY = s.y - Math.max(92, tall + 24) - (12 * k - 12);
      const sy = Math.max(topMin, anchorY - this.cam.y - bh * k);
      // Läge die Blase auf Flocke (Sprung, Plattform, oben am Rand), rückt sie neben ihn
      // und bleibt dort, bis das Schild wieder verschwindet.
      const beside = (side) => p.x - this.cam.x + side * (PHYS.R + 12 + hw);
      if (p && !s.side && this.coversFlocke(clamp(s.x - this.cam.x, lo, hi), sy, hw, (bh + 12) * k)) {
        s.side = s.x >= p.x ? 1 : -1;
        if (beside(s.side) < lo || beside(s.side) > hi) s.side = -s.side;
      }
      const sx = clamp(s.side ? beside(s.side) : s.x - this.cam.x, lo, hi);
      const e = s.show;
      if (e > 0.3) this.signRects.push({ x0: sx - hw + this.cam.x, x1: sx + hw + this.cam.x, y0: sy + this.cam.y, y1: sy + (bh + 12) * k + this.cam.y });
      ctx.save();
      ctx.globalAlpha = e;
      ctx.translate(sx, sy + (bh * k) / 2);
      const grow = this.calm ? 1 : 0.85 + 0.15 * e;
      ctx.scale(k * grow, k * grow);
      A.rr(ctx, -bw / 2, -bh / 2, bw, bh, 14);
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.fill();
      ctx.strokeStyle = '#7aa3d6';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      const tx = clamp((s.x - this.cam.x - sx) / k, -bw / 2 + 20, bw / 2 - 20);
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.beginPath();
      ctx.moveTo(tx - 9, bh / 2 - 1);
      ctx.lineTo(tx, bh / 2 + 12);
      ctx.lineTo(tx + 9, bh / 2 - 1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7aa3d6';
      ctx.beginPath();
      ctx.moveTo(tx - 9, bh / 2);
      ctx.lineTo(tx, bh / 2 + 12);
      ctx.lineTo(tx + 9, bh / 2);
      ctx.stroke();
      ctx.fillStyle = '#244a78';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((l, i) => ctx.fillText(l, 0, -bh / 2 + 20 + i * 22));
      ctx.restore();
    }
  }

  drawArrow(ctx) {
    const p = this.player;
    if (!p || this.state !== 'play') return;
    const missing = this.world.parts.filter((q) => !q.got);
    if (!missing.length) return;
    let best = null;
    let bd = Infinity;
    for (const q of missing) {
      const d = Math.abs(q.x - p.x);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    const sx = best.x - this.cam.x;
    const sy = best.y - this.cam.y;
    const k = this.uiK || 1;
    const safe = this.safe || { l: 0, r: 0, t: 0, b: 0 };
    // nicht unter die Knöpfe oben rechts oder das Teile-Feld oben links
    const topLimit = Math.max(this.hudBottom || 70, safe.t + 12 + 60 * k) + 40 * k;
    // Ist das Teil gut zu sehen (Mitte im Bild und nicht hinter der Anzeige), braucht es keinen Wegweiser.
    const panelR = safe.l + 12 + (140 + this.world.parts.length * 46) * k;
    const underHud = sy < topLimit - 40 * k && (sx < panelR || sx > this.W - safe.r - 130 * k);
    if (sx > 15 && sx < this.W - 15 && sy > 15 && sy < this.H - 15 && !underHud) return;
    const bottomLimit = this.H - safe.b - (this.isTouch ? 150 : 50) * k;
    const ax = clamp(sx, safe.l + 50 * k, this.W - safe.r - 50 * k);
    const ay = clamp(sy, topLimit, Math.max(topLimit, bottomLimit));
    const ang = Math.atan2(sy - ay, sx - ax);
    const pulse = k * (this.calm ? 1 : 1 + 0.08 * Math.sin(this.t * 6));
    ctx.save();
    ctx.translate(ax, ay);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    A.circle(ctx, 0, 0, 25);
    ctx.fill();
    ctx.strokeStyle = '#f0b429';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = '#f0b429';
    ctx.beginPath();
    ctx.moveTo(36, 0);
    ctx.lineTo(25, -9);
    ctx.lineTo(25, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    A.drawPart(ctx, best.id, 0, 0, Math.min(1, (0.75 * (SMALL_PARTS[best.id] || 1.25)) / 1.25), this.look && this.look.scarf);
    ctx.restore();
  }

  drawHUD(ctx) {
    if (this.state === 'finale') return;
    const w = this.world;
    const parts = w.parts;
    const slotW = 46;
    const panelW = parts.length * slotW + 152;
    const k = this.uiK || 1;
    const sf = this.safe || {};
    ctx.save();
    ctx.translate(12 + (sf.l || 0), 12 + (sf.t || 0));
    ctx.scale(k, k);
    A.rr(ctx, 0, 0, panelW, 60, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,110,160,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    parts.forEach((pt, i) => {
      // erst „gefunden“, wenn das fliegende Teil angekommen ist
      const got = pt.got && !this.flyers.some((f) => f.slot === i);
      const sp = this.slotPop[i] || 0;
      const pop = sp > 0 && !this.calm ? 1 + 0.3 * Math.sin(Math.PI * (1 - sp / 0.35)) : 1;
      ctx.save();
      ctx.translate(20 + i * slotW, 30);
      ctx.scale(pop, pop);
      A.circle(ctx, 0, 0, 21);
      if (got) {
        ctx.fillStyle = '#fff6d6';
        ctx.fill();
        ctx.strokeStyle = '#f0b429';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        A.drawPart(ctx, pt.id, 0, 0, 0.78, this.look && this.look.scarf);
        ctx.fillStyle = '#3fbf6a';
        A.circle(ctx, 14, 14, 7);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10.5, 14);
        ctx.lineTo(13.5, 17);
        ctx.lineTo(18, 11);
        ctx.stroke();
      } else {
        // fehlt noch: dunkleres Fach, gestrichelt, Teil halb durchsichtig, „?“
        ctx.fillStyle = '#c9d8ec';
        ctx.fill();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(80,115,170,0.8)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.55;
        A.drawPart(ctx, pt.id, 0, 0, 0.78, this.look && this.look.scarf);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#6f93c4';
        A.circle(ctx, 14, 14, 7.5);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 14, 14.5);
      }
      ctx.restore();
    });
    // Flocken: Zahl (hüpft beim Sammeln) und Balken mit den Stern-Marken
    const fx = parts.length * slotW + 34;
    A.drawFlake(ctx, fx, 22, 10, this.t * 0.5);
    ctx.save();
    ctx.translate(fx + 16, 23);
    const fp = 1 + 0.3 * (this.flakePop || 0);
    ctx.scale(fp, fp);
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2d5a8a';
    ctx.fillText(`${this.flakesGot}/${this.flakesTotal}`, 0, 0);
    ctx.restore();
    const bx = fx - 10;
    const bw = 112;
    const by = 38;
    const bh = 10;
    const r = this.flakesTotal ? this.flakesGot / this.flakesTotal : 1;
    ctx.save();
    A.rr(ctx, bx, by, bw, bh, bh / 2);
    ctx.fillStyle = '#e3ecf7';
    ctx.fill();
    ctx.clip();
    const bg = ctx.createLinearGradient(0, by, 0, by + bh);
    bg.addColorStop(0, '#b6e3ff');
    bg.addColorStop(1, '#5fb4ef');
    ctx.fillStyle = bg;
    ctx.fillRect(bx, by, bw * clamp(r, 0, 1), bh);
    ctx.restore();
    A.rr(ctx, bx, by, bw, bh, bh / 2);
    ctx.strokeStyle = 'rgba(80,115,170,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    [0.5, 0.9].forEach((th, j) => {
      const on = r >= th;
      const sp = this.starPop[j + 1] || 0;
      const sx = bx + bw * th;
      const sy = by + bh / 2;
      if (sp > 0) A.glow(ctx, sx, sy, 26, 'rgba(255,225,120,0.95)', sp);
      ctx.save();
      ctx.translate(sx, sy);
      const sc = this.calm ? 1 : 1 + 0.8 * Math.sin(Math.PI * sp) * sp;
      ctx.scale(sc, sc);
      if (!this.calm) ctx.rotate(sp * 1.2);
      this.star5(ctx, 0, 0, 9.5, on ? '#ffc928' : '#d3deec', on ? '#d48a00' : 'rgba(110,140,180,0.75)');
      ctx.restore();
    });
    ctx.restore();
  }

  drawBanner(ctx) {
    const b = this.banner;
    if (!b) return;
    const inT = Math.min(1, b.t / 0.3);
    const outT = Math.min(1, (b.dur - b.t) / 0.4);
    const e = Math.min(inT, outT);
    const s = this.calm ? 1 : 0.7 + 0.3 * (1 - Math.pow(1 - inT, 3)) * (inT < 1 ? 1.08 : 1);
    ctx.save();
    ctx.globalAlpha = clamp(e, 0, 1);
    ctx.font = `bold 24px ${FONT}`;
    const tw = ctx.measureText(b.text).width;
    const iconW = b.icon ? 48 : 0;
    const uk = this.uiK || 1;
    const sf = this.safe || {};
    const bw = Math.min((this.W - 24 - (sf.l || 0) - (sf.r || 0)) / uk, tw + 48 + iconW);
    const bh = 56;
    const cx = this.W / 2 + ((sf.l || 0) - (sf.r || 0)) / 2;
    // unter dem HUD-Feld (und unter den Knöpfen oben rechts)
    const hudB = Math.max(12 + (sf.t || 0) + 60 * uk, this.hudBottom || 0);
    const cy = hudB + 12 + (bh / 2) * uk;
    ctx.translate(cx, cy);
    ctx.scale(s * uk, s * uk);
    A.rr(ctx, -bw / 2, -bh / 2, bw, bh, 20);
    const g = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
    g.addColorStop(0, '#5aa2e6');
    g.addColorStop(1, '#3a78c4');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (b.icon) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      A.circle(ctx, -bw / 2 + 34, 0, 20);
      ctx.fill();
      if (b.icon === 'star') this.star5(ctx, -bw / 2 + 34, 1, 14, '#ffc928', '#d48a00');
      else if (b.icon === 'gold') A.drawFlake(ctx, -bw / 2 + 34, 0, 15, this.t, true);
      else A.drawPart(ctx, b.icon, -bw / 2 + 34, 0, 0.72, this.look && this.look.scarf);
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let text = b.text;
    const maxW = bw - 36 - iconW;
    if (tw > maxW) {
      const k = maxW / tw;
      ctx.font = `bold ${Math.floor(24 * k)}px ${FONT}`;
    }
    ctx.fillText(text, iconW / 2, 1);
    ctx.restore();
  }
}
