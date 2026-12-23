// Gemeinsame Helfer für die Specs.
const assert = require('assert');

/** Seite öffnen und alle Fehler sammeln. ?hq = keine automatische Grafik-Abstufung (gleiche Bilder bei jedem Lauf). */
async function openGame(browser, base, opts = {}) {
  const ctx = await browser.newContext({
    viewport: opts.viewport || { width: 1100, height: 620 },
    deviceScaleFactor: 1,
    serviceWorkers: opts.sw ? 'allow' : 'block',
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push('console.error: ' + m.text()));
  if (opts.prepare) await opts.prepare(page);
  await page.goto(base + (opts.query ?? '?hq'), { waitUntil: 'load' });
  // bereit – oder schnell aufgeben, wenn das Spiel gar nicht startet (Hoppla-Fenster)
  await page.waitForFunction(() => document.body.classList.contains('ready') || !document.getElementById('oops').hidden, null, { timeout: 15000 });
  if (!(await page.evaluate(() => !!window.__flocke && document.body.classList.contains('ready')))) {
    await ctx.close();
    throw new Error(`Spiel startet nicht: ${errors.join(' | ') || 'Hoppla-Fenster'}`);
  }
  return { ctx, page, errors, close: () => ctx.close() };
}

/** Aktueller Bildschirm (data-screen am body: title, story, map, intro, game, pause, complete, finale, final …). */
const screen = (page) => page.evaluate(() => document.body.dataset.screen);

/** Immer wieder Enter drücken, bis der gewünschte Bildschirm erreicht ist (wie ein ungeduldiges Kind;
 *  die Tasten-Sperre nach jedem Bildschirmwechsel verhindert, dass dabei ein Bildschirm übersprungen wird). */
async function enterUntil(page, want, maxMs = 12000) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    if ((await screen(page)) === want) return;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  assert.equal(await screen(page), want, `mit Enter nicht bis „${want}“ gekommen`);
}

/** Im Browser: Spiel ohne echte Tasten steuern und Zeit simulieren (window.__sim). */
const SIM = `
  window.__sim = (() => {
    const g = window.__flocke;
    const fake = { left: false, right: false, jumpHeld: false, q: false, takeJump() { const j = this.q; this.q = false; return j; }, clear() {} };
    let done = null;
    return {
      g, fake,
      get done() { return done; },
      setup(L, x) {
        g.startLevel(L); g.input = fake; done = null; g.ui = { levelComplete(s) { done = s; } };
        if (x != null) g.placePlayer(x);
        Object.assign(fake, { left: false, right: false, jumpHeld: false, q: false });
        return g.player;
      },
      run(sec, fn, dt = 1 / 60) { let t = 0; while (t < sec) { if (fn && fn(t) === false) break; g.update(dt); t += dt; } return t; },
    };
  })();`;

module.exports = { assert, openGame, screen, enterUntil, SIM };
