// Simulierte Zeit (keine echten Tasten): alle Level schaffbar, alle Teile und Goldflocken erreichbar.
const { assert, openGame, SIM } = require('../helpers');

module.exports = {
  async 'alle Level sind schaffbar (einfacher Bot: rollt nach rechts, springt über Lücken, Feuer, Krähen)'({ browser, base }) {
    const t = await openGame(browser, base);
    try {
      await t.page.evaluate(SIM);
      const res = await t.page.evaluate(() => {
        const S = window.__sim;
        const out = [];
        for (let L = 0; L < 5; L++) {
          const p = S.setup(L);
          const w = S.g.world;
          for (const pt of w.parts) pt.got = true; // Teile prüft der nächste Test
          let hold = 0;
          let deaths = 0;
          let last = 'play';
          S.run(240, () => {
            if (S.done) return false;
            const f = S.fake;
            f.right = true;
            f.left = false;
            if (p.state === 'play' && S.g.state === 'play') {
              const look = (d) => w.ground.heightAt(p.x + d);
              let jump = false;
              if ((look(50) === null || look(80) === null) && p.onGround && p.support === 'ground') {
                let d = 50;
                while (d < 900 && look(d) === null) d += 5;
                if (d < 220) jump = true;
                else if (w.platforms.some((pl) => pl.x <= p.x + 170 && pl.x + pl.w >= p.x + 60 && pl.y > p.y - 60)) jump = true;
                else {
                  f.right = false;
                  if (look(30) === null) f.left = true;
                }
              }
              if (p.onGround && p.support && p.support !== 'ground' && p.x > p.support.x + p.support.w - 35) {
                let gx = null;
                for (let d = 0; d < 400; d += 5) if (w.ground.heightAt(p.x + d) !== null) { gx = d; break; }
                const next = w.platforms.some((q) => q !== p.support && q.x > p.support.x && q.x - p.x < 175 && q.x + q.w > p.x + 40);
                if ((gx !== null && gx < 170) || next) jump = true;
                else f.right = false;
              }
              for (const fi of w.fires) if (fi.x - p.x > 40 && fi.x - p.x < 105 && p.onGround) jump = true;
              for (const c of w.crows) if (c.state === 'walk' && c.x - p.x > 30 && c.x - p.x < 100 && Math.abs(c.y - (p.y + 24)) < 40 && p.onGround) jump = true;
              if (jump && p.onGround) { f.q = true; hold = 0.5; }
            }
            hold -= 1 / 120;
            f.jumpHeld = hold > 0;
            if (p.state !== 'play' && p.state !== 'exit' && last === 'play') deaths++;
            last = p.state;
          });
          out.push({ level: L + 1, done: !!S.done, deaths, x: Math.round(p.x), len: w.def.length });
        }
        return out;
      });
      for (const r of res) {
        assert.ok(r.done, `Level ${r.level} nicht geschafft (Bot steckt bei x=${r.x} von ${r.len})`);
        assert.ok(r.deaths <= 2, `Level ${r.level}: ${r.deaths}× gestorben`);
      }
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  },
  async 'alle 11 Teile und 5 Goldflocken sind erreichbar (Routen relativ zum Ziel)'({ browser, base }) {
    const t = await openGame(browser, base);
    try {
      await t.page.evaluate(SIM);
      const res = await t.page.evaluate(() => {
        const S = window.__sim;
        // Route: Level, Ziel (Teil-ID oder 'gold'), Startabstand zum Ziel, Schritte.
        // Ein Schritt: { left/right, jump, hold, until(p, T, s) } – T = x des Ziels, s = Zeit im Schritt.
        // Ändert ein Level-Umbau den Weg zu einem Ziel, hier die Route anpassen.
        const R = (until, o = {}) => ({ right: true, ...o, until });
        const jumpAt = (dx, hold = 0.6) => [R((p, T) => p.x >= T + dx && p.onGround), R((p, T, s) => s > 0.05, { jump: true, hold })];
        const rollTo = R(() => false);
        const onPlatform = (p) => p.onGround && p.support && p.support !== 'ground';
        const routes = [
          [0, 'bauch', -600, [rollTo]],
          [0, 'kopf', -715, [...jumpAt(-655), ...jumpAt(-475), ...jumpAt(-235), rollTo]],
          [1, 'augen', -130, [...jumpAt(-40), rollTo]],
          [1, 'nase', -250, [R((p, T) => p.x > T - 130), R((p) => onPlatform(p), { right: false }), rollTo]],
          [1, 'mund', -130, [...jumpAt(-115), rollTo]],
          [2, 'knoepfe', -150, [...jumpAt(-25), rollTo]],
          [2, 'schal', -440, [...jumpAt(-345), ...jumpAt(-150), rollTo]],
          [3, 'armL', -455, [...jumpAt(-350), ...jumpAt(-165), rollTo]],
          [3, 'armR', -160, [...jumpAt(-95), rollTo]],
          [4, 'hut', -250, [R((p, T) => p.x > T - 130), R((p) => onPlatform(p), { right: false }), rollTo]],
          [4, 'besen', -180, [...jumpAt(-115), rollTo]],
          // Goldflocken
          [0, 'gold', null, [R((p, T) => p.x < T + 40, { right: false, left: true }), R((p, T, s) => s > 1.2, { right: false, jump: true })]],
          [1, 'gold', -75, [R((p, T) => p.x > T + 45), R((p) => onPlatform(p), { right: false }), R((p, T) => p.x < T + 15, { right: false, left: true }), R((p) => p.vx > -10), R((p, T, s) => s > 1.2, { right: false, jump: true })]],
          [2, 'gold', -570, [R((p, T) => p.x > T - 350), R((p) => !p.onGround, { jump: true }), R((p, T) => p.onGround || p.x > T - 40), R((p) => p.onGround, { right: false }), R((p, T) => p.x > T - 15), R((p) => p.vx < 10, { right: false, left: true }), R((p, T, s) => s > 0.05, { right: false }), R((p, T, s) => s > 1.2, { right: false, jump: true, hold: 0.7 })]],
          [3, 'gold', -270, [R((p, T) => p.x > T - 130), R((p, T) => p.x > T - 40, { jump: true }), R((p) => p.onGround || p.vx < 0, { right: false, left: true }), R((p) => p.onGround, { right: false }), R((p, T) => p.vx < 10 || p.x < T + 5, { right: false, left: true }), R((p) => p.vx > -10), R((p, T, s) => s > 0.05, { right: false }), R((p, T, s) => s > 1.2, { right: false, jump: true })]],
          [4, 'gold', -70, [R((p, T) => p.x > T + 50), R((p) => onPlatform(p), { right: false }), R((p, T) => p.x < T + 20, { right: false, left: true }), R((p, T, s) => s > 1.2, { right: false, left: true, jump: true })]],
        ];
        return routes.map(([L, id, dx, steps]) => {
          const find = () => (id === 'gold' ? S.g.world.gold : S.g.world.parts.find((q) => q.id === id));
          S.setup(L);
          if (!find()) return { L: L + 1, id, ok: false, why: 'Ziel fehlt im Level' };
          const T = find().x;
          const p = S.setup(L, dx == null ? null : T + dx);
          const target = find();
          p.inv = 0;
          const dt = 1 / 120;
          let i = 0;
          let st = 0;
          let hold = 0;
          let why = '';
          S.run(12, () => {
            if (target.got) return false;
            if (p.state !== 'play') { why = `gestorben (${p.state}) bei x=${Math.round(p.x)}`; return false; }
            const step = steps[i];
            if (!step) { why = 'Route zu Ende'; return false; }
            if (st === 0 && step.jump && p.onGround) { S.fake.q = true; hold = step.hold || 0.6; }
            S.fake.left = !!step.left;
            S.fake.right = !!step.right;
            // Krähen auf dem Weg überspringen
            for (const c of S.g.world.crows) if (step.right && c.state === 'walk' && c.x - p.x > 30 && c.x - p.x < 100 && Math.abs(c.y - (p.y + 24)) < 60 && p.onGround) { S.fake.q = true; hold = 0.6; }
            hold -= dt;
            S.fake.jumpHeld = hold > 0;
            st += dt;
            if (step.until(p, T, st)) { i++; st = 0; }
          }, dt);
          return { L: L + 1, id, ok: target.got, why: why || `bei x=${Math.round(p.x)}, y=${Math.round(p.y)}` };
        });
      });
      const bad = res.filter((r) => !r.ok).map((r) => `L${r.L} ${r.id}: ${r.why}`);
      assert.ok(!bad.length, `nicht erreicht: ${bad.join('; ')}`);
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  },
  async 'Level-Daten: 5 Level, je eine Goldflocke, 11 verschiedene Teile mit Namen und Spruch'({ browser, base }) {
    const t = await openGame(browser, base);
    try {
      const r = await t.page.evaluate(async () => {
        const { LEVELS, PART_NAMES, PART_QUOTES } = await import('./js/levels.js');
        const ids = LEVELS.flatMap((l) => l.parts.map((p) => p.id));
        return { n: LEVELS.length, gold: LEVELS.every((l) => l.gold), ids, names: ids.filter((id) => !(PART_NAMES[id] && PART_QUOTES[id])) };
      });
      assert.equal(r.n, 5);
      assert.ok(r.gold, 'ein Level ohne Goldflocke');
      assert.equal(new Set(r.ids).size, 11, `Teile: ${r.ids.join(', ')}`);
      assert.deepEqual(r.names, [], 'Teil ohne Namen oder Spruch');
    } finally {
      await t.close();
    }
  },
};
