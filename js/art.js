// Alle Grafiken werden direkt mit Canvas gezeichnet – keine Bilddateien nötig.
import { TAU } from './util.js';

// ---------------------------------------------------------------------------
// Sprite-Cache (für Dinge, die sehr oft gezeichnet werden, z. B. Tannen)
// ---------------------------------------------------------------------------
const spriteCache = new Map();
let spriteScale = 1;

export function setSpriteScale(s) {
  const q = Math.max(0.5, Math.round(s * 4) / 4);
  if (q !== spriteScale) {
    spriteScale = q;
    spriteCache.clear();
  }
}

export function sprite(key, w, h, ox, oy, draw) {
  let s = spriteCache.get(key);
  if (!s) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w * spriteScale));
    cv.height = Math.max(1, Math.ceil(h * spriteScale));
    const c = cv.getContext('2d');
    c.scale(spriteScale, spriteScale);
    c.translate(ox, oy);
    draw(c);
    s = { cv, w, h, ox, oy };
    spriteCache.set(key, s);
  }
  return s;
}

export function drawSprite(ctx, s, x, y, flip = false) {
  if (flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    ctx.drawImage(s.cv, -s.ox, -s.oy, s.w, s.h);
    ctx.restore();
  } else {
    ctx.drawImage(s.cv, x - s.ox, y - s.oy, s.w, s.h);
  }
}

// ---------------------------------------------------------------------------
// Grundformen
// ---------------------------------------------------------------------------
export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

export function glow(ctx, x, y, r, color, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Schneemann-Teile
// ---------------------------------------------------------------------------
export function snowBall(ctx, x, y, r, rot = 0, speck = true) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.42, r * 0.05, x, y, r * 1.02);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#f2f7ff');
  g.addColorStop(1, '#bcd1ea');
  ctx.fillStyle = g;
  circle(ctx, x, y, r);
  ctx.fill();
  if (speck) {
    ctx.fillStyle = 'rgba(130,165,210,0.3)';
    for (let i = 0; i < 5; i++) {
      const a = rot + i * 2.4;
      const d = r * (0.28 + 0.13 * (i % 3));
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.13, r * 0.075, a, 0, TAU);
      ctx.fill();
    }
  }
  ctx.lineWidth = Math.max(1.2, r * 0.065);
  ctx.strokeStyle = 'rgba(95,128,175,0.55)';
  circle(ctx, x, y, r);
  ctx.stroke();
}

export function coal(ctx, x, y, r, seed = 0) {
  ctx.fillStyle = '#25232b';
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + seed;
    const k = 0.82 + 0.2 * Math.sin(seed * 5.3 + i * 2.1);
    const px = x + Math.cos(a) * r * k;
    const py = y + Math.sin(a) * r * k;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  circle(ctx, x - r * 0.3, y - r * 0.32, r * 0.24);
  ctx.fill();
}

export function carrot(ctx, x, y, len, w, dir = 1, droop = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(droop);
  const g = ctx.createLinearGradient(0, -w, 0, w);
  g.addColorStop(0, '#ffb35e');
  g.addColorStop(1, '#e05e18');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -w);
  ctx.quadraticCurveTo(len * 0.55, -w * 0.55, len, 0);
  ctx.quadraticCurveTo(len * 0.55, w * 0.75, 0, w);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,60,10,0.55)';
  ctx.lineWidth = Math.max(0.8, w * 0.18);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(len * 0.28, -w * 0.62);
  ctx.lineTo(len * 0.33, -w * 0.12);
  ctx.moveTo(len * 0.55, w * 0.38);
  ctx.lineTo(len * 0.6, -w * 0.05);
  ctx.stroke();
  ctx.restore();
}

export function topHat(ctx, x, y, s, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const cw = s * 0.64;
  const ch = s * 0.66;
  const g = ctx.createLinearGradient(-cw / 2, 0, cw / 2, 0);
  g.addColorStop(0, '#45414f');
  g.addColorStop(0.45, '#26232e');
  g.addColorStop(1, '#141219');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-cw / 2, 0);
  ctx.lineTo(-cw * 0.47, -ch);
  ctx.quadraticCurveTo(0, -ch - s * 0.07, cw * 0.47, -ch);
  ctx.lineTo(cw / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d8343f';
  ctx.fillRect(-cw / 2 + 0.4, -ch * 0.36, cw - 0.8, ch * 0.22);
  ctx.fillStyle = '#1b1a22';
  ctx.beginPath();
  ctx.ellipse(0, 0, s / 2, s * 0.09, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = s * 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-cw * 0.28, -ch * 0.48);
  ctx.lineTo(-cw * 0.26, -ch * 0.9);
  ctx.stroke();
  ctx.restore();
}

export function branch(ctx, x, y, ang, len, th = 4) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.strokeStyle = '#6e4a2a';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = th;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.08, len, 0);
  ctx.stroke();
  ctx.lineWidth = th * 0.6;
  ctx.beginPath();
  ctx.moveTo(len * 0.78, -len * 0.02);
  ctx.lineTo(len * 1.0, -len * 0.2);
  ctx.moveTo(len * 0.84, 0);
  ctx.lineTo(len * 1.1, len * 0.12);
  ctx.moveTo(len * 0.42, -len * 0.05);
  ctx.lineTo(len * 0.52, -len * 0.22);
  ctx.stroke();
  ctx.restore();
}

export function broom(ctx, x, y, ang, len) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.strokeStyle = '#8a5a30';
  ctx.lineWidth = Math.max(2, len * 0.045);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(len * 0.72, 0);
  ctx.stroke();
  const bx = len * 0.68;
  const bl = len * 0.34;
  const bw = len * 0.11;
  ctx.fillStyle = '#e4bd5f';
  ctx.beginPath();
  ctx.moveTo(bx, -bw * 0.45);
  ctx.lineTo(bx + bl, -bw * 1.35);
  ctx.quadraticCurveTo(bx + bl * 1.06, 0, bx + bl, bw * 1.35);
  ctx.lineTo(bx, bw * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,105,30,0.7)';
  ctx.lineWidth = Math.max(0.7, len * 0.012);
  ctx.beginPath();
  for (let i = -2; i <= 2; i++) {
    ctx.moveTo(bx + bl * 0.2, i * bw * 0.2);
    ctx.lineTo(bx + bl, i * bw * 0.5);
  }
  ctx.stroke();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(bx - len * 0.01, -bw * 0.6, len * 0.05, bw * 1.2);
  ctx.restore();
}

// Schal-Farben für die Kleiderkammer. Der Schlüssel wird im Spielstand gespeichert.
export const SCARF_COLORS = {
  red: { name: 'Rot', main: '#d63a3a', stripe: '#ffffff' },
  blue: { name: 'Blau', main: '#3d7fd9', stripe: '#ffffff' },
  green: { name: 'Grün', main: '#2fa35a', stripe: '#ffffff' },
  purple: { name: 'Lila', main: '#8e55d6', stripe: '#ffffff' },
  gold: { name: 'Gold', main: '#e9ad24', stripe: '#fff4bf', shiny: true },
  rainbow: { name: 'Regenbogen', main: '#ff6b6b', stripe: 'rgba(255,255,255,0.75)', rainbow: true },
};
const scarfOf = (key) => SCARF_COLORS[key] || SCARF_COLORS.red;
const rainbowCol = (h) => `hsl(${Math.round(((h % 360) + 360) % 360)},88%,60%)`;

/** Kleines Funkeln (4 Zacken), z. B. auf dem goldenen Schal. */
function twinkle(ctx, x, y, r, a) {
  if (a <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const rr2 = i % 2 ? r * 0.28 : r;
    ctx.lineTo(x + Math.cos(ang) * rr2, y + Math.sin(ang) * rr2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function scarfWrap(ctx, x, y, w, h, tilt = 0, key = 'red', t = 0) {
  const sc = scarfOf(key);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  rr(ctx, -w / 2, -h / 2, w, h, h / 2);
  if (sc.rainbow) {
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, rainbowCol(t * 90 + i * 55));
    ctx.fillStyle = g;
  } else if (sc.shiny) {
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#ffe58a');
    g.addColorStop(0.5, '#e9ad24');
    g.addColorStop(1, '#b97a10');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = sc.main;
  }
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = sc.stripe;
  for (let i = -3; i <= 3; i++) {
    ctx.save();
    ctx.translate(i * 9, 0);
    ctx.rotate(0.5);
    ctx.fillRect(-1.6, -h, 3.2, h * 2);
    ctx.restore();
  }
  if (sc.shiny) {
    // Glanzlicht wandert über den Schal
    const gx = (((t * 0.6) % 1.5) - 0.25) * w - w / 2;
    ctx.save();
    ctx.translate(gx, 0);
    ctx.rotate(0.5);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(-2.5, -h, 5, h * 2);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(-w / 2, h * 0.15, w, h);
  ctx.restore();
}

export function scarfTail(ctx, x, y, dir, t, speedF, len = 28, key = 'red') {
  const sc = scarfOf(key);
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const s = i / 8;
    const flow = 0.25 + 0.75 * speedF;
    const px = x - dir * s * len * (0.15 + flow * 0.85);
    const py = y + s * len * (1 - flow * 0.7) + Math.sin(t * 12 - s * 5) * s * (1.5 + speedF * 4);
    pts.push([px, py]);
  }
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  let endCol = sc.shiny ? '#e9ad24' : sc.main;
  if (sc.rainbow) {
    // jedes Stück eine andere Farbe, die Farben wandern langsam
    ctx.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) {
      endCol = rainbowCol(t * 90 + i * 40);
      ctx.strokeStyle = endCol;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
      ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  if (!sc.rainbow) {
    ctx.strokeStyle = endCol;
    ctx.stroke();
  }
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = sc.stripe;
  ctx.stroke();
  ctx.setLineDash([]);
  // Fransen
  const [ex, ey] = pts[pts.length - 1];
  const [px2, py2] = pts[pts.length - 2];
  const a = Math.atan2(ey - py2, ex - px2);
  ctx.strokeStyle = endCol;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const nx = Math.cos(a + Math.PI / 2) * i * 2.5;
    const ny = Math.sin(a + Math.PI / 2) * i * 2.5;
    ctx.moveTo(ex + nx, ey + ny);
    ctx.lineTo(ex + nx + Math.cos(a) * 5, ey + ny + Math.sin(a) * 5);
  }
  ctx.stroke();
  if (sc.shiny) twinkle(ctx, ex + Math.cos(a) * 7, ey + Math.sin(a) * 7, 5.5, Math.max(0, Math.sin(t * 4)));
}

/** Gesicht ohne Kohle-Augen: kleine Schnee-Grübchen und rosa Bäckchen. */
function dimpleFace(ctx, fx, ey, sc, o, mouth, oMouth, worry) {
  const ink = (a) => `rgba(80,115,170,${a})`;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.fillStyle = 'rgba(255,140,160,0.38)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(fx + s * 11 * sc, ey + 6 * sc, 3.6 * sc, 2.2 * sc, 0, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = ink(0.8);
  ctx.lineWidth = 2 * sc;
  if (o.hurt) {
    ctx.beginPath();
    for (const ex of [fx - 6 * sc, fx + 6 * sc]) {
      const d = 2.3 * sc;
      ctx.moveTo(ex - d, ey - d);
      ctx.lineTo(ex + d, ey + d);
      ctx.moveTo(ex + d, ey - d);
      ctx.lineTo(ex - d, ey + d);
    }
    ctx.stroke();
  } else if (o.happy) {
    ctx.lineWidth = 2.2 * sc;
    ctx.beginPath();
    for (const ex of [fx - 6 * sc, fx + 6 * sc]) {
      const r = 2.8 * sc;
      ctx.moveTo(ex + r * Math.cos(Math.PI * 1.1), ey + 1.5 * sc + r * Math.sin(Math.PI * 1.1));
      ctx.arc(ex, ey + 1.5 * sc, r, Math.PI * 1.1, Math.PI * 1.9);
    }
    ctx.stroke();
  } else if (o.blink) {
    ctx.beginPath();
    ctx.moveTo(fx - 9 * sc, ey);
    ctx.lineTo(fx - 3 * sc, ey);
    ctx.moveTo(fx + 3 * sc, ey);
    ctx.lineTo(fx + 9 * sc, ey);
    ctx.stroke();
  } else {
    ctx.fillStyle = ink(0.55);
    for (const ex of [fx - 6 * sc, fx + 6 * sc]) {
      ctx.beginPath();
      ctx.ellipse(ex, ey, 2.6 * sc, 3.6 * sc, 0, 0, TAU);
      ctx.fill();
    }
  }
  if (worry > 0.3) {
    ctx.strokeStyle = ink(0.75 * Math.min(1, worry));
    ctx.lineWidth = 1.8 * sc;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(fx + s * 9.5 * sc, ey - 5 * sc);
      ctx.lineTo(fx + s * 3 * sc, ey - 8 * sc);
    }
    ctx.stroke();
  }
  if (mouth) {
    ctx.strokeStyle = ink(0.55);
    ctx.lineWidth = 1.8 * sc;
    ctx.beginPath();
    if (oMouth) {
      ctx.ellipse(fx, ey + 8.5 * sc, 2 * sc, 2.6 * sc, 0, 0, TAU);
    } else if (worry > 0.5) {
      ctx.moveTo(fx - 4.5 * sc, ey + 9 * sc);
      ctx.quadraticCurveTo(fx - 2.2 * sc, ey + 7 * sc, fx, ey + 9 * sc);
      ctx.quadraticCurveTo(fx + 2.2 * sc, ey + 11 * sc, fx + 4.5 * sc, ey + 9 * sc);
    } else {
      ctx.arc(fx, ey + 5 * sc, 3.6 * sc, Math.PI * 0.2, Math.PI * 0.8);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Schweißtropfen (zu nah am Feuer). */
function sweatDrops(ctx, x, y, side, t, a) {
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const ph = (t * 1.3 + i * 0.5) % 1;
    const s = i ? -1 : 1;
    const dx = x + s * (side + ph * 4);
    const dy = y + ph * 13;
    ctx.globalAlpha = a * (1 - ph * 0.8);
    ctx.fillStyle = '#7fcbff';
    ctx.strokeStyle = 'rgba(40,110,185,0.7)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(dx - 2.4, dy);
    ctx.lineTo(dx, dy - 6);
    ctx.lineTo(dx + 2.4, dy);
    ctx.arc(dx, dy + 0.4, 2.5, -0.1, Math.PI + 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    circle(ctx, dx - 0.8, dy, 0.8);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Zeichnet den Schneemann. (0,0) = Mitte der untersten Kugel.
 * o: { parts:Set, roll, lean, wob, look, t, speed, air, blink, happy, hurt, armSwing,
 *      scarf (Schlüssel aus SCARF_COLORS), teeter, worry, wave, cheer, hatLift, sweep (je 0..1) }
 */
export function drawSnowman(ctx, o) {
  const R = 24;
  const MR = 18;
  const HR = 14;
  const has = (id) => o.parts.has(id);
  const look = o.look ?? 0.6;
  const t = o.t ?? 0;
  const wob = o.wob ?? 0;
  const lean = o.lean ?? 0;
  const speedF = Math.min(1, Math.abs(o.speed || 0) / 320);
  const dir = look >= 0 ? 1 : -1;
  const scarf = o.scarf || 'red';
  const teeter = o.teeter || 0; // wackelt an einer Kante
  const worry = o.worry || 0; // besorgt (Feuer in der Nähe)
  const wave = o.wave || 0; // rechter Arm winkt
  const cheer = o.cheer || 0; // beide Arme hoch
  const hatLift = o.hatLift || 0; // Hut lüften
  const oMouth = o.hurt || o.air === 'up' || teeter > 0.5;

  const pivotY = -R + 3;
  const mid = has('bauch');
  const head = has('kopf');
  const midC = -(MR - 4) + wob * 0.5;
  const headC = mid ? midC - MR - HR + 6 + wob * 0.5 : -(HR - 4) + wob * 0.5;
  const enter = () => {
    ctx.save();
    ctx.translate(0, pivotY);
    ctx.rotate(lean);
  };

  // 1) hinter dem Körper: Besen, Arme
  enter();
  if (mid) {
    const armY = midC - 2;
    const sw = o.armSwing || 0;
    const aR0 = -0.35 - sw;
    let aR = aR0;
    let aL = Math.PI + 0.35 + sw;
    if (teeter) {
      // mit den Armen rudern
      aR += (-0.5 + Math.sin(t * 18) * 0.6) * teeter;
      aL += (0.5 + Math.sin(t * 18 + 1.7) * 0.6) * teeter;
    }
    if (wave) aR += (-0.95 + Math.sin(t * 10) * 0.5 - aR) * wave;
    if (cheer) {
      aR += (-1.15 + Math.sin(t * 9) * 0.2 - aR) * cheer;
      aL += (Math.PI + 1.15 - Math.sin(t * 9 + 1) * 0.2 - aL) * cheer;
    }
    const handX = MR - 4 + Math.cos(aR) * 29;
    const handY = armY + Math.sin(aR) * 29;
    if (has('besen')) {
      // Besen dreht sich mit der Hand (Fegen, Winken)
      const sa = (o.sweep || 0) + (aR - aR0) * 0.9;
      const c = Math.cos(sa);
      const s = Math.sin(sa);
      broom(ctx, handX - 7 * c + 26 * s, handY - 7 * s - 26 * c, 1.28 + sa, 82);
    }
    if (has('armL')) branch(ctx, -MR + 4, armY, aL, 30, 4);
    if (has('armR')) branch(ctx, MR - 4, armY, aR, 30, 4);
  }
  ctx.restore();

  // 2) unterste Kugel (rollt)
  snowBall(ctx, 0, 0, R, o.roll || 0);
  if (!mid && !head) {
    // nur die Kugel: Gesicht dreht sich nicht mit
    if (!has('augen')) dimpleFace(ctx, look * 6, -6, 1, o, true, oMouth, worry);
    if (worry > 0.2) sweatDrops(ctx, 0, -14, R + 1, t, worry);
  }

  // 3) Oberkörper
  enter();
  if (mid) {
    snowBall(ctx, 0, midC, MR, 1.7, true);
    if (!head && !has('augen')) dimpleFace(ctx, look * 5, midC - 4, 0.9, o, true, oMouth, worry);
    if (!head && worry > 0.2) sweatDrops(ctx, 0, midC - 8, MR + 1, t, worry);
    if (has('knoepfe')) {
      const bx = look * 3.5;
      coal(ctx, bx, midC - 6, 2.4, 1);
      coal(ctx, bx * 1.1, midC + 1.5, 2.4, 2);
      coal(ctx, bx, midC + 9, 2.4, 3);
    }
  }
  if (head) {
    const neckY = mid ? midC - MR + 3 : headC + HR - 2;
    if (has('schal')) scarfTail(ctx, -dir * 4 + look * 2, neckY + 2, dir, t, speedF, 28, scarf);
    snowBall(ctx, 0, headC, HR, 0.4, false);
    if (has('schal')) scarfWrap(ctx, look * 1.5, neckY, HR * 2 + 7, 8.5, -lean * 0.3, scarf, t);

    const fx = look * 5;
    if (!has('augen')) dimpleFace(ctx, fx, headC - 4, 0.8, o, !has('mund'), oMouth, worry);
    if (worry > 0.2) sweatDrops(ctx, 0, headC - 7, HR + 1, t, worry);
    // Augen
    if (has('augen')) {
      const ey = headC - 4;
      if (worry > 0.3 && !o.hurt) {
        // besorgte Augenbrauen
        ctx.strokeStyle = '#25232b';
        ctx.lineWidth = 1.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (const s of [-1, 1]) {
          ctx.moveTo(fx + s * 8.5, ey - 4.5);
          ctx.lineTo(fx + s * 2.5, ey - 7.5);
        }
        ctx.stroke();
      }
      if (o.hurt) {
        ctx.strokeStyle = '#25232b';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (const ex of [fx - 5, fx + 5]) {
          ctx.moveTo(ex - 2.5, ey - 2.5);
          ctx.lineTo(ex + 2.5, ey + 2.5);
          ctx.moveTo(ex + 2.5, ey - 2.5);
          ctx.lineTo(ex - 2.5, ey + 2.5);
        }
        ctx.stroke();
      } else if (o.happy) {
        ctx.strokeStyle = '#25232b';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(fx - 5, ey + 1.5, 2.6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.moveTo(fx + 5 + 2.6 * Math.cos(Math.PI * 1.1), ey + 1.5 + 2.6 * Math.sin(Math.PI * 1.1));
        ctx.arc(fx + 5, ey + 1.5, 2.6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else if (o.blink) {
        ctx.strokeStyle = '#25232b';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fx - 7.5, ey);
        ctx.lineTo(fx - 2.5, ey);
        ctx.moveTo(fx + 2.5, ey);
        ctx.lineTo(fx + 7.5, ey);
        ctx.stroke();
      } else {
        coal(ctx, fx - 5, ey, 2.7, 1.3);
        coal(ctx, fx + 5, ey, 2.7, 2.2);
      }
    }
    // Mund
    if (has('mund')) {
      if (oMouth) {
        coal(ctx, fx, headC + 5, 2.2, 0.5);
      } else if (worry > 0.5) {
        // wackeliger Mund
        for (let i = 0; i < 5; i++) coal(ctx, fx - 6 + i * 3, headC + 4 + (i % 2 ? -1.1 : 1.1), 1.2, i);
      } else {
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * (0.22 + 0.14 * i);
          coal(ctx, fx + Math.cos(a) * 6.5, headC - 0.5 + Math.sin(a) * 5.5, 1.2, i);
        }
      }
    }
    // Nase
    if (has('nase')) {
      const k = Math.max(0.35, Math.abs(look));
      carrot(ctx, fx, headC - 0.5, 17 * k, 3.4, dir, 0.08);
    }
    // Hut
    if (has('hut')) {
      topHat(ctx, look * 1.5 + hatLift * 3, headC - HR + 4 - hatLift * 10, 27, -0.1 * look - lean * 0.4 - hatLift * 0.45);
    }
  }
  ctx.restore();
}

/** Ein einzelnes Teil, z. B. als Sammel-Objekt oder im HUD. s=1 ≈ 40px. */
export function drawPart(ctx, id, x, y, s = 1, scarfKey = 'red') {
  switch (id) {
    case 'bauch':
      snowBall(ctx, x, y, 17 * s, 0.6);
      break;
    case 'kopf':
      snowBall(ctx, x, y, 13 * s, 1.3);
      break;
    case 'augen':
      coal(ctx, x - 7 * s, y, 5 * s, 1);
      coal(ctx, x + 7 * s, y, 5 * s, 2.5);
      break;
    case 'nase':
      carrot(ctx, x - 12 * s, y, 26 * s, 5.5 * s, 1, -0.15);
      break;
    case 'mund':
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (0.18 + 0.16 * i);
        coal(ctx, x + Math.cos(a) * 12 * s, y - 7 * s + Math.sin(a) * 11 * s, 3 * s, i);
      }
      break;
    case 'knoepfe':
      coal(ctx, x, y - 11 * s, 4.3 * s, 1);
      coal(ctx, x, y, 4.3 * s, 2);
      coal(ctx, x, y + 11 * s, 4.3 * s, 3);
      break;
    case 'schal': {
      const sc = scarfOf(scarfKey);
      let col = sc.main;
      if (sc.rainbow) {
        col = ctx.createLinearGradient(x - 14 * s, y - 12 * s, x + 16 * s, y + 17 * s);
        for (let i = 0; i <= 5; i++) col.addColorStop(i / 5, rainbowCol(i * 60));
      } else if (sc.shiny) {
        col = ctx.createLinearGradient(x - 14 * s, y - 12 * s, x + 16 * s, y + 17 * s);
        col.addColorStop(0, '#ffe58a');
        col.addColorStop(0.5, '#e9ad24');
        col.addColorStop(1, '#b97a10');
      }
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 7 * s;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.ellipse(x - 2 * s, y - 6 * s, 12 * s, 6 * s, 0, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 3 * s, y - 1 * s);
      ctx.quadraticCurveTo(x + 9 * s, y + 7 * s, x + 5 * s, y + 17 * s);
      ctx.moveTo(x + 8 * s, y - 2 * s);
      ctx.quadraticCurveTo(x + 16 * s, y + 5 * s, x + 15 * s, y + 15 * s);
      ctx.stroke();
      ctx.setLineDash([2.5 * s, 4 * s]);
      ctx.strokeStyle = sc.stripe;
      ctx.stroke();
      if (sc.shiny) {
        ctx.setLineDash([]);
        twinkle(ctx, x + 11 * s, y - 10 * s, 5 * s, 1);
      }
      ctx.setLineDash([]);
      ctx.restore();
      break;
    }
    case 'armL':
      branch(ctx, x + 13 * s, y + 9 * s, Math.PI + 0.6, 30 * s, 4 * s);
      break;
    case 'armR':
      branch(ctx, x - 13 * s, y + 9 * s, -0.6, 30 * s, 4 * s);
      break;
    case 'hut':
      topHat(ctx, x, y + 11 * s, 30 * s, -0.12);
      break;
    case 'besen':
      broom(ctx, x - 15 * s, y - 15 * s, 0.785, 42 * s);
      break;
    default:
      break;
  }
}

// ---------------------------------------------------------------------------
// Sammel-Schneeflocke
// ---------------------------------------------------------------------------
export function flakePath(ctx, x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    ctx.moveTo(x, y);
    ctx.lineTo(x + c * r, y + s * r);
    const bx = x + c * r * 0.55;
    const by = y + s * r * 0.55;
    for (const da of [0.65, -0.65]) {
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a + da) * r * 0.32, by + Math.sin(a + da) * r * 0.32);
    }
  }
}

/** gold = true zeichnet die geheime goldene Schneeflocke. */
export function drawFlake(ctx, x, y, r, rot, gold = false) {
  ctx.fillStyle = gold ? 'rgba(255,214,90,0.55)' : 'rgba(190,230,255,0.45)';
  circle(ctx, x, y, r * 1.05);
  ctx.fill();
  flakePath(ctx, x, y, r, rot);
  ctx.lineCap = 'round';
  ctx.strokeStyle = gold ? '#d18700' : '#4b9be0';
  ctx.lineWidth = r * 0.34;
  ctx.stroke();
  ctx.strokeStyle = gold ? '#fff4b8' : '#ffffff';
  ctx.lineWidth = r * 0.14;
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Landschaft & Objekte
// ---------------------------------------------------------------------------
export function pineShape(ctx, x, y, h, col = '#2f6b55', snow = true) {
  const w = h * 0.62;
  ctx.fillStyle = '#6b4a32';
  ctx.fillRect(x - h * 0.05, y - h * 0.17, h * 0.1, h * 0.19);
  for (let i = 0; i < 3; i++) {
    const ty = y - h * (0.12 + i * 0.25);
    const tw = w * (1 - i * 0.24);
    const th = h * 0.42;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, ty - th);
    ctx.lineTo(x + tw / 2, ty);
    ctx.lineTo(x - tw / 2, ty);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.13)';
    ctx.beginPath();
    ctx.moveTo(x, ty - th);
    ctx.lineTo(x + tw / 2, ty);
    ctx.lineTo(x, ty);
    ctx.closePath();
    ctx.fill();
    if (snow) {
      ctx.fillStyle = '#f5f9ff';
      ctx.beginPath();
      ctx.moveTo(x, ty - th);
      ctx.lineTo(x + tw * 0.25, ty - th * 0.48);
      ctx.quadraticCurveTo(x + tw * 0.12, ty - th * 0.38, x, ty - th * 0.45);
      ctx.quadraticCurveTo(x - tw * 0.12, ty - th * 0.38, x - tw * 0.25, ty - th * 0.48);
      ctx.closePath();
      ctx.fill();
      for (const k of [-1, 0, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + k * tw * 0.3, ty - 1.5, tw * 0.15, th * 0.055, 0, 0, TAU);
        ctx.fill();
      }
    }
  }
}

export function pineSprite(h, col, snow = true) {
  const hh = Math.round(h / 4) * 4;
  const key = `pine:${hh}:${col}:${snow}`;
  const w = hh * 0.7;
  return sprite(key, w, hh + 4, w / 2, hh + 2, (c) => pineShape(c, 0, 0, hh, col, snow));
}

export function bush(ctx, x, y, s) {
  ctx.fillStyle = '#3f6e5b';
  for (const [dx, dy, r] of [
    [-14, -8, 12],
    [0, -14, 15],
    [14, -8, 12],
  ]) {
    circle(ctx, x + dx * s, y + dy * s, r * s);
    ctx.fill();
  }
  ctx.fillStyle = '#f6faff';
  for (const [dx, dy, r] of [
    [-13, -14, 8],
    [0, -22, 10],
    [12, -14, 8],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * s, y + dy * s, r * s, r * 0.62 * s, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#e8414c';
  for (const [dx, dy] of [
    [-6, -8],
    [8, -5],
    [3, -12],
  ]) {
    circle(ctx, x + dx * s, y + dy * s, 1.8 * s);
    ctx.fill();
  }
}

export function rock(ctx, x, y, s, col = '#8792a8') {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - 24 * s, y);
  ctx.lineTo(x - 18 * s, y - 16 * s);
  ctx.lineTo(x - 4 * s, y - 24 * s);
  ctx.lineTo(x + 14 * s, y - 18 * s);
  ctx.lineTo(x + 24 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.moveTo(x - 4 * s, y - 24 * s);
  ctx.lineTo(x + 14 * s, y - 18 * s);
  ctx.lineTo(x + 24 * s, y);
  ctx.lineTo(x + 2 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5f9ff';
  ctx.beginPath();
  ctx.moveTo(x - 19 * s, y - 15 * s);
  ctx.lineTo(x - 4 * s, y - 25 * s);
  ctx.lineTo(x + 15 * s, y - 18.5 * s);
  ctx.quadraticCurveTo(x + 6 * s, y - 14 * s, x - 2 * s, y - 17 * s);
  ctx.quadraticCurveTo(x - 10 * s, y - 11 * s, x - 19 * s, y - 15 * s);
  ctx.fill();
}

export function fence(ctx, x, y, s) {
  ctx.fillStyle = '#8b6240';
  ctx.fillRect(x - 40 * s, y - 24 * s, 80 * s, 5 * s);
  ctx.fillRect(x - 40 * s, y - 13 * s, 80 * s, 5 * s);
  for (const dx of [-34, 0, 34]) {
    ctx.fillStyle = '#7a5434';
    ctx.fillRect(x + (dx - 3.5) * s, y - 34 * s, 7 * s, 34 * s);
    ctx.fillStyle = '#f5f9ff';
    ctx.beginPath();
    ctx.ellipse(x + dx * s, y - 34 * s, 5.5 * s, 3.2 * s, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#f5f9ff';
  ctx.fillRect(x - 40 * s, y - 25.5 * s, 80 * s, 2.2 * s);
}

export function stump(ctx, x, y, s) {
  ctx.fillStyle = '#7a5434';
  ctx.fillRect(x - 14 * s, y - 20 * s, 28 * s, 20 * s);
  ctx.fillStyle = '#c99a6b';
  ctx.beginPath();
  ctx.ellipse(x, y - 20 * s, 14 * s, 5 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f5f9ff';
  ctx.beginPath();
  ctx.ellipse(x - 1 * s, y - 22 * s, 12 * s, 4.5 * s, 0, 0, TAU);
  ctx.fill();
}

export function reeds(ctx, x, y, s) {
  ctx.strokeStyle = '#6f7d4a';
  ctx.lineWidth = 2 * s;
  ctx.lineCap = 'round';
  const stems = [
    [-8, 38, -0.12],
    [0, 48, 0.02],
    [9, 34, 0.15],
  ];
  for (const [dx, h, a] of stems) {
    const tx = x + dx * s + Math.sin(a) * h * s;
    const ty = y - h * s;
    ctx.beginPath();
    ctx.moveTo(x + dx * s, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = '#7b4e2e';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 6 * s, 3 * s, 7 * s, a, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f5f9ff';
    ctx.beginPath();
    ctx.ellipse(tx, ty, 3 * s, 2 * s, a, 0, TAU);
    ctx.fill();
  }
}

export function crystal(ctx, x, y, s, hue = 190, t = 0) {
  const pulse = 0.75 + 0.25 * Math.sin(t * 2 + x * 0.01);
  glow(ctx, x, y - 18 * s, 46 * s, `hsla(${hue},90%,70%,0.55)`, pulse);
  const shards = [
    [-10, 26, -0.35, 8],
    [0, 40, 0.02, 10],
    [11, 30, 0.3, 8],
  ];
  for (const [dx, h, a, w] of shards) {
    ctx.save();
    ctx.translate(x + dx * s, y);
    ctx.rotate(a);
    const g = ctx.createLinearGradient(-w * s, 0, w * s, 0);
    g.addColorStop(0, `hsl(${hue},85%,85%)`);
    g.addColorStop(0.5, `hsl(${hue},80%,65%)`);
    g.addColorStop(1, `hsl(${hue},70%,45%)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-w * 0.5 * s, 0);
    ctx.lineTo(-w * 0.5 * s, -h * 0.75 * s);
    ctx.lineTo(0, -h * s);
    ctx.lineTo(w * 0.5 * s, -h * 0.75 * s);
    ctx.lineTo(w * 0.5 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-w * 0.3 * s, -h * 0.7 * s, w * 0.18 * s, h * 0.55 * s);
    ctx.restore();
  }
}

export function stalagmite(ctx, x, y, s, col = '#4a4f80') {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, y);
  ctx.quadraticCurveTo(x - 6 * s, y - 30 * s, x - 1 * s, y - 62 * s);
  ctx.quadraticCurveTo(x + 5 * s, y - 28 * s, x + 16 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(x - 9 * s, y);
  ctx.quadraticCurveTo(x - 4 * s, y - 28 * s, x - 1 * s, y - 58 * s);
  ctx.quadraticCurveTo(x - 3 * s, y - 26 * s, x - 2 * s, y);
  ctx.fill();
}

export function lanternDecor(ctx, x, y, t) {
  ctx.fillStyle = '#3b3245';
  ctx.fillRect(x - 2.5, y - 62, 5, 62);
  glow(ctx, x, y - 66, 50, 'rgba(255,200,90,0.6)', 0.85 + 0.15 * Math.sin(t * 6 + x));
  ctx.fillStyle = '#2b2533';
  rr(ctx, x - 8, y - 78, 16, 20, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd46b';
  ctx.fillRect(x - 5, y - 75, 10, 14);
  ctx.fillStyle = '#2b2533';
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 78);
  ctx.lineTo(x, y - 86);
  ctx.lineTo(x + 10, y - 78);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5f9ff';
  ctx.beginPath();
  ctx.ellipse(x, y - 84, 6, 2.5, 0, 0, TAU);
  ctx.fill();
}

export function hut(ctx, x, y, s, t) {
  const w = 90 * s;
  const h = 56 * s;
  ctx.fillStyle = '#8b5a3a';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  for (let i = 1; i < 5; i++) {
    ctx.moveTo(x - w / 2, y - (h * i) / 5);
    ctx.lineTo(x + w / 2, y - (h * i) / 5);
  }
  ctx.stroke();
  // Fenster
  glow(ctx, x + 18 * s, y - 30 * s, 40 * s, 'rgba(255,200,100,0.55)');
  ctx.fillStyle = '#ffd56e';
  ctx.fillRect(x + 8 * s, y - 40 * s, 20 * s, 18 * s);
  ctx.fillStyle = '#6b4128';
  ctx.fillRect(x + 17 * s, y - 40 * s, 2 * s, 18 * s);
  ctx.fillRect(x + 8 * s, y - 32 * s, 20 * s, 2 * s);
  // Tür
  ctx.fillStyle = '#5a3520';
  rr(ctx, x - 30 * s, y - 38 * s, 20 * s, 38 * s, 4 * s);
  ctx.fill();
  // Schornstein
  ctx.fillStyle = '#8a5d4e';
  ctx.fillRect(x + 20 * s, y - h - 40 * s, 12 * s, 28 * s);
  // Dach
  ctx.fillStyle = '#6c3b2c';
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 12 * s, y - h + 4 * s);
  ctx.lineTo(x, y - h - 38 * s);
  ctx.lineTo(x + w / 2 + 12 * s, y - h + 4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5f9ff';
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 14 * s, y - h + 2 * s);
  ctx.lineTo(x, y - h - 42 * s);
  ctx.lineTo(x + w / 2 + 14 * s, y - h + 2 * s);
  ctx.quadraticCurveTo(x + w / 4, y - h - 6 * s, x, y - h - 4 * s);
  ctx.quadraticCurveTo(x - w / 4, y - h - 8 * s, x - w / 2 - 14 * s, y - h + 2 * s);
  ctx.fill();
  // Rauch
  ctx.fillStyle = 'rgba(235,240,250,0.55)';
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.35 + i / 4) % 1;
    circle(ctx, x + 26 * s + Math.sin(p * 6 + i) * 6 * s, y - h - 44 * s - p * 60 * s, (5 + p * 9) * s);
    ctx.fill();
  }
}

function flame(ctx, x, y, w, h, col, sway) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.bezierCurveTo(x - w / 2, y - h * 0.5, x - w * 0.1 + sway, y - h * 0.72, x + sway, y - h);
  ctx.bezierCurveTo(x + w * 0.15 + sway, y - h * 0.65, x + w / 2, y - h * 0.5, x + w / 2, y);
  ctx.quadraticCurveTo(x, y + w * 0.25, x - w / 2, y);
  ctx.fill();
}

/** out: 0 = brennt, 1 = ausgepustet (Hilfe) – dazwischen geht das Feuer langsam aus. */
export function campfire(ctx, x, y, t, out = 0) {
  const fl = Math.sin(t * 13 + x) * 0.5 + Math.sin(t * 21 + x * 2) * 0.5;
  const on = 1 - Math.min(1, Math.max(0, out || 0));
  // geschmolzener Schnee rund ums Feuer
  ctx.fillStyle = 'rgba(120,170,230,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 46, 6, 0, 0, TAU);
  ctx.fill();
  if (on > 0) glow(ctx, x, y - 22, 90, 'rgba(255,165,60,0.5)', (0.85 + fl * 0.1) * on);
  // Steine
  ctx.fillStyle = '#7d8397';
  for (const dx of [-24, -12, 0, 12, 24]) {
    ctx.beginPath();
    ctx.ellipse(x + dx, y - 3, 7, 5, 0, 0, TAU);
    ctx.fill();
  }
  // Holzscheite
  ctx.strokeStyle = '#6b4227';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 2);
  ctx.lineTo(x + 16, y - 14);
  ctx.moveTo(x + 20, y - 2);
  ctx.lineTo(x - 16, y - 14);
  ctx.stroke();
  if (on < 1) {
    // Ausgepustet: nur noch graue Rauchwölkchen steigen auf
    for (let i = 0; i < 2; i++) {
      const p = (t * 0.35 + i * 0.5 + x * 0.001) % 1;
      ctx.fillStyle = `rgba(120,130,150,${(0.35 * (1 - p) * (1 - on)).toFixed(3)})`;
      circle(ctx, x + Math.sin(p * 5 + i * 2) * 6, y - 14 - p * 46, 5 + p * 7);
      ctx.fill();
    }
    if (on <= 0) return;
  }
  // Flammen
  flame(ctx, x, y - 6, 30 * (0.5 + on * 0.5), (50 + fl * 6) * on, '#ff6f1a', fl * 3);
  flame(ctx, x - 1, y - 7, 21 * (0.5 + on * 0.5), (37 + fl * 5) * on, '#ffad1f', -fl * 2.5);
  flame(ctx, x, y - 8, 11 * (0.5 + on * 0.5), (22 + fl * 3) * on, '#fff0a0', fl * 1.5);
  if (on < 0.9) return;
  // flirrende Hitze über dem Feuer
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const bx = x + (i - 1) * 11;
    for (let yy = 58; yy <= 100; yy += 6) {
      const px = bx + Math.sin(t * 6 + i + yy * 0.15) * 3;
      if (yy === 58) ctx.moveTo(px, y - yy);
      else ctx.lineTo(px, y - yy);
    }
  }
  ctx.stroke();
  // Funken steigen auf
  for (let i = 0; i < 5; i++) {
    const p = (t * 0.9 + i / 5 + x * 0.001) % 1;
    ctx.globalAlpha = 1 - p;
    ctx.fillStyle = i % 2 ? '#ffd27a' : '#ffb347';
    circle(ctx, x + Math.sin(p * 6 + i * 1.7) * 9, y - 40 - p * 62, 1.5 + (i % 3) * 0.5);
    ctx.fill();
  }
  ctx.restore();
}

export function crow(ctx, x, y, dir, t, flying = false, rim = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  if (rim) {
    // heller Rand in dunklen Welten (Höhle, Gipfel): vor den Flächen gemalt, nur die äußere Hälfte bleibt sichtbar
    ctx.save();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -18);
    ctx.lineTo(-25, -24);
    ctx.lineTo(-23, -14);
    ctx.closePath();
    ctx.stroke(); // Schwanz
    ctx.beginPath();
    ctx.ellipse(0, -18, 15, 11, -0.18, 0, TAU);
    ctx.stroke(); // Körper
    ctx.beginPath();
    ctx.arc(11, -29, 8.5, 0, TAU);
    ctx.stroke(); // Kopf
    ctx.restore();
  }
  if (!flying) {
    ctx.strokeStyle = '#d9902c';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, -9);
    ctx.lineTo(-5, 0);
    ctx.moveTo(4, -9);
    ctx.lineTo(4, 0);
    ctx.stroke();
  }
  // Schwanz
  ctx.fillStyle = '#23252f';
  ctx.beginPath();
  ctx.moveTo(-10, -18);
  ctx.lineTo(-25, -24);
  ctx.lineTo(-23, -14);
  ctx.closePath();
  ctx.fill();
  // Körper
  ctx.fillStyle = '#2c2f3c';
  ctx.beginPath();
  ctx.ellipse(0, -18, 15, 11, -0.18, 0, TAU);
  ctx.fill();
  // Kopf
  ctx.beginPath();
  ctx.arc(11, -29, 8.5, 0, TAU);
  ctx.fill();
  // Schnabel
  ctx.fillStyle = '#f0a83a';
  ctx.beginPath();
  ctx.moveTo(17, -32);
  ctx.lineTo(28, -28);
  ctx.lineTo(17, -25);
  ctx.closePath();
  ctx.fill();
  // Auge
  ctx.fillStyle = '#fff';
  circle(ctx, 13, -31, 3.2);
  ctx.fill();
  ctx.fillStyle = '#111';
  circle(ctx, 14, -31, 1.6);
  ctx.fill();
  // Flügel
  const flap = flying ? Math.sin(t * 22) * 0.9 : Math.sin(t * 3) * 0.08;
  ctx.fillStyle = '#3a3e4f';
  ctx.save();
  ctx.translate(-2, -20);
  ctx.rotate(-0.25 + flap);
  ctx.beginPath();
  ctx.ellipse(-4, 0, 13, 6.5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // kleiner Schnee auf dem Kopf
  ctx.fillStyle = '#f5f9ff';
  ctx.beginPath();
  ctx.ellipse(10, -37, 5, 2.2, 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * Pieps, das Rotkehlchen (Blick nach rechts bei dir = 1), etwa 30 px groß. (x, y) = Füße.
 * flying: Flügel schlagen, keine Beine. hop 0..1 = kleiner Hüpfer (nur Zeichnung).
 */
export function robin(ctx, x, y, dir, t, flying = false, hop = 0) {
  ctx.save();
  ctx.translate(x, y - hop * 10);
  ctx.scale(dir, 1);
  if (!flying) {
    ctx.strokeStyle = '#c98a4a';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.lineTo(-3, 0);
    ctx.moveTo(3, -6);
    ctx.lineTo(3, 0);
    ctx.stroke();
  }
  // Schwanz (wippt)
  ctx.fillStyle = '#6f5440';
  ctx.save();
  ctx.translate(-9, -12);
  ctx.rotate(-0.35 + Math.sin(t * 5) * 0.12);
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(-11, -5);
  ctx.lineTo(-10, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Körper, rote Brust, heller Bauch
  ctx.fillStyle = '#8a6a4f';
  ctx.beginPath();
  ctx.ellipse(0, -12, 11, 9, -0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff7a3d';
  circle(ctx, 5, -11, 6.5);
  ctx.fill();
  ctx.fillStyle = '#f4efe6';
  ctx.beginPath();
  ctx.ellipse(2, -5, 6, 2.6, 0, 0, TAU);
  ctx.fill();
  // Kopf mit rotem Gesicht
  ctx.fillStyle = '#8a6a4f';
  circle(ctx, 7, -21, 6.5);
  ctx.fill();
  ctx.fillStyle = '#ff7a3d';
  circle(ctx, 9.5, -19.5, 4.2);
  ctx.fill();
  // Schnabel
  ctx.fillStyle = '#3a2a20';
  ctx.beginPath();
  ctx.moveTo(12.5, -22);
  ctx.lineTo(18, -20.5);
  ctx.lineTo(12.5, -19);
  ctx.closePath();
  ctx.fill();
  // Auge
  ctx.fillStyle = '#fff';
  circle(ctx, 9, -23, 2.1);
  ctx.fill();
  ctx.fillStyle = '#111';
  circle(ctx, 9.6, -23, 1.1);
  ctx.fill();
  // Flügel
  const flap = flying ? Math.sin(t * 24) * 0.9 : Math.sin(t * 3) * 0.06;
  ctx.fillStyle = '#6f5440';
  ctx.save();
  ctx.translate(-2, -13);
  ctx.rotate(-0.2 + flap);
  ctx.beginPath();
  ctx.ellipse(-3, 0, 8.5, 4.6, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // kleine Schneemütze
  ctx.fillStyle = '#f5f9ff';
  ctx.beginPath();
  ctx.ellipse(6, -27, 4, 1.8, 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Eiszapfen. hazard=true: der gefährliche, herunterfallende Zapfen (kräftiger, mit hellem Rand). */
export function icicle(ctx, x, y, len, w = 14, hazard = false) {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, hazard ? '#ffffff' : '#effaff');
  g.addColorStop(0.5, hazard ? '#9fd9fa' : '#a6dbf7');
  g.addColorStop(1, hazard ? '#3d8fd1' : '#5fa9d8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x + w / 2, y);
  ctx.lineTo(x + 1.2, y + len);
  ctx.lineTo(x - 1.2, y + len);
  ctx.closePath();
  ctx.fill();
  if (hazard) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // Schneekappe oben, wo der Zapfen an der Decke hängt
    ctx.fillStyle = '#f2f8ff';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, w * 0.62, Math.min(4, len * 0.12), 0, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.22, y + 3);
  ctx.lineTo(x - 1, y + len * 0.7);
  ctx.stroke();
}

export function signPost(ctx, x, y, icon = '!') {
  ctx.fillStyle = '#7a5434';
  ctx.fillRect(x - 3, y - 46, 6, 46);
  rr(ctx, x - 25, y - 70, 50, 30, 5);
  ctx.fillStyle = '#b07a43';
  ctx.fill();
  ctx.strokeStyle = '#7a5129';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#f5f9ff';
  rr(ctx, x - 27, y - 74, 54, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 20px ui-rounded, "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, x, y - 54);
}

export function lanternPost(ctx, x, y, lit, t) {
  ctx.fillStyle = '#5e4330';
  ctx.fillRect(x - 3.5, y - 76, 7, 76);
  ctx.fillRect(x - 3.5, y - 76, 22, 5);
  const lx = x + 15;
  const ly = y - 60;
  if (lit) glow(ctx, lx, ly, 70, 'rgba(255,205,90,0.65)', 0.85 + 0.15 * Math.sin(t * 7));
  ctx.strokeStyle = '#3b3245';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(lx, y - 71);
  ctx.lineTo(lx, ly - 10);
  ctx.stroke();
  ctx.fillStyle = '#2f2838';
  rr(ctx, lx - 8, ly - 10, 16, 21, 3);
  ctx.fill();
  ctx.fillStyle = lit ? '#ffd76b' : '#8c9ab3';
  ctx.fillRect(lx - 5, ly - 7, 10, 15);
  if (lit) {
    ctx.fillStyle = '#ff8c2a';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 2, 2.2, 4 + Math.sin(t * 15) * 0.8, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#f5f9ff';
  ctx.beginPath();
  ctx.ellipse(x + 7, y - 77, 13, 3, 0, 0, TAU);
  ctx.fill();
}

export function trampoline(ctx, x, y, sq) {
  const top = y - 20 + sq * 9;
  ctx.strokeStyle = '#5b6b86';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 22, y);
  ctx.lineTo(x - 19, top + 2);
  ctx.moveTo(x + 22, y);
  ctx.lineTo(x + 19, top + 2);
  ctx.stroke();
  // Feder
  ctx.strokeStyle = '#9aa7bd';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  const n = 4;
  for (let i = 0; i <= n; i++) {
    const py = y - ((y - top) * i) / n;
    ctx.lineTo(x + (i % 2 ? 8 : -8), py);
  }
  ctx.stroke();
  ctx.fillStyle = '#3c74c4';
  rr(ctx, x - 27, top - 4, 54, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#ea4b4b';
  ctx.beginPath();
  ctx.ellipse(x, top - 4, 23, 4.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff';
  for (const dx of [-12, 0, 12]) {
    ctx.beginPath();
    ctx.ellipse(x + dx, top - 4.5, 3, 2, 0, 0, TAU);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// Erlebnisse in den Welten: Schanze, Schlitten, Seilbahn
// ---------------------------------------------------------------------------
/** Schanze: rot-weiße Fahnenstange mit flatterndem Wimpel und Schneekante an der Absprungkante. */
export function skiJump(ctx, x, y, t) {
  const px = x + 10;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x + 13, y + 1, 12, 4.5, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#e04848';
    ctx.fillRect(px - 2, y - 60 + i * 10, 4, 10);
  }
  ctx.fillStyle = '#e04848';
  ctx.beginPath();
  ctx.moveTo(px + 2, y - 60);
  ctx.lineTo(px + 24, y - 53 + Math.sin(t * 8) * 2.5);
  ctx.lineTo(px + 2, y - 45);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5f9ff';
  circle(ctx, px, y - 61, 3.5);
  ctx.fill();
}

/** Roter Holzschlitten (Deko oben am Rodelhang). */
export function sled(ctx, x, y) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 22, y - 2);
  ctx.lineTo(x + 16, y - 2);
  ctx.quadraticCurveTo(x + 27, y - 2, x + 24, y - 13);
  ctx.moveTo(x - 14, y - 2);
  ctx.lineTo(x - 14, y - 10);
  ctx.moveTo(x, y - 2);
  ctx.lineTo(x, y - 10);
  ctx.moveTo(x + 12, y - 2);
  ctx.lineTo(x + 12, y - 10);
  ctx.stroke();
  ctx.fillStyle = '#d0473c';
  rr(ctx, x - 20, y - 15, 38, 6, 3);
  ctx.fill();
  ctx.fillStyle = '#f5f9ff';
  rr(ctx, x - 17, y - 18, 28, 4, 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 24, y - 13);
  ctx.quadraticCurveTo(x + 34, y - 10, x + 38, y);
  ctx.stroke();
}

/** Höhe des Seils über dem Gondel-Brett (Gondel-Rahmen und Seil müssen zusammenpassen). */
export const GONDOLA_H = 140;

function cableWheel(ctx, x, y, rot) {
  ctx.fillStyle = '#3d2f22';
  circle(ctx, x, y, 11);
  ctx.fill();
  ctx.fillStyle = '#b0875a';
  circle(ctx, x, y, 7);
  ctx.fill();
  ctx.strokeStyle = '#3d2f22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * TAU) / 3;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7);
  }
  ctx.stroke();
}

/** Seilbahn: Seil mit Rädern, oben am Baumhaus aufgehängt, unten ein Holzbock. gy(x) = Bodenhöhe. */
export function cableway(ctx, p, t, gy) {
  const H = GONDOLA_H;
  const ax = p.bx + p.w / 2;
  const ay = p.by - H;
  const bx = p.ride.to[0] + p.w / 2;
  const by = p.ride.to[1] - H;
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const sx = ax - ux * 60;
  const sy = ay - uy * 60;
  const ex = bx + ux * 150;
  const ey = by + uy * 150;
  // Holzbock unten
  const g = gy(ex) + 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#7a5434';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(ex - 22, g);
  ctx.lineTo(ex, ey);
  ctx.lineTo(ex + 22, g);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  const my = ey + (g - ey) * 0.55;
  ctx.moveTo(ex - 12, my);
  ctx.lineTo(ex + 12, my);
  ctx.stroke();
  ctx.fillStyle = '#f5f9ff';
  rr(ctx, ex - 30, g - 6, 60, 9, 4);
  ctx.fill();
  // Halterung oben: kleiner Holzkasten mit Schneehaube
  ctx.fillStyle = '#8a5a32';
  rr(ctx, sx - 16, sy - 14, 30, 30, 5);
  ctx.fill();
  ctx.fillStyle = '#f5f9ff';
  rr(ctx, sx - 19, sy - 19, 36, 9, 4);
  ctx.fill();
  // Seil
  ctx.strokeStyle = '#4a3a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  const rot = (p.rs * len) / 11;
  cableWheel(ctx, sx, sy, rot);
  cableWheel(ctx, ex, ey, rot);
}

export function igloo(ctx, x, y, open, t, burst = 0) {
  // x = Mitte der Tür, Kuppel rechts davon; burst 0..1 = Iglu leuchtet auf, wenn Flocke drin ist
  const cx = x + 62;
  const rx = 82;
  const ry = 66;
  ctx.fillStyle = 'rgba(80,110,160,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, y + 2, rx + 8, 9, 0, 0, TAU);
  ctx.fill();
  const g = ctx.createLinearGradient(cx - rx, y - ry, cx + rx, y);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#c7dbf0');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, y, rx, ry, 0, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,145,190,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Blöcke
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, y, rx, ry, 0, Math.PI, TAU);
  ctx.clip();
  ctx.strokeStyle = 'rgba(120,155,200,0.45)';
  ctx.lineWidth = 1.6;
  for (let r = 1; r <= 4; r++) {
    const yy = y - (ry * r) / 4.5;
    ctx.beginPath();
    ctx.moveTo(cx - rx, yy);
    ctx.lineTo(cx + rx, yy);
    ctx.stroke();
    const n = 7 - r;
    for (let i = 0; i < n; i++) {
      const xx = cx - rx + ((i + (r % 2) * 0.5) * (2 * rx)) / n;
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx, yy + ry / 4.5);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Eingangstunnel
  const tw = 60;
  const th = 50;
  ctx.fillStyle = '#eef5fd';
  ctx.beginPath();
  ctx.moveTo(x - tw / 2, y);
  ctx.lineTo(x - tw / 2, y - th + 18);
  ctx.quadraticCurveTo(x - tw / 2, y - th, x, y - th);
  ctx.quadraticCurveTo(x + tw / 2, y - th, x + tw / 2 + 6, y - th + 14);
  ctx.lineTo(x + tw / 2 + 6, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,145,190,0.55)';
  ctx.stroke();
  // Tür
  if (open) glow(ctx, x - 6, y - 18, 70 + 50 * burst, 'rgba(255,200,90,0.7)', Math.min(1, 0.85 + 0.15 * Math.sin(t * 5) + burst));
  const dg = ctx.createLinearGradient(0, y - 36, 0, y);
  if (open) {
    dg.addColorStop(0, '#ffcf6b');
    dg.addColorStop(1, '#ff9a3c');
  } else {
    dg.addColorStop(0, '#3b4a72');
    dg.addColorStop(1, '#26304f');
  }
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.moveTo(x - 20, y);
  ctx.lineTo(x - 20, y - 22);
  ctx.quadraticCurveTo(x - 20, y - 38, x - 4, y - 38);
  ctx.quadraticCurveTo(x + 12, y - 38, x + 12, y - 22);
  ctx.lineTo(x + 12, y);
  ctx.closePath();
  ctx.fill();
  if (burst > 0) {
    ctx.fillStyle = `rgba(255,248,215,${(0.65 * burst).toFixed(3)})`;
    ctx.fill();
  }
  // Fahne (flattert schneller, wenn Flocke angekommen ist)
  const fx = cx + 10;
  const fy = y - ry - 2;
  if (burst > 0) t *= 2;
  ctx.strokeStyle = '#6b4a32';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fx, fy + 6);
  ctx.lineTo(fx, fy - 46);
  ctx.stroke();
  ctx.fillStyle = open ? '#3fbf6a' : '#e0474c';
  ctx.beginPath();
  ctx.moveTo(fx, fy - 46);
  for (let i = 0; i <= 6; i++) {
    const px = fx + i * 5;
    ctx.lineTo(px, fy - 46 + Math.sin(t * 6 - i * 0.8) * 2 * (i / 6) + i * 0.6);
  }
  for (let i = 6; i >= 0; i--) {
    const px = fx + i * 5;
    ctx.lineTo(px, fy - 30 + Math.sin(t * 6 - i * 0.8) * 2 * (i / 6) - i * 0.6);
  }
  ctx.closePath();
  ctx.fill();
}

// Farben der Glockenspiel-Kristalle (Ton 0..4: G A H C D) – wie ein Regenbogen-Xylophon
const NOTE_HUES = [0, 30, 52, 130, 205];

/** Seile der Holzbretter – reichen bis aus dem Bild und werden vor allen Brettern gezeichnet. */
export function platformRopes(ctx, p) {
  if (p.kind !== 'wood') return;
  const { x, y, w } = p;
  ctx.strokeStyle = 'rgba(90,70,50,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 8, y);
  ctx.lineTo(x + 5, y - 1400);
  ctx.moveTo(x + w - 8, y);
  ctx.lineTo(x + w - 5, y - 1400);
  ctx.stroke();
}

export function platformArt(ctx, p, t) {
  const { x, y, w, kind } = p;
  switch (kind) {
    case 'bridge':
      snowBridge(ctx, p, t);
      break;
    case 'wood': {
      ctx.fillStyle = '#a06c3e';
      rr(ctx, x, y, w, 14, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      for (let i = 1; i < w / 34; i++) {
        ctx.moveTo(x + i * 34, y + 1);
        ctx.lineTo(x + i * 34, y + 13);
      }
      ctx.stroke();
      ctx.fillStyle = '#f5f9ff';
      rr(ctx, x - 3, y - 6, w + 6, 10, 5);
      ctx.fill();
      break;
    }
    case 'ice':
    case 'iceblock': {
      const g = ctx.createLinearGradient(0, y, 0, y + 30);
      g.addColorStop(0, '#d9f4ff');
      g.addColorStop(1, '#7fc3e8');
      ctx.fillStyle = g;
      rr(ctx, x, y - 2, w, 30, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 8);
      ctx.lineTo(x + 24, y + 20);
      ctx.moveTo(x + w - 30, y + 6);
      ctx.lineTo(x + w - 18, y + 16);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      rr(ctx, x - 2, y - 6, w + 4, 9, 4);
      ctx.fill();
      break;
    }
    case 'floe': {
      const bob = Math.sin(t * 2 + x * 0.01) * 1.5;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + 22 + bob, w * 0.55, 6, 0, 0, TAU);
      ctx.fill();
      const g = ctx.createLinearGradient(0, y, 0, y + 22);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#a9d6f0');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x + 4, y - 3);
      ctx.lineTo(x + w * 0.4, y - 5);
      ctx.lineTo(x + w - 6, y - 2);
      ctx.lineTo(x + w + 2, y + 10);
      ctx.lineTo(x + w - 10, y + 20);
      ctx.lineTo(x + 12, y + 21);
      ctx.lineTo(x - 3, y + 9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,150,200,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case 'crystal': {
      // Glockenspiel-Kristalle (note) sind bunt wie ein Spielzeug-Xylophon; ring = leuchtet nach dem Klang
      const ring = Math.min(1.5, p.ring || 0);
      const hue = p.note !== undefined ? NOTE_HUES[p.note % NOTE_HUES.length] : null;
      const glowCol = hue === null ? 'rgba(150,120,255,0.35)' : `hsla(${hue},95%,68%,0.45)`;
      glow(ctx, x + w / 2, y + 8, w * (0.8 + 0.4 * ring), glowCol, Math.min(1, 0.8 + 0.2 * Math.sin(t * 2 + x) + ring * 0.8));
      const g = ctx.createLinearGradient(0, y, 0, y + 26);
      g.addColorStop(0, hue === null ? '#d9ccff' : `hsl(${hue},90%,86%)`);
      g.addColorStop(1, hue === null ? '#6d58c9' : `hsl(${hue},65%,50%)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - 10, y + 16);
      ctx.lineTo(x + w * 0.6, y + 28);
      ctx.lineTo(x + w * 0.35, y + 22);
      ctx.lineTo(x + 8, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f2f6ff';
      rr(ctx, x - 2, y - 5, w + 4, 8, 4);
      ctx.fill();
      if (ring > 0.5) {
        ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, ring - 0.3).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 6);
        ctx.lineTo(x + w - 4, y + 6);
        ctx.stroke();
      }
      break;
    }
    case 'gondola': {
      // Kleine Gondel: Laufrolle am Seil, Holzrahmen mit rotem Dach, rotes Brett mit Schnee
      const H = GONDOLA_H;
      const cx = x + w / 2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#8a5a32';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 6, y);
      ctx.lineTo(x + 6, y - H + 30);
      ctx.moveTo(x + w - 6, y);
      ctx.lineTo(x + w - 6, y - H + 30);
      ctx.stroke();
      ctx.strokeStyle = '#3d2f22';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, y - H);
      ctx.lineTo(cx, y - H + 20);
      ctx.stroke();
      ctx.fillStyle = '#c0453a';
      ctx.beginPath();
      ctx.moveTo(x - 6, y - H + 34);
      ctx.quadraticCurveTo(cx, y - H + 6, x + w + 6, y - H + 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f5f9ff';
      ctx.beginPath();
      ctx.moveTo(x + 4, y - H + 26);
      ctx.quadraticCurveTo(cx, y - H + 4, x + w - 4, y - H + 26);
      ctx.quadraticCurveTo(cx, y - H + 14, x + 4, y - H + 26);
      ctx.fill();
      ctx.fillStyle = '#3d2f22';
      circle(ctx, cx, y - H, 6);
      ctx.fill();
      ctx.fillStyle = '#c9a46a';
      circle(ctx, cx, y - H, 2.5);
      ctx.fill();
      ctx.fillStyle = '#c0453a';
      rr(ctx, x, y, w, 14, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      rr(ctx, x, y + 9, w, 5, 2);
      ctx.fill();
      ctx.fillStyle = '#f5f9ff';
      rr(ctx, x - 3, y - 6, w + 6, 10, 5);
      ctx.fill();
      break;
    }
    case 'cloud': {
      const bob = Math.sin(t * 1.6 + x * 0.01) * 1.5;
      const n = Math.max(3, Math.round(w / 40));
      ctx.fillStyle = 'rgba(160,175,225,0.9)';
      rr(ctx, x - 4, y + 2 + bob, w + 8, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      rr(ctx, x - 6, y - 4 + bob, w + 12, 24, 12);
      ctx.fill();
      for (let i = 0; i < n; i++) {
        const cx = x + 10 + (i * (w - 20)) / (n - 1);
        const r = 13 + (i % 2) * 5 + (i === 0 || i === n - 1 ? -2 : 0);
        circle(ctx, cx, y + 4 + bob - (i % 2) * 5, r);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(200,215,250,0.7)';
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + 16 + bob, w * 0.42, 5, 0, 0, TAU);
      ctx.fill();
      break;
    }
    default: {
      // Schnee-Felsvorsprung
      ctx.fillStyle = '#8f9bb5';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.quadraticCurveTo(x + w - 6, y + 22, x + w * 0.55, y + 30);
      ctx.quadraticCurveTo(x + w * 0.3, y + 26, x + 6, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f7fbff';
      rr(ctx, x - 4, y - 7, w + 8, 14, 7);
      ctx.fill();
    }
  }
}

/** Hilfe-Schneebrücke über einer Grube (p.grow 0..1: wächst von der Mitte aus). */
export function snowBridge(ctx, p, t) {
  const { x, y, w } = p;
  const k = p.grow ?? 1;
  if (k <= 0) return;
  const cx = x + w / 2;
  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(k, 1);
  ctx.translate(-cx, -y);
  // Bogen: an den Enden dick, in der Mitte schlank
  const g = ctx.createLinearGradient(0, y, 0, y + 40);
  g.addColorStop(0, '#eef6ff');
  g.addColorStop(1, '#8fb4df');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + 40);
  ctx.quadraticCurveTo(cx, y + 2, x, y + 40);
  ctx.closePath();
  ctx.fill();
  // Eisblöcke im Bogen
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 1; i < 5; i++) {
    const bx = x + (w * i) / 5;
    ctx.moveTo(bx, y + 7);
    ctx.lineTo(bx, y + 40 - 76 * (i / 5) * (1 - i / 5) - 2);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(80,125,190,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + w, y + 40);
  ctx.quadraticCurveTo(cx, y + 2, x, y + 40);
  ctx.stroke();
  // kleine Eiszapfen unter dem Bogen
  ctx.fillStyle = 'rgba(225,242,255,0.95)';
  for (let i = 1; i < 6; i++) {
    const u = i / 6;
    const ix = x + w * u;
    const iy = y + 40 - 76 * u * (1 - u);
    const len = 6 + ((i * 7) % 5) * 2;
    ctx.beginPath();
    ctx.moveTo(ix - 3, iy - 1);
    ctx.lineTo(ix + 3, iy - 1);
    ctx.lineTo(ix, iy + len);
    ctx.closePath();
    ctx.fill();
  }
  // weiche Schneedecke oben
  ctx.fillStyle = '#ffffff';
  rr(ctx, x - 6, y - 6, w + 12, 12, 6);
  ctx.fill();
  // Glitzern
  for (let i = 0; i < 4; i++) {
    const a = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.9);
    ctx.fillStyle = `rgba(190,230,255,${(0.9 * a).toFixed(3)})`;
    circle(ctx, x + 14 + ((w - 28) * (i + 0.5)) / 4, y - 1, 1.8);
    ctx.fill();
  }
  ctx.restore();
}

/** Seifenblase, in der Flocke im Leicht-Modus aus der Grube schwebt. */
export function rescueBubble(ctx, x, y, r, t, a = 1) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a;
  const wob = Math.sin(t * 6) * 0.04;
  ctx.translate(x, y);
  ctx.scale(1 + wob, 1 - wob);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, 'rgba(255,255,255,0.08)');
  g.addColorStop(0.7, 'rgba(205,232,255,0.16)');
  g.addColorStop(1, 'rgba(170,210,255,0.42)');
  ctx.fillStyle = g;
  circle(ctx, 0, 0, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Regenbogen-Schimmer
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [c, a0, a1] of [['rgba(255,160,220,0.55)', 0.2, 1.1], ['rgba(140,235,215,0.55)', 1.3, 2.2], ['rgba(255,225,140,0.5)', 4.9, 5.6]]) {
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.arc(0, 0, r - 4, a0 + t * 0.6, a1 + t * 0.6);
    ctx.stroke();
  }
  // Glanzlicht oben links
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, 3.65, 4.45);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  circle(ctx, -r * 0.18, -r * 0.72, Math.max(2, r * 0.06));
  ctx.fill();
  ctx.restore();
}
