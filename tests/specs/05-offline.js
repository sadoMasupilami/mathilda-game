// Service Worker: nach einem Besuch offline spielbar; ein Update kommt beim Neuladen ganz an (nie neue Seite mit alten Skripten).
const fs = require('fs');
const path = require('path');
const { assert, openGame } = require('../helpers');

const ver = (page) =>
  page.evaluate(async () => ({
    html: (document.querySelector('meta[name="test-ver"]') || {}).content || 'alt',
    js: (await import('./js/util.js')).TEST_VER || 'alt',
    ready: document.body.classList.contains('ready'),
    oops: !document.getElementById('oops').hidden,
  }));

module.exports = {
  async 'offline neu laden: Titel kommt, keine Fehler'({ browser, base }) {
    const t = await openGame(browser, base, { sw: true });
    const { page, ctx } = t;
    try {
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload({ waitUntil: 'load' });
      assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'Service Worker steuert die Seite nicht');
      await ctx.setOffline(true);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__flocke && window.__flocke.t > 0 && document.body.classList.contains('ready'), null, { timeout: 8000 });
      assert.equal(await page.evaluate(() => document.body.dataset.screen), 'title');
      assert.deepEqual(t.errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)), []);
    } finally {
      await t.close();
    }
  },
  async 'Update wie auf GitHub Pages (max-age=600): Neu laden bringt neue Seite UND neue Skripte, danach auch offline'({ browser, base, root, server }) {
    server.set({ cacheControl: 'max-age=600' });
    const t = await openGame(browser, base, { sw: true, query: '' });
    const { page, ctx } = t;
    try {
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload({ waitUntil: 'load' });
      assert.deepEqual(await ver(page), { html: 'alt', js: 'alt', ready: true, oops: false });
      await page.waitForTimeout(5500); // der Offline-Satz vom ersten Besuch ist jetzt „alt genug“ zum Auffrischen
      // „Neue Version“ veröffentlichen
      const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<title>', '<meta name="test-ver" content="neu">\n  <title>');
      const util = fs.readFileSync(path.join(root, 'js/util.js'), 'utf8') + "\nexport const TEST_VER = 'neu';\n";
      server.set({ cacheControl: 'max-age=600', files: { '/index.html': html, '/js/util.js': util } });
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => document.body.classList.contains('ready'));
      assert.deepEqual(await ver(page), { html: 'neu', js: 'neu', ready: true, oops: false }, 'Neu laden im Tab mischt Versionen');
      await page.waitForTimeout(6000); // im Hintergrund kommt der neue Satz in den Offline-Speicher
      await ctx.setOffline(true);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 8000 });
      assert.deepEqual(await ver(page), { html: 'neu', js: 'neu', ready: true, oops: false }, 'offline startet nicht die neue Version');
      assert.deepEqual(t.errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)), []);
    } finally {
      await t.close();
    }
  },
};
