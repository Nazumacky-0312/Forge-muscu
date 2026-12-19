/* Non-régression : mensurations, récupération, silence et hors ligne. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(process.env.FORGE_SITE || 'public');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp' };
(async () => {
  const server = http.createServer((q, r) => {
    let p = new URL(q.url, 'http://x').pathname; if (p === '/') p = '/index.html';
    fs.readFile(path.join(root, p), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise(o => server.listen(4180, '127.0.0.1', o));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1365, height: 900 }]) {
      const ctx = await browser.newContext({ viewport });
      const page = await ctx.newPage(); const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await ctx.route(/^https:\/\//, r => r.abort());
      await page.goto('http://127.0.0.1:4180/');
      assert.equal(await page.evaluate(() => FM.app.etat.reglages.son), false);
      await page.evaluate(() => {
        const e = FM.app.etat;
        for (let i = 0; i < 2; i++) {
          const s = FM.nouvelleSeance(e, e.programme.jours[0]); s.debut -= i * 864e5; s.fin = s.debut + 36e5;
          s.exercices.forEach(x => x.series.forEach(y => { y.fait = true; y.kg = 40; })); e.seances.push(s);
        }
        FM.app.sauver();
      });
      /* 1. Une mensuration ne doit plus effacer l'historique. */
      await page.goto('http://127.0.0.1:4180/#/corps');
      await page.locator('input[name=poids]').fill('75');
      await page.getByRole('button', { name: 'Enregistrer mes mesures' }).click();
      await page.reload();
      assert.deepEqual(await page.evaluate(() => [FM.app.etat.seances.length, FM.app.etat.mesures.length, FM.app.etat.mesures[0].poids]), [2, 1, 75]);
      /* 2. Récupération d'un historique mis de côté par l'ancien bug. */
      await page.evaluate(() => {
        localStorage.setItem('forge-muscu:v2:secours-1', localStorage.getItem('forge-muscu:v2'));
        const e = FM.etatInitial(); FM.app.etat = e; localStorage.setItem('forge-muscu:v2', JSON.stringify(e));
      });
      await page.reload();
      await page.getByRole('button', { name: 'Récupérer', exact: true }).click();
      await page.reload();
      assert.deepEqual(await page.evaluate(() => [FM.app.etat.seances.length, FM.app.etat.mesures.length]), [2, 1]);
      /* 3. Export complet : les favoris suivent. */
      assert.equal(await page.evaluate(() => {
        localStorage.setItem('forge-exercise-favorites-v1', '["dc_barre"]');
        const t = FM.store.exporter(FM.app.etat); localStorage.removeItem('forge-exercise-favorites-v1');
        FM.store.restaurerAnnexes(t); return localStorage.getItem('forge-exercise-favorites-v1');
      }), '["dc_barre"]');
      /* 4. Hors ligne réel après un premier chargement. */
      await page.goto('http://127.0.0.1:4180/');
      await page.evaluate(() => navigator.serviceWorker.ready);
      await ctx.setOffline(true);
      await page.reload();
      assert.equal(await page.evaluate(() => FM.app.etat.seances.length), 2);
      assert.deepEqual(errors, []);
      console.log('Données et hors ligne ' + viewport.width + ' px : OK');
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
