/* Page Séance : regroupe les vues historiques sans dupliquer leurs fonctionnalités. */
(function (root) {
  'use strict';
  const FM = root.FM;
  if (!FM || !FM.vues || !FM.vues.programme || !FM.vues.exercices || !FM.vues.suivi) return;

  const h = FM.h;
  const vues = {
    programme: FM.vues.programme,
    exercices: FM.vues.exercices,
    suivi: FM.vues.suivi
  };
  const onglets = [
    ['programme', 'Programme'],
    ['exercices', 'Exercices'],
    ['suivi', 'Suivi']
  ];

  FM.vues.seanceHub = function (app, actif, sousOnglet) {
    const racine = h('div', { class: 'forge-seance-hub' });
    const entete = h('div', { class: 'forge-seance-heading' },
      h('p', { class: 'forge-seance-kicker' }, 'TON ESPACE D’ENTRAÎNEMENT'),
      h('h1', {}, 'Séance'),
      h('p', { class: 'discret' }, 'Programme, exercices et progression réunis au même endroit.')
    );
    const navigation = h('nav', {
      class: 'forge-seance-tabs',
      'aria-label': 'Rubriques de Séance'
    });

    onglets.forEach(([cle, titre]) => {
      const lien = h('a', {
        class: 'forge-seance-tab' + (actif === cle ? ' active' : ''),
        href: '#/' + cle,
        'aria-current': actif === cle ? 'page' : null
      }, titre);
      navigation.append(lien);
    });

    const contenu = vues[actif](app, sousOnglet || '');
    /* Le Programme réutilise les mêmes démonstrations 2D que la bibliothèque.
       Les cartes .carte/.bloc suivent le même ordre que programme.jours/items,
       comme dans l'éditeur de structures de séance. */
    if (actif === 'programme' && FM.animationExercice && FM.EX && app.etat && app.etat.programme) {
      const jours = app.etat.programme.jours || [];
      const cartes = contenu.querySelectorAll('.carte');
      jours.forEach((jour, jourIndex) => {
        const carte = cartes[jourIndex];
        if (!carte || !Array.isArray(jour.items)) return;
        const blocs = carte.querySelectorAll('.bloc');
        jour.items.forEach((item, itemIndex) => {
          const bloc = blocs[itemIndex];
          const exercice = item && FM.EX[item.exId];
          if (!bloc || !exercice || bloc.querySelector('.forge-program-exercise-visual')) return;
          const illustration = FM.animationExercice(exercice, true);
          if (!illustration) return;
          illustration.classList.add('forge-program-exercise-visual');
          illustration.setAttribute('aria-label', 'Démonstration 2D : ' + exercice.nom);
          bloc.prepend(illustration);
        });
      });
    }
    /* Repère explicitement les boutons d'édition pour leur appliquer un style mobile dédié. */
    contenu.querySelectorAll('button').forEach((button) => {
      if (button.textContent.trim() === 'Modifier') button.classList.add('forge-edit-program-button');
    });
    const panneau = h('section', { class: 'forge-seance-panel' }, contenu);
    racine.append(entete, navigation, panneau);
    return racine;
  };
})(typeof window !== 'undefined' ? window : globalThis);
