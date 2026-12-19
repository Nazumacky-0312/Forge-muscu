const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(process.env.FORGE_SITE || 'public');
const port = 4192;
const exerciseSource = fs.readFileSync(path.join(root, 'js/exercise-2d.js'), 'utf8');
const idBlock = exerciseSource.slice(exerciseSource.indexOf('const ID_ASSETS'), exerciseSource.indexOf('const NAME_ASSETS'));
const nameBlock = exerciseSource.slice(exerciseSource.indexOf('const NAME_ASSETS'), exerciseSource.indexOf('function assetFor'));
const idPairs = [...idBlock.matchAll(/^\s*([a-z0-9_]+): '([^']+)'/gm)];
const idKeys = idPairs.map(match => match[1]);
const duplicateIds = idKeys.filter((id, index) => idKeys.indexOf(id) !== index);
if (duplicateIds.length) throw new Error('Correspondances 2D dupliquées : ' + [...new Set(duplicateIds)].join(', '));
const mappedSlugs = [...new Set(idPairs.map(match => match[2]).concat([...nameBlock.matchAll(/, '([^']+)'/g)].map(match => match[1])))];
/* V2 : les poses tenues (planche, planche latérale, suspension) n'ont qu'une image hold.webp. */
const holdSlugs = new Set(['plank', 'side-plank', 'dead-hang']);
const intentionalFallbacks = new Set();
const framesOf = slug => holdSlugs.has(slug) ? ['hold'] : ['start', 'end'];
const missingAssets = mappedSlugs.filter(slug => framesOf(slug).some(frame =>
  !fs.existsSync(path.join(root, 'images', 'exercises', slug, frame + '.webp'))));
if (missingAssets.length) throw new Error('Correspondances 2D sans paire d’images : ' + missingAssets.join(', '));
const serviceWorkerSource = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const offlineAssets = new Set([...serviceWorkerSource.matchAll(/"(images\/exercises\/[^"]+\.webp)"/g)].map(match => match[1]));
const missingOfflineAssets = mappedSlugs.filter(slug => !intentionalFallbacks.has(slug) &&
  framesOf(slug).some(frame => !offlineAssets.has('images/exercises/' + slug + '/' + frame + '.webp')));
if (missingOfflineAssets.length) throw new Error('Correspondances 2D absentes du cache hors ligne : ' + missingOfflineAssets.join(', '));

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
      const coverage = await page.evaluate(async () => {
        const exercises = window.FM.EXERCICES || [];
        const missing = [], sources = {}, vectorFallbacks = [], imageFailures = [];
        const holder = document.createElement('div');
        holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden';
        document.body.append(holder);
        const visuals = [];
        for (const ex of exercises) {
          const visual = window.FM.animationExercice(ex, true);
          if (!visual || !visual.classList.contains('forge-exercise-2d') || !visual.dataset.animation) {
            missing.push({ id: ex.id, name: ex.nom });
            continue;
          }
          visuals.push({ ex, visual });
          holder.append(visual);
        }
        const images = [...holder.querySelectorAll('img')];
        images.forEach(image => { image.loading = 'eager'; });
        const imageLoads = images.map(image => new Promise(resolve => {
          if (image.complete) return resolve();
          const done = () => resolve();
          image.addEventListener('load', done, { once: true });
          image.addEventListener('error', done, { once: true });
        }));
        await Promise.race([
          Promise.all(imageLoads),
          new Promise(resolve => setTimeout(resolve, 30000))
        ]);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        for (const { ex, visual } of visuals) {
          const source = visual.dataset.source || (visual.classList.contains('forge-exercise-2d-legacy') ? 'legacy-2d' : 'unknown');
          sources[source] = (sources[source] || 0) + 1;
          if (source === 'vector-fallback') vectorFallbacks.push({ id: ex.id, name: ex.nom });
          if (source === 'cc0-2d-frames') {
            const frames = [...visual.querySelectorAll('.forge-exercise-2d-stage img')];
            const attendu = visual.classList.contains('forge-exercise-2d-tenue') ? 1 : 2;
            if (frames.length !== attendu || frames.some(image => !image.complete || image.naturalWidth === 0)) {
              imageFailures.push({ id: ex.id, name: ex.nom, frames: frames.map(image => ({ src: image.getAttribute('src'), loaded: image.complete, width: image.naturalWidth })) });
            }
          }
        }
        holder.remove();
        return {
          total: exercises.length,
          covered: exercises.length - missing.length,
          missing,
          sources,
          vectorFallbacks,
          imageFailures,
          loadedFrames: images.filter(image => image.complete && image.naturalWidth > 0).length,
          framePaths: images.map(image => image.getAttribute('src').replace(/^\.\//, '')),
          expectedFrames: visuals.reduce((n, { visual }) => n + (visual.classList.contains('forge-exercise-2d-tenue') ? 1 : 2), 0),
          bibliotheque: exercises.filter(ex => ex.bib).length
        };
      });
      const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
      const precached = new Set([...serviceWorker.matchAll(/"(images\/exercises\/[^"]+\.webp)"/g)].map(match => match[1]));
      const uncachedFrames = coverage.framePaths.filter(frame => !precached.has(frame));
      coverage.uncachedFrames = uncachedFrames;
      if (uncachedFrames.length) throw new Error('Images 2D absentes du cache hors ligne : ' + uncachedFrames.join(', '));
      console.log('Couverture 2D ' + viewport.name + ' : ' + JSON.stringify(coverage));
      // 72 exercices d'origine + la bibliothèque élargie (js/exercices-plus.js), tous en illustrations CC0.
      if (coverage.total < 400 || coverage.total - coverage.bibliotheque !== 72 || coverage.covered !== coverage.total || coverage.sources['cc0-2d-frames'] !== coverage.total ||
          coverage.sources['legacy-2d'] || coverage.vectorFallbacks.length || coverage.imageFailures.length ||
          coverage.loadedFrames !== coverage.expectedFrames) {
        throw new Error('Animations 2D incomplètes ou images non chargées : ' + JSON.stringify(coverage));
      }
      const details = await page.evaluate(() => {
        const checkControls = ex => {
          const visual = window.FM.animationExercice(ex, false);
          const controls = visual?.querySelector('.forge-exercise-2d-controls');
          const play = controls?.querySelector('button');
          const restart = controls?.querySelectorAll('button')[1];
          play?.click();
          const pauseWorks = visual?.classList.contains('is-paused') && play?.getAttribute('aria-pressed') === 'true';
          play?.click();
          const resumeWorks = !visual?.classList.contains('is-paused') && play?.getAttribute('aria-pressed') === 'false';
          play?.click();
          restart?.click();
          const restartWorks = !visual?.classList.contains('is-paused') &&
            play?.textContent === 'Pause' && play?.getAttribute('aria-pressed') === 'false' &&
            restart?.getAttribute('aria-label') === 'Recommencer l’animation 2D';
          return {
            source: visual?.classList.contains('forge-exercise-2d-legacy') ? 'legacy' : 'cc0',
            hasStage: !!visual?.querySelector('.forge-exercise-2d-stage'),
            hasControls: !!controls,
            groupLabel: controls?.getAttribute('aria-label'),
            touchTarget: play ? parseFloat(getComputedStyle(play).minHeight) : 0,
            pauseWorks, resumeWorks, restartWorks
          };
        };
        const modern = checkControls(window.FM.EXERCICES[0]);
        /* V2 : les poses tenues (planche, suspension) ont une seule image fixe,
           donc aucun bouton Pause inutile ne doit être visible. */
        const tenue = window.FM.animationExercice(window.FM.EX.planche, false);
        const hold = {
          tenue: tenue.classList.contains('forge-exercise-2d-tenue'),
          frames: tenue.querySelectorAll('.forge-exercise-2d-stage img').length,
          controlsHidden: !!tenue.querySelector('.forge-exercise-2d-controls')?.hidden
        };
        return { modern, hold };
      });
      if (!details.hold.tenue || details.hold.frames !== 1 || !details.hold.controlsHidden) {
        throw new Error('Pose tenue 2D incorrecte : ' + JSON.stringify(details.hold));
      }
      for (const [kind, detail] of Object.entries({ modern: details.modern })) {
        if (!detail || !detail.hasStage || !detail.hasControls ||
            detail.groupLabel !== 'Commandes de l’animation 2D' ||
            detail.touchTarget < 44 ||
            !detail.pauseWorks || !detail.resumeWorks || !detail.restartWorks) {
          throw new Error('Commandes 2D ' + kind + ' incomplètes ou inaccessibles : ' + JSON.stringify(detail));
        }
      }
      if (details.modern.source !== 'cc0') {
        throw new Error('Les deux familles de commandes 2D ne sont pas testées : ' + JSON.stringify(details));
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const reducedMotion = await page.evaluate(() => {
        const visual = window.FM.animationExercice(window.FM.EXERCICES[0], false);
        document.body.append(visual);
        const frame = visual.querySelector('.forge-exercise-2d-stage img');
        const animationName = frame ? getComputedStyle(frame).animationName : 'none';
        visual.remove();
        return animationName;
      });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      if (reducedMotion !== 'none') throw new Error('Le réglage système de réduction des mouvements n’est pas respecté : ' + reducedMotion);
      await page.evaluate(() => window.FM.app.aller('#/exercices'));
      const first = page.locator('.forge-library-row .forge-exercise-2d').first();
      await first.waitFor();
      const box = await first.boundingBox();
      if (!box || box.width > viewport.width) throw new Error('La vignette 2D déborde sur ' + viewport.name);
      /* Cadrage : chaque vignette affiche toute la zone mesurée de l'athlète, sans la couper. */
      const cadrage = await page.evaluate(() => [...document.querySelectorAll('.forge-library-row .forge-exercise-2d')].slice(0, 12).map(v => {
        const stage = v.querySelector('.forge-exercise-2d-stage').getBoundingClientRect();
        const fen = v.querySelector('.forge-2d-fenetre');
        const r = fen ? fen.getBoundingClientRect() : null;
        return { id: v.dataset.exerciseId, mesure: fen?.dataset.cadre, dedans: !!r && r.width > 20 && r.height > 20 && r.left >= stage.left - 0.5 && r.right <= stage.right + 0.5 && r.top >= stage.top - 0.5 && r.bottom <= stage.bottom + 0.5 };
      }));
      const malCadrees = cadrage.filter(c => c.mesure !== 'mesure' || !c.dedans);
      if (malCadrees.length) throw new Error('Vignettes 2D mal cadrées : ' + JSON.stringify(malCadrees));
      await context.close();
    }
    if (errors.length) throw new Error(errors.join('\n'));
    console.log('2D exercise animations passed on mobile and desktop.');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
