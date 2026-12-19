/* Sauvegarde locale, export et import.
   V2 : nouvelle clé « forge-muscu:v2 ». Au premier lancement, les données V1 sont reprises
   automatiquement. La clé V1 n'est jamais modifiée ni effacée : elle sert de retour arrière. */
(function (root) {
  'use strict';
  const FM = root.FM || (root.FM = {});
  const CLE = 'forge-muscu:v2';
  const CLE_V1 = 'forge-muscu:v1';
  const COPIE_V1 = CLE_V1 + ':copie-avant-v2';
  const VERSION = 2;
  const CLES_ANNEXES = ['forge-exercise-favorites-v1', 'forge-nutrition-favorites-v1', 'forge-body-rank-settings-v1'];

  FM.profilDefaut = () => ({
    prenom: '', objectif: 'muscle', niveau: 'intermediaire', jours: 3, joursSemaine: [1, 3, 5], duree: 45,
    materiel: [...FM.PRESETS.salle.materiel],
    priorites: ['pectoraux', 'epaules', 'avantbras', 'trapezes', 'abdos']
  });
  FM.reglagesDefaut = () => ({ son: false, ecranEteint: true, vibration: true, notifications: false, ecranAllume: true });

  FM.etatInitial = function () {
    const profil = FM.profilDefaut();
    return {
      version: VERSION, profil, reglages: FM.reglagesDefaut(), programme: FM.genererProgramme(profil), seances: [], cardio: [], cibles: {}, active: null, repos: null, dernierExport: null,
      exosPerso: [], objectifs: [], mobilite: [], disques: null, calendrier: { heure: '18:00' }, infoV2: { migreLe: null, depuisV1: false, nouveautesVues: true, controle: null }
    };
  };

  const objet = v => v && typeof v === 'object' && !Array.isArray(v);
  const nombre = (v, def, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
  const texte = (v, max) => (typeof v === 'string' ? v.slice(0, max || 500) : '');
  const parmi = (v, liste, def) => (liste.includes(v) ? v : def);
  const ident = v => (typeof v === 'string' && /^[\w-]{1,60}$/.test(v) ? v : FM.uid());
  const tableau = v => (Array.isArray(v) ? v : []);
  const dateOuNull = v => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);

  FM.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /* ---------- Exercices personnels ---------- */
  FM.estPerso = id => typeof id === 'string' && id.startsWith('perso_');
  function nettoyerExoPerso(p) {
    if (!objet(p) || !FM.estPerso(p.id) || !/^perso_[\w-]{1,50}$/.test(p.id)) return null;
    const nom = texte(p.nom, 60).trim();
    const muscles = [...new Set(tableau(p.muscles).filter(m => FM.MUSCLES[m]))].slice(0, 3);
    if (!nom || !muscles.length) return null;
    const mode = parmi(p.mode, ['charge', 'reps', 'temps'], 'charge');
    return {
      id: p.id, nom, muscles, secondaires: [...new Set(tableau(p.secondaires).filter(m => FM.MUSCLES[m] && !muscles.includes(m)))].slice(0, 4),
      materiel: [...new Set(tableau(p.materiel).filter(m => FM.MATERIEL[m]))], mode,
      uni: !!p.uni, parHaltere: mode !== 'temps' && !!p.parHaltere, poly: !!p.poly,
      inc: parmi(Number(p.inc), [0.5, 1, 1.25, 2, 2.5, 5], 2), consigne: texte(p.consigne, 300), creeLe: nombre(p.creeLe, Date.now(), 0, 1e14)
    };
  }
  /* Transforme un exercice personnel en fiche utilisable partout dans l'application. */
  FM.exoPersoVersEx = function (p) {
    const alternatives = FM.EXERCICES.filter(e => !e.perso && e.muscles[0] === p.muscles[0]).slice(0, 6).map(e => e.id);
    return {
      id: p.id, nom: p.nom, pattern: 'perso', muscles: p.muscles.slice(), secondaires: p.secondaires.slice(),
      equip: [p.materiel.slice()], mode: p.mode, niveau: 1,
      consignes: p.consigne ? [p.consigne] : ['Exercice créé par toi : mouvement contrôlé, amplitude sans douleur.'],
      erreurs: ['Aller trop vite ou chercher l’échec à chaque série.'], alternatives,
      poly: p.poly, inc: p.inc, uni: p.uni, lest: p.mode !== 'temps', parHaltere: p.parHaltere, perso: true
    };
  };
  /* Remplace tous les exercices personnels connus (sans changer la référence des listes). */
  FM.enregistrerExosPerso = function (liste) {
    for (let i = FM.EXERCICES.length - 1; i >= 0; i--) if (FM.EXERCICES[i].perso) FM.EXERCICES.splice(i, 1);
    for (const id of Object.keys(FM.EX)) if (FM.EX[id].perso) delete FM.EX[id];
    for (const p of liste) { const ex = FM.exoPersoVersEx(p); FM.EXERCICES.push(ex); FM.EX[ex.id] = ex; }
  };

  function nettoyerItem(i) {
    if (!objet(i) || !FM.EX[i.exId]) return null;
    const min = nombre(i.min, 8, 1, 600);
    return { exId: i.exId, series: Math.round(nombre(i.series, 3, 1, 12)), min, max: nombre(i.max, 12, min, 600), repos: Math.round(nombre(i.repos, 90, 0, 600)) };
  }
  function nettoyerSeance(s) {
    if (!objet(s) || !Number.isFinite(Number(s.debut))) return null;
    const out = {
      id: ident(s.id), jourId: texte(s.jourId, 60), nom: texte(s.nom, 80) || 'Séance', debut: Number(s.debut), fin: nombre(s.fin, Number(s.debut), 0, 1e14),
      note: texte(s.note, 1000), echauffement: !!s.echauffement, index: Math.round(nombre(s.index, 0, 0, 100)),
      exercices: tableau(s.exercices).filter(e => objet(e) && FM.EX[e.exId]).map(e => ({
        exId: e.exId, prevu: nettoyerItem(Object.assign({ exId: e.exId }, e.prevu)),
        ressenti: parmi(e.ressenti, ['facile', 'correct', 'difficile', 'echec'], null), douleur: !!e.douleur,
        series: tableau(e.series).filter(objet).map(x => ({ kg: nombre(x.kg, 0, 0, 1000), reps: Math.round(nombre(x.reps, 0, 0, 3600)), fait: !!x.fait }))
      }))
    };
    if (s.allegee) out.allegee = true;
    if (s.libre) out.libre = true;
    return out;
  }

  /* Valide et complète des données (chargement, import, migration). Accepte les formats V1 et V2. */
  FM.normaliser = function (d) {
    if (!objet(d) || (d.version !== 1 && d.version !== 2) || !objet(d.profil) || !Array.isArray(d.seances)) throw new Error('Ce fichier n’est pas une sauvegarde Forge Muscu compatible.');
    /* Les exercices personnels doivent exister avant de relire séances et programme. */
    const exosPerso = tableau(d.exosPerso).map(nettoyerExoPerso).filter(Boolean).slice(0, 200);
    FM.enregistrerExosPerso(exosPerso);
    const def = FM.profilDefaut();
    const p = d.profil;
    const jours = p.jours === 4 ? 4 : 3;
    let js = [...new Set(tableau(p.joursSemaine).map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort();
    if (js.length !== jours) js = FM.joursParDefaut(jours);
    const profil = {
      prenom: texte(p.prenom, 40), objectif: parmi(p.objectif, ['muscle', 'force', 'seche'], def.objectif),
      niveau: parmi(p.niveau, ['debutant', 'intermediaire', 'avance'], def.niveau), jours, joursSemaine: js,
      duree: parmi(Number(p.duree), [30, 45, 60], 45),
      materiel: Array.isArray(p.materiel) ? p.materiel.filter(m => FM.MATERIEL[m]) : def.materiel,
      priorites: Array.isArray(p.priorites) ? p.priorites.filter(m => FM.PRIORITES[m]) : def.priorites
    };
    const reglages = FM.reglagesDefaut();
    for (const k in reglages) if (objet(d.reglages) && typeof d.reglages[k] === 'boolean') reglages[k] = d.reglages[k];
    let programme;
    if (objet(d.programme) && Array.isArray(d.programme.jours)) {
      programme = {
        creeLe: texte(d.programme.creeLe, 40), manques: tableau(d.programme.manques).filter(m => FM.NOMS_MOUVEMENTS[m]),
        jours: d.programme.jours.filter(objet).map(j => ({ id: ident(j.id), nom: texte(j.nom, 60) || 'Séance', items: tableau(j.items).map(nettoyerItem).filter(Boolean) }))
      };
    } else programme = FM.genererProgramme(profil);
    const cibles = {};
    if (objet(d.cibles)) for (const k in d.cibles) {
      const c = d.cibles[k];
      if (FM.EX[k] && objet(c)) cibles[k] = { kg: nombre(c.kg, 0, 0, 1000), reps: Math.round(nombre(c.reps, 8, 1, 3600)), depuis: nombre(c.depuis, 0, 0, 1e14) };
    }
    const active = d.active ? nettoyerSeance(d.active) : null;
    let repos = null;
    if (active && objet(d.repos) && Number.isFinite(d.repos.fin)) repos = { fin: d.repos.fin, total: nombre(d.repos.total, 90, 1, 900), libelle: texte(d.repos.libelle, 100), signale: !!d.repos.signale };
    const info = objet(d.infoV2) ? d.infoV2 : {};
    const ctrl = objet(info.controle) ? info.controle : null;
    return {
      version: VERSION, profil, reglages, programme, cibles, active, repos,
      seances: d.seances.map(nettoyerSeance).filter(Boolean),
      cardio: tableau(d.cardio).filter(c => objet(c) && Number.isFinite(Number(c.date))).map(c => ({
        id: ident(c.id), date: Number(c.date), sport: texte(c.sport, 60) || 'Autre', duree: Math.round(nombre(c.duree, 1, 1, 1440)),
        intensite: Math.round(nombre(c.intensite, 5, 1, 10)), distance: nombre(c.distance, 0, 0, 2000), note: texte(c.note, 500)
      })),
      dernierExport: Number.isFinite(d.dernierExport) ? d.dernierExport : null,
      exosPerso,
      objectifs: tableau(d.objectifs).filter(o => objet(o) && ['poids', 'mesure', 'exercice'].includes(o.type)).slice(0, 50).map(o => ({
        id: ident(o.id), type: o.type, cle: texte(o.cle, 60), cible: nombre(o.cible, 0, 0, 2000), depart: o.depart === null || o.depart === undefined ? null : nombre(o.depart, 0, 0, 2000),
        sens: parmi(o.sens, ['hausse', 'baisse'], 'hausse'), echeance: dateOuNull(o.echeance), creeLe: nombre(o.creeLe, Date.now(), 0, 1e14), atteintLe: dateOuNull(o.atteintLe)
      })).filter(o => o.cible > 0 && (o.type !== 'exercice' || FM.EX[o.cle])),
      mobilite: tableau(d.mobilite).filter(m => objet(m) && Number.isFinite(Number(m.date))).slice(-1000).map(m => ({
        id: ident(m.id), date: Number(m.date), routine: texte(m.routine, 40), duree: Math.round(nombre(m.duree, 1, 1, 180))
      })),
      disques: objet(d.disques) ? {
        barre: parmi(Number(d.disques.barre), [5, 10, 15, 20], 20),
        disques: [...new Set(tableau(d.disques.disques).map(Number).filter(n => [25, 20, 15, 10, 5, 2.5, 1.25, 1, 0.5].includes(n)))]
      } : null,
      calendrier: { heure: objet(d.calendrier) && /^([01]\d|2[0-3]):[0-5]\d$/.test(d.calendrier.heure) ? d.calendrier.heure : '18:00' },
      infoV2: {
        migreLe: dateOuNull(info.migreLe), depuisV1: !!info.depuisV1, nouveautesVues: info.nouveautesVues !== false,
        controle: ctrl ? { ok: !!ctrl.ok, details: texte(ctrl.details, 500) } : null
      }
    };
  };

  /* Compte ce qui doit survivre à la migration, sur les données brutes. */
  const compter = d => ({
    seances: tableau(d && d.seances).length, cardio: tableau(d && d.cardio).length,
    mesures: tableau(d && d.mesures).length, nutrition: tableau(d && d.nutrition).length
  });
  const NOMS = { seances: 'séance(s)', cardio: 'activité(s)', mesures: 'mesure(s)', nutrition: 'repas' };

  const ls = () => root.localStorage;

  FM.store = {
    erreur: null,
    avertir: null,
    migration: null,
    CLE, CLE_V1, COPIE_V1, VERSION,
    /* Reprise V1 → V2. Ne touche jamais à la clé V1. Renvoie l'état migré ou null. */
    migrerDepuisV1(brut) {
      const d = JSON.parse(brut);
      try { if (ls().getItem(COPIE_V1) === null) ls().setItem(COPIE_V1, brut); } catch (e) { /* stockage plein : la clé V1 reste la référence */ }
      const etat = FM.normaliser(d);
      const avant = compter(d), apres = compter(etat);
      const pertes = Object.keys(avant).filter(k => apres[k] < avant[k]).map(k => `${avant[k] - apres[k]} ${NOMS[k]}`);
      etat.infoV2 = {
        migreLe: Date.now(), depuisV1: true, nouveautesVues: false,
        controle: { ok: !pertes.length, details: pertes.length ? 'Non reprises : ' + pertes.join(', ') + '. Elles restent dans la sauvegarde V1.' : `${apres.seances} séance(s), ${apres.cardio} activité(s), ${apres.mesures} mesure(s), ${apres.nutrition} repas repris.` }
      };
      this.migration = { avant, apres, ok: !pertes.length };
      return etat;
    },
    charger() {
      let brut = null, brutV1 = null;
      try { brut = ls().getItem(CLE); brutV1 = brut ? null : ls().getItem(CLE_V1); } catch (e) { this.erreur = 'Le stockage local est bloqué (navigation privée ?). Tes données ne seront pas conservées.'; }
      if (brut) {
        try { return FM.normaliser(JSON.parse(brut)); } catch (e) {
          try { ls().setItem(CLE + ':secours-' + Date.now(), brut); } catch (_) { /* rien à faire */ }
          this.erreur = 'La sauvegarde était illisible. Une copie de secours a été gardée sur cet appareil.';
        }
      } else if (brutV1) {
        try {
          const etat = this.migrerDepuisV1(brutV1);
          if (!this.sauver(etat)) this.erreur = 'Tes données V1 ont été lues mais la V2 n’a pas pu les enregistrer (stockage plein). Rien n’est perdu : la sauvegarde V1 est intacte. Exporte tes données.';
          return etat;
        } catch (e) {
          try { ls().setItem(CLE_V1 + ':secours-' + Date.now(), brutV1); } catch (_) { /* rien à faire */ }
          this.erreur = 'Tes anciennes données n’ont pas pu être reprises automatiquement. Elles sont intactes sur cet appareil et une copie de secours a été gardée.';
        }
      }
      return FM.etatInitial();
    },
    sauver(etat) {
      try { ls().setItem(CLE, JSON.stringify(etat)); return true; } catch (e) {
        if (this.avertir) this.avertir('Sauvegarde impossible : stockage plein ou bloqué. Exporte tes données.');
        return false;
      }
    },
    exporter(etat) {
      const annexes = {};
      for (const k of CLES_ANNEXES) { try { const v = ls().getItem(k); if (v !== null) annexes[k] = v; } catch (e) { /* stockage bloqué */ } }
      return JSON.stringify(Object.assign({ application: 'forge-muscu', exporteLe: new Date().toISOString() }, etat, { repos: null, annexes }), null, 1);
    },
    /* Ancien format, lisible par la V1 (retour arrière). Les exercices personnels n'y existent pas. */
    exporterV1(etat) {
      const copie = JSON.parse(JSON.stringify(etat));
      let retires = 0;
      const garder = x => { const ok = !FM.estPerso(x.exId); if (!ok) retires++; return ok; };
      copie.seances.forEach(s => { s.exercices = s.exercices.filter(garder); delete s.allegee; delete s.libre; });
      copie.seances = copie.seances.filter(s => s.exercices.length);
      copie.programme.jours.forEach(j => { j.items = j.items.filter(garder); });
      if (copie.active) copie.active = null;
      for (const k in copie.cibles) if (FM.estPerso(k)) delete copie.cibles[k];
      ['exosPerso', 'objectifs', 'mobilite', 'disques', 'calendrier', 'infoV2'].forEach(k => delete copie[k]);
      copie.version = 1;
      return { texte: this.exporter(copie), retires };
    },
    /* Données V1 encore présentes sur cet appareil ? */
    infoV1() {
      try {
        const brut = ls().getItem(CLE_V1);
        if (!brut) return null;
        const d = JSON.parse(brut);
        return { seances: tableau(d.seances).length, brut };
      } catch (e) { return null; }
    },
    /* Remet la V2 sur les données V1 de l'appareil. L'état V2 actuel est gardé en copie. */
    restaurerDepuisV1() {
      const info = this.infoV1();
      if (!info) throw new Error('Aucune donnée V1 sur cet appareil.');
      const actuel = ls().getItem(CLE);
      if (actuel) ls().setItem(CLE + ':copie-avant-retour-v1-' + Date.now(), actuel);
      return this.migrerDepuisV1(info.brut);
    },
    /* Favoris et réglages des rangs, rangés hors de l'état principal. */
    restaurerAnnexes(texteJson) {
      try {
        const a = (JSON.parse(texteJson) || {}).annexes || {};
        for (const k of CLES_ANNEXES) if (typeof a[k] === 'string' && a[k].length < 1e5) { JSON.parse(a[k]); ls().setItem(k, a[k]); }
      } catch (e) { /* annexes absentes ou illisibles : l'état principal reste importé */ }
    },
    importer(texteJson) {
      let d;
      try { d = JSON.parse(texteJson); } catch (e) { throw new Error('Fichier JSON illisible.'); }
      return FM.normaliser(d);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
