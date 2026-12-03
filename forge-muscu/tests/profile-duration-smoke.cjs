const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(process.env.FORGE_SITE || 'public');
const port = 4206;

(async () => {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${port}`).pathname);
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
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`http://127.0.0.1:${port}/#/profil`, { waitUntil: 'domcontentloaded' });
      const group = page.locator('#vue [role="group"][aria-label="Durée"]');
      await group.waitFor();
      const twoHours = group.getByRole('button', { name: /2 h \(120 min\)/ });
      const threeHours = group.getByRole('button', { name: /3 h \(180 min\)/ });
      await twoHours.waitFor();
      await threeHours.waitFor();
      await twoHours.click();
      if (await twoHours.getAttribute('aria-pressed') !== 'true') throw new Error('Le bouton 2 h ne devient pas sélectionné.');
      await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
      await page.waitForFunction(() => window.FM?.app?.etat?.profil?.duree === 120);
      const beforeReload = await page.evaluate(() => ({
        profile: window.FM.app.etat.profil,
        key: window.FM.store.CLE,
        stored: localStorage.getItem(window.FM.store.CLE)
      }));
      console.log('Profil avant rechargement : ' + JSON.stringify(beforeReload));
      await page.reload({ waitUntil: 'domcontentloaded' });
      const afterReload = await page.evaluate(() => ({
        profile: window.FM?.app?.etat?.profil,
        key: window.FM?.store?.CLE,
        stored: window.FM?.store?.CLE ? localStorage.getItem(window.FM.store.CLE) : null
      }));
      if (afterReload.profile?.duree !== 120) throw new Error('La durée de 2 h n’est pas restaurée après rechargement : ' + JSON.stringify({ beforeReload, afterReload }));
      const savedTwoHours = page.locator('#vue [role="group"][aria-label="Durée"] button').filter({ hasText: '2 h (120 min)' });
      await savedTwoHours.waitFor();
      if (await savedTwoHours.getAttribute('aria-pressed') !== 'true') throw new Error('La durée de 2 h ne reste pas enregistrée après rechargement.');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (overflow || errors.length) throw new Error('Profil mobile/desktop ou JavaScript invalide : ' + JSON.stringify({ overflow, errors }));
      console.log('Durée des séances Profil ' + viewport.name + ' : 30 min à 3 h, 2 h sauvegardées');
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
