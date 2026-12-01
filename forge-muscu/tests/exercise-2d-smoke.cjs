const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(process.env.FORGE_SITE || 'public');
const port = 4192;

(async () => {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1:' + port).pathname);
    const file = path.resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    fs.readFile(target, (err, data) => {
      if (err) { res.writeHead(404).end('Not found'); return; }
      const ext = path.extname(target);
      const mime = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : ext === '.webp' ? 'image/webp' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime }); res.end(data);
    });
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const errors = [];
  try {
    for (const viewport of [{ name: 'mobile', width: 390, height: 844 }, { name: 'desktop', width: 1365, height: 900 }]) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, serviceWorkers: 'block' });
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      page.on('pageerror', error => errors.push(viewport.name + ': ' + error.message));
      await page.goto('http://127.0.0.1:' + port + '/#/exercices', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.FM?.exercice2D?.createViewer && window.FM?.EXERCICES?.length);
      await page.evaluate(() => window.FM.app.aller('#/exercices'));
      const coverage = await page.evaluate(() => {
        const exercises = window.FM.EXERCICES || [];
        const missing = [], sources = {}, vectorFallbacks = [];
        for (const ex of exercises) {
          const visual = window.FM.animationExercice(ex, true);
          if (!visual || !visual.classList.contains('forge-exercise-2d') || !visual.dataset.animation) missing.push({ id: ex.id, name: ex.nom });
          const source = visual?.dataset.source || (visual?.classList.contains('forge-exercise-2d-legacy') ? 'legacy-2d' : 'unknown');
          sources[source] = (sources[source] || 0) + 1;
          if (source === 'vector-fallback') vectorFallbacks.push({ id: ex.id, name: ex.nom });
        }
        return { total: exercises.length, covered: exercises.length - missing.length, missing, sources, vectorFallbacks };
      });
      console.log('Couverture 2D ' + viewport.name + ' : ' + JSON.stringify(coverage));
      if (!coverage.total || coverage.covered !== coverage.total) throw new Error('Animations 2D incomplètes : ' + coverage.covered + '/' + coverage.total + ' ; manquants : ' + JSON.stringify(coverage.missing));
      if (await page.locator('.forge-exercise-3d').count()) throw new Error('Un lecteur 3D est encore affiché dans la bibliothèque.');
      const detail = await page.evaluate(() => {
        const ex = window.FM.EXERCICES[0];
        const visual = window.FM.animationExercice(ex, false);
        return {
          hasStage: !!visual?.querySelector('.forge-exercise-2d-stage') || !!visual?.querySelector('svg,img'),
          hasControls: !!visual?.querySelector('.forge-exercise-2d-controls'),
          motion: visual?.dataset.motion
        };
      });
      if (!detail.hasStage || !detail.hasControls || !detail.motion) throw new Error('La fiche ne possède pas une animation 2D pilotable : ' + JSON.stringify(detail));
      await page.evaluate(() => window.FM.app.aller('#/exercices'));
      const first = page.locator('.forge-library-row .forge-exercise-2d').first();
      await first.waitFor();
      const box = await first.boundingBox();
      if (!box || box.width > viewport.width) throw new Error('La vignette 2D déborde sur ' + viewport.name);
      await context.close();
    }
    if (errors.length) throw new Error(errors.join('\n'));
    console.log('2D exercise animations passed on mobile and desktop.');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
