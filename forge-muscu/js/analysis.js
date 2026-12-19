/* V2 : analyses d'équilibre et de volume, calculées avec les règles corrigées
   (haltères et côtés comptés, exercices au temps séparés, échauffements exclus). */
(function (root) {
  'use strict';
  const FM = root.FM, h = FM.h;
  if (!FM || !FM.vues) return;
  const JOUR = 864e5;

  /* Séries équivalentes par muscle sur une période (principal = 1, secondaire = 0,5). */
  FM.seriesParMuscle = function (seances, depuis, jusqua) {
    const v = Object.fromEntries(Object.keys(FM.MUSCLES).map(m => [m, 0]));
    for (const s of seances) {
      if (s.debut < depuis || s.debut >= (jusqua || Infinity)) continue;
      for (const x of s.exercices) {
        const ex = FM.EX[x.exId];
        if (!ex) continue;
        const n = x.series.filter(y => y.fait !== false && y.reps > 0 && y.type !== 'echauffement').length;
        if (!n) continue;
        ex.muscles.forEach(m => { if (m in v) v[m] += n; });
        ex.secondaires.forEach(m => { if (m in v && !ex.muscles.includes(m)) v[m] += n * 0.5; });
      }
    }
    return v;
  };
  FM.volumeSeance = s => s.exercices.reduce((t, x) => t + x.series.filter(y => y.fait !== false).reduce((a, y) => a + FM.volumeSerie(FM.EX[x.exId], y), 0), 0);
  FM.tempsSeance = s => s.exercices.reduce((t, x) => t + x.series.filter(y => y.fait !== false).reduce((a, y) => a + FM.tempsSerie(FM.EX[x.exId], y), 0), 0);

  const etat = (valeur, cible) => valeur < cible * 0.7 ? ['bas', 'En dessous'] : valeur > cible * 1.3 ? ['haut', 'Au-dessus'] : ['ok', 'Dans la cible'];
  const fmt1 = n => FM.fmt(Math.round(n * 2) / 2);

  function lignes(valeurs, cibles) {
    return h('div', { class: 'forge-v2-equilibre' }, Object.keys(FM.MUSCLES).map(m => {
      const c = cibles[m], v = valeurs[m], [cls, txt] = etat(v, c);
      const max = Math.max(c * 1.6, v, 1);
      return h('div', { class: 'forge-v2-ligne ' + cls },
        h('div', { class: 'forge-v2-ligne-tete' }, h('strong', {}, FM.MUSCLES[m]), h('span', {}, `${fmt1(v)} / ${fmt1(c)} · ${txt}`)),
        h('div', { class: 'forge-v2-piste', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, v / max * 100)}%` }), h('b', { style: `left:${c / max * 100}%` })));
    }));
  }

  FM.vues.analyses = function (app) {
    const e = app.etat, maintenant = Date.now();
    const cibles = FM.ciblesVolume(e.profil);
    const semaine = FM.seriesParMuscle(e.seances, maintenant - 7 * JOUR);
    const mois = FM.seriesParMuscle(e.seances, maintenant - 28 * JOUR);
    Object.keys(mois).forEach(m => { mois[m] /= 4; });
    const plan = FM.volumeHebdo(e.programme, e.profil.jours);
    const retard = Object.keys(FM.MUSCLES).filter(m => mois[m] < cibles[m] * 0.7);
    const vue = h('div', { class: 'forge-page forge-v2-analyses' }, FM.lien('#/progression', '← Progression', 'btn'),
      h('p', { class: 'surtitre' }, 'ÉQUILIBRE ET VOLUME'), h('h1', {}, 'Analyses'),
      h('p', { class: 'discret' }, `Cibles hebdomadaires calculées pour ${e.profil.jours} séances de ${e.profil.duree} min, plus hautes sur tes priorités. Une série principale compte 1, une sollicitation secondaire 0,5. Échauffements exclus.`));

    if (!e.seances.length) vue.append(FM.carte(h('p', {}, 'Termine une première séance pour voir l’équilibre réel de ton entraînement.')));
    else {
      vue.append(FM.carte(h('h2', {}, 'Moyenne par semaine (4 dernières semaines)'),
        retard.length ? h('p', { class: 'info' }, 'En retard : ' + retard.map(m => FM.MUSCLES[m]).join(', ') + '. Ajoute 1 à 2 séries sur ces muscles ou vérifie que tu termines les séances.') : h('p', { class: 'info' }, 'Aucun muscle nettement en dessous de sa cible.'),
        lignes(mois, cibles)));
      vue.append(FM.carte(h('h2', {}, '7 derniers jours'), lignes(semaine, cibles)));
      const tonnage = FM.parSemaine(e.seances, s => s.debut, FM.volumeSeance, 8);
      vue.append(FM.carte(h('h2', {}, 'Volume soulevé par semaine'), FM.barres(tonnage.map(p => Object.assign({}, p, { valeur: Math.round(p.valeur) })), 'kg', 'Volume soulevé par semaine'),
        h('p', { class: 'discret' }, 'Charge × répétitions. Deux haltères et les exercices faits côté par côté sont comptés en entier. Les exercices au temps (gainage, portés) ne sont pas mélangés aux kilos.')));
      const temps = FM.parSemaine(e.seances, s => s.debut, FM.tempsSeance, 8);
      if (temps.some(p => p.valeur > 0)) vue.append(FM.carte(h('h2', {}, 'Temps de gainage et de portés'), FM.barres(temps.map(p => Object.assign({}, p, { valeur: Math.round(p.valeur / 6) / 10 })), 'min', 'Minutes tenues par semaine')));
      const allegees = e.seances.filter(s => s.allegee && s.debut >= maintenant - 28 * JOUR).length;
      if (allegees) vue.append(h('p', { class: 'discret' }, `${allegees} séance(s) allégée(s) sur 4 semaines : comptées dans le volume, ignorées pour les propositions de charge.`));
    }
    vue.append(FM.carte(h('h2', {}, 'Ton programme actuel (prévu)'), lignes(plan, cibles),
      h('p', { class: 'discret' }, 'Pour rééquilibrer automatiquement, régénère le programme depuis l’onglet Séance (tes modifications seraient remplacées).')));
    return vue;
  };
})(window);
