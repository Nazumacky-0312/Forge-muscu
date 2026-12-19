/* V3 : progression intelligente.
   1. Cycles de 3 à 6 semaines suivis d'une semaine de décharge automatique.
   2. Détection des plateaux, avec des solutions concrètes.
   3. Remplacer un exercice pendant la séance : pour cette fois ou pour toutes les prochaines.
   4. Séries dégressives et repos-pause.
   5. Charges proposées arrondies au vrai matériel (barre + disques, haltères, machines). */
(function (root) {
  'use strict';
  const FM = root.FM, h = FM && FM.h;
  if (!FM || !FM.vues || !FM.vues.seance || !FM.V3) return;

  const SEMAINE = FM.V3.SEMAINE;
  const JOUR = 86400000;
  const INTENSIFS = ['degressive', 'repospause'];
  const r2 = n => Math.round(n * 100) / 100;
  const etatApp = () => (FM.app && FM.app.etat) || null;
  const params = etat => (etat && etat.parametres) || FM.parametresDefaut();

  /* ===================== Matériel réel et arrondis ===================== */

  /* Type de charge selon le matériel réellement utilisé pour cet exercice. */
  FM.typeCharge = function (ex, etat) {
    if (!ex || ex.mode === 'temps') return null;
    const mat = (etat && etat.profil && etat.profil.materiel) || [];
    const groupe = ex.equip.find(g => g.every(m => mat.includes(m))) || ex.equip[0] || [];
    if (ex.parHaltere || groupe.includes('halteres')) return 'halteres';
    if (groupe.includes('barre')) return 'barre';
    if (groupe.includes('poulie') || groupe.includes('machines')) return 'machine';
    return null;
  };

  const cacheBarre = new Map();
  function chargesBarre(d) {
    const cle = d.barre + '|' + d.disques.join(',');
    if (cacheBarre.has(cle)) return cacheBarre.get(cle);
    /* Sommes possibles d'un côté, au quart de kilo, avec autant de disques de chaque poids que nécessaire. */
    const unites = d.disques.map(p => Math.round(p * 4)).filter(u => u > 0);
    const MAX = 160 * 4, ok = new Uint8Array(MAX + 1);
    ok[0] = 1;
    for (let s = 1; s <= MAX; s++) for (const u of unites) if (u <= s && ok[s - u]) { ok[s] = 1; break; }
    const out = [];
    for (let s = 0; s <= MAX; s++) if (ok[s]) out.push(r2(d.barre + 2 * s / 4));
    cacheBarre.set(cle, out);
    return out;
  }
  const disquesDe = etat => (etat && etat.disques && etat.disques.disques) ? etat.disques : { barre: 20, disques: FM.TYPES_DISQUES.slice() };

  /* Charges réalisables pour cet exercice, ou null si aucune contrainte (poids du corps, lest, élastique). */
  FM.chargesPossibles = function (ex, etat) {
    const type = FM.typeCharge(ex, etat);
    if (!type) return null;
    const m = (etat && etat.materielReel) || FM.materielReelDefaut();
    const suite = (pas, max) => { const out = []; for (let k = 1; k * pas <= max + 1e-9; k++) out.push(r2(k * pas)); return out; };
    if (type === 'halteres') return m.halteres.mode === 'liste' && m.halteres.liste.length ? m.halteres.liste.slice() : suite(m.halteres.pas, m.halteres.max);
    if (type === 'machine') return suite(m.machine, 300);
    return chargesBarre(disquesDe(etat));
  };

  /* sens : 'haut' (la plus petite ≥ v), 'bas' (la plus grande ≤ v) ou 'proche'. */
  FM.ajusterCharge = function (liste, v, sens) {
    if (!liste || !liste.length || !(v > 0)) return v;
    if (sens === 'haut') { const x = liste.find(c => c >= v - 1e-9); return x === undefined ? liste[liste.length - 1] : x; }
    if (sens === 'bas') { let x = null; for (const c of liste) if (c <= v + 1e-9) x = c; return x === null ? liste[0] : x; }
    return liste.reduce((best, c) => (Math.abs(c - v) < Math.abs(best - v) ? c : best), liste[0]);
  };
  /* Arrondi selon le matériel si l'option est active, sinon selon l'incrément de l'exercice. */
  FM.chargeReelle = function (ex, etat, v, sens) {
    if (!(v > 0)) return 0;
    const liste = params(etat).arrondi ? FM.chargesPossibles(ex, etat) : null;
    if (liste) return FM.ajusterCharge(liste, v, sens);
    const pas = (ex && ex.inc) || 1, q = v / pas;
    return r2((sens === 'haut' ? Math.ceil(q - 1e-9) : sens === 'bas' ? Math.floor(q + 1e-9) : Math.round(q)) * pas);
  };

  /* Disques à mettre de chaque côté pour une charge totale. */
  FM.disquesPourCharge = function (kg, etat) {
    const d = disquesDe(etat);
    let reste = (kg - d.barre) / 2;
    if (reste < -1e-9) return null;
    const pris = [];
    for (const p of d.disques.slice().sort((a, b) => b - a)) {
      const n = Math.floor((reste + 1e-8) / p);
      if (n > 0) { for (let i = 0; i < n; i++) pris.push(p); reste = r2(reste - n * p); }
    }
    return { exact: Math.abs(reste) < 0.01, cote: pris, barre: d.barre };
  };

  /* ===================== Historique utile ===================== */

  const sansAllegees = seances => (seances || []).filter(s => !s.allegee);
  /* Les séries dégressives et repos-pause ne servent pas de référence pour la charge suivante. */
  const sansIntensifs = seances => (seances || []).map(s => (s.exercices.some(x => x.series.some(y => INTENSIFS.includes(y.type)))
    ? Object.assign({}, s, { exercices: s.exercices.map(x => Object.assign({}, x, { series: x.series.filter(y => !INTENSIFS.includes(y.type)) })) })
    : s));
  const chargeDuDernier = (seances, exId) => {
    const hist = FM.historiqueExercice(sansIntensifs(sansAllegees(seances)), exId);
    const d = hist[hist.length - 1];
    return d ? Math.max(0, ...d.series.map(s => s.kg || 0)) : 0;
  };

  /* ===================== Propositions arrondies au matériel ===================== */

  const proposerAvant = FM.proposer;
  FM.proposer = function (seances, exId, item) {
    const p = proposerAvant.call(this, sansIntensifs(seances), exId, item);
    const etat = etatApp(), ex = FM.EX[exId];
    if (!p || !etat || !ex || !params(etat).arrondi) return p;
    const liste = FM.chargesPossibles(ex, etat);
    if (!liste || !liste.length || !(p.cible && p.cible.kg > 0)) return p;
    const actuelle = chargeDuDernier(seances, exId);
    const note = kg => ` (${FM.fmt(kg)} kg : la charge la plus proche avec ton matériel.)`;
    if (p.type === 'charge' && actuelle > 0) {
      const plus = liste.find(c => c > actuelle + 1e-9 && c >= p.cible.kg - 1e-9) || liste.find(c => c > actuelle + 1e-9);
      if (plus === undefined) {
        return Object.assign({}, p, { type: 'reps', titre: 'Maximum de ton matériel atteint',
          raison: 'Tu as atteint la charge la plus lourde de ton matériel. Ajoute 1 ou 2 répétitions, ralentis la descente, ou passe à une variante plus difficile.',
          cible: { kg: actuelle, reps: Math.min(600, (item.max || p.cible.reps) + 2) } });
      }
      if (Math.abs(plus - p.cible.kg) > 1e-9) return Object.assign({}, p, { titre: `Monte à ${FM.fmt(plus)} kg`, raison: p.raison + note(plus), cible: { kg: plus, reps: p.cible.reps } });
      return p;
    }
    if ((p.type === 'baisse' || p.type === 'douleur') && actuelle > 0) {
      let bas = FM.ajusterCharge(liste, p.cible.kg, 'bas');
      if (bas >= actuelle) bas = [...liste].reverse().find(c => c < actuelle - 1e-9) || 0;
      if (!(bas > 0) || Math.abs(bas - p.cible.kg) < 1e-9) return p;
      return Object.assign({}, p, { titre: p.type === 'baisse' ? `Allège à ${FM.fmt(bas)} kg` : p.titre, raison: p.raison + note(bas), cible: { kg: bas, reps: p.cible.reps } });
    }
    return p;
  };

  /* La séance allégée reprend les charges réelles disponibles (vers le bas). */
  let dansAllegee = false;
  const allegeeAvant = FM.seanceAllegee;
  if (allegeeAvant) FM.seanceAllegee = function (etat, jour) {
    dansAllegee = true;
    let s;
    try { s = allegeeAvant.call(this, etat, jour); } finally { dansAllegee = false; }
    s.exercices.forEach(x => {
      const ex = FM.EX[x.exId];
      x.series = x.series.filter(y => !INTENSIFS.includes(y.type)).map(y => Object.assign({}, y, { kg: y.kg > 0 ? FM.chargeReelle(ex, etat, y.kg, 'bas') : 0 }));
      if (!x.series.length) x.series = [{ kg: 0, reps: x.prevu ? x.prevu.min : 8, fait: false }];
      if (x.prevu) { x.prevu = Object.assign({}, x.prevu, { series: x.series.length }); delete x.prevu.degressive; }
    });
    return s;
  };

  /* ===================== Séries dégressives prévues dans le programme ===================== */

  const chargeable = ex => !!ex && ex.mode !== 'temps' && (ex.mode === 'charge' || ex.lest);
  FM.serieDegressive = function (etat, ex, base) {
    const kg = base && base.kg > 0 ? FM.chargeReelle(ex, etat, base.kg * 0.8, 'bas') : 0;
    return { kg: !(base.kg > 0) ? 0 : kg < base.kg ? kg : r2(Math.max(0, base.kg - ((ex && ex.inc) || 2))), reps: base.reps, fait: false, type: 'degressive' };
  };
  const preparerAvant = FM.preparerEntree;
  FM.preparerEntree = function (etat, it) {
    const entree = preparerAvant.call(this, etat, it);
    const ex = FM.EX[it.exId];
    if (it.degressive && chargeable(ex) && entree.series.length && entree.series.length < 12) {
      /* La charge est recalculée à partir de la vraie dernière série, au moment de l'enchaîner. */
      entree.series.push(FM.serieDegressive(etat, ex, entree.series[entree.series.length - 1]));
    }
    return entree;
  };

  /* ===================== Cycles et décharge ===================== */

  FM.cycleEtat = function (etat, maintenant) {
    const c = (etat && etat.cycle) || FM.cycleDefaut();
    const lundi = FM.lundi(maintenant || Date.now()).getTime();
    const n = Math.round((lundi - c.debut) / SEMAINE);
    const L = c.semaines + 1;
    const k = ((n % L) + L) % L;
    return {
      actif: c.actif, semaines: c.semaines, longueur: L, semaine: k + 1, numero: Math.floor(n / L) + 1,
      enDecharge: c.actif && k === c.semaines,
      prochaineDecharge: lundi + (c.semaines - k) * SEMAINE
    };
  };
  FM.phaseCycle = function (semaine, semaines) {
    if (semaine > semaines) return { nom: 'Décharge', court: 'Repos actif', texte: 'Environ 60 % des séries et des charges −10 %. Tu récupères, tes articulations soufflent, et tu repars plus fort au cycle suivant. Ces séances ne comptent pas pour les propositions de charge.' };
    if (semaine === 1) return { nom: 'Mise en place', court: 'Départ', texte: 'Exécution propre, en gardant 2 à 3 répétitions en réserve.' };
    if (semaine === semaines) return { nom: 'Semaine la plus exigeante', court: 'Pic', texte: 'Vise le haut de ta fourchette, toujours sans douleur. La décharge arrive la semaine prochaine.' };
    return { nom: 'Construction', court: 'Montée', texte: 'Ajoute des répétitions ou de la charge quand l’appli te le propose.' };
  };

  /* Transforme une séance normale en séance de décharge. */
  FM.versDecharge = function (s, etat) {
    s.nom = s.nom + ' (décharge)';
    s.allegee = true;
    s.decharge = true;
    s.exercices.forEach(x => {
      const ex = FM.EX[x.exId];
      const travail = x.series.filter(y => !INTENSIFS.includes(y.type));
      const n = Math.max(1, Math.round(travail.length * 0.6));
      x.series = travail.slice(0, n).map(y => Object.assign({}, y, { kg: y.kg > 0 ? FM.chargeReelle(ex, etat, y.kg * 0.9, 'bas') : 0 }));
      if (!x.series.length) x.series = [{ kg: 0, reps: x.prevu ? x.prevu.min : 8, fait: false }];
      if (x.prevu) { x.prevu = Object.assign({}, x.prevu, { series: x.series.length }); delete x.prevu.degressive; }
    });
    return s;
  };

  let seanceNormaleUneFois = false;
  const nouvelleAvant = FM.nouvelleSeance;
  FM.nouvelleSeance = function (etat, jour) {
    const s = nouvelleAvant.apply(this, arguments);
    const normale = seanceNormaleUneFois;
    seanceNormaleUneFois = false;
    if (!dansAllegee && !normale && FM.cycleEtat(etat).enDecharge) FM.versDecharge(s, etat);
    return s;
  };

  /* ===================== Plateaux ===================== */

  function mesure(ex, passage) {
    const ser = passage.series.filter(s => !INTENSIFS.includes(s.type));
    if (!ser.length) return 0;
    if (ex.mode === 'temps') return Math.max(...ser.map(s => s.reps || 0));
    if (ser.some(s => s.kg > 0)) return Math.max(...ser.map(s => (s.kg || 0) * (1 + Math.min(s.reps || 0, 15) / 30)));
    return Math.max(...ser.map(s => s.reps || 0));
  }
  /* Plateau : aucun progrès depuis au moins 3 séances et au moins 2 semaines. */
  FM.plateau = function (seances, exId, maintenant) {
    const ex = FM.EX[exId];
    if (!ex) return null;
    const hist = FM.historiqueExercice(sansAllegees(seances), exId);
    if (hist.length < 4) return null;
    const dernier = hist[hist.length - 1];
    if (dernier.entree && dernier.entree.douleur) return null;
    let iBest = 0, best = -1;
    hist.forEach((p, i) => { const v = mesure(ex, p); if (v > best + 1e-9) { best = v; iBest = i; } });
    const depuis = hist.length - 1 - iBest;
    if (depuis < 3 || (maintenant || Date.now()) - hist[iBest].date < 14 * JOUR) return null;
    return { exId, passages: depuis, total: hist.length, meilleurLe: hist[iBest].date };
  };
  FM.plateaux = function (etat) {
    if (!params(etat).plateaux) return [];
    const ids = new Set();
    (etat.programme.jours || []).forEach(j => j.items.forEach(i => ids.add(i.exId)));
    const limite = Date.now() - 42 * JOUR;
    etat.seances.forEach(s => { if (s.debut >= limite) s.exercices.forEach(x => ids.add(x.exId)); });
    const ign = etat.plateauxIgnores || {};
    return [...ids].map(id => FM.plateau(etat.seances, id)).filter(p => p && !(ign[p.exId] && p.total < ign[p.exId] + 2));
  };

  const itemsDuProgramme = (etat, exId) => {
    const out = [];
    etat.programme.jours.forEach(j => j.items.forEach(it => { if (it.exId === exId) out.push(it); }));
    return out;
  };
  /* Nouvelle fourchette : on alterne entre travail lourd et travail plus long. */
  FM.nouvelleFourchette = function (it) {
    if (it.max <= 10) return { min: it.max, max: it.max + 4 };
    const min = Math.max(3, it.min - 4);
    return { min, max: Math.max(min + 2, it.min - 1) };
  };

  /* ===================== Remplacer : séance et/ou programme ===================== */

  FM.alternativesV3 = function (etat, exId) {
    const ex = FM.EX[exId];
    if (!ex) return [];
    const ids = FM.alternatives(exId, etat.profil.materiel);
    FM.EXERCICES.filter(x => x.perso && x.id !== exId && x.muscles[0] === ex.muscles[0]).forEach(x => { if (!ids.includes(x.id)) ids.push(x.id); });
    return ids;
  };
  FM.remplacerDansProgramme = function (etat, ancien, nouveau) {
    let n = 0;
    etat.programme.jours.forEach(j => j.items.forEach((it, k) => {
      if (it.exId !== ancien) return;
      const neuf = Object.assign(FM.item(nouveau, etat.profil), { series: it.series, repos: it.repos });
      if (it.degressive && chargeable(FM.EX[nouveau])) neuf.degressive = true;
      j.items[k] = neuf;
      n++;
    }));
    return n;
  };
  function remplacerEnSeance(app, a, entree, id) {
    const base = FM.item(id, app.etat.profil);
    const faites = entree.series.filter(s => s.fait).length;
    base.series = Math.max(1, ((entree.prevu && entree.prevu.series) || 3) - faites);
    const neuve = FM.preparerEntree(app.etat, base);
    if (entree.structureId) { neuve.structureId = entree.structureId; neuve.structureType = entree.structureType; }
    const i = a.exercices.indexOf(entree);
    if (faites || entree.douleur) {
      entree.series = entree.series.filter(s => s.fait);
      delete entree.structureId; delete entree.structureType;
      a.exercices.splice(i + 1, 0, neuve); a.index = i + 1;
    } else a.exercices[i] = neuve;
  }
  /* pourToujours : true (programme aussi), false (séance seulement) ou undefined (on demande). */
  FM.remplacerExercice = function (app, exId, options) {
    const e = app.etat, a = e.active, ex = FM.EX[exId];
    const entree = options && options.entree;
    FM.choisirExercice('Remplacer ' + ex.nom, FM.alternativesV3(e, exId), id => {
      const dansProgramme = itemsDuProgramme(e, exId).length > 0;
      const finir = toujours => {
        if (entree && a) remplacerEnSeance(app, a, entree, id);
        let n = 0;
        if (toujours) n = FM.remplacerDansProgramme(e, exId, id);
        app.sauver(); app.rendre();
        FM.toast(toujours && n ? `${FM.EX[id].nom} remplace ${ex.nom} dans ton programme (${n} séance${n > 1 ? 's' : ''}).` : `${FM.EX[id].nom} remplace ${ex.nom} pour cette séance.`);
      };
      const pourToujours = options && options.pourToujours;
      if (!entree) return finir(true);
      if (!dansProgramme || pourToujours === false || (a && a.libre)) return finir(false);
      if (pourToujours === true) return finir(true);
      FM.modale('Remplacer pour quand ?', [h('p', {}, `${FM.EX[id].nom} à la place de ${ex.nom}.`),
        h('p', { class: 'discret' }, 'Pour toujours : ton programme est modifié, l’historique de l’ancien exercice reste.')], [
        { texte: 'Pour cette séance seulement', classe: 'primaire', action: () => finir(false) },
        { texte: 'Pour toutes les prochaines séances', action: () => finir(true) },
        { texte: 'Annuler' }]);
    });
  };

  /* Actions proposées face à un plateau. */
  function actionsPlateau(app, p, entree) {
    const e = app.etat, ex = FM.EX[p.exId];
    const items = itemsDuProgramme(e, p.exId);
    const it = (entree && entree.prevu) || items[0] || FM.item(p.exId, e.profil);
    const kg = chargeDuDernier(e.seances, p.exId);
    const boutons = [FM.btn('Changer de variante', () => FM.remplacerExercice(app, p.exId, { entree, pourToujours: true }), 'petit')];
    if (ex.mode !== 'temps' && (kg > 0 || ex.mode === 'charge')) {
      const f = FM.nouvelleFourchette(it);
      boutons.push(FM.btn(`Fourchette ${it.min}–${it.max} → ${f.min}–${f.max}`, () => {
        items.forEach(x => { x.min = f.min; x.max = f.max; });
        if (entree && entree.prevu) { entree.prevu.min = f.min; entree.prevu.max = f.max; }
        if (kg > 0) {
          const cible = FM.chargeReelle(ex, e, f.min > it.min ? kg * 0.85 : kg * 1.08, f.min > it.min ? 'bas' : 'proche');
          e.cibles[p.exId] = { kg: cible, reps: f.min, depuis: Date.now() };
          if (entree) entree.series.forEach(s => { if (!s.fait && !INTENSIFS.includes(s.type)) { s.kg = cible; s.reps = f.min; } });
        }
        app.sauver(); app.rendre(); FM.toast('Nouvelle fourchette enregistrée dans ton programme.');
      }, 'petit'));
      if (kg > 0) {
        const bas = FM.chargeReelle(ex, e, kg * 0.9, 'bas');
        const reps = Math.min(it.max, it.min + 2);
        boutons.push(FM.btn(`Repartir à ${FM.fmt(bas)} kg`, () => {
          e.cibles[p.exId] = { kg: bas, reps, depuis: Date.now() };
          if (entree) entree.series.forEach(s => { if (!s.fait && !INTENSIFS.includes(s.type)) { s.kg = bas; s.reps = reps; } });
          app.sauver(); app.rendre(); FM.toast('Objectif enregistré : on repart un peu plus léger pour remonter.');
        }, 'petit'));
      }
    }
    boutons.push(FM.btn('Plus tard', () => {
      e.plateauxIgnores = e.plateauxIgnores || {};
      e.plateauxIgnores[p.exId] = p.total;
      app.sauver(); app.rendre();
    }, 'petit lien'));
    return boutons;
  }
  function cartePlateau(app, p, entree) {
    const ex = FM.EX[p.exId];
    return h('section', { class: 'forge-v3-plateau', 'aria-label': 'Plateau détecté' },
      h('strong', {}, entree ? `Plateau : pas de progrès depuis ${p.passages} séances` : `${ex.nom} : pas de progrès depuis ${p.passages} séances`),
      h('p', {}, `Meilleure performance le ${FM.dateCourte(p.meilleurLe)}. Ça arrive à tout le monde : choisis une solution.`),
      h('div', { class: 'rangee forge-v3-actions' }, actionsPlateau(app, p, entree)));
  }

  /* ===================== Séance ===================== */

  /* Minuteur : pas de repos avant une dégressive, 15 s avant un repos-pause. */
  const demarrerAvant = FM.timer.demarrer;
  FM.timer.demarrer = function (secondes, libelle) {
    const a = etatApp() && etatApp().active;
    if (a && a.exercices && a.exercices.length && typeof libelle === 'string' && libelle.startsWith('Ensuite')) {
      const en = a.exercices[Math.min(a.index, a.exercices.length - 1)];
      const suivante = en && en.series.find(x => !x.fait);
      if (suivante && suivante.type === 'degressive') {
        const faites = en.series.filter(x => x.fait), der = faites[faites.length - 1];
        if (der && der.kg > 0) Object.assign(suivante, { kg: FM.serieDegressive(etatApp(), FM.EX[en.exId], der).kg, reps: der.reps });
        FM.toast('Enchaîne la série dégressive tout de suite, sans repos.');
        return this.arreter();
      }
      if (suivante && suivante.type === 'repospause') return demarrerAvant.call(this, 15, 'Repos-pause : 15 s, puis quelques répétitions');
    }
    return demarrerAvant.apply(this, arguments);
  };

  function aideCharge(app, ex, s) {
    const e = app.etat, type = FM.typeCharge(ex, e);
    if (!type || !(s.kg > 0) || !params(e).arrondi) return '';
    if (type === 'barre') {
      const r = FM.disquesPourCharge(s.kg, e);
      if (!r) return `Moins lourd que la barre (${FM.fmt(disquesDe(e).barre)} kg).`;
      const cote = r.cote.length ? r.cote.map(FM.fmt).join(' + ') + ' kg' : 'aucun disque';
      return r.exact ? `Par côté : ${cote}` : `Pas exact avec tes disques. Plus proche : ${FM.fmt(FM.ajusterCharge(FM.chargesPossibles(ex, e), s.kg, 'proche'))} kg`;
    }
    const liste = FM.chargesPossibles(ex, e);
    if (liste && !liste.some(c => Math.abs(c - s.kg) < 1e-9)) return `${type === 'halteres' ? 'Haltère' : 'Charge'} le plus proche dans ton matériel : ${FM.fmt(FM.ajusterCharge(liste, s.kg, 'proche'))} kg`;
    return '';
  }

  const seanceAvant = FM.vues.seance;
  FM.vues.seance = function (app) {
    const vue = seanceAvant(app);
    const e = app.etat, a = e.active;
    if (!a || !a.echauffement || !a.exercices.length) return vue;
    const entree = a.exercices[Math.min(a.index, a.exercices.length - 1)];
    const ex = entree && FM.EX[entree.exId];
    if (!ex) return vue;

    if (a.decharge) {
      const info = [...vue.querySelectorAll('p.info')].find(p => p.textContent.startsWith('Séance allégée'));
      const txt = 'Semaine de décharge : moins de séries et charges −10 %. C’est voulu : tu récupères pour mieux progresser au prochain cycle.';
      if (info) info.textContent = txt; else vue.prepend(h('p', { class: 'info' }, txt));
    }

    /* Remplacer : pour cette séance ou pour toujours. */
    const btnRemplacer = [...vue.querySelectorAll('.rangee button')].find(b => b.textContent === 'Remplacer');
    if (btnRemplacer) btnRemplacer.replaceWith(FM.btn('Remplacer', () => FM.remplacerExercice(app, entree.exId, { entree })));

    /* Plateau sur l'exercice en cours. */
    if (!a.allegee) {
      const p = FM.plateaux(e).find(x => x.exId === entree.exId);
      if (p) {
        const prop = vue.querySelector('.proposition') || [...vue.querySelectorAll('p.info')].find(x => x.textContent.startsWith('Objectif accepté'));
        const carte = cartePlateau(app, p, entree);
        const titre = vue.querySelector('h1');
        if (prop && prop.parentNode === vue) prop.after(carte); else if (titre) titre.after(carte); else vue.append(carte);
      }
    }

    /* Aide charge (disques par côté, haltère disponible). */
    const active = vue.querySelector('.serie.active');
    const iCourante = entree.series.findIndex(s => !s.fait);
    if (active && iCourante >= 0 && (ex.mode === 'charge' || ex.lest)) {
      const aide = h('p', { class: 'forge-v3-aide-charge', 'aria-live': 'polite' }, aideCharge(app, ex, entree.series[iCourante]));
      const st = active.querySelector('.stepper');
      if (st) st.after(aide); else active.append(aide);
      const maj = () => setTimeout(() => { aide.textContent = aideCharge(app, ex, entree.series[iCourante]); }, 0);
      active.addEventListener('click', maj);
      active.addEventListener('input', maj);
      const s = entree.series[iCourante];
      if (INTENSIFS.includes(s.type)) {
        active.querySelector('h3')?.append(h('span', { class: 'forge-v3-tag' }, s.type === 'degressive' ? 'Dégressive' : 'Repos-pause'));
        active.prepend(h('p', { class: 'discret' }, s.type === 'degressive' ? 'Charge réduite, sans repos : va jusqu’à 1 ou 2 répétitions de la limite, sans douleur.' : 'Après 15 s de pause, fais quelques répétitions de plus avec la même charge.'));
      }
    }

    /* Finir fort : dégressive ou repos-pause, une fois les séries prévues terminées. */
    const faites = entree.series.filter(s => s.fait);
    const derniere = faites[faites.length - 1];
    if (iCourante < 0 && derniere && derniere.kg > 0 && chargeable(ex) && !a.allegee && !entree.douleur && entree.series.length < 12) {
      const ajouter = serie => {
        entree.series.push(serie);
        app.sauver(); app.rendre();
      };
      const bloc = h('section', { class: 'forge-v3-intensif', 'aria-label': 'Finir fort' },
        h('strong', {}, 'Finir fort (facultatif)'),
        h('div', { class: 'rangee' },
          FM.btn(`+ Dégressive (${FM.fmt(FM.serieDegressive(e, ex, derniere).kg)} kg)`, () => {
            FM.timer.arreter();
            ajouter(FM.serieDegressive(e, ex, derniere));
            FM.toast('Enchaîne tout de suite, sans repos.');
          }, 'petit'),
          FM.btn('+ Repos-pause', () => {
            ajouter({ kg: derniere.kg, reps: Math.max(2, Math.round((derniere.reps || 6) / 3)), fait: false, type: 'repospause' });
            FM.timer.demarrer(15, 'Repos-pause : 15 s, puis quelques répétitions');
          }, 'petit')),
        h('p', { class: 'discret' }, 'Dégressive : charge −20 % juste après la dernière série. Repos-pause : 15 s de pause puis quelques répétitions. À éviter en cas de douleur ou de grosse fatigue. Ces séries ne changent pas tes prochaines charges.'));
      const nav = vue.querySelector('.rangee.navigation');
      if (nav) nav.before(bloc); else vue.append(bloc);
    }
    return vue;
  };

  /* ===================== Programme : dégressive prévue ===================== */

  /* L'onglet Programme est affiché par le hub Séance (qui garde sa propre référence de la vue) :
     on complète donc la page rendue, quel que soit le chemin. */
  const programmeAvant = FM.vues.programme;
  FM.vues.programme = function (app) { return ajouterDegressives(programmeAvant(app), app); };
  const hubAvant = FM.vues.seanceHub;
  if (hubAvant) FM.vues.seanceHub = function (app, actif) {
    const vue = hubAvant.apply(this, arguments);
    return actif === 'programme' ? ajouterDegressives(vue, app) : vue;
  };
  function ajouterDegressives(vue, app) {
    const e = app.etat;
    if (vue.querySelector('.forge-v3-degressive')) return vue;
    const blocs = [...vue.querySelectorAll('.bloc')].filter(b => b.querySelector('h3'));
    if (!blocs.length) return vue;
    const jour = e.programme.jours.find(j => j.items.length === blocs.length && j.items.every((it, i) => FM.EX[it.exId] && blocs[i].querySelector('h3').textContent.endsWith(FM.EX[it.exId].nom)));
    if (!jour) return vue;
    jour.items.forEach((it, i) => {
      if (!chargeable(FM.EX[it.exId])) return;
      const ligne = h('label', { class: 'case forge-v3-degressive' },
        h('input', { type: 'checkbox', checked: !!it.degressive, onchange: ev => { if (ev.target.checked) it.degressive = true; else delete it.degressive; app.sauver(); } }),
        'Finir par une série dégressive (−20 %, sans repos)');
      const rangee = blocs[i].querySelector('.rangee');
      if (rangee) rangee.before(ligne); else blocs[i].append(ligne);
    });
    return vue;
  }

  /* ===================== Page Cycle et progression ===================== */

  FM.vues.cycle = function (app) {
    const e = app.etat, c = e.cycle, ce = FM.cycleEtat(e);
    const lundi = FM.lundi(Date.now()).getTime();
    const maj = () => { app.sauver(); app.rendre(); };
    const vue = h('div', { class: 'forge-page forge-v3-cycle' }, h('p', { class: 'surtitre' }, 'PLANIFICATION'), h('h1', {}, 'Cycle et plateaux'));

    const etapes = h('ol', { class: 'forge-v3-semaines', 'aria-label': 'Semaines du cycle' });
    for (let s = 1; s <= ce.longueur; s++) {
      const ph = FM.phaseCycle(s, ce.semaines);
      etapes.append(h('li', { class: (s === ce.semaine && ce.actif ? 'actuelle ' : '') + (s > ce.semaines ? 'decharge' : '') },
        h('strong', {}, 'S' + s), h('small', {}, s > ce.semaines ? 'Décharge' : ph.court)));
    }
    const phase = FM.phaseCycle(ce.semaine, ce.semaines);
    const carteCycle = FM.carte(
      h('h2', {}, ce.actif ? `Cycle ${Math.max(1, ce.numero)} · semaine ${ce.semaine} sur ${ce.longueur}` : 'Cycles désactivés'),
      etapes,
      ce.actif ? h('p', {}, h('strong', {}, phase.nom + ' : '), phase.texte) : h('p', { class: 'discret' }, 'Tes séances restent normales toutes les semaines. Active les cycles pour avoir une semaine de décharge automatique.'),
      ce.actif && !ce.enDecharge ? h('p', { class: 'discret' }, `Prochaine décharge : semaine du ${FM.dateCourte(ce.prochaineDecharge)}.`) : null);
    if (ce.actif) {
      if (ce.enDecharge) carteCycle.append(h('div', { class: 'rangee' },
        FM.btn('Repousser d’une semaine', () => { c.debut += SEMAINE; maj(); FM.toast('Décharge repoussée d’une semaine.'); }),
        FM.btn('Recommencer un cycle maintenant', () => FM.confirmer('Recommencer un cycle ?', 'La décharge de cette semaine est annulée et un nouveau cycle commence aujourd’hui.', 'Recommencer', () => { c.debut = lundi; maj(); }))));
      else carteCycle.append(h('div', { class: 'rangee' },
        FM.btn('Faire la décharge cette semaine', () => FM.confirmer('Décharge dès cette semaine ?', 'Utile si tu te sens fatigué, si tes charges baissent ou si plusieurs exercices stagnent. Le cycle suivant repartira ensuite.', 'Oui, cette semaine', () => { c.debut = lundi - c.semaines * SEMAINE; maj(); })),
        FM.btn('Recommencer à la semaine 1', () => FM.confirmer('Recommencer le cycle ?', 'La semaine en cours devient la semaine 1.', 'Recommencer', () => { c.debut = lundi; maj(); }))));
    }
    vue.append(carteCycle);

    vue.append(FM.carte(h('h2', {}, 'Réglages du cycle'),
      h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: c.actif, onchange: ev => { c.actif = ev.target.checked; if (c.actif) c.debut = lundi; maj(); } }), 'Semaine de décharge automatique'),
      h('h3', {}, 'Semaines de travail avant la décharge'),
      FM.choix([[3, '3'], [4, '4'], [5, '5'], [6, '6']], c.semaines, v => { const k = ce.semaine; c.semaines = v; c.debut = lundi - Math.min(k - 1, v - 1) * SEMAINE; maj(); }, 'Semaines de travail'),
      h('p', { class: 'discret' }, 'Pendant la décharge, la séance proposée à l’accueil est automatiquement allégée. Tu peux toujours lancer une séance normale si tu préfères.')));

    const pl = FM.plateaux(e);
    const cartePl = FM.carte(h('h2', {}, 'Plateaux'),
      h('p', { class: 'discret' }, 'Un exercice est en plateau quand il n’a pas progressé depuis au moins 3 séances et 2 semaines (charge, répétitions ou temps). Les séances allégées ne comptent pas.'));
    if (!params(e).plateaux) cartePl.append(h('p', {}, 'La détection est désactivée dans les Paramètres.'));
    else if (!pl.length) cartePl.append(h('p', { class: 'info' }, 'Aucun plateau pour l’instant : tu progresses.'));
    else {
      pl.forEach(p => cartePl.append(cartePlateau(app, p, null)));
      if (pl.length >= 3 && ce.actif && !ce.enDecharge) cartePl.append(h('p', { class: 'alerte' }, 'Plusieurs exercices stagnent : une semaine de décharge peut aider (bouton plus haut).'));
    }
    vue.append(cartePl);
    vue.append(FM.carte(h('h2', {}, 'Charges arrondies à ton matériel'),
      h('p', { class: 'discret' }, 'Les charges proposées tiennent compte de ta barre, de tes disques, de tes haltères et du pas de tes machines.'),
      FM.lien('#/parametres/materiel', 'Régler mon matériel →', 'forge-program-link')));
    return vue;
  };

  /* ===================== Accueil et hub Progression ===================== */

  const accueilAvant = FM.vues.accueil;
  FM.vues.accueil = function (app) {
    const vue = accueilAvant(app), e = app.etat;
    if (e.active) return vue;
    const ce = FM.cycleEtat(e);
    const pl = FM.plateaux(e);
    if (!ce.actif && !pl.length) return vue;
    const phase = FM.phaseCycle(ce.semaine, ce.semaines);
    const carte = h('section', { class: 'carte forge-v3-bandeau' + (ce.enDecharge ? ' decharge' : '') },
      ce.actif ? h('p', { class: 'surtitre' }, `CYCLE ${Math.max(1, ce.numero)} · SEMAINE ${ce.semaine}/${ce.longueur}`) : null,
      ce.actif ? h('strong', {}, ce.enDecharge ? 'Semaine de décharge' : phase.nom) : null,
      ce.actif ? h('p', {}, ce.enDecharge ? 'Ta séance est automatiquement allégée cette semaine (moins de séries, charges −10 %).' : phase.texte) : null,
      pl.length ? h('p', { class: 'forge-v3-alerte-plateau' }, `${pl.length} exercice${pl.length > 1 ? 's' : ''} en plateau : ${pl.slice(0, 3).map(p => FM.EX[p.exId].nom).join(', ')}${pl.length > 3 ? '…' : ''}`) : null,
      h('div', { class: 'rangee' },
        FM.lien('#/cycle', ce.actif ? 'Voir mon cycle →' : 'Voir les plateaux →', 'forge-program-link'),
        ce.enDecharge ? FM.btn('Séance normale quand même', () => {
          const select = vue.querySelector('.forge-day-select');
          const jours = e.programme.jours.filter(j => j.items.length);
          const jour = (select && jours.find(j => j.id === select.value)) || FM.prochainJour(e);
          if (!jour) return;
          seanceNormaleUneFois = true;
          app.demarrerSeance(jour);
          seanceNormaleUneFois = false;
        }, 'petit') : null));
    const lance = vue.querySelector('.forge-launch-card');
    if (lance) lance.before(carte); else vue.prepend(carte);
    return vue;
  };

  const progressionAvant = FM.vues.progression;
  if (progressionAvant) FM.vues.progression = function (app) {
    const vue = progressionAvant(app);
    const grille = vue.querySelector('.forge-progression-grid');
    if (grille) {
      const ce = FM.cycleEtat(app.etat), n = FM.plateaux(app.etat).length;
      const texte = (ce.actif ? `Semaine ${ce.semaine}/${ce.longueur}${ce.enDecharge ? ' (décharge)' : ''}` : 'Cycles désactivés') + ` · ${n ? n + ' plateau' + (n > 1 ? 'x' : '') : 'aucun plateau'}.`;
      grille.prepend(h('a', { class: 'forge-progression-card', href: '#/cycle', 'aria-label': 'Cycle et plateaux. ' + texte },
        h('span', { class: 'forge-progression-icon', 'aria-hidden': 'true' }, '◆'),
        h('span', { class: 'forge-progression-card-copy' }, h('strong', {}, 'Cycle et plateaux'), h('small', {}, texte)),
        h('span', { class: 'forge-progression-arrow' }, '→')));
    }
    return vue;
  };
})(typeof window !== 'undefined' ? window : globalThis);
