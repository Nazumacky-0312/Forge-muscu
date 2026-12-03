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
      await page.waitForTimeout(500);
      const debug = await page.evaluate(() => ({
        profileType: typeof window.FM?.vues?.profil,
        profileState: window.FM?.app?.etat?.profil,
        title: document.querySelector('#vue')?.innerText?.slice(0, 2500),
        selects: [...document.querySelectorAll('#vue select')].map(select => ({
          id: select.id, name: select.name, label: [...(select.labels || [])].map(label => label.textContent),
          context: select.parentElement?.parentElement?.innerText?.slice(0, 400),
          options: [...select.options].map(option => ({ value: option.value, label: option.textContent.trim() }))
        })),
        durationNodes: [...document.querySelectorAll('#vue button, #vue label, #vue input, #vue [role]')].filter(node => /30 min|45 min|60 min/.test(node.textContent || node.getAttribute('aria-label') || node.value || '')).slice(0, 15).map(node => ({tag:node.tagName,type:node.type,value:node.value,text:node.textContent?.trim(),outer:node.outerHTML.slice(0,900),parent:node.parentElement?.outerHTML.slice(0,1600)})),
        extended: document.querySelectorAll('select[data-forge-duration-extended="true"]').length
      }));
      const duration = page.locator('select[data-forge-duration-extended="true"]').first();
      if (!(await duration.count())) throw new Error('Aucun sélecteur de durée étendu. Diagnostic : ' + JSON.stringify(debug));
      await duration.waitFor();
      const options = await duration.locator('option').evaluateAll(nodes => nodes.map(option => ({ value: option.value, label: option.textContent.trim() })));
      const twoHours = options.find(option => /2 h(?:\\s*\\(120 min\\))?/.test(option.label) || option.label.includes('120 min'));
      const threeHours = options.find(option => option.label.includes('3 h') && option.label.includes('180 min'));
      if (!twoHours || !threeHours) throw new Error('Les choix 2 h et 3 h doivent être disponibles : ' + JSON.stringify(options));
      await duration.selectOption(twoHours.value);
      const selected = await duration.inputValue();
      if (selected !== twoHours.value) throw new Error('La durée de 2 h ne peut pas être sélectionnée.');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (overflow || errors.length) throw new Error('Profil mobile/desktop ou JavaScript invalide : ' + JSON.stringify({ overflow, errors }));
      console.log('Durée des séances Profil ' + viewport.name + ' : 2 h à 3 h disponibles, sélection OK');
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
