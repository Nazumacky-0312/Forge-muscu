/* Sauvegarde complète (séances + photos) sans serveur : création, contenu du fichier, restauration sur un appareil vide. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(process.env.FORGE_SITE || 'public');
const port = 4181;
const V1 = fs.readFileSync(path.join(__dirname, 'fixtures', 'sauvegarde-v1.json'), 'utf8');
const image = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#c5f36b"/></svg>');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

(async () => {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1:' + port).pathname);
    const file = path.resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    fs.readFile(target, (err, data) => {
      if (err) { res.writeHead(404).end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream' }); res.end(data);
    });
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const errors = [];
  const supabaseCalls = [];
  try {
    for (const viewport of [{ name: 'mobile', width: 390, height: 844 }, { name: 'desktop', width: 1365, height: 900 }]) {
      /* Appareil A : des séances (fixture) + une photo. */
      const ctxA = await browser.newContext({ viewport, acceptDownloads: true });
      ctxA.on('request', r => { if (/supabase/i.test(r.url())) supabaseCalls.push(r.url()); });
      await ctxA.addInitScript(v1 => { if (!localStorage.getItem('forge-muscu:v1') && !localStorage.getItem('forge-muscu:v2')) localStorage.setItem('forge-muscu:v1', v1); }, V1);
      const a = await ctxA.newPage();
      a.setDefaultTimeout(15000);
      a.on('pageerror', e => errors.push(viewport.name + ' A: ' + e.message));
      await a.goto('http://127.0.0.1:' + port + '/#/suivi/progres', { waitUntil: 'domcontentloaded' });
      await a.locator('.forge-progress-photos').waitFor();
      await a.locator('.forge-progress-photo-file input[type="file"]').setInputFiles({ name: 'p.svg', mimeType: 'image/svg+xml', buffer: image });
      await a.locator('.forge-progress-photo-form').evaluate(f => f.requestSubmit());
      await a.locator('.forge-progress-photo').waitFor();
      const seancesA = await a.evaluate(() => window.FM.app.etat.seances.length);
      if (!seancesA) throw new Error('La fixture n’a pas chargé de séances.');
      await a.evaluate(() => { navigator.canShare = () => false; window.FM.app.aller('#/profil'); });
      await a.locator('.forge-backup-card').waitFor();
      await a.getByRole('button', { name: 'Créer ma sauvegarde complète' }).click();
      await a.locator('dialog.modale').waitFor();
      const [download] = await Promise.all([a.waitForEvent('download'), a.getByRole('button', { name: 'Télécharger le fichier' }).click()]);
      const fichier = path.join(require('node:os').tmpdir(), 'forge-complet-' + viewport.name + '.json');
      await download.saveAs(fichier);
      const contenu = JSON.parse(fs.readFileSync(fichier, 'utf8'));
      if (!/^forge-muscu-complet-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename())) throw new Error('Nom de fichier inattendu : ' + download.suggestedFilename());
      if (contenu.seances.length !== seancesA || contenu.sauvegardeComplete.photos.length !== 1 || !contenu.sauvegardeComplete.photos[0].donnees) throw new Error('Contenu de la sauvegarde incomplet.');
      await a.locator('.forge-backup-status').filter({ hasText: 'Dernière sauvegarde complète' }).waitFor();
      await ctxA.close();

      /* Appareil B : vide, restauration du fichier. */
      const ctxB = await browser.newContext({ viewport });
      ctxB.on('request', r => { if (/supabase/i.test(r.url())) supabaseCalls.push(r.url()); });
      const b = await ctxB.newPage();
      b.setDefaultTimeout(15000);
      b.on('pageerror', e => errors.push(viewport.name + ' B: ' + e.message));
      await b.goto('http://127.0.0.1:' + port + '/#/profil', { waitUntil: 'domcontentloaded' });
      await b.locator('.forge-backup-card').waitFor();
      const avant = await b.evaluate(() => window.FM.app.etat.seances.length);
      await b.locator('.forge-backup-card input[type="file"]').setInputFiles(fichier);
      await b.locator('dialog.modale').filter({ hasText: 'Restaurer cette sauvegarde' }).waitFor();
      await b.getByRole('button', { name: 'Restaurer', exact: true }).click();
      await b.waitForFunction(n => window.FM.app.etat.seances.length === n, seancesA);
      const copie = await b.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('forge-muscu:v2:copie-avant-restauration-')));
      if (!copie) throw new Error('Aucune copie de sécurité avant restauration.');
      await b.reload({ waitUntil: 'domcontentloaded' });
      await b.waitForFunction(() => window.FM && window.FM.app && window.FM.app.etat);
      const stockees = await b.evaluate(async () => (await window.FM.photosProgression.lister()).length);
      if (stockees !== 1) throw new Error('Photo non restaurée dans IndexedDB : ' + stockees);
      await b.evaluate(() => window.FM.app.aller('#/suivi/progres'));
      await b.locator('.forge-progress-photo img').first().waitFor();
      const ok = await b.evaluate(() => ({ seances: window.FM.app.etat.seances.length, photos: document.querySelectorAll('.forge-progress-photo').length, src: document.querySelector('.forge-progress-photo img').src }));
      if (ok.seances !== seancesA || ok.photos !== 1 || !ok.src.startsWith('blob:')) throw new Error('Restauration incomplète : ' + JSON.stringify(ok) + ' (avant : ' + avant + ')');
      await b.screenshot({ path: path.join(require('node:os').tmpdir(), 'forge-sauvegarde-' + viewport.name + '.png'), fullPage: true });
      await ctxB.close();
    }
    if (errors.length) throw new Error('Erreurs JavaScript : ' + errors.join(' | '));
    if (supabaseCalls.length) throw new Error('Appels Supabase inattendus : ' + supabaseCalls.join(', '));
    console.log('Sauvegarde complète : création, contenu (séances + photo), restauration sur appareil vide et copie de sécurité OK (mobile + desktop), aucun appel Supabase.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
