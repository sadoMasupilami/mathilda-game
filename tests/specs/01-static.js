// Prüfungen ohne Browser: Dateilisten und Verweise passen zusammen (typische Fehler nach dem Zusammenführen).
const fs = require('fs');
const path = require('path');
const { assert } = require('../helpers');

const read = (root, f) => fs.readFileSync(path.join(root, f), 'utf8');
const jsFiles = (root) => fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js'));
const swFiles = (root) => {
  const m = /const FILES = \[([\s\S]*?)\];/.exec(read(root, 'sw.js'));
  assert.ok(m, 'FILES-Liste in sw.js nicht gefunden');
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
};

module.exports = {
  'jede JS-Datei steht in sw.js (offline), jede Datei dort gibt es'({ root }) {
    const files = swFiles(root);
    for (const f of jsFiles(root)) assert.ok(files.includes(`js/${f}`), `js/${f} fehlt in sw.js FILES`);
    for (const f of files) {
      if (f === './') continue;
      assert.ok(fs.existsSync(path.join(root, f)), `sw.js FILES nennt ${f}, die Datei gibt es nicht (dann scheitert die Installation)`);
    }
  },
  'jede JS-Datei hat ein modulepreload in index.html'({ root }) {
    const html = read(root, 'index.html');
    const pre = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]);
    for (const f of jsFiles(root)) assert.ok(pre.includes(`js/${f}`), `<link rel="modulepreload" href="js/${f}"> fehlt in index.html`);
    for (const f of pre) assert.ok(fs.existsSync(path.join(root, f)), `modulepreload zeigt auf fehlende Datei ${f}`);
  },
  'Importe zeigen auf vorhandene Exporte'({ root }) {
    const exp = {};
    for (const f of jsFiles(root)) {
      const src = read(root, 'js/' + f);
      const names = [...src.matchAll(/^export (?:const|let|var|(?:async )?function\*?|class) ([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
      for (const m of src.matchAll(/^export \{([^}]+)\}/gm)) {
        names.push(...m[1].split(',').map((s) => s.trim().split(/\s+as\s+/).pop()).filter(Boolean));
      }
      exp[f] = new Set(names);
    }
    for (const f of jsFiles(root)) {
      const src = read(root, 'js/' + f);
      for (const m of src.matchAll(/^import \{([^}]+)\} from '\.\/([\w-]+\.js)';/gm)) {
        assert.ok(exp[m[2]], `${f}: importiert fehlende Datei ${m[2]}`);
        for (const name of m[1].split(',').map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean)) {
          assert.ok(exp[m[2]].has(name), `${f}: ${m[2]} exportiert kein "${name}"`);
        }
      }
      for (const m of src.matchAll(/^import (?:\* as \w+|\w+) from '\.\/([\w-]+\.js)';/gm)) {
        assert.ok(exp[m[1]], `${f}: importiert fehlende Datei ${m[1]}`);
      }
    }
  },
  'IDs aus dem Code gibt es in index.html (oder sie werden im Code erzeugt)'({ root }) {
    const html = read(root, 'index.html');
    const allJs = jsFiles(root).map((f) => read(root, 'js/' + f)).join('\n');
    for (const f of jsFiles(root)) {
      const src = read(root, 'js/' + f);
      const ids = [
        ...src.matchAll(/\$\('#([\w-]+)/g),
        ...src.matchAll(/getElementById\('([\w-]+)'\)/g),
        ...src.matchAll(/querySelector\('#([\w-]+)/g),
      ].map((m) => m[1]);
      for (const id of new Set(ids)) {
        const made = new RegExp(`\\.id = '${id}'|id="${id}"`).test(allJs);
        assert.ok(html.includes(`id="${id}"`) || made, `${f}: #${id} fehlt in index.html`);
      }
    }
  },
  'Start-Wächter in index.html läuft auch in alten Browsern (ES5)'({ root }) {
    const html = read(root, 'index.html');
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    assert.ok(scripts.length, 'kein normales <script> (Start-Wächter) in index.html');
    for (const s of scripts) {
      new Function(s); // Syntax ok?
      const code = s.replace(/\/\/[^\n]*/g, '').replace(/'(?:[^'\\]|\\.)*'/g, "''");
      assert.ok(!/=>|\?\.|\?\?|`|\blet\b|\bconst\b|\bclass\b/.test(code), 'Start-Wächter benutzt neue Syntax (=>, ?., ??, let, const …): alte Browser zeigen dann nicht einmal „zu alt“');
    }
    assert.ok(/id="oops"/.test(html) && /id="oops-reload"/.test(html), 'Hoppla-Fenster fehlt in index.html');
  },
  'kein debugger / console.log im Spiel-Code'({ root }) {
    for (const f of jsFiles(root)) {
      const src = read(root, 'js/' + f);
      assert.ok(!/^\s*debugger\b/m.test(src), `debugger in js/${f}`);
      assert.ok(!/console\.log\(/.test(src), `console.log in js/${f}`);
    }
  },
};
