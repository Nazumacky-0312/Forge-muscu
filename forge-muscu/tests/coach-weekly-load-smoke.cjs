const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(process.env.FORGE_SITE || 'public');
const port = 4194;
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
    for (const viewport of [{ name: 'mobile', width: 390, height: 844 }, { name: 'desktop', width: 1365, height: 900 }]) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
      page.setDefaultTimeout(20000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('http://127.0.0.1:' + port + '/#/coach', { waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: 'Volume musculaire sur 7 jours' }).waitFor();
      const empty = await page.locator('.forge-coach-weekly-empty').textContent();
      if (!empty.includes('Aucune série')) throw new Error('L’état vide du volume hebdomadaire est incorrect.');
      await page.evaluate(() => {
        const app = window.FM.app;
        const exercise = Object.values(window.FM.EX).find(ex => ex.muscles?.includes('pectoraux') && ex.secondaires?.includes('triceps'));
        if (!exercise) throw new Error('Exercice test pectoraux/triceps introuvable.');
        const now = Date.now();
        app.etat.seances.push(
          { id:'weekly-current', debut:String(now-86400000), exercices:[{exId:exercise.id,series:[
            {fait:true,type:'travail',kg:60,reps:8},
            {fait:true,type:'travail',kg:60,reps:8},
            {fait:true,type:'echauffement',kg:30,reps:10}
          ]}]},
          { id:'weekly-previous', debut:now-9*86400000, exercices:[{exId:exercise.id,series:[
            {fait:true,type:'travail',kg:55,reps:8},
            {fait:true,type:'travail',kg:55,reps:8}
          ]}]}
        );
        app.sauver();app.rendre();
      });
      const chest = page.locator('.forge-coach-weekly-row').filter({hasText:'Pectoraux'});
      const triceps = page.locator('.forge-coach-weekly-row').filter({hasText:'Triceps'});
      await chest.waitFor();await triceps.waitFor();
      const chestText = await chest.textContent(), tricepsText = await triceps.textContent();
      const insight = page.locator('.forge-coach-insight-card').first();
      await insight.waitFor();
      const insightText = await insight.textContent();
      if (!insightText.includes('60 kg × 8 reps')) throw new Error('Le Coach doit inclure une séance dont la date est un timestamp numérique sous forme de chaîne : ' + insightText);
      if (!chestText.includes('2 série(s) eq.') || !chestText.includes('2 directe(s)') ||
          !tricepsText.includes('1 série(s) eq.') || !tricepsText.includes('2 indirecte(s)') ||
          !chestText.includes('0 %')) {
        throw new Error('Le volume musculaire ou la comparaison des périodes est incorrect : '+JSON.stringify({chestText,tricepsText}));
      }
      const note = await page.locator('.forge-coach-weekly-note').textContent();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (!note.includes('0,5') || overflow || errors.length) throw new Error('La note, le responsive ou le chargement Coach est incorrect : '+JSON.stringify({note,overflow,errors}));
      console.log('Coach volume musculaire : '+viewport.name+' validé.');
      await page.close();
    }
  } finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
})().catch(error=>{console.error(error);process.exitCode=1;});
