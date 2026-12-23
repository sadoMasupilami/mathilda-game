// Testlauf für „Flocke rollt los!“: startet einen kleinen Webserver für den Spiel-Ordner,
// öffnet Chromium (Playwright) und führt alle Dateien in specs/ der Reihe nach aus.
// Aufruf:  cd tests && npm install && npx playwright install chromium && npm test
//          npm test -- smoke        (nur Specs, deren Dateiname „smoke“ enthält)
//          GAME_ROOT=/pfad npm test (anderen Spiel-Ordner testen)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(process.env.GAME_ROOT || path.join(__dirname, '..'));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

/**
 * Kleiner Server. Specs können ihn umstellen (server.set):
 *  - cacheControl: z. B. 'max-age=600' wie GitHub Pages (Standard: no-cache)
 *  - files: { '/js/util.js': 'neuer Inhalt' } – „neue Version“ ausliefern, ohne Dateien zu ändern
 */
function serve() {
  const opts = { cacheControl: 'no-cache', files: {} };
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    let body = opts.files[p];
    if (body === undefined) {
      if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
        res.writeHead(404);
        return res.end('not found');
      }
      body = fs.readFileSync(f);
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': opts.cacheControl });
    res.end(body);
  });
  srv.set = (o) => Object.assign(opts, { cacheControl: 'no-cache', files: {} }, o);
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv)));
}

(async () => {
  const filter = process.argv[2] || '';
  const files = fs
    .readdirSync(path.join(__dirname, 'specs'))
    .filter((f) => f.endsWith('.js') && f.includes(filter))
    .sort();
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  let failed = 0;
  let passed = 0;
  const t0 = Date.now();
  for (const file of files) {
    const tests = require(path.join(__dirname, 'specs', file));
    for (const [name, fn] of Object.entries(tests)) {
      const t = Date.now();
      server.set({});
      try {
        await fn({ browser, base, root: ROOT, server });
        passed++;
        console.log(`  ok   ${file} › ${name} (${Date.now() - t} ms)`);
      } catch (err) {
        failed++;
        const msg = String(err && err.stack ? err.stack : err).split('\n').slice(0, 6).join('\n       ');
        console.log(`  FAIL ${file} › ${name}\n       ${msg}`);
      }
    }
  }
  await browser.close();
  server.close();
  console.log(`\n${passed} ok, ${failed} fehlgeschlagen (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  process.exit(failed ? 1 : 0);
})();
