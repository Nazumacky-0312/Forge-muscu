/* V2 : routines de mobilité guidées (minuteur à l'écran) et historique. */
(function (root) {
  'use strict';
  const FM = root.FM, h = FM.h;
  if (!FM || !FM.vues) return;

  const R = (id, nom, but, mouvements) => ({ id, nom, but, mouvements: mouvements.map(([n, s, c]) => ({ nom: n, secondes: s, consigne: c })) });
  FM.MOBILITE = [
    R('epaules', 'Épaules et haut du dos', 'Avant une séance haut du corps ou après une journée assise.', [
      ['Cercles de bras', 45, 'Petits puis grands cercles, 20 s dans chaque sens.'],
      ['Rétractions d’omoplates', 40, 'Bras tendus devant, serre puis écarte les omoplates sans hausser les épaules.'],
      ['Passage d’épaules avec une serviette', 45, 'Prise large, passe lentement devant puis derrière la tête, sans forcer.'],
      ['Étirement des pectoraux au mur — gauche', 30, 'Avant-bras contre un montant de porte, tourne doucement le buste.'],
      ['Étirement des pectoraux au mur — droite', 30, 'Même position de l’autre côté.'],
      ['Chat-vache', 45, 'À quatre pattes, enroule puis creuse le dos au rythme de la respiration.'],
      ['Rotations thoraciques à genoux', 45, 'Main derrière la tête, ouvre le coude vers le plafond, alterne.']]),
    R('hanches', 'Hanches et jambes', 'Avant squats, fentes et soulevés de terre, ou en récupération.', [
      ['Balancements de jambes', 40, 'Tiens-toi à un appui, balance avant-arrière puis latéralement.'],
      ['Fente basse — gauche', 30, 'Genou arrière au sol, bassin vers l’avant, buste droit.'],
      ['Fente basse — droite', 30, 'Même position de l’autre côté.'],
      ['Position 90/90', 60, 'Assis, jambes pliées à 90°, change de côté toutes les 15 s.'],
      ['Ischios jambe tendue', 40, 'Jambe sur un support bas, dos plat, penche-toi depuis les hanches.'],
      ['Mollets au mur', 40, 'Talon au sol, genou tendu puis fléchi, 20 s par jambe.'],
      ['Squat profond tenu', 45, 'Talons au sol, coudes poussent les genoux, tiens-toi à un support si besoin.']]),
    R('poignets', 'Poignets et avant-bras', 'Avant les curls, tractions, portés et pompes.', [
      ['Rotations des poignets', 30, 'Doigts entrelacés, cercles lents dans les deux sens.'],
      ['Étirement des fléchisseurs', 40, 'Bras tendu paume vers l’avant, tire doucement les doigts, 20 s par main.'],
      ['Étirement des extenseurs', 40, 'Bras tendu paume vers soi, fléchis le poignet, 20 s par main.'],
      ['Prière et prière inversée', 40, 'Paumes jointes devant la poitrine puis dos des mains joints.'],
      ['Ouvrir-fermer les mains', 30, 'Serre fort le poing puis écarte les doigts au maximum.']]),
    R('dos', 'Dos et tronc', 'Après une séance ou en fin de journée.', [
      ['Chat-vache', 45, 'Mouvement lent, sans douleur.'],
      ['Posture de l’enfant', 45, 'Fesses vers les talons, bras allongés devant, respire dans le dos.'],
      ['Rotation allongée — gauche', 30, 'Sur le dos, genoux pliés tombent à droite, épaules au sol.'],
      ['Rotation allongée — droite', 30, 'Même mouvement de l’autre côté.'],
      ['Extension douce sur les avant-bras', 30, 'À plat ventre, appuie-toi sur les avant-bras, bassin au sol.'],
      ['Genoux à la poitrine', 45, 'Sur le dos, ramène les genoux et berce-toi doucement.']])
  ];
  const dureeRoutine = r => Math.round(r.mouvements.reduce((t, m) => t + m.secondes, 0) / 60);

  let guide = null; // { routineId, index, finA, pause }

  function vueGuide(app, r) {
    const m = r.mouvements[guide.index];
    const temps = h('strong', { class: 'forge-v2-chrono', role: 'timer' }, FM.mmss(m.secondes));
    const avance = h('progress', { max: r.mouvements.length, value: guide.index });
    const suivant = () => {
      if (guide.index < r.mouvements.length - 1) { guide.index++; guide.finA = Date.now() + r.mouvements[guide.index].secondes * 1000; guide.pause = null; app.rendre(); return; }
      app.etat.mobilite = (app.etat.mobilite || []).concat({ id: FM.uid(), date: Date.now(), routine: r.id, duree: Math.max(1, Math.round((Date.now() - guide.debut) / 60000)) });
      guide = null; app.sauver(); app.rendre(); FM.toast('Routine de mobilité enregistrée.');
    };
    const tic = () => {
      if (!guide || !temps.isConnected) return;
      const reste = guide.pause !== null ? guide.pause : Math.max(0, (guide.finA - Date.now()) / 1000);
      temps.textContent = reste > 0 ? FM.mmss(Math.ceil(reste)) : 'Terminé';
      if (reste <= 0 && !guide.signale) { guide.signale = true; if (app.etat.reglages.vibration && navigator.vibrate) navigator.vibrate(200); }
      setTimeout(tic, 250);
    };
    setTimeout(tic, 0);
    const pauseBtn = FM.btn(guide.pause !== null ? 'Reprendre' : 'Pause', () => {
      if (guide.pause !== null) { guide.finA = Date.now() + guide.pause * 1000; guide.pause = null; }
      else guide.pause = Math.max(0, (guide.finA - Date.now()) / 1000);
      app.rendre();
    }, 'geant');
    return h('div', { class: 'forge-page' }, h('p', { class: 'surtitre' }, `${r.nom} · ${guide.index + 1} / ${r.mouvements.length}`), avance,
      h('h1', {}, m.nom), FM.carte(h('p', {}, m.consigne), temps, pauseBtn),
      FM.btn(guide.index < r.mouvements.length - 1 ? 'Mouvement suivant' : 'Terminer la routine', () => { guide.signale = false; suivant(); }, 'primaire geant'),
      h('p', { class: 'alerte' }, 'Étire-toi sans douleur : une tension légère suffit. Douleur vive : arrête.'),
      FM.btn('Arrêter sans enregistrer', () => { guide = null; app.rendre(); }, 'lien'));
  }

  FM.vues.mobilite = function (app) {
    const e = app.etat;
    if (guide) { const r = FM.MOBILITE.find(x => x.id === guide.routineId); if (r) return vueGuide(app, r); guide = null; }
    const histo = (e.mobilite || []).slice().sort((a, b) => b.date - a.date);
    const semaine = histo.filter(m => m.date >= FM.lundi(Date.now()).getTime());
    return h('div', { class: 'forge-page' }, FM.lien('#/accueil', '← Accueil', 'btn'),
      h('p', { class: 'surtitre' }, 'SOUPLESSE ET ARTICULATIONS'), h('h1', {}, 'Mobilité'),
      h('p', { class: 'discret' }, `${semaine.length} routine(s) cette semaine. Courtes, à faire avant une séance ou un jour de repos.`),
      FM.MOBILITE.map(r => FM.carte(h('h2', {}, r.nom), h('p', { class: 'discret' }, `${dureeRoutine(r)} min · ${r.mouvements.length} mouvements. ${r.but}`),
        h('ul', {}, r.mouvements.map(m => h('li', {}, `${m.nom} (${m.secondes} s)`))),
        FM.btn('Démarrer', () => { guide = { routineId: r.id, index: 0, debut: Date.now(), finA: Date.now() + r.mouvements[0].secondes * 1000, pause: null, signale: false }; app.rendre(); root.scrollTo(0, 0); }, 'primaire geant'))),
      histo.length ? FM.carte(h('h2', {}, 'Dernières routines'), h('ul', {}, histo.slice(0, 8).map(m => {
        const r = FM.MOBILITE.find(x => x.id === m.routine);
        return h('li', {}, `${FM.dateCourte(m.date)} · ${r ? r.nom : 'Routine'} · ${m.duree} min`);
      }))) : null);
  };
})(window);
