/* V2 : séance libre, séance allégée et ajout d'exercice pendant une séance. */
(function (root) {
  'use strict';
  const FM = root.FM, h = FM.h;
  if (!FM || !FM.vues || !FM.vues.seance) return;

  const sansAllegees = seances => (seances || []).filter(s => !s.allegee);

  /* Une séance allégée ne sert ni de référence pour la prochaine charge, ni pour les propositions. */
  const proposerAvant = FM.proposer;
  FM.proposer = function (seances, exId, item) {
    return proposerAvant.call(this, sansAllegees(seances), exId, item);
  };
  const preparerAvant = FM.preparerEntree;
  FM.preparerEntree = function (etat, it) {
    return preparerAvant.call(this, Object.assign({}, etat, { seances: sansAllegees(etat.seances) }), it);
  };

  /* Séance allégée : ~60 % des séries, charges −10 %, pour la fatigue ou une reprise. */
  FM.seanceAllegee = function (etat, jour) {
    const s = FM.nouvelleSeance(etat, jour);
    s.nom = jour.nom + ' (allégée)';
    s.allegee = true;
    s.exercices.forEach(x => {
      const ex = FM.EX[x.exId];
      const n = Math.max(1, Math.round(x.series.length * 0.6));
      x.series = x.series.slice(0, n).map(y => Object.assign({}, y, { kg: y.kg > 0 ? Math.max(0, FM.arrondir(y.kg * 0.9, ex.inc || 1)) : 0 }));
      x.prevu = Object.assign({}, x.prevu, { series: n });
    });
    return s;
  };
  FM.seanceLibre = () => ({ id: FM.uid(), jourId: 'libre', nom: 'Séance libre', debut: Date.now(), fin: 0, note: '', echauffement: false, index: 0, exercices: [], libre: true });

  function ajouterExercice(app) {
    const a = app.etat.active;
    const mat = app.etat.profil.materiel;
    const ids = FM.EXERCICES.filter(x => FM.faisable(x, mat) || x.perso).map(x => x.id);
    FM.choisirExercice('Ajouter un exercice', ids, id => {
      a.exercices.push(FM.preparerEntree(app.etat, FM.item(id, app.etat.profil)));
      a.index = a.exercices.length - 1;
      app.sauver(); app.rendre(); root.scrollTo(0, 0);
    });
  }
  FM.ajouterExerciceSeance = ajouterExercice;

  const seanceAvant = FM.vues.seance;
  FM.vues.seance = function (app) {
    const a = app.etat.active;
    if (a && a.echauffement && !a.exercices.length) {
      return h('div', {}, h('p', { class: 'surtitre' }, a.nom), h('h1', {}, 'Séance libre'),
        FM.carte(h('p', {}, 'Ajoute les exercices au fur et à mesure. Tes séries, records et propositions sont enregistrés comme d’habitude.'),
          FM.btn('+ Ajouter un exercice', () => ajouterExercice(app), 'primaire geant')),
        FM.btn('Abandonner la séance', () => FM.confirmer('Abandonner la séance ?', 'Rien ne sera enregistré.', 'Abandonner', () => {
          app.etat.active = null; FM.timer.arreter(); FM.ecran(false); app.sauver(); app.aller('#/accueil');
        }, true), 'lien'));
    }
    const vue = seanceAvant(app);
    if (a && a.echauffement && a.exercices.length) {
      if (a.allegee) vue.prepend(h('p', { class: 'info' }, 'Séance allégée : moins de séries et charges réduites. Elle ne compte pas pour les prochaines propositions de charge.'));
      const nav = vue.querySelector('.rangee.navigation');
      const bouton = FM.btn('+ Ajouter un exercice', () => ajouterExercice(app), 'geant');
      if (nav) nav.after(bouton); else vue.append(bouton);
    }
    return vue;
  };

  /* Accueil : deux départs en plus du programme. */
  const accueilAvant = FM.vues.accueil;
  FM.vues.accueil = function (app) {
    const vue = accueilAvant(app), e = app.etat;
    if (e.active) return vue;
    const carte = vue.querySelector('.forge-launch-card');
    const jourChoisi = () => {
      const select = vue.querySelector('.forge-day-select');
      const jours = e.programme.jours.filter(j => j.items.length);
      return (select && jours.find(j => j.id === select.value)) || FM.prochainJour(e);
    };
    const demarrer = s => { e.active = s; app.sauver(); app.aller('#/seance'); };
    const bloc = FM.carte(h('p', { class: 'surtitre' }, 'AUTRES FAÇONS DE T’ENTRAÎNER'),
      h('div', { class: 'rangee forge-v2-departs' },
        FM.btn('Version allégée', () => { const j = jourChoisi(); if (j) demarrer(FM.seanceAllegee(e, j)); }, 'geant', { disabled: !jourChoisi() }),
        FM.btn('Séance libre', () => demarrer(FM.seanceLibre()), 'geant')),
      h('p', { class: 'discret' }, 'Allégée : la séance choisie avec environ 60 % des séries et des charges −10 %, utile fatigué ou après une pause. Libre : tu choisis les exercices pendant la séance.'),
      FM.lien('#/mobilite', 'Mobilité et étirements (4 à 7 min) →', 'forge-program-link'));
    if (carte) carte.after(bloc); else vue.append(bloc);
    return vue;
  };
})(window);
