// Während des Ladens: Hinweis „Einen Moment …“, blasse Knöpfe ohne Funktion, kein kaputtes Bild – danach alles bereit.
const { assert } = require('../helpers');

module.exports = {
  async 'Ladezustand sichtbar, dann bereit (Karte springt nicht)'({ browser, base }) {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 560 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    try {
      let release;
      const gate = new Promise((r) => (release = r));
      await page.route('**/js/main.js', async (r) => {
        await gate;
        r.continue();
      });
      await page.goto(base + '?hq', { waitUntil: 'commit' });
      await page.waitForSelector('.title-card');
      await page.waitForTimeout(800); // Einblend-Animation der Karte abwarten
      const card = async () => page.evaluate(() => {
        const r = document.querySelector('.title-card').getBoundingClientRect();
        return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
      });
      const st = await page.evaluate(() => {
        const b = document.querySelector('[data-act="play"]');
        const img = document.getElementById('title-snowman');
        return {
          ready: document.body.classList.contains('ready'),
          boot: getComputedStyle(document.getElementById('boot')).display,
          btn: getComputedStyle(b).pointerEvents,
          img: getComputedStyle(img).visibility,
        };
      });
      assert.deepEqual(st, { ready: false, boot: 'block', btn: 'none', img: 'hidden' });
      const before = await card();
      await page.click('[data-act="play"]', { force: true }); // ein Tipp beim Laden tut nichts (und macht nichts kaputt)
      release();
      await page.waitForFunction(() => document.body.classList.contains('ready'));
      await page.waitForTimeout(900);
      const st2 = await page.evaluate(() => {
        const el = document.getElementById('title-snowman'); const drawn = () => { if (el.tagName !== 'CANVAS') return (el.src || '').startsWith('data:image/'); const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data; for (let i = 3; i < d.length; i += 16) if (d[i]) return true; return false; };
        return {
          screen: document.body.dataset.screen,
          boot: getComputedStyle(document.getElementById('boot')).display,
          btn: getComputedStyle(document.querySelector('[data-act="play"]')).pointerEvents,
          img: drawn(),
        };
      });
      assert.deepEqual(st2, { screen: 'title', boot: 'none', btn: 'auto', img: true });
      const after = await card();
      assert.deepEqual(after, before, `die Titelkarte springt, wenn das Bild kommt: ${before} -> ${after}`);
    } finally {
      await ctx.close();
    }
  },
};
