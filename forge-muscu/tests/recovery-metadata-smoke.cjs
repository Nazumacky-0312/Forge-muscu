const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(process.env.FORGE_SITE || 'public');
const port = 4178;

(async () => {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1:' + port).pathname);
    const file = path.resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    fs.readFile(target, (err, data) => {
      if (err) { res.writeHead(404).end('Not found'); return; }
      const ext = path.extname(target);
      const mime = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime }); res.end(data);
    });
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1365, height: 900 }]) {
      const page = await browser.newPage({ viewport });
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('http://127.0.0.1:' + port + '/#/recuperation', { waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: 'Récupération musculaire' }).waitFor();
      await page.evaluate(() => {
        const app = window.FM.app;
        const exercise = window.FM.EXERCICES.find(ex => ex.muscles.includes('pectoraux') && ex.secondaires.includes('triceps'));
        if (!exercise) throw new Error('Exercice test avec muscles principaux et secondaires introuvable.');
        const now = Date.now();
        const series = [{ kg: 60, reps: 8, fait: true, type: 'travail' }];
        app.etat.seances.push(
          { id: 'recovery-metadata-ms-qa', nom: 'Test récupération millisecondes', debut: now, fin: now, exercices: [{ exId: exercise.id, series }] },
          { id: 'recovery-metadata-sec-qa', nom: 'Test récupération secondes', debut: Math.floor(now / 1000), fin: Math.floor(now / 1000), exercices: [{ exId: exercise.id, series }] }
        );
        app.sauver();
        app.rendre();
      });
      const chest = page.locator('.forge-recovery-muscle').filter({ hasText: 'Pectoraux' });
      const triceps = page.locator('.forge-recovery-muscle').filter({ hasText: 'Triceps' });
      await chest.waitFor();
      await triceps.waitFor();
      const chestBreakdown = await chest.locator('.forge-recovery-breakdown').textContent();
      const tricepsBreakdown = await triceps.locator('.forge-recovery-breakdown').textContent();
      const tricepsVolume = await triceps.locator('.forge-recovery-details').textContent();
      const note = await page.locator('.forge-recovery-note').textContent();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (!chestBreakdown.includes('2 directe(s)') || !tricepsBreakdown.includes('2 indirecte(s)') ||
          !tricepsVolume.includes('1') || !note.includes('1') || overflow || errors.length) {
        throw new Error('Le calcul par muscles principaux/secondaires ou le responsive est incorrect : ' +
          JSON.stringify({ viewport, chestBreakdown, tricepsBreakdown, tricepsVolume, note, overflow, errors }));
      }
      await page.close();
    }
    console.log('Récupération musculaire : métadonnées principales/secondaires et responsive validés sur mobile et desktop.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
