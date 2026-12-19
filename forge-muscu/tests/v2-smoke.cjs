/* V2 : migration V1 → V2, retour arrière, import, calculs corrigés, nouvelles fonctions, hors ligne, petits écrans. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(process.env.FORGE_SITE || 'public');
const V1 = fs.readFileSync(path.join(__dirname, 'fixtures', 'sauvegarde-v1.json'), 'utf8');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp' };
const URL0 = 'http://127.0.0.1:4182/';

(async () => {
  const server = http.createServer((q, r) => {
    let p = new URL(q.url, 'http://x').pathname; if (p === '/') p = '/index.html';
    fs.readFile(path.join(root, decodeURIComponent(p)), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise(o => server.listen(4182, '127.0.0.1', o));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const fermerModales = page => page.evaluate(() => document.querySelectorAll('dialog').forEach(d => d.remove()));
  try {
    for (const viewport of [{ width: 320, height: 700 }, { width: 360, height: 780 }, { width: 1365, height: 900 }]) {
      const ctx = await browser.newContext({ viewport, acceptDownloads: true });
      const page = await ctx.newPage(); const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await ctx.route(/^https:\/\//, r => r.abort());
      /* Une vraie sauvegarde produite par la V1, posée avant le premier chargement de la V2. */
      await ctx.addInitScript(v1 => { if (!sessionStorage.getItem('pose')) { localStorage.clear(); localStorage.setItem('forge-muscu:v1', v1); sessionStorage.setItem('pose', '1'); } }, V1);
      await page.goto(URL0);

      /* 1. Migration automatique, contrôle des comptes, V1 intacte. */
      await page.getByRole('heading', { name: 'Forge Muscu passe en V2' }).waitFor();
      const m = await page.evaluate(v1 => {
        const e = FM.app.etat, d = JSON.parse(v1);
        return {
          version: e.version, ok: e.infoV2.controle.ok, seances: [e.seances.length, d.seances.length], cardio: [e.cardio.length, d.cardio.length],
          mesures: [e.mesures.length, d.mesures.length], nutrition: [e.nutrition.length, d.nutrition.length], duree: [e.profil.duree, d.profil.duree],
          series: [e.seances.reduce((t, s) => t + s.exercices.reduce((a, x) => a + x.series.length, 0), 0), d.seances.reduce((t, s) => t + s.exercices.reduce((a, x) => a + x.series.length, 0), 0)],
          type: e.seances[0].exercices[0].series[0].type, rpe: e.seances[0].exercices[1].series[0].rpe, cibles: Object.keys(e.cibles).length === Object.keys(d.cibles).length,
          v1Intacte: localStorage.getItem('forge-muscu:v1') === v1, copie: localStorage.getItem('forge-muscu:v1:copie-avant-v2') === v1, v2: !!localStorage.getItem('forge-muscu:v2')
        };
      }, V1);
      assert.equal(m.version, 2); assert.equal(m.ok, true);
      for (const k of ['seances', 'cardio', 'mesures', 'nutrition', 'duree', 'series']) assert.equal(m[k][0], m[k][1], k);
      assert.equal(m.type, 'echauffement'); assert.equal(m.rpe, 8); assert.ok(m.cibles); assert.ok(m.v1Intacte); assert.ok(m.copie); assert.ok(m.v2);
      await page.getByRole('button', { name: 'Voir les nouveautés' }).click();
      await page.getByRole('heading', { name: 'Nouveautés' }).waitFor();
      await page.reload();
      assert.equal(await page.locator('dialog').count(), 0, 'la fenêtre V2 ne revient pas');

      /* 2. Calculs corrigés. */
      const c = await page.evaluate(() => {
        const v = (id, s) => FM.volumeSerie(FM.EX[id], Object.assign({ fait: true }, s));
        return {
          barre: v('dc_barre', { kg: 60, reps: 10 }), halteres: v('dc_halteres', { kg: 20, reps: 10 }), rowing: v('rowing_haltere', { kg: 30, reps: 10 }),
          rowingGauche: v('rowing_haltere', { kg: 30, reps: 10, side: 'gauche' }), planche: v('planche', { kg: 10, reps: 60 }),
          echauffement: v('dc_barre', { kg: 60, reps: 10, type: 'echauffement' }),
          recordPlanche: FM.records([{ id: 'x', debut: 1, exercices: [{ exId: 'planche', series: [{ kg: 10, reps: 60, fait: true }] }] }], 'planche').some(r => r.cle === 'e1rm' || r.cle === 'volume')
        };
      });
      assert.deepEqual(c, { barre: 600, halteres: 400, rowing: 600, rowingGauche: 300, planche: 0, echauffement: 0, recordPlanche: false });

      /* 3. Programme équilibré : jamais 0 série de mollets, durée respectée. */
      const p = await page.evaluate(() => {
        const out = [];
        for (const materiel of [Object.keys(FM.MATERIEL), ['halteres', 'banc'], []]) for (const jours of [3, 4]) for (const duree of [30, 45, 60, 90, 120, 180]) {
          const profil = Object.assign(FM.profilDefaut(), { jours, joursSemaine: FM.joursParDefaut(jours), duree, materiel });
          const prog = FM.genererProgramme(profil), v = FM.volumeHebdo(prog, jours);
          out.push({ mollets: v.mollets, trop: prog.jours.some(j => FM.duree(j.items) > duree + 2), vide: Object.values(v).filter(x => x === 0).length });
        }
        return out;
      });
      assert.ok(p.every(x => x.mollets > 0 && !x.trop && x.vide === 0), JSON.stringify(p));

      /* 4. Exercice personnel créé dans l'interface. */
      await page.goto(URL0 + '#/exosperso');
      await page.getByRole('button', { name: '+ Créer un exercice' }).click();
      const d = page.locator('dialog');
      await d.getByLabel('Nom').fill('Tirage menton élastique');
      await d.getByRole('group', { name: 'Muscles principaux' }).getByRole('button', { name: 'Trapèzes' }).click();
      await d.getByRole('group', { name: 'Muscles secondaires' }).getByRole('button', { name: 'Épaules' }).click();
      await d.getByLabel('Charge notée par haltère').check();
      await d.getByRole('button', { name: 'Enregistrer' }).click();
      await page.getByRole('heading', { name: 'Tirage menton élastique' }).waitFor();
      const persoId = await page.evaluate(() => FM.app.etat.exosPerso[0].id);

      /* 5. Séance libre avec cet exercice, puis rechargement. */
      await page.goto(URL0 + '#/accueil');
      await page.getByRole('button', { name: 'Séance libre' }).click();
      await page.getByRole('button', { name: 'Passer l’échauffement' }).click();
      await page.getByRole('button', { name: '+ Ajouter un exercice' }).first().click();
      await page.locator('dialog input[type=search]').fill('Tirage menton');
      await page.locator('dialog').getByRole('button', { name: /Tirage menton élastique/ }).click();
      await page.getByRole('heading', { name: 'Tirage menton élastique' }).waitFor();
      await page.evaluate(() => { const x = FM.app.etat.active.exercices[0]; x.series.forEach(s => { s.kg = 12; s.reps = 12; }); FM.app.sauver(); FM.app.rendre(); });
      for (let i = 0; i < 2; i++) { await page.getByRole('button', { name: 'Valider la série' }).click(); await page.evaluate(() => FM.timer.arreter()); }
      await page.evaluate(() => FM.terminerSeance(FM.app));
      await page.locator('dialog').getByRole('button', { name: 'Enregistrer' }).click();
      await page.getByRole('heading', { name: 'Séance terminée' }).waitFor();
      await page.reload();
      const libre = await page.evaluate(id => { const s = FM.app.etat.seances[FM.app.etat.seances.length - 1]; return { libre: s.libre, ex: s.exercices[0].exId === id, vol: FM.volumeSeance(s) }; }, persoId);
      assert.deepEqual(libre, { libre: true, ex: true, vol: 576 });

      /* 6. Suppression refusée : l'exercice est dans l'historique. */
      await page.goto(URL0 + '#/exosperso');
      await page.getByRole('button', { name: 'Supprimer' }).click();
      await page.getByRole('heading', { name: 'Suppression impossible' }).waitFor();
      await fermerModales(page);

      /* 7. Séance allégée : moins de séries, ignorée pour les propositions. */
      await page.goto(URL0 + '#/accueil');
      await page.getByRole('button', { name: 'Version allégée' }).click();
      const a = await page.evaluate(() => { const a = FM.app.etat.active, j = FM.app.etat.programme.jours.find(x => x.id === a.jourId); return { allegee: a.allegee, moins: a.exercices.every((x, i) => x.series.length < j.items[i].series || x.series.length === 1) }; });
      assert.deepEqual(a, { allegee: true, moins: true });
      await page.evaluate(() => { const e = FM.app.etat, s = e.active; s.exercices.forEach(x => x.series.forEach(y => { y.fait = true; y.reps = Math.max(1, y.reps); y.kg = 1; })); s.echauffement = true; FM.app.sauver(); });
      await page.goto(URL0 + '#/seance');
      await page.evaluate(() => FM.terminerSeance(FM.app));
      await page.locator('dialog').getByRole('button', { name: 'Enregistrer' }).click();
      await page.getByRole('heading', { name: 'Séance terminée' }).waitFor();
      const ignoree = await page.evaluate(() => { const e = FM.app.etat, s = e.seances[e.seances.length - 1], x = s.exercices[0]; const p = FM.proposer(e.seances, x.exId, x.prevu); return s.allegee === true && (!p || p.cible.kg !== 1); });
      assert.ok(ignoree);

      /* 8. Objectif, mobilité, disques, calendrier. */
      await page.goto(URL0 + '#/objectifs');
      await page.getByRole('button', { name: '+ Nouvel objectif' }).click();
      await page.locator('dialog').getByLabel('Valeur visée').fill('200');
      await page.locator('dialog').getByRole('button', { name: 'Enregistrer' }).click();
      await page.getByText(/% du chemin/).waitFor();
      await page.goto(URL0 + '#/mobilite');
      await page.getByRole('button', { name: 'Démarrer' }).nth(2).click();
      for (let i = 0; i < 5; i++) await page.getByRole('button', { name: /Mouvement suivant|Terminer la routine/ }).click();
      await page.getByRole('heading', { name: 'Mobilité', exact: true }).waitFor();
      await page.goto(URL0 + '#/pro/barre');
      await page.getByLabel('Poids de la barre (kg)').selectOption('15');
      await page.getByRole('checkbox', { name: '25 kg', exact: true }).uncheck();
      await page.reload();
      assert.equal(await page.getByLabel('Poids de la barre (kg)').inputValue(), '15');
      assert.equal(await page.getByRole('checkbox', { name: '25 kg', exact: true }).isChecked(), false);
      await page.goto(URL0 + '#/profil');
      const [ics] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Télécharger mes séances (.ics)' }).click()]);
      const texteIcs = fs.readFileSync(await ics.path(), 'utf8');
      assert.match(texteIcs, /BEGIN:VCALENDAR/); assert.equal((texteIcs.match(/BEGIN:VEVENT/g) || []).length, 3); assert.match(texteIcs, /RRULE:FREQ=WEEKLY;BYDAY=MO/);
      const s2 = await page.evaluate(() => ({ obj: FM.app.etat.objectifs.length, mob: FM.app.etat.mobilite.length }));
      assert.deepEqual(s2, { obj: 1, mob: 1 });

      /* 9. Export V2 puis réimport : rien ne se perd (exercices perso compris). */
      const rt = await page.evaluate(() => {
        const t = FM.store.exporter(FM.app.etat), n = FM.store.importer(t), e = FM.app.etat;
        return [n.seances.length === e.seances.length, n.exosPerso.length === 1, n.objectifs.length === 1, n.mobilite.length === 1, n.mesures.length === e.mesures.length, JSON.stringify(n.seances) === JSON.stringify(e.seances)];
      });
      assert.deepEqual(rt, [true, true, true, true, true, true]);

      /* 10. Retour arrière : format V1 et données V1 de l'appareil. */
      const r = await page.evaluate(() => { const x = FM.store.exporterV1(FM.app.etat); const d = JSON.parse(x.texte); return { v: d.version, perso: JSON.stringify(d).includes('perso_'), retires: x.retires, allegee: d.seances.some(s => 'allegee' in s) }; });
      assert.deepEqual(r, { v: 1, perso: false, retires: 1, allegee: false });
      /* Le fichier V1 est aussi accepté à l'import par la V2. */
      assert.equal(await page.evaluate(() => FM.store.importer(FM.store.exporterV1(FM.app.etat).texte).version), 2);
      await page.getByRole('button', { name: 'Revenir à mes données V1 de cet appareil' }).click();
      await page.locator('dialog').getByRole('button', { name: 'Revenir aux données V1' }).click();
      await page.waitForURL(/#\/accueil/);
      const rb = await page.evaluate(v1 => ({ n: FM.app.etat.seances.length, attendu: JSON.parse(v1).seances.length, copie: Object.keys(localStorage).some(k => k.startsWith('forge-muscu:v2:copie-avant-retour-v1-')), v1: localStorage.getItem('forge-muscu:v1') === v1 }), V1);
      assert.deepEqual(rb, { n: rb.attendu, attendu: rb.attendu, copie: true, v1: true }); assert.equal(rb.n, 9);

      /* 11. Petits écrans : aucune page V2 ne déborde horizontalement. */
      for (const route of ['#/accueil', '#/analyses', '#/objectifs', '#/mobilite', '#/nouveautes', '#/profil', '#/exosperso', '#/exercices', '#/progression', '#/pro/barre']) {
        await page.goto(URL0 + route); await fermerModales(page);
        const deborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(deborde <= 1, route + ' déborde de ' + deborde + ' px à ' + viewport.width);
      }
      if (viewport.width <= 360) await page.screenshot({ path: `/tmp/forge-v2-analyses-${viewport.width}.png`, fullPage: true });

      /* 12. Hors ligne réel après un premier chargement. */
      await page.goto(URL0);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await ctx.setOffline(true);
      for (const route of ['#/analyses', '#/mobilite', '#/objectifs']) { await page.goto(URL0 + route); await page.locator('h1').first().waitFor(); }
      assert.equal(await page.evaluate(() => FM.app.etat.version), 2);
      assert.deepEqual(errors, []);
      console.log('V2 ' + viewport.width + ' px : migration, retour arrière, import, calculs, nouvelles fonctions et hors ligne OK');
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
