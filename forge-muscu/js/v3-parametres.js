/* V3 : page Paramètres (apparence, séance, progression, matériel) et thème de couleurs au choix.
   Le thème réécrit à la volée toutes les couleurs de l'interface : couleur principale, fond, texte.
   Le thème « Forge » d'origine ne modifie rien. */
(function (root) {
  'use strict';
  const FM = root.FM, h = FM && FM.h;
  if (!FM || !FM.vues || !FM.V3) return;
  const doc = root.document;

  /* ===================== Couleurs ===================== */

  const hexVersRvb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rvbVersHex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const melanger = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const luminance = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  FM.contraste = (a, b) => { const x = luminance(hexVersRvb(a)), y = luminance(hexVersRvb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  function tsl(c) {
    const [r, g, b] = c.map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    const t = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [t * 60, s, l];
  }

  FM.THEMES = {
    forge: { nom: 'Forge (origine)', accent: '#c5f36b', fond: '#080c10' },
    braise: { nom: 'Braise', accent: '#ff7a2f', fond: '#0d0f12' },
    ocean: { nom: 'Océan', accent: '#38bdf8', fond: '#07111c' },
    violet: { nom: 'Améthyste', accent: '#b78cff', fond: '#0e0b16' },
    rubis: { nom: 'Rubis', accent: '#ff4d6d', fond: '#120a0d' },
    or: { nom: 'Or', accent: '#f5c542', fond: '#0f0d08' },
    menthe: { nom: 'Menthe', accent: '#3ee6a8', fond: '#08120f' },
    rose: { nom: 'Rose', accent: '#ff7ac6', fond: '#130a10' },
    ardoise: { nom: 'Ardoise claire', accent: '#2563eb', fond: '#eef1f5' },
    sable: { nom: 'Sable clair', accent: '#c2410c', fond: '#f6f1e7' }
  };

  /* Couleurs dérivées du thème choisi. */
  FM.paletteTheme = function (t) {
    const fond = hexVersRvb(t.fond), accent = hexVersRvb(t.accent);
    const clair = luminance(fond) > 0.35;
    const texteAuto = clair ? '#141a22' : '#f2f6f7';
    let texte = t.texte && t.texte !== 'auto' ? t.texte : texteAuto;
    if (FM.contraste(texte, t.fond) < 4.5) texte = texteAuto; // texte toujours lisible
    const tx = hexVersRvb(texte);
    const surAccent = FM.contraste('#101418', t.accent) >= FM.contraste('#ffffff', t.accent) ? '#101418' : '#ffffff';
    return {
      clair, fond: t.fond, accent: t.accent, texte, surAccent,
      carte: rvbVersHex(melanger(fond, tx, 0.045)), surface: rvbVersHex(melanger(fond, tx, 0.08)),
      surface2: rvbVersHex(melanger(fond, tx, 0.11)), bord: rvbVersHex(melanger(fond, tx, 0.18)),
      doux: (() => { let t = 0.58, c; do { c = rvbVersHex(melanger(fond, tx, t)); t += 0.04; } while (t < 0.95 && FM.contraste(c, rvbVersHex(fond)) < 4.6); return c; })(),
      accentClair: rvbVersHex(melanger(accent, [255, 255, 255], 0.3)), accentFonce: rvbVersHex(melanger(accent, fond, 0.25)),
      fondRvb: fond, texteRvb: tx, accentRvb: accent
    };
  };

  /* Couleurs codées en dur dans les feuilles de style d'origine. */
  const REF_FOND = hexVersRvb('#080c10'), REF_TEXTE = hexVersRvb('#f2f6f7');
  const REF_L = [luminance(REF_FOND), luminance(REF_TEXTE)];
  const COULEUR = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)/g;
  function lireCouleur(txt) {
    if (txt[0] === '#') {
      const x = txt.length === 4 ? '#' + [...txt.slice(1)].map(c => c + c).join('') : txt;
      return { rvb: hexVersRvb(x), a: 1 };
    }
    const n = txt.match(/[\d.]+/g).map(Number);
    return { rvb: n.slice(0, 3), a: n.length > 3 ? n[3] : 1 };
  }
  const ecrire = (rvb, a) => (a >= 1 ? rvbVersHex(rvb) : `rgba(${rvb.map(Math.round).join(',')},${a})`);
  /* Associe une couleur d'origine à son rôle, puis à sa nouvelle valeur. */
  function convertir(txt, pal) {
    const { rvb, a } = lireCouleur(txt);
    const [teinte, sat, l] = tsl(rvb);
    /* Noir pur des ombres : inchangé. */
    if (rvb.every(v => v === 0)) return txt;
    /* Verts de l'accent d'origine (teinte ~70 à 110°, saturés). */
    if (sat > 0.2 && teinte >= 60 && teinte <= 120) {
      if (l < 0.2) return ecrire(melanger(pal.fondRvb, pal.accentRvb, 0.14), a); // fonds teintés très sombres
      if (l < 0.3) return ecrire(melanger(pal.fondRvb, pal.accentRvb, 0.3), a);
      if (l > 0.75) return ecrire(hexVersRvb(pal.accentClair), a);
      return ecrire(pal.accentRvb, a);
    }
    /* Ancien orange de l'accent V1. */
    if (sat > 0.6 && teinte >= 15 && teinte <= 28 && l > 0.5 && l < 0.65) return ecrire(pal.accentRvb, a);
    /* Gris, fonds, textes : placés sur l'échelle fond → texte du nouveau thème. */
    if (sat < 0.3 || l < 0.12) {
      if (a < 1 && l > 0.9) return ecrire(pal.texteRvb, a); // voiles blancs → voiles de la couleur du texte
      if (a < 1 && l < 0.1) return ecrire(pal.fondRvb, a); // voiles sombres → voiles de la couleur du fond
      const t = Math.max(0, Math.min(1, (luminance(rvb) - REF_L[0]) / (REF_L[1] - REF_L[0])));
      const ajuste = Math.pow(t, 0.6); // l'échelle de luminance est très tassée dans les tons sombres
      return ecrire(melanger(pal.fondRvb, pal.texteRvb, ajuste), a);
    }
    /* Couleurs d'état (danger, alerte, réussite, or des rangs) : mêmes teintes, assombries sur fond clair pour rester lisibles. */
    if (pal.clair && l > 0.5 && a >= 0.5) return ecrire(melanger(rvb, [0, 0, 0], 0.4), a);
    return txt;
  }
  function reglesThemees(pal) {
    const out = [];
    const parcourir = (regles, prefixe, suffixe) => {
      for (const r of regles) {
        if (r.cssRules && r.media) { parcourir(r.cssRules, `@media ${r.media.mediaText}{`, '}'); continue; }
        if (r.cssRules && r.conditionText !== undefined) { parcourir(r.cssRules, `@supports ${r.conditionText}{`, '}'); continue; }
        if (!r.style || !r.selectorText) continue;
        const decl = [];
        for (let i = 0; i < r.style.length; i++) {
          const prop = r.style[i];
          if (prop.startsWith('--')) continue;
          const val = r.style.getPropertyValue(prop);
          if (!val || !COULEUR.test(val)) { COULEUR.lastIndex = 0; continue; }
          COULEUR.lastIndex = 0;
          const neuf = val.replace(COULEUR, m => convertir(m, pal));
          if (neuf !== val) decl.push(`${prop}:${neuf}${r.style.getPropertyPriority(prop) ? ' !important' : ''}`);
        }
        if (decl.length) out.push(`${prefixe}${r.selectorText}{${decl.join(';')}}${suffixe}`);
      }
    };
    for (const f of doc.styleSheets) {
      if (f.ownerNode && f.ownerNode.id === 'forge-theme') continue;
      let regles;
      try { regles = f.cssRules; } catch (e) { continue; }
      parcourir(regles, '', '');
    }
    return out;
  }

  FM.appliquerTheme = function (parametres) {
    const p = parametres || FM.parametresDefaut();
    const t = p.theme || FM.parametresDefaut().theme;
    const racine = doc.documentElement;
    racine.dataset.taille = p.taille || 'normal';
    racine.classList.toggle('forge-sans-animation', p.animations === false);
    let feuille = doc.getElementById('forge-theme');
    const origine = t.preset === 'forge' && t.accent === '#c5f36b' && t.fond === '#080c10' && (t.texte === 'auto' || !t.texte);
    const meta = doc.querySelector('meta[name="theme-color"]');
    if (origine) {
      if (feuille) feuille.textContent = '';
      ['--fond', '--carte', '--surface', '--surface2', '--bord', '--texte', '--doux', '--accent', '--sur-accent', '--danger', '--alerte', '--ok'].forEach(v => racine.style.removeProperty(v));
      racine.style.colorScheme = '';
      if (meta) meta.content = '#090b0f';
      FM.couleurAccent = '#c5f36b';
      return;
    }
    const pal = FM.paletteTheme(t);
    const vars = { '--fond': pal.fond, '--carte': pal.carte, '--surface': pal.surface, '--surface2': pal.surface2, '--bord': pal.bord, '--texte': pal.texte, '--doux': pal.doux, '--accent': pal.accent, '--sur-accent': pal.surAccent };
    if (pal.clair) Object.assign(vars, { '--danger': '#c62828', '--alerte': '#9a6300', '--ok': '#1d7a4a' });
    else ['--danger', '--alerte', '--ok'].forEach(v => racine.style.removeProperty(v));
    for (const k in vars) racine.style.setProperty(k, vars[k]);
    racine.style.colorScheme = pal.clair ? 'light' : 'dark';
    if (!feuille) { feuille = doc.createElement('style'); feuille.id = 'forge-theme'; doc.head.append(feuille); }
    feuille.textContent = reglesThemees(pal).join('\n') +
      `\nhtml,body{background-color:${pal.fond};color:${pal.texte}}` +
      `\n.btn.primaire,.forge-main-action{color:${pal.surAccent}}`;
    if (meta) meta.content = pal.fond;
    FM.couleurAccent = pal.accent;
  };

  /* Thème appliqué dès le chargement des données, avant le premier affichage. */
  const chargerAvant = FM.store.charger;
  FM.store.charger = function () {
    const etat = chargerAvant.apply(this, arguments);
    try { FM.appliquerTheme(etat && etat.parametres); } catch (e) { /* le thème d'origine reste */ }
    return etat;
  };

  /* Après un import ou une restauration, le thème suit les nouvelles données. */
  root.addEventListener('load', () => {
    const app = FM.app;
    if (!app || app.rendre.__forgeTheme) return;
    let signature = JSON.stringify(app.etat && app.etat.parametres);
    const rendreAvant = app.rendre;
    app.rendre = function () {
      const s = JSON.stringify(app.etat && app.etat.parametres);
      if (s !== signature) { signature = s; try { FM.appliquerTheme(app.etat.parametres); } catch (e) { /* thème inchangé */ } }
      return rendreAvant.apply(this, arguments);
    };
    app.rendre.__forgeTheme = true;
  });

  /* ===================== Page Paramètres ===================== */

  const champCouleur = (label, valeur, onchange) => h('label', { class: 'forge-v3-couleur' },
    h('input', { type: 'color', value: valeur, 'aria-label': label, oninput: ev => onchange(ev.target.value) }), h('span', {}, label));

  FM.vues.parametres = function (app, sous) {
    const e = app.etat, p = e.parametres, t = p.theme;
    let attente = 0;
    const enregistrer = () => {
      app.sauver();
      if (attente) return;
      attente = root.requestAnimationFrame(() => { attente = 0; FM.appliquerTheme(p); });
    };
    const vue = h('div', { class: 'forge-page forge-v3-parametres' }, h('p', { class: 'surtitre' }, 'RÉGLAGES'), h('h1', {}, 'Paramètres'));

    /* --- Apparence --- */
    const apercu = h('div', { class: 'forge-v3-apercu', 'aria-hidden': 'true' },
      h('strong', {}, 'Aperçu'), h('span', { class: 'forge-v3-apercu-btn' }, 'Commencer ma séance'), h('small', {}, 'Texte secondaire'));
    const pastilles = h('div', { class: 'forge-v3-themes', role: 'group', 'aria-label': 'Thèmes prêts à l’emploi' },
      Object.entries(FM.THEMES).map(([id, th]) => FM.btn([h('i', { style: `background:${th.fond};border-color:${th.accent}` }, h('b', { style: `background:${th.accent}` })), th.nom], () => {
        t.preset = id; t.accent = th.accent; t.fond = th.fond; t.texte = 'auto';
        enregistrer(); app.rendre();
      }, 'forge-v3-theme', { 'aria-pressed': String(t.preset === id) })));
    const pal = FM.paletteTheme(t);
    const avertissement = h('p', { class: 'discret forge-v3-contraste' });
    const verifier = () => {
      const c = FM.contraste(t.accent, t.fond);
      avertissement.textContent = c < 2.2 ? 'Attention : ta couleur principale se voit mal sur ce fond. Choisis-la plus claire ou plus foncée.' : `Lisibilité : bonne (contraste ${c.toFixed(1).replace('.', ',')}).`;
    };
    verifier();
    const perso = ch => v => { t[ch] = v; t.preset = 'perso'; verifier(); enregistrer(); };
    vue.append(FM.carte(h('h2', {}, 'Apparence'),
      h('p', { class: 'discret' }, 'Choisis un thème ou tes propres couleurs : toute l’application s’adapte.'),
      pastilles,
      h('h3', {}, 'Mes couleurs'),
      h('div', { class: 'forge-v3-couleurs' },
        champCouleur('Couleur principale', t.accent, perso('accent')),
        champCouleur('Fond', t.fond, perso('fond')),
        champCouleur('Texte', t.texte === 'auto' ? pal.texte : t.texte, perso('texte'))),
      avertissement,
      h('p', { class: 'discret' }, 'Le texte reste toujours lisible : si la couleur choisie se lit mal sur le fond, l’appli prend automatiquement du blanc ou du noir. Les alertes (douleur, danger) gardent leurs couleurs.'),
      apercu,
      h('h3', {}, 'Taille du texte'),
      FM.choix([['normal', 'Normale'], ['grand', 'Grande'], ['tresgrand', 'Très grande']], p.taille, v => { p.taille = v; enregistrer(); }, 'Taille du texte'),
      h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: !p.animations, onchange: ev => { p.animations = !ev.target.checked; enregistrer(); } }), 'Réduire les animations'),
      h('div', { class: 'rangee' }, FM.btn('Revenir aux couleurs d’origine', () => {
        e.parametres.theme = FM.parametresDefaut().theme; app.sauver(); FM.appliquerTheme(e.parametres); app.rendre();
      }))));

    /* --- Séance --- */
    const reg = e.reglages;
    const interrupteur = (cle, texte, apres) => h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: reg[cle], onchange: ev => { reg[cle] = ev.target.checked; app.sauver(); if (apres) apres(ev); } }), texte);
    const permission = 'Notification' in root ? root.Notification.permission : 'absente';
    vue.append(FM.carte(h('h2', {}, 'Séance et minuteur'),
      interrupteur('ecranAllume', 'Garder l’écran allumé pendant la séance', () => FM.ecran(false)),
      interrupteur('vibration', 'Vibrer à la fin du repos (écran allumé)'),
      interrupteur('notifications', 'Notification de fin de repos si l’appli est en arrière-plan', async () => {
        if (!reg.notifications) return;
        const r = 'Notification' in root ? await root.Notification.requestPermission() : 'denied';
        if (r !== 'granted') { reg.notifications = false; app.sauver(); FM.toast('Notifications non autorisées.'); app.rendre(); }
      }),
      permission === 'denied' ? h('p', { class: 'discret' }, 'Notifications bloquées : autorise-les dans les réglages du navigateur.') : null,
      FM.btn('Tester : repos de 10 secondes', () => { FM.timer.demarrer(10, 'Test du minuteur'); FM.toast('Repos de 10 secondes lancé.'); })));

    /* --- Progression --- */
    const c = e.cycle;
    vue.append(FM.carte(h('h2', {}, 'Progression'),
      h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: c.actif, onchange: ev => { c.actif = ev.target.checked; if (c.actif) c.debut = FM.lundi(Date.now()).getTime(); app.sauver(); } }), 'Semaine de décharge automatique après chaque cycle'),
      h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: p.plateaux, onchange: ev => { p.plateaux = ev.target.checked; app.sauver(); } }), 'Détecter les plateaux et proposer des solutions'),
      h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: p.arrondi, onchange: ev => { p.arrondi = ev.target.checked; app.sauver(); } }), 'Arrondir les charges proposées à mon matériel'),
      FM.lien('#/cycle', 'Durée du cycle et plateaux →', 'forge-program-link')));

    /* --- Matériel --- */
    const m = e.materielReel, hl = m.halteres;
    const d = e.disques || { barre: 20, disques: FM.TYPES_DISQUES.slice() };
    const memoDisques = () => { e.disques = { barre: d.barre, disques: d.disques.slice().sort((a, b) => b - a) }; app.sauver(); };
    const listeTexte = h('input', { type: 'text', inputmode: 'decimal', value: hl.liste.map(FM.fmt).join(' ; '), placeholder: 'ex. 2 ; 4 ; 6 ; 8 ; 10 ; 12,5 ; 15',
      onchange: ev => {
        const l = ev.target.value.split(/[;\s]+/).map(x => parseFloat(x.replace(',', '.'))).filter(n => Number.isFinite(n) && n > 0 && n <= 100);
        hl.liste = [...new Set(l.map(n => Math.round(n * 100) / 100))].sort((a, b) => a - b).slice(0, 60);
        hl.mode = hl.liste.length ? 'liste' : 'pas';
        app.sauver(); app.rendre();
      } });
    const carteMat = FM.carte(h('h2', { id: 'materiel' }, 'Mon matériel'),
      h('p', { class: 'discret' }, 'Sert à proposer des charges que tu peux vraiment charger, et à afficher les disques à mettre de chaque côté.'),
      h('h3', {}, 'Barre'),
      FM.choix([[20, '20 kg'], [15, '15 kg'], [10, '10 kg'], [5, '5 kg']], d.barre, v => { d.barre = v; memoDisques(); }, 'Poids de la barre'),
      h('h3', {}, 'Disques disponibles (par côté)'),
      FM.cases(FM.TYPES_DISQUES.map(x => [x, FM.fmt(x) + ' kg']), d.disques, () => memoDisques(), 'Disques disponibles'),
      h('h3', {}, 'Haltères'),
      FM.choix([['pas', 'Tous les X kg'], ['liste', 'Ma liste']], hl.mode, v => { hl.mode = v; app.sauver(); app.rendre(); }, 'Haltères'),
      hl.mode === 'liste'
        ? FM.champ('Poids de tes haltères (kg, séparés par ;)', listeTexte)
        : h('div', {},
          FM.choix([[1, '1 kg'], [1.25, '1,25 kg'], [2, '2 kg'], [2.5, '2,5 kg'], [5, '5 kg']], hl.pas, v => { hl.pas = v; app.sauver(); }, 'Écart entre deux haltères'),
          FM.stepper({ label: 'Haltère le plus lourd (kg)', valeur: hl.max, pas: 5, min: 5, max: 100, onchange: v => { hl.max = Math.round(v); app.sauver(); } })),
      h('h3', {}, 'Machines et poulies : écart entre deux plaques'),
      FM.choix([[1, '1 kg'], [2, '2 kg'], [2.5, '2,5 kg'], [5, '5 kg'], [7.5, '7,5 kg'], [10, '10 kg']], m.machine, v => { m.machine = v; app.sauver(); }, 'Écart des machines'));
    vue.append(carteMat);

    vue.append(FM.carte(h('h2', {}, 'Profil et données'),
      h('p', { class: 'discret' }, 'Objectif, jours, durée, matériel du programme, sauvegardes et retour arrière sont dans le Profil.'),
      FM.lien('#/profil', 'Ouvrir le Profil →', 'forge-program-link'),
      FM.lien('#/nouveautes', 'Nouveautés de la V3 →', 'forge-program-link')));

    if (sous === 'materiel') setTimeout(() => { const x = doc.getElementById('materiel'); if (x) x.scrollIntoView(); }, 0);
    return vue;
  };

  /* Accès : bouton dans l'en-tête et carte dans le Profil. */
  function boutonEntete() {
    const profil = doc.querySelector('header [data-profil]');
    if (!profil || doc.querySelector('header [data-parametres]')) return;
    const a = h('a', { href: '#/parametres', class: 'btn petit forge-v3-engrenage', 'data-parametres': '', 'aria-label': 'Paramètres', title: 'Paramètres' });
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>';
    profil.before(a);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boutonEntete, { once: true }); else boutonEntete();

  const profilAvant = FM.vues.profil;
  FM.vues.profil = function (app) {
    const vue = profilAvant(app);
    const carte = FM.carte(h('h2', {}, 'Paramètres'), h('p', { class: 'discret' }, 'Couleurs de l’application, taille du texte, minuteur, cycles et matériel.'),
      FM.lien('#/parametres', 'Ouvrir les Paramètres →', 'btn geant'));
    const titre = vue.querySelector('h1');
    if (titre) titre.after(carte); else vue.prepend(carte);
    /* Retour arrière V3 → V2 : la copie faite au passage en V3. */
    const copie = FM.store.infoCopieV2 && FM.store.infoCopieV2();
    if (copie) {
      const carteV2 = [...vue.querySelectorAll('h2')].find(x => x.textContent === 'Version 2 et retour arrière');
      const bloc = h('div', {}, h('h3', {}, 'Avant la V3'),
        h('p', { class: 'discret' }, `Une copie de tes données telles qu’elles étaient avant la V3 est gardée sur cet appareil (${copie.seances} séance(s)). La V3 n’a rien supprimé : elle a seulement ajouté des réglages.`),
        FM.btn('Télécharger la copie d’avant la V3', () => {
          FM.telecharger(`forge-muscu-avant-v3-${FM.cleJour(Date.now())}.json`, copie.brut);
          FM.toast('Copie téléchargée.');
        }, 'geant'));
      if (carteV2 && carteV2.closest('section')) carteV2.closest('section').append(bloc);
    }
    return vue;
  };

  /* ===================== Nouveautés V3 ===================== */

  const NOUVEAUTES_V3 = [
    ['Cycles et semaine de décharge', 'Après 4 semaines de travail (3 à 6 au choix), une semaine de décharge est proposée automatiquement : moins de séries et charges −10 %. Progression → Cycle et plateaux.'],
    ['Plateaux détectés', 'Quand un exercice ne progresse plus depuis 3 séances, l’appli te le signale et propose une solution : variante, nouvelle fourchette de répétitions ou repartir un peu plus léger.'],
    ['Remplacer pour toujours', 'Pendant la séance, « Remplacer » te demande si c’est pour cette fois ou pour toutes les prochaines séances.'],
    ['Séries dégressives et repos-pause', 'À la fin d’un exercice, « Finir fort » ajoute une dégressive (−20 %, sans repos) ou un repos-pause (15 s). Tu peux aussi prévoir une dégressive dans le programme.'],
    ['Charges adaptées à ton matériel', 'Les charges proposées tiennent compte de ta barre, de tes disques, de tes haltères et de tes machines. Pendant la séance, l’appli affiche les disques à mettre de chaque côté.'],
    ['Paramètres et couleurs', 'Nouvelle page Paramètres (roue dentée en haut) : couleurs de toute l’application au choix, taille du texte, minuteur, cycles et matériel.']
  ];
  const nouveautesAvant = FM.vues.nouveautes;
  FM.vues.nouveautes = function (app) {
    const e = app.etat;
    if (e.infoV3 && !e.infoV3.nouveautesVues) { e.infoV3.nouveautesVues = true; app.sauver(); }
    const v3 = h('div', {}, h('p', { class: 'surtitre' }, 'FORGE MUSCU V3'), h('h1', {}, 'Nouveautés de la V3'),
      NOUVEAUTES_V3.map(([titre, texte]) => FM.carte(h('h2', {}, titre), h('p', {}, texte))));
    if (!nouveautesAvant) return h('div', { class: 'forge-page' }, v3);
    const vue = nouveautesAvant(app);
    const retour = vue.querySelector('a.btn');
    if (retour) retour.after(v3); else vue.prepend(v3);
    const ancien = [...vue.querySelectorAll('h1')].find(x => x.textContent === 'Nouveautés');
    if (ancien) ancien.textContent = 'Déjà dans la V2';
    return vue;
  };

  root.addEventListener('load', () => setTimeout(() => {
    const app = FM.app;
    if (!app || !app.etat || !app.etat.infoV3 || app.etat.infoV3.nouveautesVues) return;
    /* La fenêtre V2 (reprise des données V1) passe d'abord : la page Nouveautés montre alors les deux. */
    if (app.etat.infoV2 && app.etat.infoV2.depuisV1 && !app.etat.infoV2.nouveautesVues) return;
    if (doc.querySelector('dialog')) return;
    const vu = () => { app.etat.infoV3.nouveautesVues = true; app.sauver(); };
    FM.modale('Forge Muscu passe en V3', [
      h('p', {}, 'Cycles avec semaine de décharge, plateaux détectés, séries dégressives, charges adaptées à ton matériel et couleurs de l’appli au choix.'),
      h('p', { class: 'discret' }, 'Tes données n’ont pas bougé. Une copie de l’état d’avant est gardée sur cet appareil.')
    ], [{ texte: 'Voir les nouveautés', classe: 'primaire', action: () => { vu(); app.aller('#/nouveautes'); } }, { texte: 'Plus tard', action: vu }]);
  }, 120));
})(typeof window !== 'undefined' ? window : globalThis);
