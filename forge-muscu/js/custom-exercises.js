/* V2 : exercices personnels (créés par l'utilisateur), utilisables dans le programme et les séances. */
(function (root) {
  'use strict';
  const FM = root.FM, h = FM.h;
  if (!FM || !FM.vues) return;

  const utilisations = (etat, id) => {
    const seances = etat.seances.filter(s => s.exercices.some(x => x.exId === id)).length + (etat.active && etat.active.exercices.some(x => x.exId === id) ? 1 : 0);
    const programme = etat.programme.jours.reduce((n, j) => n + j.items.filter(i => i.exId === id).length, 0);
    return { seances, programme };
  };

  function formulaire(app, existant) {
    const e = app.etat;
    const p = existant ? JSON.parse(JSON.stringify(existant)) : { id: 'perso_' + FM.uid(), nom: '', muscles: [], secondaires: [], materiel: [], mode: 'charge', uni: false, parHaltere: false, poly: false, inc: 2, consigne: '', creeLe: Date.now() };
    const muscles = Object.entries(FM.MUSCLES);
    const erreur = h('p', { class: 'alerte', role: 'alert', hidden: true });
    const enregistrer = () => {
      p.nom = nom.value.trim().slice(0, 60);
      p.consigne = consigne.value.trim().slice(0, 300);
      p.secondaires = p.secondaires.filter(m => !p.muscles.includes(m));
      if (p.mode === 'temps') p.parHaltere = false;
      const probleme = !p.nom ? 'Donne un nom à l’exercice.' : !p.muscles.length ? 'Choisis au moins un muscle principal.' : p.muscles.length > 3 ? 'Trois muscles principaux au maximum.' : null;
      if (probleme) { erreur.textContent = probleme; erreur.hidden = false; return false; }
      e.exosPerso = (e.exosPerso || []).filter(x => x.id !== p.id).concat(p);
      FM.enregistrerExosPerso(e.exosPerso);
      app.sauver(); app.rendre(); FM.toast(existant ? 'Exercice modifié.' : 'Exercice créé. Ajoute-le à ton programme ou pendant une séance.');
      return true;
    };
    const nom = h('input', { type: 'text', maxlength: 60, value: p.nom, placeholder: 'Ex. : Tirage poitrine prise serrée' });
    const consigne = h('textarea', { rows: 3, maxlength: 300, value: p.consigne, placeholder: 'Placement, amplitude, points de vigilance' });
    FM.modale(existant ? 'Modifier l’exercice' : 'Créer un exercice', [
      FM.champ('Nom', nom),
      h('h3', {}, 'Muscles principaux'), FM.cases(muscles, p.muscles, null, 'Muscles principaux'),
      h('h3', {}, 'Muscles secondaires (facultatif)'), FM.cases(muscles, p.secondaires, null, 'Muscles secondaires'),
      h('h3', {}, 'Comment tu le mesures'), FM.choix([['charge', 'Charge × répétitions'], ['reps', 'Répétitions (lest facultatif)'], ['temps', 'Durée (secondes)']], p.mode, v => { p.mode = v; }, 'Mesure'),
      h('h3', {}, 'Matériel nécessaire'), FM.cases(Object.entries(FM.MATERIEL), p.materiel, null, 'Matériel'),
      h('p', { class: 'discret' }, 'Aucun matériel coché = poids du corps.'),
      h('h3', {}, 'Particularités'),
      h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: p.uni, onchange: ev => { p.uni = ev.target.checked; } }), 'Un côté à la fois (répétitions par côté)'),
      h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: p.parHaltere, onchange: ev => { p.parHaltere = ev.target.checked; } }), 'Charge notée par haltère'),
      h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: p.poly, onchange: ev => { p.poly = ev.target.checked; } }), 'Mouvement polyarticulaire (plusieurs articulations)'),
      h('h3', {}, 'Augmentation de charge'), FM.choix([[0.5, '0,5 kg'], [1, '1 kg'], [1.25, '1,25 kg'], [2, '2 kg'], [2.5, '2,5 kg'], [5, '5 kg']], p.inc, v => { p.inc = v; }, 'Augmentation'),
      FM.champ('Consigne (facultatif)', consigne),
      erreur
    ], [{ texte: 'Enregistrer', classe: 'primaire', action: enregistrer }, { texte: 'Annuler' }]);
  }

  function supprimer(app, p) {
    const e = app.etat, u = utilisations(e, p.id);
    if (u.seances) {
      FM.modale('Suppression impossible', h('p', {}, `« ${p.nom} » apparaît dans ${u.seances} séance(s) de ton historique. Le supprimer effacerait ces séries : il est donc conservé. Tu peux le renommer si besoin.`));
      return;
    }
    FM.confirmer('Supprimer cet exercice ?', u.programme ? `Il sera aussi retiré de ton programme (${u.programme} fois). Aucune séance enregistrée ne l’utilise.` : 'Aucune séance enregistrée ne l’utilise.', 'Supprimer', () => {
      e.programme.jours.forEach(j => { j.items = j.items.filter(i => i.exId !== p.id); });
      delete e.cibles[p.id];
      e.exosPerso = e.exosPerso.filter(x => x.id !== p.id);
      FM.enregistrerExosPerso(e.exosPerso);
      app.sauver(); app.rendre(); FM.toast('Exercice supprimé.');
    }, true);
  }

  FM.vues.exosperso = function (app) {
    const e = app.etat, liste = e.exosPerso || [];
    return h('div', { class: 'forge-page' }, FM.lien('#/exercices', '← Exercices', 'btn'),
      h('h1', {}, 'Mes exercices'),
      h('p', { class: 'discret' }, 'Crée les exercices qui manquent dans la bibliothèque. Ils fonctionnent comme les autres : programme, séance, records, volume et progression.'),
      FM.btn('+ Créer un exercice', () => formulaire(app), 'primaire geant'),
      liste.length ? h('div', { class: 'liste' }, liste.map(p => {
        const u = utilisations(e, p.id);
        return FM.carte(h('h2', {}, p.nom),
          h('p', { class: 'discret' }, p.muscles.map(m => FM.MUSCLES[m]).join(', ') + (p.secondaires.length ? ' · aussi ' + p.secondaires.map(m => FM.MUSCLES[m]).join(', ') : '')),
          h('p', { class: 'discret' }, `${u.seances} séance(s) · ${u.programme ? 'dans le programme' : 'pas dans le programme'}`),
          h('div', { class: 'rangee' }, FM.lien('#/exercice/' + p.id, 'Voir la fiche', 'btn'), FM.btn('Modifier', () => formulaire(app, p)), FM.btn('Supprimer', () => supprimer(app, p), 'danger')));
      })) : FM.carte(h('p', {}, 'Aucun exercice personnel pour l’instant.')));
  };

  /* Accès depuis l'onglet Exercices de la page Séance. */
  const hubAvant = FM.vues.seanceHub;
  if (hubAvant) FM.vues.seanceHub = function (app, actif, sous) {
    const vue = hubAvant(app, actif, sous);
    if (actif === 'exercices' && !sous) {
      const n = (app.etat.exosPerso || []).length;
      const bloc = FM.carte(h('h2', {}, 'Mes exercices'), h('p', { class: 'discret' }, n ? `${n} exercice(s) personnel(s).` : 'Un exercice manque ? Crée-le.'),
        FM.lien('#/exosperso', n ? 'Gérer mes exercices' : 'Créer un exercice', 'btn geant'));
      const panneau = vue.querySelector('.forge-seance-panel');
      if (panneau) panneau.prepend(bloc); else vue.append(bloc);
    }
    return vue;
  };
})(window);
