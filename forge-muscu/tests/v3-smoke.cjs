/* V3 : reprise des données V2, cycles et décharge, plateaux, remplacer pour toujours, dégressives,
   charges arrondies au matériel, Paramètres et thème, hors ligne, petits écrans.
   FORGE_SITE_V2 (facultatif) : dossier du site V2, pour vérifier que la V2 relit les données de la V3. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(process.env.FORGE_SITE || 'public');
const rootV2 = process.env.FORGE_SITE_V2 ? path.resolve(process.env.FORGE_SITE_V2) : null;
const V2 = fs.readFileSync(path.join(__dirname, 'fixtures', 'sauvegarde-v2.json'), 'utf8');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const serveur = (dossier, port) => new Promise(ok => {
  const s = http.createServer((q, r) => {
    let p = new URL(q.url, 'http://x').pathname; if (p === '/') p = '/index.html';
    fs.readFile(path.join(dossier, decodeURIComponent(p)), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
  });
  s.listen(port, '127.0.0.1', () => ok(s));
});
const JOUR = 86400000;

(async () => {
  const server = await serveur(root, 4183);
  const serverV2 = rootV2 ? await serveur(rootV2, 4184) : null;
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const fermerModales = page => page.evaluate(() => document.querySelectorAll('dialog').forEach(d => d.remove()));
  const debordement = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  try {
    for (const viewport of [{ width: 320, height: 700 }, { width: 360, height: 780 }, { width: 1365, height: 900 }]) {
      const ctx = await browser.newContext({ viewport, acceptDownloads: true });
      const page = await ctx.newPage(); const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await ctx.route(/^https:\/\//, r => r.abort());
      /* Une vraie sauvegarde produite par la V2, posée avant le premier chargement de la V3. */
      await ctx.addInitScript(v2 => { if (!sessionStorage.getItem('pose')) { localStorage.clear(); localStorage.setItem('forge-muscu:v2', v2); sessionStorage.setItem('pose', '1'); } }, V2);
      await page.goto('http://127.0.0.1:4183/');

      /* 1. Reprise V2 → V3 : rien ne change, copie gardée, fenêtre de nouveautés. */
      await page.getByRole('heading', { name: 'Forge Muscu passe en V3' }).waitFor();
      const m = await page.evaluate(v2 => {
        const e = FM.app.etat, d = JSON.parse(v2);
        const sans = x => { const c = JSON.parse(JSON.stringify(x)); ['cycle', 'parametres', 'materielReel', 'plateauxIgnores', 'infoV3'].forEach(k => delete c[k]); return c; };
        const avant = sans(FM.normaliser(d));
        const apres = sans(e);
        return {
          version: e.version, identique: JSON.stringify(avant) === JSON.stringify(apres),
          copie: localStorage.getItem('forge-muscu:v2:copie-avant-v3') === v2, cycle: !!e.cycle && e.cycle.actif, theme: e.parametres.theme.preset,
          seances: [e.seances.length, d.seances.length]
        };
      }, V2);
      assert.equal(m.version, 2, 'format inchangé');
      assert.ok(m.identique, 'données V2 identiques après reprise');
      assert.ok(m.copie, 'copie avant V3');
      assert.equal(m.seances[0], m.seances[1]);
      assert.equal(m.cycle, true); assert.equal(m.theme, 'forge');
      await page.getByRole('button', { name: 'Voir les nouveautés' }).click();
      await page.getByRole('heading', { name: 'Nouveautés de la V3' }).waitFor();
      await page.reload();
      assert.equal(await page.locator('dialog').count(), 0, 'la fenêtre V3 ne revient pas');

      /* 2. Charges arrondies au matériel. */
      const r = await page.evaluate(() => {
        const e = FM.app.etat;
        e.disques = { barre: 20, disques: [20, 10, 5, 2.5] };
        e.materielReel.halteres = { mode: 'pas', pas: 2, max: 40, liste: [] };
        e.materielReel.machine = 5;
        const barre = FM.chargesPossibles(FM.EX.dc_barre, e), hal = FM.chargesPossibles(FM.EX.dc_halteres, e);
        const seances = [{ id: 's1', debut: Date.now() - 3 * 86400000, fin: Date.now(), exercices: [{ exId: 'dc_barre', prevu: { exId: 'dc_barre', series: 3, min: 6, max: 10, repos: 120 }, ressenti: 'correct', series: [1, 2, 3].map(() => ({ kg: 60, reps: 10, fait: true })) }] }];
        const p = FM.proposer(seances, 'dc_barre', { exId: 'dc_barre', series: 3, min: 6, max: 10, repos: 120 });
        const plaques = FM.disquesPourCharge(65, e);
        return { barre62: barre.includes(62.5), barre65: barre.includes(65), hal: hal.slice(0, 3), propKg: p.cible.kg, propType: p.type, cote: plaques.cote, exact: plaques.exact };
      });
      assert.deepEqual(r, { barre62: false, barre65: true, hal: [2, 4, 6], propKg: 65, propType: 'charge', cote: [20, 2.5], exact: true });

      /* 3. Plateau détecté et solutions. */
      await page.evaluate(() => {
        const e = FM.app.etat, t = Date.now();
        const passage = (jours, kg, reps) => ({ id: 'pl' + jours, jourId: 'x', nom: 'Test', debut: t - jours * 86400000, fin: t - jours * 86400000 + 3600000, note: '', echauffement: true, index: 0,
          exercices: [{ exId: 'curl_marteau', prevu: { exId: 'curl_marteau', series: 3, min: 10, max: 15, repos: 75 }, ressenti: 'correct', douleur: false, series: [1, 2, 3].map(() => ({ kg, reps, fait: true })) }] });
        e.seances = e.seances.filter(s => !s.exercices.some(x => x.exId === 'curl_marteau'));
        e.seances.push(passage(30, 14, 12), passage(23, 14, 12), passage(16, 14, 11), passage(9, 14, 12), passage(2, 12, 12));
        e.seances.sort((a, b) => a.debut - b.debut);
        FM.app.sauver();
      });
      const pl = await page.evaluate(() => FM.plateaux(FM.app.etat).map(p => [p.exId, p.passages]));
      assert.ok(pl.some(([id, n]) => id === 'curl_marteau' && n >= 3), 'plateau détecté : ' + JSON.stringify(pl));
      await page.evaluate(() => { location.hash = '#/cycle'; });
      await page.getByRole('heading', { name: 'Cycle et plateaux' }).waitFor();
      const carte = page.locator('.forge-v3-plateau', { hasText: 'Curl marteau' }).first();
      await carte.waitFor();
      assert.equal(await debordement(page), 0, 'pas de débordement : cycle');
      const avantFourchette = await page.evaluate(() => FM.app.etat.programme.jours.flatMap(j => j.items).filter(i => i.exId === 'curl_marteau').map(i => [i.min, i.max]));
      await carte.getByRole('button', { name: /^Fourchette/ }).click();
      const apresFourchette = await page.evaluate(() => FM.app.etat.programme.jours.flatMap(j => j.items).filter(i => i.exId === 'curl_marteau').map(i => [i.min, i.max]));
      assert.ok(avantFourchette.length > 0 && JSON.stringify(avantFourchette) !== JSON.stringify(apresFourchette), 'fourchette changée dans le programme');
      /* « Plus tard » masque le plateau jusqu'à deux nouvelles séances. */
      await page.evaluate(() => { const e = FM.app.etat; e.plateauxIgnores = {}; FM.app.sauver(); FM.app.rendre(); });
      await page.locator('.forge-v3-plateau', { hasText: 'Curl marteau' }).first().getByRole('button', { name: 'Plus tard' }).click();
      assert.equal(await page.locator('.forge-v3-plateau', { hasText: 'Curl marteau' }).count(), 0);

      /* 4. Semaine de décharge : séance allégée automatiquement, séance normale possible. */
      const dech = await page.evaluate(() => {
        const e = FM.app.etat, lundi = FM.lundi(Date.now()).getTime();
        e.cycle = { actif: true, semaines: 4, debut: lundi - 4 * FM.V3.SEMAINE };
        const etatC = FM.cycleEtat(e);
        const jour = e.programme.jours[0];
        const normale = (() => { e.cycle.actif = false; const s = FM.nouvelleSeance(e, jour); e.cycle.actif = true; return s; })();
        const d = FM.nouvelleSeance(e, jour);
        const series = s => s.exercices.reduce((t, x) => t + x.series.length, 0);
        return { enDecharge: etatC.enDecharge, semaine: etatC.semaine, nom: d.nom, decharge: d.decharge, allegee: d.allegee, moins: series(d) < series(normale) };
      });
      assert.deepEqual(dech, { enDecharge: true, semaine: 5, nom: dech.nom, decharge: true, allegee: true, moins: true });
      assert.ok(dech.nom.endsWith('(décharge)'));
      await page.evaluate(() => { FM.app.sauver(); location.hash = '#/accueil'; });
      await page.locator('.forge-v3-bandeau.decharge').waitFor();
      assert.equal(await debordement(page), 0, 'pas de débordement : accueil');
      await page.getByRole('button', { name: 'Séance normale quand même' }).click();
      await page.getByRole('heading', { name: 'Échauffement' }).waitFor();
      assert.equal(await page.evaluate(() => !!FM.app.etat.active.decharge), false, 'séance normale lancée');
      await page.getByRole('button', { name: 'Échauffement fait, on y va' }).click();

      /* 5. Remplacer pour toutes les prochaines séances. */
      const premier = await page.evaluate(() => FM.app.etat.active.exercices[0].exId);
      await page.locator('.rangee').getByRole('button', { name: 'Remplacer', exact: true }).click();
      await page.locator('dialog .liste button').first().click();
      await page.getByRole('button', { name: 'Pour toutes les prochaines séances' }).click();
      const rep = await page.evaluate(ancien => ({ seance: FM.app.etat.active.exercices[0].exId, programme: FM.app.etat.programme.jours.some(j => j.items.some(i => i.exId === ancien)) }), premier);
      assert.notEqual(rep.seance, premier); assert.equal(rep.programme, false, 'retiré du programme');

      /* 6. Dégressive : sans repos, ne sert pas de référence ; repos-pause : 15 s. */
      await page.evaluate(() => {
        const a = FM.app.etat.active, ex = FM.EX[a.exercices[0].exId];
        a.exercices[0] = FM.preparerEntree(FM.app.etat, FM.item('dc_barre', FM.app.etat.profil));
        a.exercices[0].series.forEach(s => { s.kg = 60; s.reps = 8; });
        a.index = 0; FM.app.sauver(); FM.app.rendre();
      });
      for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Valider la série' }).click();
      await page.getByRole('button', { name: /^\+ Dégressive/ }).click();
      const d1 = await page.evaluate(() => { const x = FM.app.etat.active.exercices[0]; return { type: x.series[3].type, kg: x.series[3].kg, repos: !!FM.app.etat.repos }; });
      assert.deepEqual(d1, { type: 'degressive', kg: 45, repos: false });
      assert.ok(await page.locator('.forge-v3-aide-charge').textContent().then(t => t.includes('Par côté')), 'disques par côté affichés');
      await page.getByRole('button', { name: 'Valider la série' }).click();
      await page.getByRole('button', { name: '+ Repos-pause' }).click();
      const d2 = await page.evaluate(() => ({ type: FM.app.etat.active.exercices[0].series[4].type, total: FM.app.etat.repos && FM.app.etat.repos.total }));
      assert.deepEqual(d2, { type: 'repospause', total: 15 });
      assert.equal(await debordement(page), 0, 'pas de débordement : séance');
      /* Enregistrer la séance puis vérifier que la dégressive ne fausse pas la proposition. */
      await page.evaluate(() => { FM.app.etat.active.exercices = FM.app.etat.active.exercices.slice(0, 1); FM.app.sauver(); FM.app.rendre(); });
      await page.getByRole('button', { name: 'Valider la série' }).click();
      await page.locator('.entete').getByRole('button', { name: 'Terminer' }).click();
      await page.getByRole('button', { name: 'Enregistrer' }).click();
      await page.getByRole('heading', { name: 'Séance terminée' }).waitFor();
      const apresSeance = await page.evaluate(() => {
        const s = FM.app.etat.seances[FM.app.etat.seances.length - 1];
        const p = FM.proposer(FM.app.etat.seances, 'dc_barre', { exId: 'dc_barre', series: 3, min: 6, max: 10, repos: 120 });
        return { types: s.exercices[0].series.map(x => x.type || 'travail'), propKg: p.cible.kg };
      });
      assert.deepEqual(apresSeance.types, ['travail', 'travail', 'travail', 'degressive', 'repospause']);
      assert.equal(apresSeance.propKg, 60, 'référence = séries de travail');

      /* 7. Dégressive prévue dans le programme. */
      await page.evaluate(() => { location.hash = '#/programme'; });
      await page.getByRole('button', { name: 'Modifier' }).first().click();
      await page.locator('.forge-v3-degressive input').first().check();
      const prevue = await page.evaluate(() => {
        const j = FM.app.etat.programme.jours[0], it = j.items.find(i => i.degressive);
        const entree = FM.preparerEntree(FM.app.etat, it);
        return { item: !!it, derniere: entree.series[entree.series.length - 1].type };
      });
      assert.deepEqual(prevue, { item: true, derniere: 'degressive' });
      await page.reload();
      assert.equal(await page.evaluate(() => FM.app.etat.programme.jours[0].items.some(i => i.degressive)), true, 'dégressive conservée');

      /* 8. Paramètres : couleurs au choix, partout, conservées. */
      await page.evaluate(() => { location.hash = '#/parametres'; });
      await page.getByRole('heading', { name: 'Paramètres' }).waitFor();
      assert.equal(await debordement(page), 0, 'pas de débordement : paramètres');
      await page.getByRole('button', { name: 'Océan' }).click();
      const th = await page.evaluate(() => ({ accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), regles: document.getElementById('forge-theme').textContent.length,
        bouton: getComputedStyle(document.querySelector('header [data-profil]')).color }));
      assert.equal(th.accent, '#38bdf8'); assert.ok(th.regles > 1000, 'couleurs codées en dur réécrites');
      await page.locator('.forge-v3-couleur input').first().evaluate(i => { i.value = '#ff00aa'; i.dispatchEvent(new Event('input', { bubbles: true })); });
      await page.waitForTimeout(100);
      await page.getByRole('button', { name: 'Grande', exact: true }).click();
      await page.reload();
      const garde = await page.evaluate(() => ({ accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), preset: FM.app.etat.parametres.theme.preset, taille: document.documentElement.dataset.taille }));
      assert.deepEqual(garde, { accent: '#ff00aa', preset: 'perso', taille: 'grand' });
      for (const route of ['accueil', 'progression', 'cycle', 'parametres', 'profil']) {
        await page.evaluate(h => { location.hash = '#/' + h; }, route);
        await page.waitForTimeout(150);
        assert.equal(await debordement(page), 0, 'pas de débordement en grand texte : ' + route);
      }
      await page.evaluate(() => { location.hash = '#/parametres'; });
      await page.getByRole('button', { name: 'Revenir aux couleurs d’origine' }).click();
      assert.equal(await page.evaluate(() => document.getElementById('forge-theme').textContent), '');

      /* 9. Export puis réimport : les réglages V3 suivent. */
      const rt = await page.evaluate(() => {
        FM.app.etat.parametres.theme = { preset: 'rubis', accent: '#ff4d6d', fond: '#120a0d', texte: 'auto' };
        const txt = FM.store.exporter(FM.app.etat), back = FM.store.importer(txt);
        return { theme: back.parametres.theme.accent, cycle: back.cycle.semaines, deg: back.programme.jours[0].items.some(i => i.degressive), seances: back.seances.length === FM.app.etat.seances.length };
      });
      assert.deepEqual(rt, { theme: '#ff4d6d', cycle: 4, deg: true, seances: true });

      /* 10. Hors ligne réel après un premier chargement. */
      if (viewport.width === 360) {
        await page.evaluate(() => navigator.serviceWorker.ready);
        await page.reload(); await page.waitForTimeout(300);
        await ctx.setOffline(true);
        await page.reload();
        await page.evaluate(() => { location.hash = '#/cycle'; });
        await page.getByRole('heading', { name: 'Cycle et plateaux' }).waitFor();
        await ctx.setOffline(false);
      }

      /* 11. Retour à la V2 : elle relit les données enregistrées par la V3. */
      if (serverV2 && viewport.width === 1365) {
        const etatV3 = await page.evaluate(() => localStorage.getItem('forge-muscu:v2'));
        const c2 = await browser.newContext();
        await c2.route(/^https:\/\//, r => r.abort());
        await c2.addInitScript(s => { if (!sessionStorage.getItem('pose')) { localStorage.clear(); localStorage.setItem('forge-muscu:v2', s); sessionStorage.setItem('pose', '1'); } }, etatV3);
        const p2 = await c2.newPage(); const err2 = [];
        p2.on('pageerror', e => err2.push(e.message));
        await p2.goto('http://127.0.0.1:4184/'); await p2.waitForTimeout(500);
        const lu = await p2.evaluate(s => ({ n: FM.app.etat.seances.length, attendu: JSON.parse(s).seances.length, erreur: FM.store.erreur }), etatV3);
        assert.equal(lu.n, lu.attendu); assert.equal(lu.erreur, null); assert.deepEqual(err2, []);
        await c2.close();
      }

      assert.deepEqual(errors, [], 'aucune erreur JavaScript');
      await ctx.close();
      console.log('V3 OK', viewport.width);
    }
  } finally {
    await browser.close(); server.close(); if (serverV2) serverV2.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
