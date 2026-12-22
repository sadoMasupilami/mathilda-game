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

export function scarfWrap(ctx, x, y, w, h, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  rr(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fillStyle = '#d63a3a';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  for (let i = -3; i <= 3; i++) {
    ctx.save();
    ctx.translate(i * 9, 0);
    ctx.rotate(0.5);
    ctx.fillRect(-1.6, -h, 3.2, h * 2);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(-w / 2, h * 0.15, w, h);
  ctx.restore();
}

export function scarfTail(ctx, x, y, dir, t, speedF, len = 28) {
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
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.strokeStyle = '#d63a3a';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.setLineDash([]);
  // Fransen
  const [ex, ey] = pts[pts.length - 1];
  const [px2, py2] = pts[pts.length - 2];
  const a = Math.atan2(ey - py2, ex - px2);
  ctx.strokeStyle = '#d63a3a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const nx = Math.cos(a + Math.PI / 2) * i * 2.5;
    const ny = Math.sin(a + Math.PI / 2) * i * 2.5;
    ctx.moveTo(ex + nx, ey + ny);
    ctx.lineTo(ex + nx + Math.cos(a) * 5, ey + ny + Math.sin(a) * 5);
  }
  ctx.stroke();
}

/**
 * Zeichnet den Schneemann. (0,0) = Mitte der untersten Kugel.
 * o: { parts:Set, roll, lean, wob, look, t, speed, air, blink, happy, hurt, armSwing }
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
    const aR = -0.35 - sw;
    const handX = MR - 4 + Math.cos(aR) * 29;
    const handY = armY + Math.sin(aR) * 29;
    if (has('besen')) broom(ctx, handX - 7, handY - 26, 1.28, 82);
    if (has('armL')) branch(ctx, -MR + 4, armY, Math.PI + 0.35 + sw, 30, 4);
    if (has('armR')) branch(ctx, MR - 4, armY, aR, 30, 4);
  }
  ctx.restore();

  // 2) unterste Kugel (rollt)
  snowBall(ctx, 0, 0, R, o.roll || 0);

  // 3) Oberkörper
  enter();
  if (mid) {
    snowBall(ctx, 0, midC, MR, 1.7, true);
    if (has('knoepfe')) {
      const bx = look * 3.5;
      coal(ctx, bx, midC - 6, 2.4, 1);
      coal(ctx, bx * 1.1, midC + 1.5, 2.4, 2);
      coal(ctx, bx, midC + 9, 2.4, 3);
    }
  }
  if (head) {
    const neckY = mid ? midC - MR + 3 : headC + HR - 2;
    if (has('schal')) scarfTail(ctx, -dir * 4 + look * 2, neckY + 2, dir, t, speedF);
    snowBall(ctx, 0, headC, HR, 0.4, false);
    if (has('schal')) scarfWrap(ctx, look * 1.5, neckY, HR * 2 + 7, 8.5, -lean * 0.3);

    const fx = look * 5;
    // Augen
    if (has('augen')) {
      const ey = headC - 4;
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
      if (o.hurt || o.air === 'up') {
        coal(ctx, fx, headC + 5, 2.2, 0.5);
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
    if (has('hut')) topHat(ctx, look * 1.5, headC - HR + 4, 27, -0.1 * look - lean * 0.4);
  }
  ctx.restore();
}

/** Ein einzelnes Teil, z. B. als Sammel-Objekt oder im HUD. s=1 ≈ 40px. */
export function drawPart(ctx, id, x, y, s = 1) {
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
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 7 * s;
      ctx.strokeStyle = '#d63a3a';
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
      ctx.strokeStyle = '#fff';
      ctx.stroke();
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

export function campfire(ctx, x, y, t) {
  const fl = Math.sin(t * 13 + x) * 0.5 + Math.sin(t * 21 + x * 2) * 0.5;
  // geschmolzener Schnee rund ums Feuer
  ctx.fillStyle = 'rgba(120,170,230,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 46, 6, 0, 0, TAU);
  ctx.fill();
  glow(ctx, x, y - 22, 90, 'rgba(255,165,60,0.5)', 0.85 + fl * 0.1);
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
  // Flammen
  flame(ctx, x, y - 6, 30, 50 + fl * 6, '#ff6f1a', fl * 3);
  flame(ctx, x - 1, y - 7, 21, 37 + fl * 5, '#ffad1f', -fl * 2.5);
  flame(ctx, x, y - 8, 11, 22 + fl * 3, '#fff0a0', fl * 1.5);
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

export function crow(ctx, x, y, dir, t, flying = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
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
      glow(ctx, x + w / 2, y + 8, w * 0.8, 'rgba(150,120,255,0.35)', 0.8 + 0.2 * Math.sin(t * 2 + x));
      const g = ctx.createLinearGradient(0, y, 0, y + 26);
      g.addColorStop(0, '#d9ccff');
      g.addColorStop(1, '#6d58c9');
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
