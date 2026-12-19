const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(process.env.FORGE_SITE || 'public');
const port = 4174;
const avatarSource = fs.readFileSync(path.join(root, 'js/body-forge-avatar-3d.js'), 'utf8');
if (!avatarSource.includes('function scheduleAnimation()') || !avatarSource.includes('document.visibilityState') || !avatarSource.includes("container.dataset.avatarRendering='false'") || !avatarSource.includes("container.dataset.avatarRendering='true'")) {
  throw new Error('Body Forge doit suspendre son rendu hors écran et en arrière-plan, puis le reprendre au retour.');
}

/* Le moteur 3D et les modèles sont fournis avec l'appli : plus de dépendance au CDN. */
for (const f of ['vendor/three-0.160.0/three.module.min.js', 'vendor/three-0.160.0/GLTFLoader.js', 'vendor/three-0.160.0/BufferGeometryUtils.js', 'vendor/three-0.160.0/meshopt_decoder.module.js', 'models/open-anatomy/anatomy-male.glb', 'models/open-anatomy/anatomy-female.glb']) {
  if (!fs.existsSync(path.join(root, f))) throw new Error('Fichier 3D local manquant : ' + f);
}
if (!avatarSource.includes("'local','esm','jsdelivr'") || !avatarSource.includes('LOCAL_MODELS+file')) throw new Error('Body Forge doit charger le moteur et le modèle locaux en premier.');

(async () => {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1:' + port).pathname);
    const file = path.resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    fs.readFile(target, (err, data) => {
      if (err) { res.writeHead(404).end('Not found'); return; }
      const ext = path.extname(target);
      const mime = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : ext === '.json' ? 'application/json' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime }); res.end(data);
    });
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.addInitScript(() => localStorage.setItem('forge-body-rank-settings-v1', JSON.stringify({ weight: 70, sex: 'm' })));
    await page.goto('http://127.0.0.1:' + port + '/#/classement/body', { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Body Forge' }).waitFor();
    await page.locator('.forge-bodygraph-figure').nth(1).waitFor({ state: 'attached' });
    await page.evaluate(() => {
      const app = window.FM.app;
      const entry = Object.entries(window.FM.EX).find(([, ex]) => /développé couché|bench press/i.test(ex.nom));
      if (!entry) throw new Error('Aucun exercice de développé couché trouvé pour le test Body Forge.');
      const [exId] = entry;
      app.etat.seances.push({
        id: 'body-forge-avatar-qa', nom: 'Test avatar Body Forge', debut: Date.now(), fin: Date.now(),
        exercices: [{ exId, series: [{ kg: 60, reps: 8, fait: true, type: 'travail' }] }]
      });
      app.sauver();
      app.rendre();
    });
    await page.locator('.forge-body-exercise').first().waitFor();
    await page.locator('.forge-bodygraph-figure').nth(1).waitFor({ state: 'attached' });
    await page.waitForFunction(() => {
      const stage = document.querySelector('.forge-avatar-3d-stage');
      return !!stage && (stage.dataset.avatarLoaded === 'true' || !!stage.dataset.avatarError);
    }, { timeout: 12000 }).catch(() => {});
    const mobile = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('.forge-bodygraph-figure')];
      const pair = document.querySelector('.forge-bodygraph-pair');
      const stage = document.querySelector('.forge-avatar-3d-stage');
      const rect = stage?.getBoundingClientRect();
      return {
        count: nodes.length,
        labels: nodes.map(el => el.getAttribute('aria-label')),
        widths: nodes.map(el => Math.round(el.getBoundingClientRect().width)),
        heights: nodes.map(el => Math.round(el.getBoundingClientRect().height)),
        coloredMuscles: nodes.map(el => el.querySelectorAll('.bf-muscles path,.bf-muscles ellipse').length),
        coloredRankMuscles: nodes.map(el => [...el.querySelectorAll('.bf-muscles path')].filter(path => path.getAttribute('fill') === '#c5f36b').length),
        highlightColors: [...new Set(nodes.flatMap(el => [...el.querySelectorAll('.bf-muscles path')].map(path => path.getAttribute('fill')).filter(fill => fill && fill !== '#87939d')))],
        legendText: [...document.querySelectorAll('.forge-avatar-legend-item')].map(el => el.textContent).join(' '),
        fallbackVisible: !!pair && getComputedStyle(pair).display !== 'none' && pair.clientWidth > 0,
        stageVisible: !!stage && getComputedStyle(stage).display !== 'none' && !!rect && rect.width > 0,
        stageLoaded: stage?.dataset.avatarLoaded === 'true',
        canvas: !!stage?.querySelector('canvas'),
        stageWidth: Math.round(rect?.width || 0),
        stageHeight: Math.round(rect?.height || 0)
      };
    });
    const fallbackValid = mobile.count === 2 && mobile.labels[0].includes('masculin') && mobile.labels[1].includes('masculin') &&
      mobile.coloredMuscles.every(x => x >= 6) && mobile.coloredRankMuscles[0] > 0 && mobile.highlightColors.length === 1 && mobile.highlightColors[0] === '#c5f36b' && mobile.legendText.includes('Muscles suivis');
    const fallbackVisible = mobile.fallbackVisible && mobile.widths.every(x => x >= 90) && mobile.heights.every(x => x >= 160);
    const modelVisible = mobile.stageVisible && mobile.stageLoaded && mobile.canvas && mobile.stageWidth >= 220 && mobile.stageHeight >= 320;
    if (!fallbackValid || (!fallbackVisible && !modelVisible)) {
      throw new Error('Body Forge doit afficher le modèle 3D chargé ou conserver un bodygraph de secours visible sur mobile : ' + JSON.stringify(mobile));
    }
    const integration = await page.evaluate(() => {
      const stage=document.querySelector('.forge-avatar-3d-stage');
      const style=stage&&getComputedStyle(stage);
      return {
        module: !!document.querySelector('script[type="module"][src^="js/body-forge-avatar-3d.js"]'),
        attribution: !!document.querySelector('.forge-avatar-attribution')?.textContent.includes('BodyParts3D'),
        details: !!document.querySelector('.forge-avatar-muscle-details'),
        studioBackground: !!style&&style.backgroundImage.includes('radial-gradient'),
        renderStyle: stage?.dataset.avatarRenderStyle||'',
        skinMeshes: Number(stage?.dataset.skinMeshes||0)
      };
    });
    if (!integration.module || !integration.attribution || !integration.details || !integration.studioBackground) {
      throw new Error('Le module 3D, son décor studio, le panneau musculaire et les crédits doivent être présents : ' + JSON.stringify(integration));
    }
    if (mobile.stageLoaded && integration.renderStyle !== 'studio-v2') {
      throw new Error('Le modèle 3D doit utiliser le nouveau rendu studio : ' + JSON.stringify(integration));
    }
    const expectedBenchName = await page.evaluate(() => Object.values(window.FM.EX).find(ex => /développé couché|bench press/i.test(ex.nom))?.nom || '');
    await page.evaluate(() => document.querySelector('.forge-avatar-3d-stage').dispatchEvent(new CustomEvent('forge-muscle-select', { detail: { muscle: 'chest' } })));
    const chestDetails = await page.locator('.forge-avatar-muscle-details').innerText();
    if (!expectedBenchName || !chestDetails.includes(expectedBenchName) || !chestDetails.includes('performance directe')) {
      throw new Error('Body Forge doit attribuer le développé couché aux pectoraux principaux : ' + chestDetails);
    }
    await page.evaluate(() => document.querySelector('.forge-avatar-3d-stage').dispatchEvent(new CustomEvent('forge-muscle-select', { detail: { muscle: 'triceps' } })));
    const tricepsDetails = await page.locator('.forge-avatar-muscle-details').innerText();
    if (!tricepsDetails.includes(expectedBenchName) || !tricepsDetails.includes('indirectement') || !tricepsDetails.includes('Non classé')) {
      throw new Error('Body Forge doit afficher le développé couché comme sollicitation indirecte des triceps, sans lui attribuer leur rang : ' + tricepsDetails);
    }
    /* V2 : un clic sur le modèle donne le muscle précis (ex. Triceps, et non « Bras »). */
    const zonesOk = await page.evaluate(() => {
      const Z = window.ForgeMuscleZones;
      if (!Z) return 'module des zones absent';
      const box = { min: { x: 0.13, y: 1.04, z: -0.08 }, max: { x: 0.235, y: 1.42, z: 0.008 } };
      const avant = Z.zone('upper_arm_muscles_l', { x: 0.18, y: 1.25, z: 0.0 }, { x: 0, y: 0, z: 1 }, box);
      const arriere = Z.zone('upper_arm_muscles_l', { x: 0.18, y: 1.25, z: -0.075 }, { x: 0, y: 0, z: -1 }, box);
      return avant === 'biceps' && arriere === 'triceps' ? '' : avant + ' / ' + arriere;
    });
    if (zonesOk) throw new Error('Découpage du bras incorrect : ' + zonesOk);
    await page.evaluate(() => {
      const info = window.ForgeMuscleZones.MUSCLES.triceps;
      document.querySelector('.forge-avatar-3d-stage').dispatchEvent(new CustomEvent('forge-muscle-select', { detail: { muscle: info.groupe, zone: 'triceps', nom: info.nom, detail: info.detail } }));
    });
    const preciseDetails = await page.locator('.forge-avatar-muscle-details').innerText();
    if (!/MUSCLE SÉLECTIONNÉ/i.test(preciseDetails) || !preciseDetails.includes('Triceps') || !preciseDetails.includes('tend le coude') || preciseDetails.includes('Bras') || /\bnull\b|undefined/.test(preciseDetails)) {
      throw new Error('Le panneau doit nommer le muscle précis et son rôle : ' + preciseDetails);
    }
    const zoomControls = page.locator('.forge-avatar-3d-zoom');
    await zoomControls.waitFor({ state: 'attached' });
    if (await zoomControls.getByRole('button', { name: 'Rapprocher l’avatar' }).count() !== 1 || await zoomControls.getByRole('button', { name: 'Éloigner l’avatar' }).count() !== 1) throw new Error('Les commandes de zoom Body Forge sont absentes.');
    if (mobile.stageLoaded) {
      await page.locator('.forge-avatar-3d-stage').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => !!document.querySelector('.forge-avatar-3d-stage')?.dataset.avatarZoom);
      await page.waitForFunction(() => document.querySelector('.forge-avatar-3d-stage')?.dataset.avatarRendering === 'true');
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForFunction(() => document.querySelector('.forge-avatar-3d-stage')?.dataset.avatarRendering === 'false');
      await page.locator('.forge-avatar-3d-stage').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('.forge-avatar-3d-stage')?.dataset.avatarRendering === 'true');
      const before = Number(await page.locator('.forge-avatar-3d-stage').getAttribute('data-avatar-zoom'));
      await zoomControls.getByRole('button', { name: 'Rapprocher l’avatar' }).click();
      await page.waitForFunction(initial => Number(document.querySelector('.forge-avatar-3d-stage')?.dataset.avatarZoom) < initial, before);
      await zoomControls.getByRole('button', { name: 'Vue initiale' }).click();
      const canvas = page.locator('.forge-avatar-3d-stage canvas');
      if (await canvas.getAttribute('tabindex') !== '0') throw new Error('Le modèle anatomique n’est pas focalisable au clavier.');
    }
    await page.getByRole('button', { name: 'Femme' }).evaluate(el => el.click());
    await page.waitForFunction(() => {
      const stage = document.querySelector('.forge-avatar-3d-stage');
      return !stage || stage.dataset.avatarSex === 'female' || !!stage.dataset.avatarError;
    }, { timeout: 12000 }).catch(() => {});
    const female = await page.locator('.forge-bodygraph-figure').evaluateAll(nodes => nodes.map(el => el.getAttribute('aria-label')));
    if (female.length !== 2 || female.some(x => !x.includes('féminin'))) throw new Error('Le sélecteur Femme ne met pas à jour les deux silhouettes : ' + JSON.stringify(female));
    await page.setViewportSize({ width: 1365, height: 900 });
    const desktop = await page.evaluate(() => {
      const pair = document.querySelector('.forge-bodygraph-pair');
      const stage = document.querySelector('.forge-avatar-3d-stage');
      const figures = [...document.querySelectorAll('.forge-bodygraph-figure')].map(el => ({ width: Math.round(el.getBoundingClientRect().width), height: Math.round(el.getBoundingClientRect().height) }));
      const rect = stage?.getBoundingClientRect();
      const fallbackVisible = !!pair && getComputedStyle(pair).display !== 'none' && pair.clientWidth > 0;
      const stageVisible = !!stage && getComputedStyle(stage).display !== 'none' && !!rect && rect.width > 0;
      return { figures, fallbackVisible, stageVisible, stageWidth: Math.round(rect?.width || 0), stageHeight: Math.round(rect?.height || 0) };
    });
    const desktopFallback = desktop.fallbackVisible && desktop.figures.length === 2 && desktop.figures.every(x => x.width >= 150 && x.height >= 220);
    const desktop3D = desktop.stageVisible && desktop.stageWidth >= 300 && desktop.stageHeight >= 320;
    if (!desktopFallback && !desktop3D) throw new Error('Body Forge ne s’adapte pas au format ordinateur : ' + JSON.stringify(desktop));
    if (errors.length) throw new Error('Erreurs JavaScript : ' + errors.join(' | '));
    console.log('Body Forge bodygraph OK:', JSON.stringify({ mobile, female, desktop }));
  } finally {
    await browser.close();
    server.close();
  }
})();
