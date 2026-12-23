// Startet das Spiel nicht oder hängt es fest, sieht das Kind „Hoppla! Neu laden“ statt einer toten Seite.
const { assert } = require('../helpers');

async function oopsAfter(browser, base, prepare, after) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 560 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  try {
    if (prepare) await prepare(page);
    await page.goto(base + '?hq', { waitUntil: 'load' });
    await page.waitForTimeout(800);
    if (after) await page.evaluate(after);
    await page.waitForTimeout(1000);
    return await page.evaluate(() => {
      const box = document.getElementById('oops');
      return box.hidden ? false : box.dataset.reason;
    });
  } finally {
    await ctx.close();
  }
}
const patch = (file, fn) => (page) =>
  page.route(`**/js/${file}`, async (r) => {
    const res = await r.fetch();
    r.fulfill({ response: res, body: fn(await res.text()) });
  });

module.exports = {
  async 'kein Hoppla im Normalfall und nicht bei einem einzelnen Fehler'({ browser, base }) {
    assert.equal(await oopsAfter(browser, base), false, 'Hoppla im Normalfall');
    const once = () => {
      const g = window.__flocke;
      const u = g.update.bind(g);
      let k = 0;
      g.update = (dt) => {
        if (k++ < 3) throw new Error('einmal');
        u(dt);
      };
    };
    assert.equal(await oopsAfter(browser, base, null, once), false, 'ein einzelner Fehler darf kein Hoppla zeigen');
  },
  async 'Hoppla bei Syntaxfehler, fehlender Datei, fehlendem Export, festhängender Schleife'({ browser, base }) {
    assert.equal(await oopsAfter(browser, base, patch('game.js', (s) => s + '\nconst kaputt = 1 +;\n')), 'error', 'Syntaxfehler');
    assert.equal(await oopsAfter(browser, base, (p) => p.route('**/js/speech.js', (r) => r.fulfill({ status: 404, body: '' }))), 'error', 'fehlende Datei');
    assert.equal(await oopsAfter(browser, base, patch('util.js', (s) => s.replace('export const clamp', 'const clamp'))), 'error', 'fehlender Export');
    const stuck = () => {
      window.__flocke.update = () => {
        throw new Error('test');
      };
    };
    assert.equal(await oopsAfter(browser, base, null, stuck), 'error', 'Schleife hängt');
  },
  async '„zu alt“, wenn der Browser ?. nicht kann (ohne Neu-laden-Knopf)'({ browser, base }) {
    const old = async (page) => {
      await page.addInitScript(() => {
        const F = window.Function;
        window.Function = function (src) {
          if (/\?\./.test(src)) throw new SyntaxError('Unexpected token .');
          return F.apply(this, arguments);
        };
      });
      // so ein Browser kann auch die Spiel-Module nicht lesen
      await page.route('**/js/main.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'export const x = ;' }));
    };
    assert.equal(await oopsAfter(browser, base, old), 'old');
  },
  async 'Enter im Hoppla-Fenster lädt neu (nicht der Knopf dahinter)'({ browser, base }) {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 560 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    try {
      await page.goto(base + '?hq', { waitUntil: 'load' });
      await page.waitForTimeout(1600);
      await page.evaluate(() => {
        window.__vorher = 1;
        window.__flocke.render = () => {
          throw new Error('test');
        };
      });
      await page.waitForFunction(() => !document.getElementById('oops').hidden);
      const nav = page.waitForNavigation({ timeout: 5000 }).then(() => true, () => false);
      await page.keyboard.press('Enter');
      assert.ok(await nav, 'Enter hat nicht neu geladen');
      await page.waitForFunction(() => document.body.classList.contains('ready'));
      const st = await page.evaluate(() => ({ vorher: window.__vorher || 0, screen: document.body.dataset.screen }));
      assert.deepEqual(st, { vorher: 0, screen: 'title' });
    } finally {
      await ctx.close();
    }
  },
};
