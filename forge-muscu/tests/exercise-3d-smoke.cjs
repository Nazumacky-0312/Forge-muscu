const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(process.env.FORGE_SITE || 'public');
const port = 4191;

// Une animation doit avancer avec le temps écoulé, pas avec le nombre d'images affichées.
const viewerSource = fs.readFileSync(path.join(root, 'js/exercise-3d.js'), 'utf8');
if (!viewerSource.includes('clock = new THREE.Clock()') || !viewerSource.includes('clock.getDelta()') || !viewerSource.includes('Math.min(frameDelta, .1)')) {
  throw new Error('Le lecteur 3D doit utiliser un delta temporel réel, plafonné pour éviter les sauts après une mise en veille.');
}
if (!viewerSource.includes('document.visibilityState') || !viewerSource.includes('function scheduleDraw()') || !viewerSource.includes("stage.dataset.rendering = 'false'") || !viewerSource.includes("stage.dataset.rendering = 'true'")) {
  throw new Error('Le lecteur 3D doit suspendre son rendu hors écran et en arrière-plan, puis le reprendre au retour.');
}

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
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'] });
  const errors = [];
  try {
    for (const viewport of [{ name: 'mobile', width: 390, height: 844 }, { name: 'desktop', width: 1365, height: 900 }]) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, serviceWorkers: 'block' });
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      page.on('pageerror', error => errors.push(viewport.name + ': ' + error.message));
      await page.goto('http://127.0.0.1:' + port + '/#/exercices', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.FM?.exercice3D?.resolve && window.FM?.EXERCICES?.length);
      // Le module 3D est chargé en différé : rerendre la route après son initialisation.
      await page.evaluate(() => window.FM.app.aller('#/exercices'));
      const coverage = await page.evaluate(() => {
        const exercises = window.FM.EXERCICES || [];
        const mapped = exercises.filter(item => window.FM.exercice3D.has(item));
        const missing = exercises.filter(item => !window.FM.exercice3D.has(item)).map(item => ({
          id: item.id, name: item.nom, muscles: [...(item.muscles || []), ...(item.secondaires || [])],
          equipment: (item.equip || []).flat()
        }));
        return { total: exercises.length, mapped: mapped.length, variants: mapped.filter(item => window.FM.exercice3D.isVariant(item)).length, missing };
      });
      console.log('Inventaire de couverture 3D ' + viewport.name + ' : ' + JSON.stringify(coverage));
      if (coverage.mapped < 72) throw new Error('Couverture 3D incomplète : ' + coverage.mapped + '/' + coverage.total + ' exercices associés (objectif : 72).');
      if (coverage.variants < 33) throw new Error('Les variantes 3D ne sont pas toutes signalées : ' + coverage.variants);
      if (coverage.missing.length) throw new Error('Des exercices restent sans animation 3D : ' + JSON.stringify(coverage.missing));
      const newlyMapped = ['dips', 'rowing_serviette', 'curl_serviette', 'presse_cuisses', 'nordic'];
      const newlyMappedStatus = await page.evaluate(ids => Object.fromEntries(ids.map(id => [id, window.FM.exercice3D.has(window.FM.EX[id])])), newlyMapped);
      if (Object.values(newlyMappedStatus).some(mapped => !mapped)) throw new Error('Une des cinq nouvelles variantes 3D n’est pas résolue : ' + JSON.stringify(newlyMappedStatus));
      const customIds = ['shrug_halteres', 'shrug_barre', 'shrug_elastique', 'ytw_sol', 'farmer', 'serviette', 'suitcase'];
      const customResolved = await page.evaluate(ids => ids.map(id => ({ id, slug: window.FM.exercice3D.resolve(window.FM.EX[id]) })), customIds);
      if (customResolved.some(item => !item.slug || !item.slug.startsWith('forge-'))) throw new Error('Un mouvement 3D original Forge n’est pas associé : ' + JSON.stringify(customResolved));
      for (const item of customResolved) {
        const selector = '#forge-custom-' + item.id;
        await page.evaluate(({ id, selector }) => {
          const viewer = window.FM.exercice3D.createViewer(window.FM.EX[id]);
          if (!viewer) throw new Error('Lecteur 3D absent pour ' + id);
          viewer.id = selector.slice(1);
          document.body.append(viewer);
        }, { id: item.id, selector });
        const customViewer = page.locator(selector);
        await customViewer.scrollIntoViewIfNeeded();
        await page.waitForFunction(sel => {
          const stage = document.querySelector(sel + ' .forge-exercise-3d-stage');
          return Number(stage?.dataset.duration) > 0 || !!stage?.querySelector('.forge-exercise-3d-error');
        }, selector, { timeout: 45000 });
        const customCanvas = customViewer.locator('canvas');
        if (await customCanvas.count() !== 1) throw new Error('Le modèle 3D original ne se charge pas : ' + item.id + ' sur ' + viewport.name);
        const duration = Number(await customViewer.locator('.forge-exercise-3d-stage').getAttribute('data-duration'));
        if (!(duration > 0)) throw new Error('Le modèle ne contient pas de clip animé : ' + item.id);
        await customViewer.evaluate(element => element.remove());
      }
      const libraryPreview = page.locator('.forge-library-row .forge-exercise-3d-compact').first();
      await libraryPreview.waitFor();
      await libraryPreview.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => !!document.querySelector('.forge-library-row .forge-exercise-3d-compact canvas') || !!document.querySelector('.forge-library-row .forge-exercise-3d-compact.forge-exercise-3d-unavailable'));
      const previewModel = await libraryPreview.getAttribute('data-model');
      const sameModel = await page.evaluate(model => {
        const row = document.querySelector('.forge-library-row .forge-exercise-3d-compact');
        const ex = window.FM.EXERCICES.find(item => item.id === row?.closest('.forge-library-row')?.querySelector('a[href*="#/exercice/"]')?.getAttribute('href')?.split('/').pop());
        return !!ex && model === window.FM.exercice3D.resolve(ex) && model === row?.dataset.model;
      }, previewModel);
      if (!previewModel || !sameModel) throw new Error('La vignette de la bibliothèque ne réutilise pas le modèle 3D exact de la fiche exercice.');
      const notes = await page.evaluate(() => {
        const variantViewer = window.FM.exercice3D.createViewer(window.FM.EX.presse_pecs);
        const exactViewer = window.FM.exercice3D.createViewer(window.FM.EX.dc_barre);
        return {
          variant: !!variantViewer.querySelector('.forge-exercise-3d-variant-note'),
          exact: !exactViewer.querySelector('.forge-exercise-3d-variant-note')
        };
      });
      if (!notes.variant || !notes.exact) throw new Error('Les notes de variante 3D ne distinguent pas correctement les mouvements exacts et approchants.');
      const newVariantNotes = await page.evaluate(ids => ids.every(id => {
        const viewer = window.FM.exercice3D.createViewer(window.FM.EX[id]);
        return !!viewer.querySelector('.forge-exercise-3d-variant-note');
      }), ['dips', 'rowing_serviette', 'curl_serviette', 'presse_cuisses', 'nordic']);
      if (!newVariantNotes) throw new Error('Une nouvelle variante ne signale pas explicitement ses différences biomécaniques.');
      const info = await page.evaluate(() => {
        const ex = window.FM.EXERCICES.find(item => window.FM.exercice3D.has(item));
        if (!ex) return null;
        return { id: ex.id, name: ex.nom, slug: window.FM.exercice3D.resolve(ex), catalogSize: window.FM.exercice3D.catalogSize };
      });
      if (!info) throw new Error('Aucun exercice Forge n’est associé à une animation 3D sur ' + viewport.name);
      console.log('Couverture ' + viewport.name + ' : ' + coverage.mapped + '/' + coverage.total + ' exercices, dont ' + coverage.variants + ' variantes signalées.');
      if (info.catalogSize !== 100) throw new Error('Le catalogue 3D attendu de 100 mouvements est incomplet.');
      await page.evaluate(id => {
        const ex = window.FM.EX[id];
        const viewer = window.FM.exercice3D.createViewer(ex);
        viewer.id = 'forge-3d-smoke-viewer';
        document.body.append(viewer);
      }, info.id);
      const viewer = page.locator('#forge-3d-smoke-viewer');
      await viewer.waitFor();
      await viewer.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('#forge-3d-smoke-viewer .forge-exercise-3d-stage')?.dataset.rendering === 'true');
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForFunction(() => document.querySelector('#forge-3d-smoke-viewer .forge-exercise-3d-stage')?.dataset.rendering === 'false');
      await page.locator('#forge-3d-smoke-viewer').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('#forge-3d-smoke-viewer .forge-exercise-3d-stage')?.dataset.rendering === 'true');
      await viewer.getByRole('button', { name: /Pause|Lire/ }).waitFor();
      await viewer.getByRole('combobox', { name: 'Vitesse de l’animation' }).waitFor();
      await page.waitForFunction(() => {
        const root = document.querySelector('#forge-3d-smoke-viewer');
        return !!root?.querySelector('canvas') || !!root?.querySelector('.forge-exercise-3d-unavailable');
      }, undefined, { timeout: 45000 });
      const loaded = await viewer.locator('canvas').count();
      if (!loaded) throw new Error('Le modèle 3D ne s’est pas rendu pour ' + info.name + ' sur ' + viewport.name);
      await viewer.getByRole('button', { name: 'Pause' }).click();
      await viewer.getByRole('button', { name: 'Lire' }).click();
      await viewer.getByRole('combobox', { name: 'Vitesse de l’animation' }).selectOption('0.5');
      const canvas = viewer.locator('canvas');
      if (await canvas.getAttribute('tabindex') !== '0') throw new Error('Le canvas 3D n’est pas accessible au clavier sur ' + viewport.name);
      const stage3d = viewer.locator('.forge-exercise-3d-stage');
      await page.waitForFunction(() => !!document.querySelector('#forge-3d-smoke-viewer .forge-exercise-3d-stage')?.dataset.zoom);
      const beforeZoom = await stage3d.getAttribute('data-zoom');
      await viewer.getByRole('button', { name: 'Rapprocher le modèle' }).click();
      await page.waitForFunction(initial => Number(document.querySelector('#forge-3d-smoke-viewer .forge-exercise-3d-stage')?.dataset.zoom) < Number(initial), beforeZoom);
      const zoomed = await stage3d.getAttribute('data-zoom');
      if (!beforeZoom || !zoomed || Number(zoomed) >= Number(beforeZoom)) throw new Error('Le zoom avant ne fonctionne pas sur ' + viewport.name);
      await viewer.getByRole('button', { name: 'Éloigner le modèle' }).click();
      await viewer.getByRole('button', { name: 'Vue initiale' }).click();
      const stage = await viewer.locator('.forge-exercise-3d-stage').boundingBox();
      if (!stage || stage.width > viewport.width) throw new Error('Le lecteur 3D déborde sur ' + viewport.name);
      await context.close();
    }
    if (errors.length) throw new Error(errors.join('\n'));
    console.log('Animated 3D exercise viewer passed on mobile and desktop.');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
