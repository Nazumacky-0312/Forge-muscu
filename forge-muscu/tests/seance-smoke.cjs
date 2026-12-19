const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(process.env.FORGE_SITE || 'public');
const port = 4173;
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8'
};

(async () => {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${port}`).pathname);
    const file = path.resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(403).end(); return;
    }
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    fs.readFile(target, (err, data) => {
      if (err) { res.writeHead(404).end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const failures = [];
  try {
    for (const viewport of [{ width: 390, height: 844, name: 'mobile' }, { width: 1365, height: 900, name: 'desktop' }]) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
      page.setDefaultTimeout(8000);
      /* La séance est un smoke test UI hors ligne : les modèles GLB externes
         sont neutralisés ici ; leur rendu réel est vérifié dans exercise-3d-smoke. */
      await page.route(/cdn\.jsdelivr\.net\/gh\/alcazardaas\/kimorel@[^/]+\/assets\/exercises\/[^/]+\.glb/i, route =>
        route.fulfill({ status: 404, contentType: 'text/plain', body: 'GLB disabled in offline séance smoke test' }));
      page.on('pageerror', error => failures.push(`${viewport.name}: ${error.message}`));
      page.on('console', msg => { if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) failures.push(`${viewport.name} console: ${msg.text()}`); });
      page.on('requestfailed', req => {
        const url = req.url();
        const failure = req.failure()?.errorText || 'unknown';
        const optionalAvatarAsset = /(?:cdn\.jsdelivr\.net\/npm\/three@0\.160\.0|esm\.sh\/three@0\.160\.0|open-anatomy-3d@0\.1\.0)/i.test(url);
        const expectedImageAbort = failure.includes('ERR_ABORTED') && /\/images\/exercises\//i.test(url);
        const optionalExercise3DAbort = failure.includes('ERR_ABORTED') && /cdn\.jsdelivr\.net\/gh\/alcazardaas\/kimorel@[^/]+\/assets\/exercises\/[^/]+\.glb/i.test(url);
        if (!optionalAvatarAsset && !expectedImageAbort && !optionalExercise3DAbort) failures.push(`${viewport.name} request failed: ${url} :: ${failure}`);
      });
      try {
        await page.goto(`http://127.0.0.1:${port}/#/programme`, { waitUntil: 'domcontentloaded' });
        await page.getByRole('heading', { name: 'Séance' }).waitFor();
        await page.locator('.forge-seance-tab').nth(0).waitFor();
        const visualSystem = await page.evaluate(() => ({
          stylesheet: !!document.querySelector('link[href="css/premium.css"]')?.sheet,
          accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
          navPosition: getComputedStyle(document.querySelector('#menu')).position
        }));
        if (!visualSystem.stylesheet || visualSystem.accent !== '#c5f36b' ||
            visualSystem.navPosition !== (viewport.width < 760 ? 'fixed' : 'sticky')) {
          throw new Error('Le nouveau système visuel Forge Premium ne se charge pas correctement : ' + JSON.stringify(visualSystem));
        }
        if (await page.locator('#menu a').count() !== 4) throw new Error('La navigation principale ne contient pas exactement 4 rubriques.');
        if (await page.locator('.forge-seance-tab').count() !== 3) throw new Error('Les 3 onglets de Séance ne sont pas présents.');
        const hubLayout = await page.evaluate(() => {
          const nav = document.querySelector('.forge-seance-tabs');
          const active = nav && nav.querySelector('[aria-current="page"]');
          const style = nav ? getComputedStyle(nav) : null;
          return {
            sticky: style && style.position === 'sticky',
            columns: style && style.gridTemplateColumns.split(' ').length,
            activeLabel: active && active.textContent.trim(),
            overflow: nav && nav.scrollWidth > nav.clientWidth + 1
          };
        });
        if (!hubLayout.sticky || hubLayout.columns !== 3 || hubLayout.activeLabel !== 'Programme' || hubLayout.overflow) {
          throw new Error('La navigation responsive de Séance est incorrecte : ' + JSON.stringify(hubLayout));
        }
        const editButton = page.getByRole('button', { name: 'Modifier' }).first();
        const editButtonLayout = await editButton.evaluate(button => {
          const style = getComputedStyle(button);
          return { whiteSpace: style.whiteSpace, fits: button.scrollWidth <= button.clientWidth + 1 };
        });
        if (editButtonLayout.whiteSpace !== 'nowrap' || !editButtonLayout.fits) {
          throw new Error('Le bouton Modifier doit rester lisible sur une seule ligne : ' + JSON.stringify(editButtonLayout));
        }
        const actionButtonsLayout = await page.evaluate(() => {
          const buttons = [...document.querySelectorAll('.forge-seance-panel button')];
          const create = buttons.find(button => button.textContent.includes('Nouvelle séance'));
          const regenerate = buttons.find(button => button.textContent.includes('Régénérer le programme'));
          if (!create || !regenerate) return { found: false };
          const a = create.getBoundingClientRect();
          const b = regenerate.getBoundingClientRect();
          return { found: true, overlap: a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom };
        });
        if (!actionButtonsLayout.found || actionButtonsLayout.overlap) {
          throw new Error('Les actions Nouvelle séance / Régénérer ne doivent pas se chevaucher : ' + JSON.stringify(actionButtonsLayout));
        }
        await page.screenshot({ path: `/tmp/forge-seance-${viewport.name}-programme.png`, fullPage: true });

        await page.getByRole('link', { name: 'Exercices' }).click();
        await page.waitForURL('**/#/exercices');
        await page.getByPlaceholder('Rechercher un exercice').waitFor();
        const firstExercise = page.locator('.forge-seance-panel .liste a.ligne').first();
        await firstExercise.waitFor();
        const libraryStyle = await firstExercise.evaluate(row => {
          const style = getComputedStyle(row);
          return { radius: style.borderRadius, border: style.borderTopWidth, background: style.backgroundColor };
        });
        if (libraryStyle.radius !== '14px' || libraryStyle.border === '0px') {
          throw new Error('Les lignes de la bibliothèque ne reçoivent pas le style premium partagé : ' + JSON.stringify(libraryStyle));
        }
        const mediaFallbackStyle = await page.evaluate(() => {
          const card = document.createElement('div');
          card.className = 'forge-exercise-media mini';
          const fallback = document.createElement('div');
          fallback.className = 'forge-media-fallback';
          fallback.textContent = 'Illustration 3D indisponible pour cet exercice.';
          card.append(fallback);
          document.body.append(card);
          const style = getComputedStyle(fallback);
          const after = getComputedStyle(fallback, '::after');
          const result = { fontSize: style.fontSize, badge: after.content, badgeSize: after.fontSize };
          card.remove();
          return result;
        });
        if (mediaFallbackStyle.fontSize !== '0px' || mediaFallbackStyle.badge !== '"3D"' || !(parseFloat(mediaFallbackStyle.badgeSize) > 0)) {
          throw new Error('Le fallback média miniature doit rester compact et lisible : ' + JSON.stringify(mediaFallbackStyle));
        }
        const exerciseName = await firstExercise.locator('strong').innerText();
        await page.screenshot({ path: `/tmp/forge-seance-${viewport.name}-exercices.png`, fullPage: true, timeout: 30000, animations: 'disabled' });
        await firstExercise.click();
        await page.waitForURL('**/#/exercice/**');
        await page.getByRole('heading', { name: exerciseName }).waitFor();
        await page.getByRole('button', { name: '← Retour' }).click();
        await page.waitForURL('**/#/exercices');
        await page.getByPlaceholder('Rechercher un exercice').waitFor();

        await page.getByRole('link', { name: 'Suivi' }).click();
        await page.waitForURL('**/#/suivi');
        await page.getByText('Rien à afficher pour l’instant.').waitFor();
        await page.screenshot({ path: `/tmp/forge-seance-${viewport.name}-suivi.png`, fullPage: true });

        await page.getByRole('link', { name: 'Programme' }).click();
        await page.waitForURL('**/#/programme');
        await page.locator('.forge-seance-panel h2').first().waitFor();
        if (await page.getByRole('button', { name: 'Démarrer cette séance' }).count() !== 3) {
          throw new Error('Les trois séances du programme doivent proposer un démarrage direct.');
        }
        const vignettes3D = await page.locator('.forge-program-exercise-thumb').count();
        /* V2 : une vignette 2D par exercice du programme (toutes les illustrations sont cadrées). */
        const attendues = await page.evaluate(() => FM.app.etat.programme.jours.reduce((n, j) => n + j.items.length, 0));
        if (vignettes3D !== attendues) {
          throw new Error('Vignettes 3D du programme : ' + vignettes3D + '/' + attendues + '.');
        }
        await page.goto(`http://127.0.0.1:${port}/#/accueil`, { waitUntil: 'domcontentloaded' });
        await page.getByRole('button', { name: 'Commencer ma séance' }).waitFor();
        await page.getByRole('button', { name: 'Commencer ma séance' }).click();
        await page.waitForURL('**/#/seance');
        const started = await page.evaluate(() => !!window.FM.app.etat.active && window.FM.app.etat.active.exercices.length > 0);
        if (!started) throw new Error('Le bouton principal doit créer et lancer une séance réelle.');
        await page.locator('.forge-set-details').waitFor();
        const tempoInput = page.locator('.forge-set-details label').filter({ hasText: 'Tempo' }).locator('input');
        const sideSelect = page.locator('.forge-set-details label').filter({ hasText: 'Côté' }).locator('select');
        await tempoInput.fill('3-1-1-0');
        await tempoInput.dispatchEvent('change');
        await sideSelect.selectOption('gauche');
        await page.evaluate(() => window.FM.app.sauver());
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForURL('**/#/seance');
        await page.locator('.forge-set-details').waitFor();
        const persistedSet = await page.evaluate(() => {
          const active = window.FM.app.etat.active;
          const entry = active.exercices[active.index];
          const set = entry.series.find(item => !item.fait) || entry.series[entry.series.length - 1];
          return { tempo: set.tempo, side: set.side };
        });
        if (persistedSet.tempo !== '3-1-1-0' || persistedSet.side !== 'gauche') {
          throw new Error('Le tempo et le suivi gauche/droite ne sont pas conservés après rechargement : ' + JSON.stringify(persistedSet));
        }
        await page.getByRole('link', { name: 'Calculateur de barre' }).click();
        await page.waitForURL('**/#/pro/barre');
        await page.getByRole('heading', { name: 'Calculateur de barre' }).waitFor();
        await page.locator('.forge-bar-field input').fill('100');
        await page.getByRole('button', { name: 'Calculer les disques' }).click();
        const barResult = await page.locator('.forge-bar-result').textContent();
        if (!barResult.includes('100 kg') || !barResult.includes('25 kg') || !barResult.includes('15 kg')) {
          throw new Error('Le calculateur de barre ne trouve pas la bonne combinaison : ' + barResult);
        }
        await page.locator('.forge-bar-field input').fill('15');
        await page.getByRole('button', { name: 'Calculer les disques' }).click();
        if (!(await page.locator('.forge-bar-result').textContent()).includes('supérieure ou égale')) {
          throw new Error('Le calculateur doit refuser une charge inférieure au poids de la barre.');
        }
        await page.evaluate(() => { window.FM.app.etat.active = null; window.FM.app.sauver(); window.FM.app.aller('#/classement'); });
        await page.waitForURL('**/#/classement');
        await page.getByRole('heading', { name: 'Rangs Forge' }).waitFor();
        await page.getByText('RANG ACTUEL').waitFor();
        await page.getByText(/XP/).first().waitFor();
        const sonDesactive = await page.evaluate(() => window.FM.app.etat.reglages.son === false);
        if (!sonDesactive || await page.locator('#repos [data-a="son"]').isVisible()) {
          throw new Error('Le minuteur doit rester totalement silencieux.');
        }
        await page.goto(`http://127.0.0.1:${port}/#/classement/body`, { waitUntil: 'domcontentloaded' });
        await page.getByRole('heading', { name: 'Body Forge' }).waitFor();
        if (await page.locator('.forge-rank-tabs .forge-seance-tab').count() !== 2) {
          throw new Error('Body Forge et Rangs Forge doivent être les deux seuls onglets du classement.');
        }
        await page.locator('.forge-body-rank-ladder .forge-body-rank-step').nth(8).waitFor();
        const avatarIntegration = await page.evaluate(() => ({
          module: !!document.querySelector('script[type="module"][src^="js/body-forge-avatar-3d.js"]'),
          stylesheet: !!document.querySelector('link[href^="css/body-forge-avatar-3d.css"]')?.sheet,
          stage: !!document.querySelector('.forge-avatar-3d-stage'),
          muscleDetails: !!document.querySelector('.forge-avatar-muscle-details'),
          fallback: !!document.querySelector('.forge-bodygraph-pair svg'),
          attribution: document.querySelector('.forge-avatar-attribution')?.textContent.includes('BodyParts3D') && document.querySelector('.forge-avatar-attribution')?.textContent.includes('CC BY 4.0'),
          views: document.querySelectorAll('.forge-avatar-3d-views [data-view]').length,
          sexes: document.querySelectorAll('.forge-avatar-switch [data-sex]').length
        }));
        if (!avatarIntegration.module || !avatarIntegration.stylesheet || !avatarIntegration.stage || !avatarIntegration.muscleDetails ||
            !avatarIntegration.fallback || !avatarIntegration.attribution || avatarIntegration.views !== 2 || avatarIntegration.sexes !== 2) {
          throw new Error('L’intégration de l’avatar 3D et son fallback doivent être présents : ' + JSON.stringify(avatarIntegration));
        }
        await page.locator('.forge-avatar-switch [data-sex="f"]').evaluate(el => el.click());
        if (!(await page.locator('.forge-avatar-switch [data-sex="f"]').evaluate(el => el.classList.contains('active')))) {
          throw new Error('Le sélecteur de modèle féminin ne fonctionne pas.');
        }
        await page.locator('.forge-avatar-switch [data-sex="m"]').evaluate(el => el.click());
        const backView = page.locator('.forge-avatar-3d-views [data-view="back"]');
        if (await backView.isVisible()) {
          await backView.evaluate(el => el.click());
          if (!(await backView.evaluate(el => el.classList.contains('active')))) {
            throw new Error('Le sélecteur de vue arrière ne fonctionne pas.');
          }
        }
        if (await page.getByText('Classement hebdomadaire').count()) {
          throw new Error('Body Forge ne doit plus utiliser l’ancien classement hebdomadaire.');
        }
        await page.evaluate(() => {
          const app = window.FM.app;
          const entry = Object.entries(window.FM.EX).find(([, ex]) => /développé couché|bench press/i.test(ex.nom));
          if (!entry) throw new Error('Aucun exercice de développé couché trouvé pour le test de rang.');
          localStorage.setItem('forge-body-rank-settings-v1', JSON.stringify({ weight: 70, sex: 'm' }));
          const [exId] = entry;
          app.etat.seances.push({
            id: 'body-rank-qa', nom: 'Test rang Body Forge', debut: Date.now(), fin: Date.now(),
            exercices: [{ exId, series: [{ kg: 60, reps: 8, fait: true, type: 'travail' }] }]
          });
          app.sauver();
          app.rendre();
        });
        await page.locator('.forge-body-exercise').first().waitFor();
        if (!(await page.locator('.forge-body-exercise-result').first().innerText()).includes('LP')) {
          throw new Error('Le rang par exercice doit afficher les Lift Points.');
        }
        await page.screenshot({ path: `/tmp/forge-seance-${viewport.name}-body-forge.png`, fullPage: true, timeout: 20000, animations: 'disabled' });
        await page.goto(`http://127.0.0.1:${port}/#/programme`, { waitUntil: 'domcontentloaded' });
        await page.locator('.forge-seance-panel h2').first().waitFor();

        /* Initialise une séance locale réaliste pour tester les champs avancés. */
        await page.evaluate(() => {
          const app = window.FM.app;
          const exId = Object.keys(window.FM.EX)[0];
          const item = window.FM.item(exId, app.etat.profil);
          Object.assign(item, { series: 1, min: 8, max: 12, repos: 60 });
          app.etat.active = {
            id: 'qa-session', jourId: 'qa', nom: 'Séance QA', debut: Date.now(), fin: 0,
            note: '', echauffement: true, index: 0,
            exercices: [{ exId, prevu: item, ressenti: null, douleur: false,
              series: [{ kg: 20, reps: 10, fait: false }] }]
          };
          app.etat.repos = { fin: Date.now() + 60000, total: 60, libelle: 'Repos QA', signale: false };
          app.sauver();
          app.aller('#/seance');
        });
        await page.waitForURL('**/#/seance');
        await page.locator('.forge-set-details').waitFor();
        await page.locator('.forge-set-details label').filter({ hasText: 'Type de série' }).locator('select').selectOption('echauffement');
        await page.locator('.forge-meta-grid input').nth(0).fill('9.5');
        await page.locator('.forge-meta-grid input').nth(0).press('Tab');
        await page.locator('.forge-meta-grid input').nth(1).fill('1');
        await page.locator('.forge-meta-grid input').nth(1).press('Tab');
        await page.locator('.forge-set-details textarea').fill('Tempo contrôlé, bonne amplitude.');
        await page.locator('.forge-set-details textarea').press('Tab');
        await page.evaluate(() => window.FM.app.sauver());
        await page.screenshot({ path: `/tmp/forge-seance-${viewport.name}-session-details.png`, fullPage: true });
        await page.reload({ waitUntil: 'commit' });
        await page.locator('.forge-set-details').waitFor();
        const metadata = await page.evaluate(() => {
          const entry = window.FM.app.etat.active.exercices[0];
          return { type: entry.series[0].type, rpe: entry.series[0].rpe, rir: entry.series[0].rir, note: entry.note };
        });
        if (metadata.type !== 'echauffement' || metadata.rpe !== 9.5 || metadata.rir !== 1 || metadata.note !== 'Tempo contrôlé, bonne amplitude.') {
          throw new Error('Les métadonnées RPE/RIR/type/note ne survivent pas au rechargement : ' + JSON.stringify(metadata));
        }
        const warmupVolume = await page.evaluate(() => window.FM.stats([{ kg: 20, reps: 10, fait: true, type: 'echauffement' }]).volume);
        if (warmupVolume !== 0) throw new Error('Les séries d’échauffement sont comptées dans le volume de travail.');

        /* Distance et temps sous tension sont des champs réels, persistés avec la série. */
        await page.locator('.forge-set-details label').filter({ hasText: 'Type de série' }).locator('select').selectOption('distance');
        await page.locator('.forge-set-details input[type=number]').nth(2).fill('1250');
        await page.locator('.forge-set-details input[type=number]').nth(2).press('Tab');
        await page.evaluate(() => window.FM.app.sauver());
        await page.reload({ waitUntil: 'commit' });
        await page.locator('.forge-set-details').waitFor();
        let distance = await page.evaluate(() => window.FM.app.etat.active.exercices[0].series[0].distance);
        if (distance !== 1250) throw new Error('La distance n’est pas conservée après rechargement.');

        await page.locator('.forge-set-details label').filter({ hasText: 'Type de série' }).locator('select').selectOption('tension');
        await page.locator('.forge-set-details input[type=number]').nth(2).fill('35');
        await page.locator('.forge-set-details input[type=number]').nth(2).press('Tab');
        await page.evaluate(() => window.FM.app.sauver());
        await page.reload({ waitUntil: 'commit' });
        await page.locator('.forge-set-details').waitFor();
        const duration = await page.evaluate(() => window.FM.app.etat.active.exercices[0].series[0].duration);
        if (duration !== 35) throw new Error('Le temps sous tension n’est pas conservé après rechargement.');

        /* Les métadonnées restent visibles dans l'historique après la fin de séance. */
        await page.evaluate(() => {
          const app = window.FM.app;
          const exId = app.etat.active.exercices[0].exId;
          app.etat.seances.push({
            id: 'qa-history', nom: 'Historique QA', debut: Date.now() - 3600000, fin: Date.now() - 1800000,
            note: 'Bilan de test',
            exercices: [{ exId, ressenti: 'correct', douleur: false, note: 'Note historique QA',
              series: [{ kg: 20, reps: 10, fait: true, type: 'echauffement', rpe: 9.5, rir: 1 }] }]
          });
          app.sauver();
          app.aller('#/detail/qa-history');
        });
        await page.waitForURL('**/#/detail/qa-history');
        await page.locator('.forge-set-summary').waitFor();
        const detailText = await page.locator('body').innerText();
        if (!detailText.includes('RPE 9.5') || !detailText.includes('RIR 1') || !detailText.includes('Note historique QA')) {
          throw new Error('Les métadonnées de série ne sont pas visibles dans le détail historique.');
        }

        /* Pause et reprise du minuteur, y compris après un rechargement. */
        const pauseButton = page.locator('[data-forge-pause]');
        await pauseButton.waitFor();
        await pauseButton.click();
        if (!(await page.evaluate(() => window.FM.app.etat.repos.paused))) throw new Error('Le minuteur ne passe pas en pause.');
        await page.reload({ waitUntil: 'commit' });
        await page.locator('[data-forge-pause]').waitFor();
        if ((await page.locator('[data-forge-pause]').innerText()) !== 'Reprendre') throw new Error('La pause du minuteur n’est pas conservée après rechargement.');
        await page.locator('[data-forge-pause]').click();
        if (await page.evaluate(() => !!window.FM.app.etat.repos.paused)) throw new Error('Le minuteur ne reprend pas correctement.');

        /* Vérifie l'accès à la reprise et le flush de sauvegarde avant fermeture. */
        await page.evaluate(() => window.FM.app.aller('#/programme'));
        await page.locator('.forge-resume-banner').waitFor();
        await page.evaluate(() => {
          window.__forgeSaveCalls = 0;
          window.FM.store.sauver = () => { window.__forgeSaveCalls += 1; };
          window.dispatchEvent(new Event('pagehide'));
        });
        const saveCalls = await page.evaluate(() => window.__forgeSaveCalls);
        if (saveCalls < 1) throw new Error('La sauvegarde de sécurité pagehide ne s’est pas déclenchée.');
        if (!(await page.locator('.forge-resume-banner').innerText()).includes('Séance QA')) {
          throw new Error('Le rappel de reprise ne montre pas la séance active.');
        }

        /* Charge toutes les vignettes du programme avant de simuler la coupure réseau :
           les images sont volontairement lazy-loadées dans l'application. */
        await page.locator('.forge-program-exercise-thumb img').evaluateAll(images => {
          images.forEach(image => { image.loading = 'eager'; });
        });
        await page.waitForFunction(() => {
          const thumbs = [...document.querySelectorAll('.forge-program-exercise-thumb')];
          return thumbs.length > 0 && thumbs.every(thumb => {
            const stage = thumb.querySelector('.forge-exercise-2d-stage');
            if (!stage) return false;
            const images = [...stage.querySelectorAll('img')];
            const loadedFrames = images.length >= 1 && images.every(image => image.complete && image.naturalWidth > 0);
            const vectorOrLegacy = !!stage.querySelector('svg') || (thumb.classList.contains('forge-exercise-2d-legacy') && stage.children.length > 0);
            return loadedFrames || vectorOrLegacy;
          });
        }, null, { timeout: 20000 });

        /* Le profil et la sauvegarde complète restent accessibles hors ligne (aucun service en ligne). */
        await page.context().setOffline(true);
        await page.evaluate(() => window.FM.app.aller('#/profil'));
        await page.locator('.forge-backup-card').waitFor();
        const backupText = await page.locator('.forge-backup-card').innerText();
        if (!backupText.includes('Créer ma sauvegarde complète') || !backupText.includes('Restaurer une sauvegarde complète')) throw new Error('Sauvegarde complète absente du profil hors ligne : ' + backupText);
        if (await page.locator('.forge-backup-card').evaluate(el => /supabase/i.test(document.body.innerHTML))) throw new Error('Une mention de Supabase reste visible dans le profil.');
        await page.context().setOffline(false);
      } catch (error) {
        const body = await page.locator('body').innerText().catch(() => '[body inaccessible]');
        const html = await page.locator('html').evaluate(el => el.outerHTML).catch(() => '[html inaccessible]');
        const diagnostic = `DIAGNOSTIC ${viewport.name}: ${error.message}\nURL: ${page.url()}\nBODY:\n${body}\nPAGE ERRORS:\n${failures.join('\n')}\nHTML:\n${html.slice(0, 18000)}`;
        console.error(diagnostic);
        require('node:fs').writeFileSync(`/tmp/forge-seance-${viewport.name}-diagnostics.txt`, diagnostic);
        await page.screenshot({ path: `/tmp/forge-seance-${viewport.name}-failure.png`, fullPage: true }).catch(() => {});
        throw error;
      } finally {
        await page.close();
      }
    }
    if (failures.length) throw new Error(failures.join('\n'));
    console.log('Forge Muscu Séance smoke tests: OK (mobile + desktop, Programme/Exercices/Suivi, ouverture fiche et retour).');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error('SMOKE TEST FAILURE:', error.stack || error); process.exit(1); });
