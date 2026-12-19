/* Protection des données : copie avant remplacement massif, et récupération des copies de secours. */
(function (root) {
  'use strict';
  const FM = root.FM;
  if (!FM || !FM.store) return;
  const CLE = FM.store.CLE, VUES = CLE + ':recuperations-vues';
  const ls = root.localStorage;
  const lire = k => { try { return JSON.parse(ls.getItem(k)); } catch (e) { return null; } };
  const liste = v => (Array.isArray(v) ? v : []);
  const cles = prefixe => { try { return Object.keys(ls).filter(k => k.startsWith(CLE + ':' + prefixe)).sort(); } catch (e) { return []; } };
  /* V2 : les copies de secours faites par la V1 restent récupérables. */
  const clesSecours = () => { try { return Object.keys(ls).filter(k => k.startsWith(CLE + ':secours-') || (FM.store.CLE_V1 && k.startsWith(FM.store.CLE_V1 + ':secours-'))).sort(); } catch (e) { return []; } };

  /* Import ou restauration cloud qui ferait disparaître des séances : on garde l'ancien état (3 copies max). */
  const sauverAvant = FM.store.sauver;
  FM.store.sauver = function (etat) {
    try {
      const ancien = lire(CLE);
      const ids = new Set(liste(etat.seances).map(s => s.id));
      if (ids.size && liste(ancien && ancien.seances).filter(s => !ids.has(s.id)).length >= 2) {
        ls.setItem(CLE + ':avant-' + Date.now(), JSON.stringify(ancien));
        cles('avant-').slice(0, -3).forEach(k => ls.removeItem(k));
      }
    } catch (e) { /* plus de place : la sauvegarde normale reste prioritaire */ }
    return sauverAvant.call(this, etat);
  };

  /* Ajoute ce qui manque, sans jamais retirer ni écraser une donnée actuelle. */
  function fusionner(actuel, copie) {
    const unir = champ => {
      const ids = new Set(liste(actuel[champ]).map(x => x.id));
      return liste(actuel[champ]).concat(liste(copie[champ]).filter(x => !ids.has(x.id)));
    };
    /* Après une remise à zéro, l'état actuel est vierge : on reprend le profil et le programme de la copie. */
    const vierge = !liste(actuel.seances).length && !actuel.active;
    const base = vierge ? Object.assign({}, actuel, copie) : Object.assign({}, actuel);
    ['seances', 'cardio', 'mesures', 'nutrition', 'exosPerso', 'objectifs', 'mobilite'].forEach(c => { base[c] = unir(c); });
    base.seances.sort((a, b) => a.debut - b.debut);
    base.cibles = Object.assign({}, copie.cibles, actuel.cibles);
    base.active = actuel.active || copie.active || null;
    base.repos = null;
    return base;
  }

  /* Copie de secours qui contient le plus de données absentes de l'état actuel. */
  FM.chercherRecuperation = function (etat) {
    let meilleure = null;
    for (const cle of clesSecours()) {
      try {
        const copie = FM.normaliser(lire(cle));
        const manque = champ => { const ids = new Set(liste(etat[champ]).map(x => x.id)); return liste(copie[champ]).filter(x => !ids.has(x.id)).length; };
        const r = { cle, copie, seances: manque('seances'), autres: manque('cardio') + manque('mesures') + manque('nutrition') };
        if ((r.seances || r.autres) && (!meilleure || r.seances + r.autres > meilleure.seances + meilleure.autres)) meilleure = r;
      } catch (e) { /* copie réellement illisible */ }
    }
    return meilleure;
  };

  FM.recuperer = function (app, r) {
    const actuel = JSON.parse(JSON.stringify(app.etat));
    try { ls.setItem(CLE + ':avant-' + Date.now(), JSON.stringify(actuel)); } catch (e) { /* stockage plein */ }
    app.etat = FM.normaliser(fusionner(actuel, r.copie));
    app.sauver(); app.rendre();
    FM.toast('Données récupérées.');
  };

  function proposer() {
    const app = FM.app;
    if (!app || !app.etat) return;
    const r = FM.chercherRecuperation(app.etat);
    const vues = liste(lire(VUES));
    if (!r || vues.includes(r.cle)) return;
    FM.confirmer('Des données peuvent être récupérées',
      `Une copie de secours contient ${r.seances} séance(s) et ${r.autres} autre(s) entrée(s) absentes de l’application. Les ajouter ? Rien d’actuel ne sera supprimé.`,
      'Récupérer', () => FM.recuperer(app, r));
    /* La copie n'est jamais effacée ; on évite seulement de reposer la question à chaque ouverture. */
    try { ls.setItem(VUES, JSON.stringify(vues.concat(r.cle).slice(-20))); } catch (e) { /* rien */ }
  }

  const profilAvant = FM.vues.profil;
  FM.vues.profil = function (app) {
    const vue = profilAvant(app);
    const r = FM.chercherRecuperation(app.etat);
    if (r) vue.prepend(FM.carte(FM.h('h2', {}, 'Récupération de données'),
      FM.h('p', {}, `Une copie de secours contient ${r.seances} séance(s) et ${r.autres} autre(s) entrée(s) absentes.`),
      FM.btn('Récupérer ces données', () => FM.recuperer(app, r), 'primaire geant')));
    return vue;
  };

  root.addEventListener('load', () => setTimeout(proposer, 0));
})(window);
