/* V2 : objectifs chiffrés (poids, mensuration, exercice) suivis avec les vraies données. */
(function (root) {
  'use strict';
  const FM = root.FM, h = FM.h;
  if (!FM || !FM.vues) return;

  const MESURES = { bras: 'Tour de bras', avantBras: 'Tour d’avant-bras', poitrine: 'Tour de poitrine', epaules: 'Tour d’épaules', tailleCorps: 'Tour de taille', cou: 'Tour de cou', cuisse: 'Tour de cuisse', mollet: 'Tour de mollet', hanches: 'Tour de hanches' };

  const derniereMesure = (e, cle) => {
    const l = (e.mesures || []).filter(m => m[cle] > 0).sort((a, b) => b.date - a.date);
    return l.length ? l[0][cle] : null;
  };
  /* Indicateur suivi pour un exercice : 1RM estimé si chargé, sinon répétitions ou secondes. */
  const indicateurExo = (e, exId) => {
    const ex = FM.EX[exId];
    const recs = FM.records(e.seances, exId);
    const trouver = cle => (recs.find(r => r.cle === cle) || {}).valeur || 0;
    if (ex.mode === 'charge' || trouver('e1rm') > 0) return { valeur: trouver('e1rm') || null, unite: 'kg (1RM estimé)' };
    return { valeur: trouver('reps') || null, unite: ex.mode === 'temps' ? 's' : 'rép.' };
  };
  FM.valeurObjectif = function (e, o) {
    if (o.type === 'poids') return { valeur: derniereMesure(e, 'poids'), unite: 'kg', nom: 'Poids de corps' };
    if (o.type === 'mesure') return { valeur: derniereMesure(e, o.cle), unite: 'cm', nom: MESURES[o.cle] || o.cle };
    const ex = FM.EX[o.cle];
    return Object.assign({ nom: ex ? ex.nom : 'Exercice' }, ex ? indicateurExo(e, o.cle) : { valeur: null, unite: '' });
  };

  function nouvelObjectif(app) {
    const e = app.etat;
    const o = { type: 'exercice', cle: '', cible: 0, echeance: null };
    const exos = [...new Set(e.seances.flatMap(s => s.exercices.map(x => x.exId)))].filter(id => FM.EX[id]);
    const zone = h('div');
    const cible = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: 0.5 });
    const echeance = h('input', { type: 'date' });
    const erreur = h('p', { class: 'alerte', role: 'alert', hidden: true });
    const dessiner = () => {
      if (o.type === 'exercice') {
        if (!exos.includes(o.cle)) o.cle = exos[0] || '';
        zone.replaceChildren(exos.length ? FM.champ('Exercice', h('select', { value: o.cle, onchange: ev => { o.cle = ev.target.value; } }, exos.map(id => h('option', { value: id }, FM.EX[id].nom))))
          : h('p', { class: 'discret' }, 'Termine d’abord une séance : l’objectif se base sur tes séries enregistrées.'),
          h('p', { class: 'discret' }, 'Exercice chargé : la cible est un 1RM estimé (kg). Sans charge : répétitions ou secondes.'));
      } else if (o.type === 'mesure') {
        if (!MESURES[o.cle]) o.cle = 'bras';
        zone.replaceChildren(FM.champ('Mensuration', h('select', { value: o.cle, onchange: ev => { o.cle = ev.target.value; } }, Object.entries(MESURES).map(([k, t]) => h('option', { value: k }, t)))));
      } else { o.cle = 'poids'; zone.replaceChildren(h('p', { class: 'discret' }, 'Basé sur ta dernière pesée (Progression → Poids & mensurations).')); }
    };
    dessiner();
    FM.modale('Nouvel objectif', [
      FM.choix([['exercice', 'Exercice'], ['poids', 'Poids'], ['mesure', 'Mensuration']], o.type, v => { o.type = v; dessiner(); }, 'Type d’objectif'),
      zone, FM.champ('Valeur visée', cible), FM.champ('Échéance (facultatif)', echeance), erreur
    ], [{ texte: 'Enregistrer', classe: 'primaire', action: () => {
      const v = Number(String(cible.value).replace(',', '.'));
      if (o.type === 'exercice' && !o.cle) { erreur.textContent = 'Aucun exercice disponible.'; erreur.hidden = false; return false; }
      if (!(v > 0) || v > 2000) { erreur.textContent = 'Indique une valeur visée valide.'; erreur.hidden = false; return false; }
      const actuel = FM.valeurObjectif(e, o).valeur;
      const obj = { id: FM.uid(), type: o.type, cle: o.cle, cible: v, depart: actuel, sens: actuel !== null && v < actuel ? 'baisse' : 'hausse',
        echeance: echeance.value ? new Date(echeance.value + 'T12:00').getTime() : null, creeLe: Date.now(), atteintLe: null };
      e.objectifs = (e.objectifs || []).concat(obj);
      app.sauver(); app.rendre(); FM.toast('Objectif enregistré.');
      return true;
    } }, { texte: 'Annuler' }]);
  }

  FM.vues.objectifs = function (app) {
    const e = app.etat, liste = e.objectifs || [];
    let change = false;
    const cartes = liste.map(o => {
      const { valeur, unite, nom } = FM.valeurObjectif(e, o);
      const atteint = valeur !== null && (o.sens === 'baisse' ? valeur <= o.cible : valeur >= o.cible);
      if (atteint && !o.atteintLe) { o.atteintLe = Date.now(); change = true; }
      const depart = o.depart !== null ? o.depart : valeur;
      const pct = valeur === null ? 0 : depart === o.cible ? 100 : Math.max(0, Math.min(100, (valeur - depart) / (o.cible - depart) * 100));
      const reste = o.echeance ? Math.ceil((o.echeance - Date.now()) / 864e5) : null;
      return FM.carte(h('h2', {}, nom),
        h('p', {}, valeur === null ? `Objectif : ${FM.fmt(o.cible)} ${unite}. Pas encore de valeur enregistrée.` : `${FM.fmt(Math.round(valeur * 10) / 10)} → ${FM.fmt(o.cible)} ${unite}`),
        h('div', { class: 'forge-v2-piste', role: 'img', 'aria-label': `Progression ${Math.round(pct)} %` }, h('i', { style: `width:${pct}%` })),
        h('p', { class: o.atteintLe ? 'info' : 'discret' }, o.atteintLe ? `Atteint le ${FM.dateCourte(o.atteintLe)} 🎯` : reste === null ? `${Math.round(pct)} % du chemin` : reste >= 0 ? `${Math.round(pct)} % · ${reste} jour(s) restant(s)` : `${Math.round(pct)} % · échéance dépassée, ajuste-la sans culpabiliser`),
        FM.btn('Supprimer', () => FM.confirmer('Supprimer cet objectif ?', 'Tes séances et mesures ne sont pas touchées.', 'Supprimer', () => { e.objectifs = e.objectifs.filter(x => x.id !== o.id); app.sauver(); app.rendre(); }, true), 'petit'));
    });
    if (change) app.sauver();
    return h('div', { class: 'forge-page' }, FM.lien('#/progression', '← Progression', 'btn'),
      h('p', { class: 'surtitre' }, 'CAP À TENIR'), h('h1', {}, 'Mes objectifs'),
      h('p', { class: 'discret' }, 'Fixe une cible chiffrée : la progression se met à jour avec tes séances et tes mesures.'),
      FM.btn('+ Nouvel objectif', () => nouvelObjectif(app), 'primaire geant'),
      cartes.length ? cartes : FM.carte(h('p', {}, 'Aucun objectif pour l’instant.')),
      h('p', { class: 'discret' }, 'Vise une progression régulière plutôt que rapide. Une perte de poids raisonnable tourne autour de 0,5 % du poids par semaine.'));
  };
})(window);
