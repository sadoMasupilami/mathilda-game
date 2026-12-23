// Echte Spielschleife: Iglu → Geschafft-Karte (Tasten-Sperre) → nächstes Level … → Finale → Abschlusskarte.
const { assert, openGame, screen, enterUntil } = require('../helpers');

async function listeners(page) {
  const cdp = await page.context().newCDPSession(page);
  const count = {};
  for (const expr of ['window', 'document']) {
    const { result } = await cdp.send('Runtime.evaluate', { expression: expr });
    const { listeners: ls } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
    for (const l of ls) count[`${expr}:${l.type}`] = (count[`${expr}:${l.type}`] || 0) + 1;
  }
  await cdp.detach();
  return count;
}

module.exports = {
  async 'alle Level nacheinander bis zum Finale: Enter-Sperre, Speicherstand, keine Listener-Lecks'({ browser, base }) {
    const t = await openGame(browser, base);
    const { page } = t;
    // Flocke mit allen Teilen direkt vor das Iglu setzen
    const finish = () =>
      page.evaluate(() => {
        const g = window.__flocke;
        for (const pt of g.world.parts) {
          pt.got = true;
          g.player.parts.add(pt.id);
        }
        g.placePlayer(g.world.exit.x - 30);
        g.player.vx = 200;
      });
    try {
      const before = await listeners(page);
      await enterUntil(page, 'game'); // Titel → (Geschichte) → Level 1
      for (let L = 0; L < 5; L++) {
        assert.equal(await screen(page), 'game', `Level ${L + 1} startet nicht`);
        assert.equal(await page.evaluate(() => window.__flocke.world.def.id), L + 1);
        await page.waitForTimeout(300);
        await finish();
        await page.waitForFunction(() => ['complete', 'finale'].includes(document.body.dataset.screen), null, { timeout: 6000 });
        if (L < 4) {
          assert.equal(await screen(page), 'complete', `Level ${L + 1}: keine Geschafft-Karte`);
          await page.keyboard.press('Enter'); // sofort: muss ignoriert werden
          await page.waitForTimeout(100);
          assert.equal(await screen(page), 'complete', 'Enter direkt nach der Karte darf nicht weiterschalten');
          await enterUntil(page, 'game'); // Weiter → Level-Start → Start
        }
      }
      assert.equal(await screen(page), 'finale');
      await page.waitForFunction(() => document.body.dataset.screen === 'final', null, { timeout: 9000 });
      const after = await listeners(page);
      assert.deepEqual(after, before, 'Event-Listener sind mehr geworden');
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('flocke-rollt-los-v1') || '{}'));
      assert.equal(saved.unlocked, 5, 'Fortschritt nicht gespeichert');
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  },
};
