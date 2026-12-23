// Baut aus den Level-Daten eine spielbare Welt (Boden, Plattformen, Objekte).
import { Curve, rng } from './util.js';

export class Ground {
  constructor(segs) {
    this.segs = segs.map((s) => new Curve(s.pts, s.type || 'snow'));
  }

  segAt(x) {
    for (const s of this.segs) if (x >= s.x0 && x <= s.x1) return s;
    return null;
  }

  heightAt(x) {
    const s = this.segAt(x);
    return s ? s.eval(x).y : null;
  }

  /** {y, dy, type} oder null über einem Abgrund */
  sample(x) {
    const s = this.segAt(x);
    if (!s) return null;
    const e = s.eval(x);
    return { y: e.y, dy: e.dy, type: s.type };
  }

  /** Lücken zwischen den Bodenstücken: [{x0, x1, y0, y1}] */
  gaps() {
    const out = [];
    const sorted = [...this.segs].sort((a, b) => a.x0 - b.x0);
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (b.x0 > a.x1 + 0.5) {
        out.push({ x0: a.x1, x1: b.x0, y0: a.ys[a.ys.length - 1], y1: b.ys[0] });
      }
    }
    return out;
  }
}

function buildFlakes(specs, ground) {
  const out = [];
  const gy = (x) => ground.heightAt(x) ?? 440;
  for (const s of specs) {
    if (s.row) {
      const [x, n, dx, h] = s.row;
      for (let i = 0; i < n; i++) {
        const fx = x + i * dx;
        out.push({ x: fx, y: gy(fx) - h });
      }
    } else if (s.arc) {
      const [x1, x2, n, peak] = s.arc;
      const y1 = gy(x1);
      const y2 = gy(x2);
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const x = x1 + (x2 - x1) * t;
        const base = y1 + (y2 - y1) * t - 40;
        out.push({ x, y: base - Math.sin(t * Math.PI) * (peak - 40) });
      }
    } else if (s.at) {
      out.push({ x: s.at[0], y: s.at[1] });
    } else if (s.line) {
      const [x, y, n, dx, dy] = s.line;
      for (let i = 0; i < n; i++) out.push({ x: x + i * dx, y: y + i * dy });
    }
  }
  return out.map((f, i) => ({ ...f, got: false, phase: i * 0.7 }));
}

const DECOR_SETS = {
  meadow: [
    ['pine', 0.38],
    ['bush', 0.24],
    ['fence', 0.12],
    ['rock', 0.14],
    ['snowpine', 0.12],
  ],
  forest: [
    ['bigpine', 0.62],
    ['pine', 0.14],
    ['stump', 0.1],
    ['bush', 0.08],
    ['rock', 0.06],
  ],
  lake: [
    ['reeds', 0.35],
    ['bush', 0.25],
    ['pine', 0.25],
    ['rock', 0.15],
  ],
  cave: [
    ['stalagmite', 0.55],
    ['crystal', 0.45],
  ],
  summit: [
    ['pine', 0.4],
    ['rock', 0.3],
    ['lantern', 0.15],
    ['bush', 0.15],
  ],
};

function autoDecor(def, ground, avoid) {
  const r = rng(def.id * 977 + 13);
  const set = DECOR_SETS[def.theme];
  const out = [];
  const spacing = def.theme === 'forest' ? [90, 200] : def.theme === 'cave' ? [120, 260] : [150, 360];
  for (const seg of ground.segs) {
    if (seg.type === 'ice') continue;
    let x = seg.x0 + 60 + r() * 80;
    while (x < seg.x1 - 60) {
      const blocked = avoid.some(([ax, rad]) => Math.abs(ax - x) < rad);
      if (!blocked) {
        let pick = r();
        let type = set[0][0];
        for (const [t, p] of set) {
          if (pick < p) {
            type = t;
            break;
          }
          pick -= p;
        }
        out.push({ type, x, y: seg.eval(x).y + 5, s: 0.75 + r() * 0.5, flip: r() < 0.5, hue: r() < 0.5 ? 190 : 270 });
      }
      x += spacing[0] + r() * (spacing[1] - spacing[0]);
    }
  }
  for (const d of def.decor || []) {
    out.push({ type: d.type, x: d.x, y: (ground.heightAt(d.x) ?? 440) + 4, s: d.s || 1, flip: false, hue: 190 });
  }
  // Große Dinge zuerst (hinten)
  const order = { hut: 0, bigpine: 1, snowpine: 1, pine: 2, stalagmite: 2, fence: 3, crystal: 3 };
  out.sort((a, b) => (order[a.type] ?? 4) - (order[b.type] ?? 4));
  return out;
}

export class World {
  constructor(def) {
    this.def = def;
    this.length = def.length;
    this.ground = new Ground(def.ground);
    this.gaps = this.ground.gaps();
    this.ceiling = def.ceiling ? new Curve(def.ceiling, 'rock') : null;
    const gy = (x) => this.ground.heightAt(x) ?? 440;

    this.platforms = (def.platforms || []).map((p) => ({
      ...p,
      bx: p.x,
      by: p.y,
      px: p.x,
      py: p.y,
      dx: 0,
      dy: 0,
    }));
    this.flakes = buildFlakes(def.flakes || [], this.ground);
    this.parts = def.parts.map((p) => ({ id: p.id, x: p.x, y: p.y ?? gy(p.x) - (p.h || 60), got: false }));
    this.checkpoints = (def.checkpoints || []).map((x) => ({ x, y: gy(x), lit: false }));
    this.signs = (def.signs || []).map((s) => ({ ...s, y: gy(s.x), show: 0 }));
    this.fires = (def.fires || []).map((x) => ({ x, y: gy(x) }));
    this.springs = (def.springs || []).map((s) => ({ x: s.x, y: s.y ?? gy(s.x), sq: 0 }));
    const r = rng(def.id * 31 + 7);
    this.crows = (def.crows || []).map((c) => ({
      x1: c.x1,
      x2: c.x2,
      x: (c.x1 + c.x2) / 2,
      y: gy((c.x1 + c.x2) / 2),
      dir: r() < 0.5 ? -1 : 1,
      t: r() * 10,
      state: 'walk',
      vx: 0,
      vy: 0,
      bump: 0,
    }));
    // Eiszapfen: Zahl (x) oder { x, demoAt }. Der erste Zapfen eines Levels fällt einmal
    // zur Vorführung herunter, sobald Flocke an demoAt vorbeirollt (Standard: 420 px davor).
    const icDefs = (def.icicles || []).map((v) => (typeof v === 'number' ? { x: v } : v));
    const firstIc = icDefs.length ? Math.min(...icDefs.map((d) => d.x)) : null;
    this.icicles = icDefs.map((d) => ({
      x: d.x,
      top: this.ceiling ? this.ceiling.eval(Math.min(Math.max(d.x, this.ceiling.x0), this.ceiling.x1)).y - 6 : 0,
      len: 56,
      w: 18,
      demoAt: 'demoAt' in d ? d.demoAt : d.x === firstIc ? d.x - 420 : null,
      demoDone: false,
      demo: false,
      crumbT: 0,
      state: 'hang',
      timer: 0,
      y: 0,
      vy: 0,
      grow: 1,
    }));
    this.exit = { x: def.exit, y: gy(def.exit) };
    // Geheime goldene Schneeflocke (zählt nicht zu den normalen Flocken)
    this.gold = def.gold ? { x: def.gold.x, y: def.gold.y, got: false } : null;
    this.teach = this.buildTeach(def.teach);

    const avoid = [
      ...this.fires.map((f) => [f.x, 80]),
      ...this.springs.map((s) => [s.x, 60]),
      ...this.checkpoints.map((c) => [c.x, 60]),
      ...this.signs.map((s) => [s.x, 60]),
      [this.exit.x + 60, 190],
      ...(def.decor || []).map((d) => [d.x, 110]),
    ];
    this.decor = autoDecor(def, this.ground, avoid);
    this.time = 0;
  }

  /**
   * Lern-Bremse: { type, x, stop, cross } – Flocke hält auf dem Boden bei x - stop an, bis er hinter cross ist.
   * Ohne x nimmt sie die erste Grube bzw. das erste Feuer des Levels (bleibt richtig, wenn Dinge verschoben werden).
   */
  buildTeach(tc) {
    if (!tc) return null;
    if (tc.type === 'pit') {
      const gap = this.gaps.find((g) => tc.x == null || Math.abs(g.x0 - tc.x) < 5);
      if (!gap) return null;
      return { type: 'pit', x: gap.x0, stop: tc.stop ?? 34, cross: tc.cross ?? gap.x1 + 20, gap, caught: false, done: false };
    }
    if (tc.type === 'fire') {
      const fire = tc.x == null ? this.fires[0] : this.fires.find((f) => Math.abs(f.x - tc.x) < 5);
      if (!fire) return null;
      return { type: 'fire', x: fire.x, stop: tc.stop ?? 80, cross: tc.cross ?? fire.x + 80, fire, caught: false, done: false };
    }
    return null;
  }

  updatePlatforms(t) {
    const dt = this.lastT != null ? Math.max(0, t - this.lastT) : 0;
    this.lastT = t;
    for (const p of this.platforms) {
      p.px = p.x;
      p.py = p.y;
      if (p.move) {
        const ph = (t / p.move.period) * Math.PI * 2 + (p.move.phase || 0);
        // Hilfe: „still“ – das Schaukeln klingt in ca. 1,5 s sanft aus
        const k = p.still ? (p.stillK = Math.max(0, (p.stillK ?? 1) - dt / 1.5)) : 1;
        p.x = p.bx + (p.move.ax || 0) * k * Math.sin(ph);
        p.y = p.by + (p.move.ay || 0) * k * Math.sin(ph);
      }
      p.dx = p.x - p.px;
      p.dy = p.y - p.py;
    }
  }

  get deathY() {
    return this.def.waterY + 30;
  }
}
