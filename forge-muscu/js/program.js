/* Génération du programme full body. */
(function (root) {
  'use strict';
  const FM = root.FM || (root.FM = {});
  const JAMBES = ['quadriceps', 'ischios', 'fessiers', 'mollets'];

  FM.joursParDefaut = n => (n === 4 ? [1, 2, 4, 5] : [1, 3, 5]); // 0 = dimanche

  /* [mouvements par ordre de préférence, importance, exercices préférés, obligatoire] */
  const S = (p, imp, pref, oblig) => ({ p: p.split(' '), imp, pref: pref ? pref.split(' ') : [], oblig: !!oblig });
  const MODELES = {
    A: [S('squat', 8, 'squat_barre goblet'), S('pouss_h', 9, 'dc_barre dc_halteres'), S('tir_v tir_h', 8, 'tirage_vertical tractions'),
      S('elev_lat arriere', 6, 'lat_halteres'), S('marteau', 6, 'curl_marteau', true), S('abd_flex gainage', 7, 'crunch_poulie crunch', true),
      S('avb_flex', 1, 'curl_poignets'), S('ischios', 3, 'leg_curl'), S('triceps', 2, 'triceps_poulie'), S('mollets', 2.5, 'mollets_assis mollets')],
    B: [S('hanche', 8, 'rdl_barre rdl_halteres'), S('pouss_inc pouss_h', 9, 'di_halteres'), S('tir_h', 8, 'rowing_poulie rowing_haltere'),
      S('shrug arriere', 6, 'shrug_halteres'), S('obliques', 7, 'pallof planche_lat', true), S('portage avb_flex', 5, 'farmer suspension'),
      S('mollets', 4, 'mollets mollets_assis'), S('triceps', 2, 'triceps_nuque'), S('ecarte', 1.5, 'pec_deck ecarte_poulie')],
    C: [S('fente squat', 8, 'fente_bulgare fentes'), S('pouss_v', 9, 'de_halteres'), S('ecarte dips pouss_h', 7, 'ecarte_poulie pec_deck dips'),
      S('tir_v tir_h', 8, 'tractions rowing_haltere'), S('marteau', 6, 'marteau_poulie curl_marteau', true), S('abd_bas gainage', 7, 'releve_suspendu releve_sol', true),
      S('arriere', 4, 'face_pull oiseau'), S('avb_ext', 1, 'ext_poignets curl_inverse'), S('squat', 3.5, 'presse_cuisses goblet')],
    D: [S('dips pouss_h', 9, 'dips presse_pecs pompes'), S('ischios hanche', 8, 'leg_curl nordic'), S('tir_h', 8, 'rowing_haltere rowing_barre'),
      S('elev_lat', 5, 'lat_poulie lat_halteres'), S('shrug arriere', 6, 'shrug_barre shrug_halteres'), S('gainage', 7, 'roulette planche', true),
      S('avb_ext avb_flex', 4, 'curl_inverse'), S('squat', 8.5, 'presse_cuisses goblet'), S('mollets', 3, 'mollets_assis mollets')]
  };

  FM.prescription = function (ex, profil) {
    const o = profil.objectif;
    let r;
    if (ex.mode === 'temps') r = { series: 3, min: 20, max: 45, repos: 60 };
    else if (ex.poly) {
      r = o === 'force' ? { series: 4, min: 4, max: 6, repos: 180 }
        : o === 'seche' ? { series: 3, min: 8, max: 12, repos: 90 }
          : { series: 3, min: 6, max: 10, repos: 120 };
      if (ex.mode === 'reps') Object.assign(r, { min: Math.max(r.min, 6), max: Math.max(r.max + 5, 15) });
    } else {
      r = o === 'force' ? { series: 3, min: 8, max: 12, repos: 90 }
        : o === 'seche' ? { series: 3, min: 12, max: 20, repos: 45 }
          : { series: 3, min: 10, max: 15, repos: 75 };
    }
    if (profil.niveau === 'debutant') r.series = Math.max(2, r.series - 1);
    return r;
  };

  FM.item = (exId, profil) => Object.assign({ exId }, FM.prescription(FM.EX[exId], profil));

  /* Durée estimée en minutes, échauffement compris. */
  FM.duree = function (items) {
    let s = 6 * 60;
    for (const it of items) {
      const ex = FM.EX[it.exId];
      if (!ex) continue;
      const travail = (ex.mode === 'temps' ? it.max : 35) * (ex.uni ? 2 : 1);
      s += it.series * travail + Math.max(0, it.series - 1) * it.repos + 60;
    }
    return Math.round(s / 60);
  };

  const estPrioritaire = (ex, prio) => ex.muscles.some(m => prio.includes(m) || (prio.includes('jambes') && JAMBES.includes(m)));
  const estJambesOuDos = ex => ex.muscles.some(m => m === 'dos' || JAMBES.includes(m));

  function choisir(slot, profil, dansJour, usage) {
    const mat = profil.materiel;
    const maxNiv = profil.niveau === 'debutant' ? 1 : 2;
    for (const strict of [true, false]) {
      for (const pat of slot.p) {
        const c = FM.EXERCICES.filter(e => !e.bib && e.pattern === pat && FM.faisable(e, mat) && !dansJour.has(e.id) && (!strict || e.niveau <= maxNiv));
        if (!c.length) continue;
        const score = e => {
          const i = slot.pref.indexOf(e.id);
          let s = i >= 0 ? 100 - i * 5 : 0;
          s -= (usage[e.id] || 0) * (e.pattern === 'marteau' ? 1 : 40); // variété sur la semaine
          if (e.equip[0].length) s += 20; // avec matériel : charge plus facile à faire progresser
          if (e.mode === 'temps' && e.pattern === 'tir_h') s -= 30;
          return s;
        };
        c.sort((a, b) => score(b) - score(a));
        return c[0];
      }
    }
    return null;
  }

  /*
   * V2 : volume hebdomadaire équilibré.
   * Cibles en « séries équivalentes » par semaine (principal = 1, secondaire = 0,5),
   * proportionnelles au temps disponible, plus hautes pour les priorités, plafonnées.
   */
  const CIBLES = { pectoraux: 12, epaules: 12, trapezes: 10, avantbras: 10, abdos: 10, dos: 12, biceps: 8, triceps: 8, quadriceps: 10, ischios: 8, fessiers: 8, mollets: 6 };
  const prioritaireMuscle = (m, prio) => prio.includes(m) || (prio.includes('jambes') && JAMBES.includes(m));
  FM.ciblesVolume = function (profil) {
    const f = Math.min(1.7, Math.max(0.5, (profil.jours * profil.duree) / (3 * 60)));
    const out = {};
    for (const m in CIBLES) {
      const prio = prioritaireMuscle(m, profil.priorites || []);
      const plafond = m === 'mollets' ? 12 : prio ? 20 : 16;
      out[m] = Math.round(Math.min(plafond, CIBLES[m] * f * (prio ? 1.35 : 1)) * 2) / 2;
    }
    return out;
  };
  const coutSerie = (it, ex) => ((ex.mode === 'temps' ? it.max : 35) * (ex.uni ? 2 : 1) + it.repos) / 60;

  FM.genererProgramme = function (profil) {
    const lettres = profil.jours === 4 ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C'];
    const usage = {};
    const manques = new Set();
    const prio = profil.priorites || [];
    const maxSeries = ex => (profil.niveau === 'debutant' ? 3 : ex.poly ? 5 : 4);
    /* 1. Choix des exercices de chaque séance (tous les emplacements) : 3 séries de départ sur les polyarticulaires, 2 ailleurs. */
    const jours = lettres.map(L => {
      const pris = new Set();
      const choix = [];
      for (const slot of MODELES[L]) {
        const ex = choisir(slot, profil, pris, usage);
        if (!ex) { if (slot.imp >= 5) manques.add(slot.p[0]); continue; }
        pris.add(ex.id);
        const it = FM.item(ex.id, profil);
        it.series = ex.poly && profil.niveau !== 'debutant' ? 3 : 2;
        choix.push({ it, ex, slot, score: slot.imp + (estPrioritaire(ex, prio) ? 2.5 : 0) });
      }
      choix.forEach(c => { usage[c.ex.id] = (usage[c.ex.id] || 0) + 1; });
      return { L, choix };
    });
    const cible = profil.duree;
    const duree = j => FM.duree(j.choix.map(c => c.it));
    /* Seule source directe d'un muscle sur la semaine : on la garde (évite les mollets à 0). */
    const seuleSource = c => c.ex.muscles.some(m => jours.reduce((n, j) => n + j.choix.filter(x => x.ex.muscles.includes(m)).length, 0) <= 1);
    /* 2. Trop long : on retire d'abord les exercices les moins importants. */
    for (const j of jours) {
      const retirable = () => j.choix.filter(c => !c.slot.oblig && !seuleSource(c)
        && !(estJambesOuDos(c.ex) && j.choix.filter(x => estJambesOuDos(x.ex)).length <= 2)).sort((a, b) => a.score - b.score)[0];
      while (duree(j) > cible + 1) {
        const faible = retirable();
        if (faible && faible.score < 6 && j.choix.length > 4) { j.choix = j.choix.filter(c => c !== faible); continue; }
        const reductible = j.choix.filter(c => c.it.series > 2).sort((a, b) => a.score - b.score)[0];
        if (reductible) { reductible.it.series--; continue; }
        if (faible && j.choix.length > 4) { j.choix = j.choix.filter(c => c !== faible); continue; }
        const longRepos = j.choix.filter(c => c.it.repos > 60).sort((a, b) => b.it.repos - a.it.repos)[0];
        if (longRepos) { longRepos.it.repos -= 15; continue; }
        break;
      }
    }
    /* 3. Temps restant : chaque série ajoutée va au muscle le plus en retard sur sa cible. */
    const cibles = FM.ciblesVolume(profil);
    const volume = () => {
      const v = Object.fromEntries(Object.keys(FM.MUSCLES).map(m => [m, 0]));
      for (const j of jours) for (const c of j.choix) {
        c.ex.muscles.forEach(m => { v[m] += c.it.series; });
        c.ex.secondaires.forEach(m => { v[m] += c.it.series * 0.5; });
      }
      return v;
    };
    for (let garde = 0; garde < 400; garde++) {
      const v = volume();
      let meilleur = null;
      for (const j of jours) {
        const reste = cible + 1 - duree(j);
        for (const c of j.choix) {
          if (c.it.series >= maxSeries(c.ex)) continue;
          const cout = coutSerie(c.it, c.ex);
          if (cout > reste) continue;
          let gain = 0;
          const apport = (m, q) => {
            if (!cibles[m]) return;
            const manque = Math.max(0, cibles[m] - v[m]);
            gain += Math.min(q, manque) * (manque / cibles[m]) / cibles[m] * (prioritaireMuscle(m, prio) ? 1.3 : 1);
          };
          c.ex.muscles.forEach(m => apport(m, 1));
          c.ex.secondaires.forEach(m => apport(m, 0.5));
          /* Trop au-dessus de la cible : on évite d'empiler. */
          if (c.ex.muscles.some(m => cibles[m] && v[m] >= cibles[m] * 1.15)) gain *= 0.2;
          if (c.ex.secondaires.some(m => cibles[m] && v[m] >= cibles[m] * 1.4)) gain *= 0.4;
          const valeur = gain / cout;
          if (gain > 0.001 && (!meilleur || valeur > meilleur.valeur)) meilleur = { c, valeur };
        }
      }
      if (!meilleur) break;
      meilleur.c.it.series++;
    }
    const sortie = jours.map(j => ({ id: 'j' + j.L, nom: 'Full body ' + j.L, items: j.choix.map(c => c.it) }));
    if (!sortie.some(j => j.items.some(i => FM.EX[i.exId].muscles.includes('dos') && FM.EX[i.exId].mode !== 'temps' && FM.EX[i.exId].pattern !== 'arriere'))) manques.add('dos');
    return { creeLe: new Date().toISOString(), jours: sortie, manques: [...manques] };
  };

  /* Séries hebdomadaires par muscle (principal = 1, secondaire = 0,5). */
  FM.volumeHebdo = function (programme, joursParSemaine) {
    const v = Object.fromEntries(Object.keys(FM.MUSCLES).map(m => [m, 0]));
    const n = programme.jours.length;
    if (!n) return v;
    const facteur = joursParSemaine / n;
    for (const j of programme.jours) for (const it of j.items) {
      const ex = FM.EX[it.exId];
      if (!ex) continue;
      ex.muscles.forEach(m => { v[m] += it.series * facteur; });
      ex.secondaires.forEach(m => { v[m] += it.series * 0.5 * facteur; });
    }
    for (const m in v) v[m] = Math.round(v[m] * 2) / 2;
    return v;
  };

  FM.NOMS_MOUVEMENTS = {
    squat: 'squat', pouss_h: 'développé', pouss_inc: 'développé incliné', pouss_v: 'poussée épaules', tir_v: 'tirage vertical', tir_h: 'rowing',
    elev_lat: 'élévations latérales', marteau: 'curl marteau', abd_flex: 'abdominaux', abd_bas: 'abdominaux', gainage: 'gainage',
    hanche: 'chaîne postérieure', shrug: 'trapèzes', portage: 'prise / avant-bras', obliques: 'obliques', fente: 'fentes',
    ecarte: 'isolation pectoraux', dips: 'dips', ischios: 'ischio-jambiers', dos: 'dos (ajoute une barre de traction, des élastiques ou des haltères)', avb_ext: 'avant-bras', avb_flex: 'avant-bras', arriere: 'arrière d’épaule'
  };
})(typeof window !== 'undefined' ? window : globalThis);
