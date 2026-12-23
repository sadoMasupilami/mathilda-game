// Flocke, der Schneemann: Physik (rollen, springen) und Zeichnen.
import { approach, clamp } from './util.js';
import { drawSnowman } from './art.js';

export const PHYS = {
  R: 24,
  GRAV: 1900,
  JUMP_V: 800,
  MAX: 320,
  ACC: 1100,
  ACC_ICE: 360,
  BRAKE: 1900,
  BRAKE_ICE: 420,
  FRIC: 420,
  FRIC_ICE: 180, // Loslassen auf Eis: rutscht doppelt so weit wie auf Schnee, bleibt aber stehen
  AIR_ACC: 950,
  AIR_DRAG: 380,
  SLOPE_G: 0.75,
  MAX_ROLL: 640,
  SPRING_V: 1280,
  STOMP_V: 640,
  COYOTE: 0.12,
  BUFFER: 0.15,
  MIN_JUMP: 0.15, // kurzes Antippen springt trotzdem brauchbar weit
  FREEZE: 0.45, // nach dem Wiedererscheinen kurz stillhalten
  CARRY: 0.3, // Sprung-Schwung: so kurz vor dem Sprung losgelassenes ▶ rollt in der Luft weiter
};

// Leicht-Modus: mehr Gnade beim Absprung, besserer Halt auf dem Eis.
// Tempo und Sprungkraft bleiben gleich – sonst wären manche Lücken nicht mehr zu schaffen.
export const PHYS_EASY = { ...PHYS, COYOTE: 0.2, BUFFER: 0.25, ACC_ICE: 600, BRAKE_ICE: 900, FRIC_ICE: 320 };

export class Player {
  constructor(parts) {
    this.parts = new Set(parts);
    this.facing = 1;
    this.look = 0.7;
    this.reset(100, 300);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.support = null;
    this.surface = 'snow';
    this.coyote = 0;
    this.jumpBuf = 0;
    this.jumpT = 1;
    this.freeze = 0;
    this.bonk = false;
    this.springing = false;
    this.springLaunch = false;
    this.inv = 0;
    this.stun = 0;
    this.dirMem = 0;
    this.dirAge = 9;
    this.carry = 0;
    this.roll = 0;
    this.lean = 0;
    this.leanV = 0;
    this.wob = 0;
    this.wobV = 0;
    this.armSwing = 0;
    this.blinkT = 2;
    this.blink = false;
    this.happy = 0;
    // nur Optik: Quetschen/Strecken, Leerlauf-Späße, Wackeln, Sorgen
    this.sq = 0;
    this.sqV = 0;
    this.idleT = 0;
    this.act = null;
    this.actN = 0;
    this.idleSay = null;
    this.teeter = 0;
    this.teeterDir = 1;
    this.worry = 0;
    this.cheer = 0;
    this.pg = true;
    this.pvy = 0;
    this.windNow = 0; // Sturm: aktuelle Wind-Beschleunigung (für Physik und Optik)
    this.state = 'play'; // play | melt | sink | rescue | exit | finale
    this.stateT = 0;
    this.alpha = 1;
    this.events = [];
  }

  /** Kollisionskreise des ganzen Schneemanns (ohne Neigung). */
  circles() {
    const R = PHYS.R;
    const out = [{ x: this.x, y: this.y, r: R }];
    let headY = this.y - 31;
    if (this.parts.has('bauch')) {
      out.push({ x: this.x, y: this.y - 35, r: 18 });
      headY = this.y - 61;
    }
    if (this.parts.has('kopf')) {
      out.push({ x: this.x, y: headY, r: 14 });
      if (this.parts.has('hut')) out.push({ x: this.x, y: headY - 24, r: 10 });
    }
    return out;
  }

  /** Höhe vom Boden bis zur Oberkante. */
  topY() {
    const c = this.circles();
    let m = Infinity;
    for (const k of c) m = Math.min(m, k.y - k.r);
    return m;
  }

  groundTarget(g) {
    const R = PHYS.R;
    let best = null;
    const c = g.sample(this.x);
    if (c) best = { y: c.y - R * Math.sqrt(1 + c.dy * c.dy), dy: c.dy, type: c.type };
    for (const o of [-0.45 * R, 0.45 * R]) {
      const s = g.sample(this.x + o);
      if (!s) continue;
      const ty = s.y - R * 0.893;
      if (!best || ty < best.y - 0.01) {
        best = { y: ty, dy: c ? c.dy : 0, type: s.type };
      }
    }
    return best;
  }

  step(dt, inp, w) {
    const P = this.assist ? PHYS_EASY : PHYS;
    const R = P.R;
    if (this.state !== 'play') return;

    this.coyote = Math.max(0, this.coyote - dt);
    this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    this.inv = Math.max(0, this.inv - dt);
    if (inp.jump) this.jumpBuf = P.BUFFER;
    let dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    // Sprung-Schwung: Wer ▶ loslässt, um ⬆ zu drücken (ein Daumen), rollt in der Luft weiter.
    // Jede Richtungstaste in der Luft beendet das sofort (normale Steuerung).
    const rawDir = dir;
    if (rawDir) {
      this.dirMem = rawDir;
      this.dirAge = 0;
    } else this.dirAge += dt;
    if (rawDir && !this.onGround) this.carry = 0;
    if (!rawDir && !this.onGround && this.carry && !this.springLaunch) dir = this.carry;
    if (this.stun > 0) {
      this.stun -= dt;
      dir = 0;
    }
    if (this.freeze > 0) {
      // Nach dem Wiedererscheinen: gehaltene Tasten zählen kurz nicht
      this.freeze -= dt;
      dir = 0;
      this.jumpBuf = 0;
    }
    if (dir) this.facing = dir;

    // Auf einer beweglichen Plattform mitfahren
    if (this.onGround && this.support && this.support !== 'ground') {
      this.x += this.support.dx;
      this.y += this.support.dy;
    }

    if (this.onGround) {
      let slope = 0;
      let ice = false;
      if (this.support === 'ground') {
        const s = w.ground.sample(this.x);
        if (s) {
          slope = s.dy;
          ice = s.type === 'ice';
        }
      }
      this.surface = ice ? 'ice' : 'snow';
      const inv = 1 / Math.sqrt(1 + slope * slope);
      const cos = inv;
      const sin = slope * inv;
      let u = this.vx * cos + this.vy * sin;
      u += P.GRAV * P.SLOPE_G * sin * dt;
      if (dir) {
        const braking = u * dir < -5;
        const a = braking ? (ice ? P.BRAKE_ICE : P.BRAKE) : ice ? P.ACC_ICE : P.ACC;
        if (u * dir < P.MAX) {
          u += dir * a * dt;
          if (!braking && u * dir > P.MAX) u = dir * P.MAX;
        }
      } else {
        u = approach(u, 0, (ice ? P.FRIC_ICE : P.FRIC) * dt);
      }
      // Sturm: Gegen den Wind geht es langsam, aber mit gedrückter Taste immer voran (mind. 90 px/s);
      // ohne Taste schiebt der Wind nur sanft zurück; mit dem Wind wird Flocke nicht schneller als sonst.
      const wind = w.windAt ? w.windAt(this.x) : 0;
      if (wind) {
        const wd = Math.sign(wind);
        if (dir !== wd || u * wd < P.MAX) u += wind * dt;
        if (dir === -wd) {
          const cap = Math.max(90, P.MAX - Math.abs(wind) * 0.4);
          if (u * dir > cap) u = approach(u, dir * cap, 1500 * dt);
        } else if (!dir && u * wd > Math.abs(wind) * 0.25) u = wd * Math.abs(wind) * 0.25;
      }
      this.windNow = wind;
      u = clamp(u, -P.MAX_ROLL, P.MAX_ROLL);
      this.vx = u * cos;
      this.vy = u * sin;
      this.coyote = P.COYOTE;
    } else {
      // Nach dem Trampolin: senkrecht hoch, nur wenig seitlich lenken
      const launch = this.springLaunch && this.vy < 0;
      const windA = w.windAt ? w.windAt(this.x) : 0;
      this.windNow = windA;
      if (windA && (dir !== Math.sign(windA) || this.vx * dir < P.MAX)) this.vx += windA * 0.5 * dt;
      // gegen den Sturm in der Luft nicht schneller als am Boden (Springen ist kein Trick, Rollen reicht)
      const maxH = launch ? 140 : windA && dir === -Math.sign(windA) ? Math.max(90, P.MAX - Math.abs(windA) * 0.4) : P.MAX;
      const acc = launch ? 420 : P.AIR_ACC;
      if (dir) {
        if (this.vx * dir < maxH) {
          this.vx += dir * acc * dt;
          if (this.vx * dir > maxH) this.vx = dir * maxH;
        }
      } else {
        this.vx = approach(this.vx, 0, P.AIR_DRAG * dt);
      }
      let g = P.GRAV;
      if (this.vy >= 0) {
        this.springing = false;
        this.springLaunch = false;
      }
      this.jumpT += dt;
      if (this.vy < 0 && !inp.jumpHeld && !this.springing && this.jumpT > P.MIN_JUMP) g *= 2.3; // kurzer Hüpfer
      this.vy = Math.min(this.vy + g * dt, 1150);
    }

    // Springen
    if (this.jumpBuf > 0 && (this.onGround || this.coyote > 0)) {
      this.vy = -P.JUMP_V;
      this.onGround = false;
      this.support = null;
      this.coyote = 0;
      this.jumpBuf = 0;
      this.jumpT = 0;
      this.springing = false;
      // nur wenn Flocke noch in diese Richtung rollt (nicht nach dem Abbremsen für einen Sprung aus dem Stand)
      this.carry = !rawDir && this.dirAge < P.CARRY && this.vx * this.dirMem > 80 ? this.dirMem : 0;
      this.wobV -= 140;
      this.events.push({ type: 'jump' });
    }

    const px = this.x;
    const py = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.x < R) {
      this.x = R;
      if (this.vx < 0) this.vx = 0;
    }
    if (this.x > w.length - R) {
      this.x = w.length - R;
      if (this.vx > 0) this.vx = 0;
    }

    this.collide(w, py, dt);
    this.roll += (this.x - px) / R;
  }

  collide(w, py, dt) {
    const R = PHYS.R;
    const g = w.ground;

    // 1) Klippenwände an Abgründen
    for (const s of g.segs) {
      if (this.x < s.x0 && this.x + R > s.x0 && !g.segAt(s.x0 - 1)) {
        if (this.y > s.ys[0] + 6) {
          this.x = s.x0 - R;
          if (this.vx > 0) this.vx = 0;
        }
      }
      const n = s.ys.length - 1;
      if (this.x > s.x1 && this.x - R < s.x1 && !g.segAt(s.x1 + 1)) {
        if (this.y > s.ys[n] + 6) {
          this.x = s.x1 + R;
          if (this.vx < 0) this.vx = 0;
        }
      }
    }

    const sup = this.groundTarget(g);

    // 2) Bin ich gerade auf etwas?
    if (this.onGround) {
      if (this.support === 'ground') {
        if (!sup || this.y < sup.y - 4) {
          this.onGround = false;
          this.support = null;
        } else {
          this.y = sup.y;
        }
      } else if (this.support) {
        const p = this.support;
        if (this.x < p.x - R * 0.5 || this.x > p.x + p.w + R * 0.5) {
          this.onGround = false;
          this.support = null;
        } else {
          this.y = p.y - R;
          this.vy = 0;
          if (sup && sup.y < this.y) {
            this.y = sup.y;
            this.support = 'ground';
          }
        }
      }
    }

    // 3) Landen
    if (!this.onGround) {
      if (this.vy >= 0) {
        for (const p of w.platforms) {
          if (this.x < p.x - R * 0.5 || this.x > p.x + p.w + R * 0.5) continue;
          const top = p.y - R;
          // großzügig: knapp unter der Kante (bis 12 px) zählt noch als Landung
          if (py <= p.py - R + 12 && this.y >= top) {
            this.land(p, top, 0);
            break;
          }
        }
      }
      if (!this.onGround && sup && this.y >= sup.y && this.y - sup.y < 26 + Math.abs(this.vy) * dt) {
        this.land('ground', sup.y, sup.dy);
      }
    }

    // 4) Höhlendecke: Kopf stößt an
    if (w.ceiling && this.vy < 0) {
      const c = w.ceiling;
      const cy = c.eval(clamp(this.x, c.x0, c.x1)).y + 6;
      const top = this.topY();
      if (top < cy) {
        this.y += cy - top;
        this.vy = 0;
        this.bonk = true;
      }
    }
  }

  land(support, y, slope) {
    const impact = this.vy;
    const inv = 1 / Math.sqrt(1 + slope * slope);
    const u = (this.vx + this.vy * slope) * inv;
    this.vx = u * inv;
    this.vy = u * slope * inv;
    this.y = y;
    this.onGround = true;
    this.support = support;
    this.springing = false;
    this.springLaunch = false;
    this.carry = 0;
    if (support !== 'ground') this.events.push({ type: 'plat', p: support });
    if (impact > 250) {
      this.wobV += impact * 0.09;
      this.events.push({ type: 'land', impact });
    }
  }

  bounce(v, launch = false) {
    this.vy = -v;
    if (launch) {
      this.vx *= 0.15;
      this.springLaunch = true;
    }
    this.onGround = false;
    this.support = null;
    this.springing = true;
    this.coyote = 0;
    this.carry = 0;
    this.wobV -= 160;
  }

  knock(dir) {
    this.vx = dir * 360;
    this.vy = -430;
    this.onGround = false;
    this.support = null;
    this.springing = true;
    this.inv = 1.2;
    this.stun = 0.35;
    this.carry = 0;
    this.wobV += 120;
  }

  /** Kleine Spielerei abspielen (Leerlauf, Freude über ein Teil, Finale). */
  playAct(name, idle = false) {
    const DUR = { look: 1.8, hop: 0.6, shiver: 1.2, wave: 1.8, hat: 1.3, sweep: 1.8 };
    this.act = { name, t: 0, dur: DUR[name] || 1.5, idle };
    if (name === 'shiver') this.idleSay = 'Brrr!';
    if (name === 'hop' && this.onGround && this.support === 'ground' && Math.abs(this.vx) < 10) {
      this.vy = -300;
      this.onGround = false;
      this.support = null;
      this.springing = true;
    }
  }

  /** Was Flocke im Leerlauf machen kann – hängt von seinen Teilen ab. */
  idleActs() {
    const has = (id) => this.parts.has(id);
    return ['look', has('armR') && 'wave', 'hop', has('hut') && 'hat', 'shiver', has('besen') && 'sweep'].filter(Boolean);
  }

  /**
   * Animationswerte (läuft jedes Bild, unabhängig von der Physik).
   * w: Welt (für Kanten und Feuer), busy: gerade wird eine Taste gedrückt.
   */
  animate(dt, w = null, busy = false) {
    const tLean = this.state === 'play' ? clamp(this.vx / PHYS.MAX, -1.3, 1.3) * 0.13 + clamp(-(this.windNow || 0) / 650, -1, 1) * 0.2 : 0;
    this.leanV += (tLean - this.lean) * 140 * dt;
    this.leanV *= Math.exp(-9 * dt);
    this.lean += this.leanV * dt;
    this.wobV += -this.wob * 320 * dt;
    this.wobV *= Math.exp(-8 * dt);
    this.wob = clamp(this.wob + this.wobV * dt, -9, 12);

    // Quetschen beim Landen, Strecken beim Abspringen (Trampolin, Krähe, Sprung)
    if (this.onGround && !this.pg && this.pvy > 250) this.sqV -= Math.min(this.pvy, 1300) * 0.0052;
    else if (this.vy < -250 && this.pvy > -150) this.sqV += Math.min(4.8, -this.vy * 0.004);
    this.pg = this.onGround;
    this.pvy = this.vy;
    this.sqV += -this.sq * 600 * dt;
    this.sqV *= Math.exp(-14 * dt);
    this.sq = clamp(this.sq + this.sqV * dt, -0.28, 0.22);

    // An einer Kante stehen: wackeln
    let tt = 0;
    if (w && this.state === 'play' && this.onGround && this.support === 'ground' && Math.abs(this.vx) < 20) {
      const d = PHYS.R * 0.7;
      const r = !w.ground.sample(this.x + d);
      const l = !w.ground.sample(this.x - d);
      if (r !== l) {
        tt = 1;
        this.teeterDir = r ? 1 : -1;
      }
    }
    this.teeter = approach(this.teeter, tt, dt * 6);
    // Feuer in der Nähe: Flocke macht sich Sorgen
    let wt = 0;
    if (w && this.state === 'play') {
      for (const f of w.fires) if (!f.out && Math.abs(this.x - f.x) < 130 && Math.abs(this.y - f.y) < 170) wt = 1;
    }
    this.worry = approach(this.worry, wt, dt * 4);

    // Leerlauf: nach 3 s alle 2,5 s eine kleine Spielerei
    const idle = this.state === 'play' && !busy && Math.abs(this.vx) < 60 && this.stun <= 0;
    if (idle) {
      const before = this.idleT;
      this.idleT += dt;
      const k = Math.floor((this.idleT - 3) / 2.5);
      if (this.idleT >= 3 && (before < 3 || k !== Math.floor((before - 3) / 2.5))) {
        const list = this.idleActs();
        this.playAct(list[this.actN++ % list.length], true);
      }
    } else {
      this.idleT = 0;
      this.actN = 0;
    }
    let lookT = this.teeter > 0.3 ? this.teeterDir * 0.85 : this.facing * 0.85;
    this.wave = 0;
    this.hatLift = 0;
    this.sweep = 0;
    this.shiver = 0;
    const a = this.act;
    if (a && a.idle && !idle) this.act = null;
    else if (a) {
      a.t += dt;
      const env = clamp(Math.min(a.t / 0.2, (a.dur - a.t) / 0.25), 0, 1);
      if (a.name === 'look') lookT = Math.sin(a.t * 3.6) * 0.9;
      else if (a.name === 'shiver') this.shiver = env;
      else if (a.name === 'wave') this.wave = env;
      else if (a.name === 'hat') this.hatLift = Math.sin(Math.PI * clamp(a.t / a.dur, 0, 1));
      else if (a.name === 'sweep') this.sweep = Math.sin(a.t * 12) * 0.3 * env;
      if (a.t >= a.dur) this.act = null;
    }
    this.look = approach(this.look, lookT, dt * 5);
    const speedF = Math.min(1, Math.abs(this.vx) / PHYS.MAX);
    const swingT = this.onGround ? Math.sin(performance.now() / 90) * 0.18 * speedF : -0.45;
    this.armSwing += (swingT - this.armSwing) * Math.min(1, dt * 10);
    this.blinkT -= dt;
    if (this.blinkT < 0) {
      this.blink = !this.blink;
      this.blinkT = this.blink ? 0.12 : 2 + Math.random() * 3;
    }
    this.happy = Math.max(0, this.happy - dt);
  }

  /** style: Aussehen aus game.look, z. B. { scarf: 'blue' }. */
  draw(ctx, t, style = null) {
    if (this.alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha *= this.alpha;
    if (this.inv > 0 && Math.floor(this.inv * 14) % 2 === 0) ctx.globalAlpha *= 0.45;
    ctx.translate(this.x, this.y);
    if (this.state === 'melt') {
      const k = Math.min(1, this.stateT / 0.7);
      ctx.translate(0, PHYS.R);
      ctx.scale(1 + k * 0.6, 1 - k * 0.82);
      ctx.translate(0, -PHYS.R);
    } else if (this.sq) {
      // Quetschen & Strecken, Drehpunkt unten an der Kugel
      ctx.translate(0, PHYS.R);
      ctx.scale(1 - this.sq * 0.6, 1 + this.sq);
      ctx.translate(0, -PHYS.R);
    }
    if (this.shiver) ctx.translate(Math.sin(t * 55) * 1.4 * this.shiver, 0);
    const tl = this.teeter ? this.teeter * this.teeterDir * (0.05 + 0.05 * Math.sin(t * 9)) : 0;
    drawSnowman(ctx, {
      scarf: (style && style.scarf) || 'red',
      teeter: this.teeter,
      worry: this.worry,
      wave: this.wave,
      cheer: this.cheer,
      hatLift: this.hatLift,
      sweep: this.sweep,
      parts: this.parts,
      roll: this.roll,
      lean: this.lean + tl,
      wob: this.wob,
      look: this.look,
      t,
      speed: this.vx - (this.state === 'play' ? this.windNow || 0 : 0) * 0.5,
      air: !this.onGround && this.vy < -100 ? 'up' : false,
      blink: this.blink,
      happy: this.happy > 0,
      hurt: this.state === 'melt' || this.state === 'sink' || this.stun > 0,
      armSwing: this.armSwing,
    });
    ctx.restore();
  }
}
