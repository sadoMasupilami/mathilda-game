// Startet das Spiel wie ein Kind: Titel → (Geschichte) → Level-Start → Level → Pause → weiter; alle Menüs erreichbar.
const { assert, openGame, screen, enterUntil } = require('../helpers');

module.exports = {
  async 'Titel lädt ohne Fehler: Bilder gezeichnet, Ladehinweis weg, kein Hoppla'({ browser, base }) {
    const t = await openGame(browser, base);
    try {
      await t.page.waitForTimeout(500);
      const st = await t.page.evaluate(() => {
        // Titel-Flocke: Bild (img) oder lebendige Leinwand (canvas) – Hauptsache gezeichnet
        const el = document.getElementById('title-snowman'); const drawn = () => { if (el.tagName !== 'CANVAS') return (el.src || '').startsWith('data:image/'); const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data; for (let i = 3; i < d.length; i += 16) if (d[i]) return true; return false; };
        return {
        screen: document.body.dataset.screen,
        img: drawn(),
        // sichtbar und antippbar: in der Mitte der Titel-Flocke liegt wirklich sie (nichts verdeckt sie)
        vis: getComputedStyle(el).visibility,
        hit: (() => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el; })(),
        t: window.__flocke.t,
        boot: getComputedStyle(document.getElementById('boot')).display,
        oops: !document.getElementById('oops').hidden,
        loopErrors: (window.__flockeErrors || []).length,
        };
      });
      assert.equal(st.screen, 'title');
      assert.equal(st.img, true, 'Titel-Flocke nicht gezeichnet');
      assert.equal(st.vis, 'visible', 'Titel-Flocke ist unsichtbar');
      assert.equal(st.hit, true, 'Titel-Flocke lässt sich nicht antippen');
      assert.ok(st.t > 0, 'Spielschleife läuft nicht');
      assert.equal(st.boot, 'none', 'Ladehinweis bleibt stehen');
      assert.equal(st.oops, false, 'Hoppla-Fenster ohne Grund');
      assert.equal(st.loopErrors, 0, 'Fehler in der Spielschleife');
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  },
  async 'mit Enter bis ins Level, Pause mit Esc (Musik pausiert), Ton mit M'({ browser, base }) {
    const t = await openGame(browser, base);
    const { page } = t;
    try {
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => document.body.classList.contains('ready'));
      await enterUntil(page, 'game');
      assert.equal(await page.evaluate(() => window.__flocke.state), 'play');
      await page.keyboard.press('Escape');
      assert.equal(await screen(page), 'pause');
      assert.equal(await page.evaluate(() => window.__flocke.sound.paused), true, 'Musik läuft in der Pause weiter');
      await page.keyboard.press('Escape');
      assert.equal(await screen(page), 'game');
      assert.equal(await page.evaluate(() => window.__flocke.sound.paused), false, 'Musik bleibt nach der Pause stumm');
      const m0 = await page.evaluate(() => document.body.classList.contains('muted'));
      await page.keyboard.press('KeyM');
      assert.equal(await page.evaluate(() => document.body.classList.contains('muted')), !m0, 'M schaltet den Ton nicht um');
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  },
  async 'jeder Menü-Bildschirm ist erreichbar (Karte, Schals, Level-Start, Pause)'({ browser, base }) {
    const t = await openGame(browser, base);
    const { page } = t;
    // Knopf antippen (nach der kurzen Tipp-Sperre) und prüfen, wohin es geht
    const tap = async (sel, want) => {
      await page.waitForTimeout(900);
      await page.click(`.screen.visible ${sel}`);
      await page.waitForTimeout(120);
      assert.equal(await screen(page), want, `nach ${sel}`);
    };
    try {
      await tap('[data-act="map"]', 'map');
      const tiles = await page.locator('#level-list > *').count();
      assert.ok(tiles >= 5, `Levelkarte zeigt nur ${tiles} Level`);
      await tap('[data-act="wardrobe"]', 'wardrobe');
      await tap('[data-act="map"]', 'map');
      await page.waitForTimeout(900);
      await page.locator('#level-list > *').first().click({ force: true }); // „Hier weiter!“ wackelt ständig
      await page.waitForTimeout(120);
      assert.equal(await screen(page), 'intro');
      await tap('[data-act="start"]', 'game');
      await page.waitForTimeout(300);
      await page.click('#btn-pause');
      assert.equal(await screen(page), 'pause');
      await tap('[data-act="map"]', 'map');
      await tap('[data-act="title"]', 'title');
      // Einstellungen (falls es sie gibt): öffnen sich ohne Fehler
      const settings = page.locator('.screen.visible [data-act="settings"]');
      if (await settings.count()) {
        await page.waitForTimeout(900);
        await settings.first().click();
        await page.waitForTimeout(150);
        assert.notEqual(await screen(page), 'title', 'Einstellungen öffnen sich nicht');
      }
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  },
};
