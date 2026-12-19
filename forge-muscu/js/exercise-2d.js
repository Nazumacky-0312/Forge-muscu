/* Démonstrations 2D unifiées : conserve les illustrations animées historiques
   et complète automatiquement les exercices sans animation dédiée. */
(function (w) {
  'use strict';
  const FM = w.FM;
  if (!FM) return;
  const legacy = FM.animationExercice;
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  const ID_ASSETS = {
    dc_barre: 'bench-press', dc_halteres: 'dumbbell-chest-press',
    de_halteres: 'dumbbell-shoulder-press', lat_halteres: 'lateral-raises', fente_bulgare: 'bulgarian-split-squat', releve_suspendu: 'hanging-knee-raise',
    di_barre: 'incline-bench-press', di_halteres: 'incline-dumbbell-press',
    squat_pdc: 'bodyweight-squat', goblet: 'goblet-squat', presse_cuisses: 'leg-press',
    rdl_barre: 'romanian-deadlift', farmer: 'farmers-walk', suitcase: 'suitcase-carry',
    rowing_barre: 'bent-over-row', rowing_haltere: 'dumbbell-row',
    tirage_vertical: 'lat-pulldown', pull_up: 'pull-up',
    curl_barre: 'barbell-curl', curl_halteres: 'alternating-dumbbell-curl',
    curl_marteau: 'hammer-curls', triceps_poulie: 'tricep-pushdowns',
    presse_epaules: 'shoulder-press-machine', presse_halteres: 'dumbbell-shoulder-press',
    elevation_laterale: 'lateral-raises', oiseau: 'reverse-pec-deck',
    hip_thrust: 'hip-thrusts', hip_uni: 'single-leg-glute-bridge', leg_curl: 'leg-curl',
    extension_jambes: 'leg-extension', mollets_assis: 'seated-calf-raise',
    crunch: 'crunches', crunch_poulie: 'cable-crunch',
    dips: 'dips', pompes: 'push-up', planche: 'plank',
    deadlift: 'deadlift', roulette: 'ab-wheel-rollout',
    curl_poignets: 'wrist-curl', ext_poignets: 'dumbbell-reverse-wrist-curl', suspension: 'dead-hang',
    releve_sol: 'leg-raises',
    shrug_halteres: 'dumbbell-shrug', shrug_barre: 'shrugs', shrug_elastique: 'cable-shrug',
    ytw_sol: 'prone-y-raise', serviette: 'towel-wring',
    marteau_poulie: 'rope-hammer-curl',
    marteau_elastique: 'band-bicep-curl', curl_inverse: 'reverse-curl',
    woodchop: 'cable-woodchopper',
    presse_pecs: 'chest-press-machine', pompes_inclinees: 'incline-push-up',
    pompes_declinees: 'decline-push-up', ecarte_poulie: 'cable-fly-high-to-low',
    pec_deck: 'pec-deck', lat_poulie: 'cable-lateral-raise',
    lat_elastique: 'band-lateral-raise', face_pull: 'face-pulls',
    pec_deck_inverse: 'reverse-pec-deck', tirage_elastique: 'band-lat-pulldown',
    rowing_poulie: 'seated-cable-row', pompes_serrees: 'diamond-push-up',
        rowing_serviette: 'towel-row',
    nordic: 'nordic-hamstring-curl',
    pompes_piquees: 'pike-push-up', rowing_inverse: 'inverted-row', shrug_elastique: 'cable-shrug',
    planche: 'plank', planche_lat: 'side-plank', curl_serviette: 'hammer-curls'
  };
  // Cadrage mesuré sur chaque illustration CC0 (largeur, hauteur, x, y, l, h en pixels) :
  // la zone garde l'athlète et sa charge entiers, départ et fin compris, avec 5 % de marge.
  const CADRAGE = {
    'ab-wheel-rollout':[990,792,0,180,932,597], 'band-bicep-curl':[768,1024,224,0,304,1024], 'band-lat-pulldown':[768,1024,38,129,631,762],
    'band-lateral-raise':[768,1024,108,200,528,629], 'bench-press':[1536,512,230,0,1096,512], 'bent-over-row':[990,792,128,54,612,738],
    'bodyweight-squat':[886,886,231,10,558,876], 'bulgarian-split-squat':[886,886,68,0,686,872], 'cable-crunch':[768,1024,0,0,697,953],
    'cable-fly-high-to-low':[768,1024,22,202,712,596], 'cable-lateral-raise':[886,886,38,0,743,866], 'cable-shrug':[768,1024,0,0,768,1024],
    'cable-woodchopper':[990,792,65,0,706,792], 'calf-raises':[768,1024,296,0,303,1003], 'chest-press-machine':[990,792,111,0,658,792],
    'crunches':[1536,512,330,75,850,360], 'dead-bug':[1536,512,203,1,1074,504], 'dead-hang':[1536,1024,428,0,757,1024],
    'decline-push-up':[990,792,47,284,844,455], 'diamond-push-up':[1536,512,352,4,732,508], 'dips':[768,1024,154,23,440,982],
    'dumbbell-chest-press':[1536,512,391,0,738,512], 'dumbbell-fly':[1024,768,132,0,731,768], 'dumbbell-reverse-wrist-curl':[768,1024,95,109,586,850],
    'dumbbell-romanian-deadlift':[886,886,212,0,381,886], 'dumbbell-row':[970,808,103,56,723,709], 'dumbbell-shoulder-press':[768,1024,133,29,549,958],
    'dumbbell-shrug':[768,1024,185,0,407,1024], 'face-pulls':[886,886,46,0,840,882], 'farmers-walk':[886,886,242,2,440,872],
    'goblet-squat':[886,886,243,0,347,886], 'hammer-curls':[886,886,271,0,382,886], 'hanging-knee-raise':[768,1024,98,0,615,1013],
    'hip-thrusts':[990,792,157,209,756,546], 'incline-bench-press':[1536,512,549,2,462,510], 'incline-dumbbell-press':[1024,768,230,21,615,742],
    'incline-push-up':[886,886,50,104,772,681], 'inverted-row':[1024,768,114,0,781,672], 'lat-pulldown':[886,886,175,0,605,886],
    'lateral-raises':[990,792,133,0,663,792], 'leg-curl':[1536,512,315,0,809,482], 'leg-press':[768,1024,0,166,768,705],
    'leg-raises':[1536,512,318,0,870,512], 'nordic-hamstring-curl':[990,792,132,70,730,704], 'overhead-press':[768,1024,116,0,594,1024],
    'overhead-triceps-extension':[768,1024,220,0,279,1024], 'pallof-press':[990,792,31,0,895,792], 'pec-deck':[886,886,79,0,746,886],
    'pike-push-up':[940,836,117,226,661,565], 'plank':[1536,1024,130,395,1260,540], 'prone-y-raise':[1024,768,6,135,1018,547],
    'pull-up':[768,1024,125,12,605,1012], 'push-up':[1536,512,259,18,995,494], 'reverse-curl':[768,1024,51,9,672,1015],
    'reverse-lunge':[768,1024,65,37,571,907], 'reverse-pec-deck':[886,886,129,2,634,862], 'romanian-deadlift':[970,808,289,0,379,808],
    'rope-hammer-curl':[768,1024,109,0,583,998], 'seated-cable-row':[990,792,102,0,828,788], 'seated-calf-raise':[886,886,158,35,549,851],
    'shoulder-press-machine':[768,1024,49,19,656,1005], 'shrugs':[768,1024,20,41,720,980], 'side-plank':[1983,793,425,151,1141,605],
    'single-leg-glute-bridge':[1536,512,243,7,1043,503], 'squat':[768,1024,233,195,326,649], 'suitcase-carry':[768,1024,95,0,534,1024],
    'towel-row':[768,1024,49,13,697,951], 'towel-wring':[768,1024,45,0,668,1024], 'tricep-pushdowns':[768,1024,139,0,506,1024],
    'wrist-curl':[768,1024,73,138,615,792]
  };
  const POSE_TENUE = new Set(['dead-hang', 'plank', 'side-plank']);

  const NAME_ASSETS = [
    [/planche laterale|side plank/, 'side-plank'], [/planche|gainage|plank/, 'plank'],
    [/suspension|dead hang/, 'dead-hang'], [/pompe.*piquee|pike push up/, 'pike-push-up'],
    [/developpe couché.*haltere|dumbbell chest press/, 'dumbbell-chest-press'],
    [/developpe couché au sol.*haltere|floor press/, 'dumbbell-floor-press'],
    [/developpe couché.*barre|bench press/, 'bench-press'],
    [/developpe incliné.*haltere|incline dumbbell press/, 'incline-dumbbell-press'],
    [/developpe incliné.*barre|incline press/, 'incline-bench-press'],
    [/dead bug/, 'dead-bug'], [/pallof press/, 'pallof-press'],
    [/fente arriere|fentes arriere|reverse lunge/, 'reverse-lunge'],
    [/extension triceps au dessus de la tete|overhead triceps extension/, 'overhead-triceps-extension'],
    [/squat|goblet/, 'squat'], [/presse.*cuisse|leg press/, 'leg-press'],
    [/souleve de terre roumain.*barre|barbell romanian deadlift/, 'romanian-deadlift'],
    [/souleve de terre roumain|romanian deadlift/, 'dumbbell-romanian-deadlift'],
    [/souleve de terre|deadlift/, 'deadlift'],
    [/marche du fermier|farmer.?s walk|farmer carry/, 'farmers-walk'],
    [/marche valise|suitcase carry/, 'suitcase-carry'],
    [/rowing.*haltere|dumbbell row/, 'dumbbell-row'],
    [/rowing|tirage horizontal|seated row/, 'seated-cable-row'],
    [/tirage vertical élastique|band lat pulldown/, 'band-lat-pulldown'],
    [/tirage vertical|lat pulldown/, 'lat-pulldown'],
    [/traction|pull up/, 'pull-up'], [/curl marteau|hammer curl/, 'hammer-curls'],
    [/curl.*barre|barbell curl/, 'barbell-curl'],
    [/curl.*poulie|cable curl/, 'cable-curl'],
    [/curl inversé|reverse curl/, 'reverse-curl'],
    [/elevation latérale|lateral raise/, 'lateral-raises'],
    [/developpe militaire.*machine|shoulder press machine/, 'shoulder-press-machine'],
    [/developpe militaire|overhead press/, 'overhead-press'],
    [/ecarte.*poulie|cable crossover/, 'cable-fly-high-to-low'],
    [/ecarte.*haltere|dumbbell fly/, 'dumbbell-fly'],
    [/face pull/, 'face-pulls'], [/hip thrust/, 'hip-thrusts'], [/pont fessier/, 'glute-bridge'],
    [/leg curl|ischio.*machine/, 'leg-curl'], [/leg extension|extension.*genou/, 'leg-extension'],
    [/mollet assis|seated calf raise/, 'seated-calf-raise'], [/mollet|calf raise/, 'calf-raises'], [/crunch.*poulie|cable crunch/, 'cable-crunch'],
    [/crunch|abdominal/, 'crunches'], [/pompe inclinee|incline push up/, 'incline-push-up'],
    [/pompe declinee|decline push up/, 'decline-push-up'],
    [/pompe|push up/, 'push-up'],
  ];

  function assetFor(ex) {
    if (ex.asset) return ex.asset;
    if (ID_ASSETS[ex.id]) return ID_ASSETS[ex.id];
    const name = normalize(ex.nom || ex.name);
    for (const [pattern, slug] of NAME_ASSETS) if (pattern.test(name)) return slug;
    const direct = name.replace(/\s+/g, '-');
    return direct.length > 2 ? direct : '';
  }

  function motionFor(ex) {
    const name = normalize((ex.nom || ex.name || '') + ' ' + (ex.id || ''));
    if (/farmer|marche|carry|suitcase/.test(name)) return 'carry';
    if (/squat|fente|lunge|presse cuisse|step up/.test(name)) return 'squat';
    if (/deadlift|souleve|romanian|hip thrust|good morning|extension hanche/.test(name)) return 'hinge';
    if (/curl|flexion coude|poignet/.test(name)) return 'curl';
    if (/elevation|raise|oiseau|lateral|ytw/.test(name)) return 'raise';
    if (/rowing|tirage|traction|face pull/.test(name)) return 'pull';
    if (/developpe|presse|pompe|push|dip|extension triceps/.test(name)) return 'push';
    if (/planche|gainage|plank|dead bug|bird dog|suspension|dead hang/.test(name)) return 'hold';
    if (/rotation|woodchop|torsion|serviette/.test(name)) return 'rotate';
    if (/mollet|calf/.test(name)) return 'calf';
    return 'flow';
  }

  function svgFallback(ex, motion) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const prefix = 'forge2d-' + String(ex.id || 'exercise').replace(/[^a-z0-9_-]/gi, '-');
    svg.setAttribute('viewBox', '0 0 360 230');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Animation 2D indicative : ' + (ex.nom || ex.name || 'exercice'));
    svg.classList.add('forge-2d-athlete', 'motion-' + motion);
    svg.innerHTML = `
      <defs>
        <linearGradient id="${prefix}-bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1b2931"/><stop offset="1" stop-color="#0e171d"/></linearGradient>
        <linearGradient id="${prefix}-body" x1="0" y1="0" x2="0.9" y2="1"><stop stop-color="#d8e2e7"/><stop offset="1" stop-color="#82949e"/></linearGradient>
        <filter id="${prefix}-shadow"><feGaussianBlur stdDeviation="5"/></filter>
      </defs>
      <rect width="360" height="230" rx="18" fill="url(#${prefix}-bg)"/>
      <ellipse cx="180" cy="199" rx="95" ry="9" fill="#000" opacity=".28" filter="url(#${prefix}-shadow)"/>
      <path d="M25 199H335" stroke="#51616b" stroke-width="2" opacity=".5"/>
      <g class="forge2d-person">
        <circle cx="180" cy="45" r="18" fill="#e6c6a9"/>
        <path d="M165 65 Q180 57 195 65 L205 112 Q180 126 155 112Z" fill="url(#${prefix}-body)" stroke="#f0f4f6" stroke-width="2"/>
        <path class="forge2d-arm-left" d="M160 73 Q137 85 127 111" fill="none" stroke="#d8e2e7" stroke-width="13" stroke-linecap="round"/>
        <path class="forge2d-arm-right" d="M200 73 Q223 85 233 111" fill="none" stroke="#d8e2e7" stroke-width="13" stroke-linecap="round"/>
        <path class="forge2d-leg-left" d="M166 111 Q151 145 146 181" fill="none" stroke="#9eafb8" stroke-width="17" stroke-linecap="round"/>
        <path class="forge2d-leg-right" d="M194 111 Q209 145 214 181" fill="none" stroke="#9eafb8" stroke-width="17" stroke-linecap="round"/>
        <path d="M133 185h25M202 185h25" stroke="#c5f36b" style="stroke:var(--accent,#c5f36b)" stroke-width="9" stroke-linecap="round"/>
        <g class="forge2d-prop"><path d="M111 111h-13m0-10v20m-5-15h5m5-5v20m130-10h13m0-10v20m5-15h-5m-5-5v20" stroke="#c5f36b" style="stroke:var(--accent,#c5f36b)" stroke-width="5" stroke-linecap="round"/></g>
      </g>
      <text x="180" y="218" text-anchor="middle" fill="#9eafb8" font-size="9" letter-spacing="2">FORGE · MOUVEMENT 2D</text>`;
    return svg;
  }

  function fallbackViewer(ex, compact, motion, asset) {
    const root = document.createElement('section');
    root.className = 'forge-exercise-2d forge-exercise-2d-generated' + (compact ? ' forge-exercise-2d-compact' : '');
    root.dataset.exerciseId = ex.id || '';
    root.dataset.motion = motion;
    root.dataset.animation = '2d';
    root.setAttribute('aria-label', 'Démonstration 2D de ' + (ex.nom || ex.name || 'l’exercice'));
    const stage = document.createElement('div');
    stage.className = 'forge-exercise-2d-stage';
    if (asset) {
      const cadre = CADRAGE[asset] || (FM.CADRAGE_PLUS || {})[asset];
      const tenue = POSE_TENUE.has(asset) || (FM.POSES_TENUES_PLUS || []).includes(asset);
      // Fenêtre au rapport exact de la zone utile : l'athlète remplit le cadre
      // sans jamais être coupé, quelle que soit la taille de la vignette.
      const fenetre = document.createElement('div');
      fenetre.className = 'forge-2d-fenetre';
      if (cadre) {
        const [W, H, x, y, l, h] = cadre;
        root.style.setProperty('--forge-2d-ratio', (l / h).toFixed(4));
        fenetre.dataset.cadre = 'mesure';
        fenetre.style.setProperty('--fx', (-x / l * 100).toFixed(3) + '%');
        fenetre.style.setProperty('--fy', (-y / h * 100).toFixed(3) + '%');
        fenetre.style.setProperty('--fw', (W / l * 100).toFixed(3) + '%');
        fenetre.style.setProperty('--fh', (H / h * 100).toFixed(3) + '%');
      } else {
        fenetre.dataset.cadre = 'image-entiere';
      }
      const images = (tenue ? ['hold'] : ['start', 'end']).map(nom => {
        const img = document.createElement('img');
        img.className = 'forge-2d-frame forge-2d-frame-' + (nom === 'hold' ? 'hold' : nom);
        img.alt = '';
        img.decoding = 'async';
        img.loading = compact ? 'lazy' : 'eager';
        img.src = './images/exercises/' + asset + '/' + nom + '.webp';
        return img;
      });
      let failed = false;
      const useFallback = () => {
        if (failed || !stage.isConnected) return;
        failed = true;
        root.style.removeProperty('--forge-2d-ratio');
        root.classList.remove('forge-exercise-2d-tenue');
        stage.replaceChildren(svgFallback(ex, motion));
        root.dataset.source = 'vector-fallback';
        const commandes = root.querySelector('.forge-exercise-2d-controls');
        if (commandes) commandes.hidden = false;
      };
      images.forEach(img => img.addEventListener('error', useFallback, { once: true }));
      fenetre.append(...images);
      stage.append(fenetre);
      root.dataset.source = 'cc0-2d-frames';
      root.dataset.asset = asset;
      if (tenue) root.classList.add('forge-exercise-2d-tenue');
    } else {
      stage.append(svgFallback(ex, motion));
      root.dataset.source = 'vector-fallback';
    }
    root.append(stage);
    if (!compact) {
      const controls = document.createElement('div');
      controls.className = 'forge-exercise-2d-controls';
      controls.setAttribute('role', 'group');
      controls.setAttribute('aria-label', 'Commandes de l’animation 2D');
      const play = document.createElement('button');
      play.type = 'button'; play.className = 'btn primaire petit'; play.textContent = 'Pause';
      play.setAttribute('aria-label', 'Mettre en pause l’animation 2D');
      play.setAttribute('aria-pressed', 'false');
      play.addEventListener('click', () => {
        const paused = root.classList.toggle('is-paused');
        play.textContent = paused ? 'Lire' : 'Pause';
        play.setAttribute('aria-label', paused ? 'Lire l’animation 2D' : 'Mettre en pause l’animation 2D');
        play.setAttribute('aria-pressed', String(paused));
      });
      const restart = document.createElement('button');
      restart.type = 'button'; restart.className = 'btn petit'; restart.textContent = 'Recommencer';
      restart.setAttribute('aria-label', 'Recommencer l’animation 2D');
      restart.addEventListener('click', () => {
        root.classList.remove('is-paused');
        stage.querySelectorAll('*').forEach(element => {
          element.style.animation = 'none';
          void element.offsetWidth;
          element.style.animation = '';
        });
        play.textContent = 'Pause';
        play.setAttribute('aria-label', 'Mettre en pause l’animation 2D');
        play.setAttribute('aria-pressed', 'false');
      });
      controls.append(play, restart);
      // Pose tenue = une seule image fixe : pas de bouton Pause inutile.
      if (root.classList.contains('forge-exercise-2d-tenue')) controls.hidden = true;
      root.append(controls);
    }
    return root;
  }

  function addControls(root, stage) {
    const controls = document.createElement('div');
    controls.className = 'forge-exercise-2d-controls';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Commandes de l’animation 2D');
    const play = document.createElement('button');
    play.type = 'button'; play.className = 'btn primaire petit'; play.textContent = 'Pause';
    play.setAttribute('aria-label', 'Mettre en pause l’animation 2D');
    play.setAttribute('aria-pressed', 'false');
    play.addEventListener('click', () => {
      const paused = root.classList.toggle('is-paused');
      play.textContent = paused ? 'Lire' : 'Pause';
      play.setAttribute('aria-label', paused ? 'Lire l’animation 2D' : 'Mettre en pause l’animation 2D');
      play.setAttribute('aria-pressed', String(paused));
    });
    const restart = document.createElement('button');
    restart.type = 'button'; restart.className = 'btn petit'; restart.textContent = 'Recommencer';
    restart.setAttribute('aria-label', 'Recommencer l’animation 2D');
    restart.addEventListener('click', () => {
      root.classList.remove('is-paused');
      stage.querySelectorAll('*').forEach(element => {
        element.style.animation = 'none';
        void element.offsetWidth;
        element.style.animation = '';
      });
      play.textContent = 'Pause';
      play.setAttribute('aria-label', 'Mettre en pause l’animation 2D');
      play.setAttribute('aria-pressed', 'false');
    });
    controls.append(play, restart);
    root.append(controls);
  }

  FM.animationExercice = function (ex, compact) {
    if (!ex) return null;
    const motion = motionFor(ex);
    // Les paires d'illustrations 2D CC0 sont utilisées dès qu'un geste est reconnu.
    const asset = assetFor(ex);
    if (asset) return fallbackViewer(ex, !!compact, motion, asset);
    // Conserver l'animation 2D historique pour les mouvements non encore associés.
    if (typeof legacy === 'function') {
      const existing = legacy.call(FM, ex, !!compact);
      if (existing) {
        const host = document.createElement('div');
        host.className = 'forge-exercise-2d forge-exercise-2d-legacy' + (compact ? ' forge-exercise-2d-compact' : '');
        host.dataset.exerciseId = ex.id || '';
        host.dataset.motion = motion;
        host.dataset.animation = '2d';
        const stage = document.createElement('div');
        stage.className = 'forge-exercise-2d-stage forge-exercise-2d-legacy-stage';
        stage.append(existing);
        host.append(stage);
        if (!compact) addControls(host, stage);
        return host;
      }
    }
    return fallbackViewer(ex, !!compact, motion, '');
  };

  FM.exercice2D = {
    motionFor,
    createViewer(ex, compact) { return FM.animationExercice(ex, !!compact); },
    coversAll() { return (FM.EXERCICES || []).every(ex => !!FM.animationExercice(ex, true)); }
  };
})(window);
