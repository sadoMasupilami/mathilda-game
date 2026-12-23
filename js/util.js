// Kleine Helfer, die überall gebraucht werden.

export const TAU = Math.PI * 2;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Bewegt v um höchstens d in Richtung target. */
export const approach = (v, target, d) =>
  v < target ? Math.min(v + d, target) : Math.max(v - d, target);

/** Deterministischer Zufallsgenerator (mulberry32). */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

/** Speicher, der nie abstürzt (gesperrte Cookies, privater Modus, Schul-Browser, voller Speicher). */
export const store = {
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
      /* nicht schlimm – dann merken wir uns eben nichts */
    }
  },
};

/** Glatter Verlauf durch Stützpunkte (monotone kubische Hermite-Interpolation). */
export class Curve {
  constructor(pts, type = 'snow') {
    this.xs = pts.map((p) => p[0]);
    this.ys = pts.map((p) => p[1]);
    this.type = type;
    this.x0 = this.xs[0];
    this.x1 = this.xs[this.xs.length - 1];
    // höchster Punkt (kleinstes y): die monotone Kurve schwingt nicht über die Stützpunkte hinaus
    this.topY = Math.min(...this.ys);
    const n = pts.length;
    const d = [];
    for (let k = 0; k < n - 1; k++) {
      d.push((this.ys[k + 1] - this.ys[k]) / (this.xs[k + 1] - this.xs[k]));
    }
    const m = new Array(n).fill(0);
    for (let k = 1; k < n - 1; k++) {
      if (d[k - 1] * d[k] <= 0) continue;
      const h0 = this.xs[k] - this.xs[k - 1];
      const h1 = this.xs[k + 1] - this.xs[k];
      const w1 = 2 * h1 + h0;
      const w2 = h1 + 2 * h0;
      m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]);
    }
    this.m = m; // Enden bleiben flach (m = 0) – schöne Kanten an Abgründen
    this._k = 0;
  }

  contains(x) {
    return x >= this.x0 && x <= this.x1;
  }

  /** Liefert {y, dy} an Stelle x (x muss im Bereich liegen). */
  eval(x) {
    const xs = this.xs;
    let k = this._k;
    if (k >= xs.length - 1 || x < xs[k] || x > xs[k + 1]) {
      let lo = 0;
      let hi = xs.length - 2;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (xs[mid] <= x) lo = mid;
        else hi = mid - 1;
      }
      k = this._k = lo;
    }
    const h = xs[k + 1] - xs[k];
    const t = h > 0 ? (x - xs[k]) / h : 0;
    const t2 = t * t;
    const t3 = t2 * t;
    const y0 = this.ys[k];
    const y1 = this.ys[k + 1];
    const m0 = this.m[k] * h;
    const m1 = this.m[k + 1] * h;
    const y =
      (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * m1;
    const dy =
      ((6 * t2 - 6 * t) * y0 + (3 * t2 - 4 * t + 1) * m0 + (-6 * t2 + 6 * t) * y1 + (3 * t2 - 2 * t) * m1) /
      (h || 1);
    return { y, dy };
  }
}
