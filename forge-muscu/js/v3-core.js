/* V3 : données de la progression intelligente et des Paramètres.
   Les données restent dans « forge-muscu:v2 » au format 2 : la V3 ajoute seulement des champs.
   Ainsi, si la V2 est remise en ligne, elle relit tout (elle ignore simplement les champs V3).
   Au premier lancement de la V3, une copie de l'état V2 est gardée dans « forge-muscu:v2:copie-avant-v3 ». */
(function (root) {
  'use strict';
  const FM = root.FM;
  if (!FM || !FM.store || !FM.normaliser) return;

  const SEMAINE = 7 * 86400000;
  const COPIE_V2 = FM.store.CLE + ':copie-avant-v3';
  const objet = v => v && typeof v === 'object' && !Array.isArray(v);
  const tableau = v => (Array.isArray(v) ? v : []);
  const parmi = (v, liste, def) => (liste.includes(v) ? v : def);
  const nombre = (v, def, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
  const couleur = (v, def) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : def);

  FM.V3 = { SEMAINE, COPIE_V2 };
  FM.TYPES_DISQUES = [25, 20, 15, 10, 5, 2.5, 1.25, 1, 0.5];

  /* ---------- Valeurs par défaut ---------- */
  FM.cycleDefaut = () => ({ actif: true, semaines: 4, debut: FM.lundi(Date.now()).getTime() });
  FM.parametresDefaut = () => ({
    theme: { preset: 'forge', accent: '#c5f36b', fond: '#080c10', texte: 'auto' },
    taille: 'normal', animations: true, plateaux: true, arrondi: true
  });
  FM.materielReelDefaut = () => ({ halteres: { mode: 'pas', pas: 2, max: 50, liste: [] }, machine: 5 });
  FM.infoV3Defaut = () => ({ depuis: Date.now(), nouveautesVues: true, copie: false });

  function nettoyerCycle(c) {
    const d = FM.cycleDefaut();
    if (!objet(c)) return d;
    const debut = Number(c.debut);
    return {
      actif: c.actif !== false,
      semaines: Math.round(nombre(c.semaines, 4, 3, 6)),
      debut: Number.isFinite(debut) && debut > 0 ? FM.lundi(debut).getTime() : d.debut
    };
  }
  function nettoyerParametres(p) {
    const d = FM.parametresDefaut();
    if (!objet(p)) return d;
    const t = objet(p.theme) ? p.theme : {};
    return {
      theme: {
        preset: typeof t.preset === 'string' && /^[\w-]{1,30}$/.test(t.preset) ? t.preset : 'forge',
        accent: couleur(t.accent, d.theme.accent), fond: couleur(t.fond, d.theme.fond),
        texte: t.texte === 'auto' ? 'auto' : couleur(t.texte, 'auto')
      },
      taille: parmi(p.taille, ['normal', 'grand', 'tresgrand'], 'normal'),
      animations: p.animations !== false, plateaux: p.plateaux !== false, arrondi: p.arrondi !== false
    };
  }
  function nettoyerMateriel(m) {
    const d = FM.materielReelDefaut();
    if (!objet(m)) return d;
    const hl = objet(m.halteres) ? m.halteres : {};
    const liste = [...new Set(tableau(hl.liste).map(Number).filter(n => Number.isFinite(n) && n > 0 && n <= 100).map(n => Math.round(n * 100) / 100))].sort((a, b) => a - b).slice(0, 60);
    return {
      halteres: {
        mode: hl.mode === 'liste' && liste.length ? 'liste' : 'pas',
        pas: parmi(Number(hl.pas), [1, 1.25, 2, 2.5, 5], 2), max: Math.round(nombre(hl.max, 50, 5, 100)), liste
      },
      machine: parmi(Number(m.machine), [1, 2, 2.5, 5, 7.5, 10], 5)
    };
  }

  /* Remet le champ « degressive » sur des éléments de programme déjà nettoyés (même ordre, mêmes exercices). */
  function restaurerItems(dest, sources, lire) {
    const src = tableau(sources).filter(i => objet(i) && FM.EX[lire ? lire(i).exId : i.exId]);
    dest.forEach((it, i) => {
      const s = src[i] && (lire ? lire(src[i]) : src[i]);
      if (!it || !s || s.exId !== it.exId) return;
      if (s.degressive === true) it.degressive = true;
    });
  }
  function restaurerSeance(dest, src) {
    if (!dest || !objet(src)) return;
    if (src.decharge === true) dest.decharge = true;
    const entrees = tableau(src.exercices).filter(e => objet(e) && FM.EX[e.exId]);
    dest.exercices.forEach((e, i) => {
      const s = entrees[i];
      if (!s || s.exId !== e.exId || !e.prevu || !objet(s.prevu)) return;
      if (s.prevu.degressive === true) e.prevu.degressive = true;
    });
  }

  const normaliserAvant = FM.normaliser;
  FM.normaliser = function (d) {
    const etat = normaliserAvant.call(this, d);
    if (!objet(d)) return etat;
    etat.cycle = nettoyerCycle(d.cycle);
    etat.parametres = nettoyerParametres(d.parametres);
    etat.materielReel = nettoyerMateriel(d.materielReel);
    etat.plateauxIgnores = {};
    if (objet(d.plateauxIgnores)) for (const k in d.plateauxIgnores) if (FM.EX[k]) etat.plateauxIgnores[k] = Math.round(nombre(d.plateauxIgnores[k], 0, 0, 100000));
    const i3 = objet(d.infoV3) ? d.infoV3 : null;
    etat.infoV3 = i3 ? { depuis: nombre(i3.depuis, Date.now(), 0, 1e14), nouveautesVues: i3.nouveautesVues !== false, copie: !!i3.copie } : null;
    if (objet(d.programme) && Array.isArray(d.programme.jours) && etat.programme) {
      const sources = d.programme.jours.filter(objet);
      etat.programme.jours.forEach((j, k) => restaurerItems(j.items, sources[k] && sources[k].items));
    }
    if (etat.active && objet(d.active)) restaurerSeance(etat.active, d.active);
    const parId = new Map(tableau(d.seances).filter(objet).map(s => [s.id, s]));
    etat.seances.forEach(s => restaurerSeance(s, parId.get(s.id)));
    return etat;
  };

  const initialAvant = FM.etatInitial;
  FM.etatInitial = function () {
    const e = initialAvant.call(this);
    e.cycle = FM.cycleDefaut();
    e.parametres = FM.parametresDefaut();
    e.materielReel = FM.materielReelDefaut();
    e.plateauxIgnores = {};
    e.infoV3 = FM.infoV3Defaut();
    return e;
  };

  /* Premier lancement V3 : copie de l'état V2 tel qu'il était, puis annonce des nouveautés. */
  const chargerAvant = FM.store.charger;
  FM.store.charger = function () {
    let brutAvant = null;
    try { brutAvant = root.localStorage.getItem(FM.store.CLE); } catch (e) { /* stockage bloqué */ }
    const etat = chargerAvant.apply(this, arguments);
    if (etat && !etat.infoV3) {
      let copie = false;
      if (brutAvant) {
        try { if (root.localStorage.getItem(COPIE_V2) === null) root.localStorage.setItem(COPIE_V2, brutAvant); copie = true; } catch (e) { copie = false; }
      }
      /* Une installation neuve (aucune séance) n'a rien à découvrir. */
      etat.infoV3 = { depuis: Date.now(), nouveautesVues: !brutAvant && !(etat.seances || []).length, copie };
    }
    return etat;
  };

  /* Le format V1 ne connaît pas ces champs : on les retire du fichier de retour arrière. */
  const exporterV1Avant = FM.store.exporterV1;
  if (exporterV1Avant) FM.store.exporterV1 = function (etat) {
    const copie = Object.assign({}, etat);
    ['cycle', 'parametres', 'materielReel', 'plateauxIgnores', 'infoV3'].forEach(k => delete copie[k]);
    return exporterV1Avant.call(this, copie);
  };

  /* Copie V2 gardée sur l'appareil ? (pour le retour arrière) */
  FM.store.infoCopieV2 = function () {
    try {
      const brut = root.localStorage.getItem(COPIE_V2);
      if (!brut) return null;
      const d = JSON.parse(brut);
      return { seances: tableau(d.seances).length, brut };
    } catch (e) { return null; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
