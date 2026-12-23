// Hintergründe mit Parallax-Ebenen für jede Welt.
import { rng, TAU } from './util.js';
import { pineSprite, drawSprite, glow, circle, crystal } from './art.js';

export const THEMES = {
  meadow: {
    sky: [[0, '#79b3ea'], [0.6, '#c6e2fa'], [1, '#eef6ff']],
    sun: { x: 0.8, y: 0.16, r: 30, c: '#fffbe8', g: 'rgba(255,248,210,0.75)' },
    clouds: 'rgba(255,255,255,0.85)',
    layers: [
      { kind: 'mountains', f: 0.05, base: 420, h: [150, 260], gap: [220, 420], color: '#a7c2e3', cap: '#f1f7ff' },
      { kind: 'mountains', f: 0.12, base: 430, h: [90, 170], gap: [160, 300], color: '#bed3ec', cap: '#f8fbff' },
      { kind: 'hills', f: 0.3, base: 405, amp: 36, color: '#d9e7f6', trees: { gap: [50, 160], h: [34, 58], color: '#93afca', snow: false } },
      { kind: 'hills', f: 0.55, base: 438, amp: 26, color: '#e8f1fb', trees: { gap: [90, 260], h: [60, 96], color: '#5d8a82', snow: true } },
    ],
    particles: 'snow',
    ground: 'snow',
  },
  forest: {
    // später Nachmittag: warmes Licht zwischen den Tannen
    sky: [[0, '#7fa6dc'], [0.5, '#d9c9e6'], [0.8, '#f8d9c0'], [1, '#ffe6cf']],
    sun: { x: 0.85, y: 0.3, r: 34, c: '#fff1c9', g: 'rgba(255,190,120,0.55)' },
    clouds: 'rgba(255,240,235,0.85)',
    layers: [
      { kind: 'mountains', f: 0.05, base: 410, h: [130, 220], gap: [220, 380], color: '#b1c8e2', cap: '#f4f8ff' },
      { kind: 'hills', f: 0.2, base: 395, amp: 30, color: '#c9dbee', trees: { gap: [16, 40], h: [60, 110], color: '#9cb6cd', snow: false } },
      { kind: 'hills', f: 0.4, base: 420, amp: 24, color: '#dde9f6', trees: { gap: [24, 60], h: [90, 150], color: '#6f949a', snow: true } },
      { kind: 'hills', f: 0.65, base: 448, amp: 18, color: '#eef4fb', trees: { gap: [80, 220], h: [150, 220], color: '#3d6b5c', snow: true } },
    ],
    particles: 'snow',
    ground: 'snow',
  },
  lake: {
    sky: [[0, '#6aaeef'], [0.55, '#bfe0fb'], [1, '#f0f8ff']],
    sun: { x: 0.7, y: 0.13, r: 34, c: '#fffdf0', g: 'rgba(255,255,230,0.8)' },
    clouds: 'rgba(255,255,255,0.9)',
    layers: [
      { kind: 'mountains', f: 0.05, base: 400, h: [170, 290], gap: [240, 420], color: '#9ebde3', cap: '#f3f8ff' },
      { kind: 'mountains', f: 0.1, base: 405, h: [100, 180], gap: [160, 300], color: '#b6cfec', cap: '#fbfdff' },
      { kind: 'lake', f: 0.2, base: 385 },
      { kind: 'hills', f: 0.45, base: 445, amp: 14, color: '#e9f2fb', trees: { gap: [140, 320], h: [50, 80], color: '#55807a', snow: true } },
    ],
    particles: 'snow-light',
    ground: 'snow',
  },
  cave: {
    sky: [[0, '#141932'], [0.5, '#212a50'], [1, '#2e3968']],
    layers: [
      { kind: 'cavewall', f: 0.15, base: 470, color: '#28305c' },
      { kind: 'crystals', f: 0.3, base: 470 },
      { kind: 'cavewall', f: 0.45, base: 485, color: '#343e72' },
    ],
    shafts: true,
    particles: 'sparkle',
    ground: 'rock',
  },
  summit: {
    sky: [[0, '#0a0f2e'], [0.45, '#1f2a63'], [0.8, '#4a4a8c'], [1, '#7a6aa8']],
    stars: true,
    aurora: true,
    moon: { x: 0.82, y: 0.14, r: 24 },
    layers: [
      { kind: 'mountains', f: 0.04, base: 470, h: [180, 300], gap: [240, 420], color: '#2c3a72', cap: '#c9d4f2' },
      { kind: 'mountains', f: 0.16, base: 490, h: [110, 200], gap: [180, 320], color: '#3b4a86', cap: '#dfe6fb' },
      // Dorf mit leuchtenden Fenstern am Horizont (muss vor den Bergen liegen, sonst ist es verdeckt)
      { kind: 'village', f: 0.12, base: 320 },
      // zwei Waldrücken im Tal: füllen die Fläche unter dem Dorf, wenn die Kamera hoch oben ist (Hut, Wolken)
      { kind: 'hills', f: 0.2, base: 392, amp: 12, color: '#2f3a78', trees: { gap: [26, 80], h: [20, 34], color: '#1f2958', snow: true } },
      { kind: 'hills', f: 0.27, base: 428, amp: 18, color: '#414d90', trees: { gap: [45, 130], h: [30, 50], color: '#26316a', snow: true } },
      { kind: 'hills', f: 0.35, base: 470, amp: 26, color: '#56619e', trees: { gap: [60, 180], h: [40, 70], color: '#28345e', snow: true } },
    ],
    particles: 'snow-light',
    ground: 'night',
  },
};

export function buildBackground(themeName, length, seed) {
  const th = THEMES[themeName];
  const r = rng(seed);
  const layers = th.layers.map((L) => {
    const width = length * L.f + 2600;
    const o = { ...L };
    if (L.kind === 'mountains') {
      const pts = [[-300, L.base]];
      let x = -300;
      while (x < width) {
        const g = L.gap[0] + r() * (L.gap[1] - L.gap[0]);
        const ph = L.h[0] + r() * (L.h[1] - L.h[0]);
        pts.push([x + g * (0.4 + r() * 0.2), L.base - ph]);
        pts.push([x + g, L.base - r() * ph * 0.3]);
        x += g;
      }
      o.pts = pts;
    } else if (L.kind === 'hills') {
      o.p = [r() * 10, r() * 10, r() * 10];
      o.treeList = [];
      if (L.trees) {
        let tx = -200;
        while (tx < width) {
          tx += L.trees.gap[0] + r() * (L.trees.gap[1] - L.trees.gap[0]);
          o.treeList.push({ x: tx, h: L.trees.h[0] + r() * (L.trees.h[1] - L.trees.h[0]) });
        }
      }
    } else if (L.kind === 'cavewall') {
      const top = [];
      const bot = [];
      for (let x = -200; x < width; x += 40 + r() * 60) {
        bot.push([x, r() < 0.3 ? 140 + r() * 120 : 20 + r() * 60]);
        top.push([x, r() < 0.3 ? 120 + r() * 100 : 10 + r() * 40]);
      }
      o.top = top;
      o.bot = bot;
    } else if (L.kind === 'crystals') {
      o.list = [];
      for (let x = 0; x < width; x += 120 + r() * 260) {
        o.list.push({ x, s: 0.5 + r() * 0.5, hue: r() < 0.5 ? 190 : 275, dy: r() * 40 });
      }
    } else if (L.kind === 'village') {
      o.houses = [];
      let x = 100;
      while (x < width) {
        const n = 2 + Math.floor(r() * 4);
        for (let i = 0; i < n; i++) {
          o.houses.push({ x: x + i * 34, w: 22 + r() * 14, h: 14 + r() * 12, win: r() < 0.8 });
        }
        x += n * 34 + 300 + r() * 500;
      }
    }
    return o;
  });
  const stars = [];
  for (let i = 0; i < 150; i++) stars.push({ x: r(), y: r() * 0.65, s: 0.5 + r() * 1.4, p: r() * TAU });
  const clouds = [];
  for (let i = 0; i < 9; i++) clouds.push({ x: r() * 3000, y: 40 + r() * 140, s: 0.6 + r() * 0.8 });
  return { th, layers, stars, clouds };
}

function hillY(L, wx) {
  const [p0, p1, p2] = L.p;
  return (
    L.base -
    L.amp *
      (0.55 * Math.sin(wx * 0.0021 + p0) + 0.3 * Math.sin(wx * 0.0057 + p1) + 0.15 * Math.sin(wx * 0.013 + p2)) -
    L.amp * 0.3
  );
}

function drawMountains(ctx, L, ox, oy, W, H) {
  const pts = L.pts;
  let i0 = 0;
  while (i0 < pts.length - 1 && pts[i0 + 1][0] - ox < -50) i0++;
  let i1 = i0;
  while (i1 < pts.length - 1 && pts[i1][0] - ox < W + 50) i1++;
  ctx.fillStyle = L.color;
  ctx.beginPath();
  ctx.moveTo(pts[i0][0] - ox, H + 5);
  for (let i = i0; i <= i1; i++) ctx.lineTo(pts[i][0] - ox, pts[i][1] - oy);
  ctx.lineTo(pts[i1][0] - ox, H + 5);
  ctx.closePath();
  ctx.fill();
  // Schneekappen
  ctx.fillStyle = L.cap;
  for (let i = i0 + 1; i < i1; i++) {
    const pk = pts[i];
    const lv = pts[i - 1];
    const rv = pts[i + 1];
    if (pk[1] > lv[1] || pk[1] > rv[1]) continue;
    const depth = Math.min((Math.min(lv[1], rv[1]) - pk[1]) * 0.32, 55);
    const tl = depth / (lv[1] - pk[1]);
    const tr = depth / (rv[1] - pk[1]);
    const lx = pk[0] + (lv[0] - pk[0]) * tl;
    const rx = pk[0] + (rv[0] - pk[0]) * tr;
    const by = pk[1] + depth;
    const px = pk[0] - ox;
    const py = pk[1] - oy;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(rx - ox, by - oy);
    ctx.lineTo(px + (rx - pk[0]) * 0.45, by - depth * 0.3 - oy);
    ctx.lineTo(px + (rx - pk[0]) * 0.1, by + depth * 0.12 - oy);
    ctx.lineTo(px - (pk[0] - lx) * 0.3, by - depth * 0.28 - oy);
    ctx.lineTo(lx - ox, by - oy);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHills(ctx, L, ox, oy, W, H) {
  ctx.fillStyle = L.color;
  // Bäume hinter der Hügelkante (auf langsamen Geräten: ferne Baumreihe bzw. alle weglassen)
  const skipTrees = quality === 0 || (quality < 2 && L.f < 0.3);
  for (const tr of skipTrees ? [] : L.treeList) {
    const sx = tr.x - ox;
    if (sx < -60 || sx > W + 60) continue;
    drawSprite(ctx, pineSprite(tr.h, L.trees.color, L.trees.snow), sx, hillY(L, tr.x) - oy + 6);
  }
  ctx.fillStyle = L.color;
  ctx.beginPath();
  ctx.moveTo(-10, H + 5);
  for (let sx = -10; sx <= W + 12; sx += 12) ctx.lineTo(sx, hillY(L, sx + ox) - oy);
  ctx.lineTo(W + 12, H + 5);
  ctx.closePath();
  ctx.fill();
}

function drawCaveWall(ctx, L, ox, oy, W, H) {
  ctx.fillStyle = L.color;
  const base = L.base - oy;
  ctx.beginPath();
  ctx.moveTo(-50, H + 5);
  for (const [x, h] of L.bot) {
    const sx = x - ox;
    if (sx < -120 || sx > W + 120) continue;
    ctx.lineTo(sx - 18, base);
    ctx.lineTo(sx, base - h);
    ctx.lineTo(sx + 18, base);
  }
  ctx.lineTo(W + 50, base);
  ctx.lineTo(W + 50, H + 5);
  ctx.closePath();
  ctx.fill();
  const top = -40 - oy;
  ctx.beginPath();
  ctx.moveTo(-50, top - 400);
  ctx.lineTo(-50, top + 60);
  for (const [x, h] of L.top) {
    const sx = x - ox;
    if (sx < -120 || sx > W + 120) continue;
    ctx.lineTo(sx - 16, top + 60);
    ctx.lineTo(sx, top + 60 + h);
    ctx.lineTo(sx + 16, top + 60);
  }
  ctx.lineTo(W + 50, top + 60);
  ctx.lineTo(W + 50, top - 400);
  ctx.closePath();
  ctx.fill();
}

function drawAurora(ctx, W, H, t, camX) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const hues = [145, 170, 285];
  for (let k = 0; k < 3; k++) {
    const baseY = H * (0.12 + k * 0.08);
    const yAt = (x) => {
      const wx = x + camX * 0.02 * (k + 1);
      return baseY + Math.sin(wx * 0.0042 + t * 0.25 + k) * H * 0.05 + Math.sin(wx * 0.011 - t * 0.4 + k * 2) * H * 0.02;
    };
    const depth = H * (0.2 - k * 0.03);
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 20) {
      const y = yAt(x);
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = W + 20; x >= -20; x -= 20) ctx.lineTo(x, yAt(x) + depth);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, baseY - H * 0.05, 0, baseY + depth + H * 0.05);
    g.addColorStop(0, `hsla(${hues[k]},90%,60%,0)`);
    g.addColorStop(0.65, `hsla(${hues[k]},90%,62%,${0.32 - k * 0.07})`);
    g.addColorStop(1, `hsla(${hues[k]},90%,55%,0)`);
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();
}

// Grafikqualität (2 = voll, 1 = sparsam, 0 = langsames Gerät); setzt main.js bei Bedarf herunter
let quality = 2;
export function setBgQuality(q) {
  quality = q;
}

/** Himmelsverlauf nur einmal pro Höhe in eine schmale Leinwand malen und dann strecken. */
function skyImage(ctx, bg, H) {
  const k = Math.abs(ctx.getTransform ? ctx.getTransform().d : 1) || 1;
  const h = Math.max(2, Math.min(4096, Math.ceil(H * k)));
  let s = bg.skyCache;
  if (!s || s.h !== h) {
    const cv = document.createElement('canvas');
    cv.width = 4;
    cv.height = h;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, h);
    for (const [o, col] of bg.th.sky) g.addColorStop(o, col);
    c.fillStyle = g;
    c.fillRect(0, 0, 4, h);
    s = bg.skyCache = { h, cv };
  }
  return s.cv;
}

export function drawBackground(ctx, bg, cam, W, H, t) {
  const th = bg.th;
  // Mittlere Pixelspalten strecken (keine weichen Ränder an den Seiten)
  ctx.drawImage(skyImage(ctx, bg, H), 1, 0, 2, bg.skyCache.h, 0, 0, W, H);

  if (th.stars) {
    for (const s of bg.stars) {
      const a = 0.45 + 0.55 * Math.sin(t * (1 + s.s) + s.p);
      ctx.fillStyle = `rgba(255,255,255,${(0.35 + a * 0.6).toFixed(3)})`;
      circle(ctx, s.x * W, s.y * H, s.s);
      ctx.fill();
    }
  }
  if (th.aurora && quality > 0) drawAurora(ctx, W, H, t, cam.x);
  if (th.moon) {
    const m = th.moon;
    glow(ctx, m.x * W, m.y * H, m.r * 4, 'rgba(220,230,255,0.45)');
    ctx.fillStyle = '#f4f1e2';
    circle(ctx, m.x * W, m.y * H, m.r);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,195,175,0.5)';
    circle(ctx, m.x * W - 7, m.y * H - 5, 5);
    ctx.fill();
    circle(ctx, m.x * W + 8, m.y * H + 6, 3.5);
    ctx.fill();
  }
  if (th.sun) {
    const s = th.sun;
    glow(ctx, s.x * W, s.y * H, s.r * 4.5, s.g);
    ctx.fillStyle = s.c;
    circle(ctx, s.x * W, s.y * H, s.r);
    ctx.fill();
  }
  if (th.clouds) {
    ctx.fillStyle = th.clouds;
    for (const c of bg.clouds) {
      const span = W + 400;
      let x = (c.x - cam.x * 0.03 - t * 6 * c.s) % span;
      if (x < 0) x += span;
      x -= 200;
      const y = c.y - cam.y * 0.03;
      const s = c.s;
      // ein Pfad, einmal gefüllt: keine helleren Ringe/Kanten, wo sich Teile überlappen
      ctx.beginPath();
      for (const [dx, dy, r] of [
        [-40, 6, 22],
        [-12, -8, 30],
        [22, -2, 26],
        [48, 8, 18],
      ]) {
        ctx.moveTo(x + dx * s + r * s, y + dy * s);
        ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
      }
      ctx.rect(x - 40 * s, y + 4 * s, 88 * s, 22 * s);
      ctx.fill();
    }
  }
  if (th.shafts) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const x = ((i * 520 - cam.x * 0.2) % 2080 + 2080) % 2080 - 300;
      const a = 0.06 + 0.03 * Math.sin(t * 0.7 + i);
      const g = ctx.createLinearGradient(x, 0, x + 160, H);
      g.addColorStop(0, `rgba(170,200,255,${a})`);
      g.addColorStop(1, 'rgba(170,200,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 70, 0);
      ctx.lineTo(x + 260, H);
      ctx.lineTo(x + 120, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  for (const L of bg.layers) {
    const ox = cam.x * L.f;
    const oy = cam.y * L.f;
    switch (L.kind) {
      case 'mountains':
        drawMountains(ctx, L, ox, oy, W, H);
        break;
      case 'hills':
        drawHills(ctx, L, ox, oy, W, H);
        break;
      case 'lake': {
        const y = L.base - oy;
        const g = ctx.createLinearGradient(0, y, 0, y + 80);
        g.addColorStop(0, '#d7f0fc');
        g.addColorStop(1, '#a5d3ef');
        ctx.fillStyle = g;
        ctx.fillRect(0, y, W, H - y + 5);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const lx = ((i * 173 - ox * 1.3) % (W + 200) + W + 200) % (W + 200) - 100;
          const ly = y + 8 + (i % 4) * 9;
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx + 30 + (i % 3) * 14, ly);
        }
        ctx.stroke();
        break;
      }
      case 'cavewall':
        drawCaveWall(ctx, L, ox, oy, W, H);
        break;
      case 'crystals':
        for (const c of L.list) {
          const sx = c.x - ox;
          if (sx < -60 || sx > W + 60) continue;
          crystal(ctx, sx, L.base - oy - c.dy, c.s, c.hue, t);
        }
        break;
      case 'village': {
        const y = L.base - oy;
        for (const h of L.houses) {
          const sx = h.x - ox;
          if (sx < -60 || sx > W + 60) continue;
          ctx.fillStyle = '#1b2450';
          ctx.fillRect(sx, y - h.h, h.w, h.h);
          ctx.beginPath();
          ctx.moveTo(sx - 3, y - h.h);
          ctx.lineTo(sx + h.w / 2, y - h.h - h.w * 0.45);
          ctx.lineTo(sx + h.w + 3, y - h.h);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#cfd8f5';
          ctx.beginPath();
          ctx.moveTo(sx - 3, y - h.h);
          ctx.lineTo(sx + h.w / 2, y - h.h - h.w * 0.45);
          ctx.lineTo(sx + h.w + 3, y - h.h);
          ctx.lineTo(sx + h.w / 2, y - h.h - h.w * 0.3);
          ctx.closePath();
          ctx.fill();
          if (h.win) {
            glow(ctx, sx + h.w / 2, y - h.h / 2, 16, 'rgba(255,200,90,0.6)');
            ctx.fillStyle = '#ffd66e';
            ctx.fillRect(sx + h.w / 2 - 3, y - h.h / 2 - 3, 6, 6);
          }
        }
        // Talgrund unter dem Dorf: sanfter Verlauf statt einer flachen Fläche
        const vg = ctx.createLinearGradient(0, y, 0, y + 140);
        vg.addColorStop(0, '#26306a');
        vg.addColorStop(1, '#34407e');
        ctx.fillStyle = vg;
        ctx.fillRect(0, y, W, H - y + 5);
        break;
      }
      default:
        break;
    }
  }
}
