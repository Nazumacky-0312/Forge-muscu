/* Démonstrations 3D animées — modèles éducatifs Kimorel (CC0-1.0).
   Les GLB sont chargés à la demande : aucun modèle n'est téléchargé dans la bibliothèque entière. */
(function (w) {
  'use strict';
  const FM = w.FM;
  if (!FM) return;

  const BASE = 'https://cdn.jsdelivr.net/gh/alcazardaas/kimorel@f12c017a2570602dcb6024ed7ddc089cd41a6d5c/assets/';
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const ALIASES = {
    'ab-wheel-rollout': ['roue abdominale', 'ab wheel', 'ab wheel rollout'],
    'barbell-back-squat': ['squat barre', 'squat arrière', 'back squat', 'barbell squat'],
    'barbell-bench-press': ['développé couché', 'développé couché barre', 'bench press', 'barbell bench press'],
    'barbell-bent-over-row': ['rowing barre', 'rowing buste penché', 'barbell row', 'bent over row'],
    'barbell-conventional-deadlift': ['soulevé de terre', 'soulevé de terre barre', 'deadlift', 'conventional deadlift'],
    'barbell-front-squat': ['front squat', 'squat avant', 'squat barre avant'],
    'barbell-good-morning': ['good morning', 'good morning barre'],
    'barbell-overhead-press': ['développé militaire barre', 'overhead press', 'military press'],
    'bench-dip': ['dips banc', 'dips sur banc', 'bench dips'],
    'bent-over-dumbbell-row': ['rowing haltère', 'rowing haltères', 'dumbbell row', 'rowing un bras'],
    'bicycle-crunch': ['crunch bicyclette', 'abdos bicyclette', 'bicycle crunch'],
    'bodyweight-squat': ['squat poids du corps', 'air squat', 'bodyweight squat'],
    'bulgarian-split-squat': ['squat bulgare', 'fente bulgare', 'bulgarian split squat'],
    'dumbbell-biceps-curl': ['curl haltères', 'curl biceps haltères', 'biceps curl', 'dumbbell curl'],
    'dumbbell-chest-fly': ['écarté haltères', 'écartés haltères', 'dumbbell fly'],
    'dumbbell-floor-press': ['développé couché au sol haltères', 'floor press haltères', 'dumbbell floor press'],
    'dumbbell-front-raise': ['élévation frontale haltères', 'élévations frontales', 'front raise haltères'],
    'dumbbell-lateral-raise': ['élévation latérale haltères', 'élévations latérales haltères', 'lateral raise', 'oiseau debout haltères'],
    'dumbbell-pullover': ['pull over haltère', 'pullover haltère', 'dumbbell pullover'],
    'dumbbell-reverse-fly': ['oiseau haltères', 'écarté inversé haltères', 'reverse fly', 'reverse pec deck haltères'],
    'dumbbell-romanian-deadlift': ['soulevé de terre roumain haltères', 'sdt roumain haltères', 'romanian deadlift'],
    'dumbbell-shoulder-press': ['développé épaules haltères', 'développé militaire haltères', 'shoulder press haltères'],
    'dumbbell-side-bend': ['flexion latérale haltère', 'side bend haltère', 'dumbbell side bend'],
    'dumbbell-triceps-kickback': ['extension triceps buste penché', 'kickback triceps', 'triceps kickback'],
    'dumbbell-wrist-curl': ['flexion poignets haltères', 'wrist curl'],
    'fire-hydrant': ['fire hydrant', 'abduction hanche quatre pattes'],
    'forearm-plank': ['gainage planche', 'planche avant', 'plank'],
    'glute-bridge': ['pont fessier', 'glute bridge'],
    'hanging-knee-raise': ['relevé de genoux suspendu', 'hanging knee raise'],
    'hip-thrust': ['hip thrust', 'élévation bassin banc'],
    'inverted-row': ['rowing inversé', 'tractions australiennes', 'inverted row'],
    'landmine-press': ['développé landmine', 'landmine press'],
    'landmine-row': ['rowing landmine', 'landmine row'],
    'lateral-lunge': ['fente latérale', 'lateral lunge'],
    'lying-triceps-extension': ['extension triceps allongé', 'barre au front', 'skull crusher'],
    'overhead-triceps-extension': ['extension triceps au dessus de la tête', 'extension triceps overhead'],
    'pike-push-up': ['pompes piquées', 'pike push up'],
    'prone-hamstring-curl': ['leg curl allongé', 'curl ischio allongé'],
    'pull-up': ['traction', 'tractions', 'pull up'],
    'push-up': ['pompe', 'pompes', 'push up'],
    'reverse-crunch': ['crunch inversé', 'reverse crunch'],
    'reverse-lunge': ['fente arrière', 'fentes arrière', 'reverse lunge'],
    'seated-calf-raise': ['mollets assis', 'extension mollets assis', 'seated calf raise'],
    'side-plank': ['gainage latéral', 'planche latérale', 'side plank'],
    'single-leg-romanian-deadlift': ['soulevé de terre roumain une jambe', 'sdt roumain unilatéral'],
    'split-squat': ['split squat', 'squat fendu'],
    'standing-calf-raise': ['extension mollets debout', 'mollets debout', 'standing calf raise'],
    'standing-hip-abduction': ['abduction hanche debout', 'élévation latérale jambe'],
    'step-up': ['step up', 'montée sur banc', 'montées sur banc'],
    'wall-sit': ['chaise contre mur', 'wall sit']
  };
  // Correspondances par identifiant de l'exercice Forge : elles évitent les oublis
  // dus aux accents, aux synonymes ou aux variantes de nom.
  const ID_MODELS = {
    ecarte_halteres: 'dumbbell-chest-fly',
    oiseau: 'dumbbell-reverse-fly',
    rowing_haltere: 'bent-over-dumbbell-row',
    rowing_barre: 'barbell-bent-over-row',
    curl_poignets: 'dumbbell-wrist-curl',
    ext_poignets: 'dumbbell-reverse-wrist-curl',
    suspension: 'dead-hang',
    squat_pdc: 'bodyweight-squat',
    hip_thrust: 'hip-thrust',
    hip_uni: 'single-leg-glute-bridge',
    mollets_assis: 'seated-calf-raise',
    releve_sol: 'straight-leg-raise',
    roulette: 'ab-wheel-rollout',
    planche: 'forearm-plank',
    dead_bug: 'dead-bug',
    pallof: 'band-pallof-press',
    shrug_halteres: 'forge-shrug-dumbbell',
    shrug_barre: 'forge-shrug-barbell',
    shrug_elastique: 'forge-shrug-band',
    ytw_sol: 'forge-prone-ytw',
    farmer: 'forge-farmer-carry',
    serviette: 'forge-towel-wring',
    suitcase: 'forge-suitcase-carry'
  };
  const LOCAL_MODELS = new Set([
    'forge-shrug-dumbbell', 'forge-shrug-barbell', 'forge-shrug-band',
    'forge-prone-ytw', 'forge-farmer-carry', 'forge-towel-wring', 'forge-suitcase-carry'
  ]);
  // Pour ces cas, l'animation montre le geste proche mais pas exactement
  // le matériel ou la variante enregistrée. L'interface le signale explicitement.
  const ID_VARIANTS = {
    dc_halteres: { slug: 'dumbbell-floor-press', note: 'Poussée avec haltères illustrée au sol ; le banc et l’amplitude complète ne sont pas reproduits.' },
    di_halteres: { slug: 'dumbbell-floor-press', note: 'Poussée avec haltères illustrée à plat au sol ; l’inclinaison du banc n’est pas reproduite.' },
    di_barre: { slug: 'barbell-bench-press', note: 'Poussée à la barre illustrée à plat ; l’inclinaison du banc n’est pas reproduite.' },
    curl_marteau: { slug: 'dumbbell-biceps-curl', note: 'Flexion du coude illustrée ; la prise marteau neutre n’est pas reproduite.' },
    marteau_poulie: { slug: 'dumbbell-biceps-curl', note: 'Flexion du coude illustrée avec haltère ; la corde et la prise marteau ne sont pas reproduites.' },
    marteau_elastique: { slug: 'dumbbell-biceps-curl', note: 'Flexion du coude illustrée avec haltère ; la résistance élastique et la prise marteau ne sont pas reproduites.' },
    curl_inverse: { slug: 'dumbbell-biceps-curl', note: 'Flexion du coude illustrée ; la prise pronation du curl inversé n’est pas reproduite.' },
    crunch: { slug: 'curl-up', note: 'Flexion du tronc illustrée par un curl-up ; l’amplitude du crunch n’est pas exactement reproduite.' },
    crunch_poulie: { slug: 'curl-up', note: 'Flexion du tronc illustrée sans poulie ni charge externe.' },
    woodchop: { slug: 'seated-trunk-rotation', note: 'Rotation du tronc illustrée assis ; la position debout et la trajectoire diagonale à la poulie ne sont pas reproduites.' },
    presse_pecs: { slug: 'barbell-bench-press', note: 'Geste de poussée horizontale illustré à la barre ; la fiche reste une presse machine.' },
    pompes_inclinees: { slug: 'push-up', note: 'Animation de pompe classique ; l’inclinaison des mains n’est pas reproduite.' },
    pompes_declinees: { slug: 'push-up', note: 'Animation de pompe classique ; l’élévation des pieds n’est pas reproduite.' },
    ecarte_poulie: { slug: 'dumbbell-chest-fly', note: 'Même mouvement d’écarté, illustré avec haltères plutôt qu’à la poulie.' },
    pec_deck: { slug: 'dumbbell-chest-fly', note: 'Mouvement d’écarté illustré au sol avec haltères ; la machine n’est pas reproduite.' },
    presse_epaules: { slug: 'dumbbell-shoulder-press', note: 'Même poussée verticale, illustrée avec haltères plutôt qu’à la machine.' },
    lat_poulie: { slug: 'dumbbell-lateral-raise', note: 'Même élévation latérale, illustrée avec haltère plutôt qu’à la poulie.' },
    lat_elastique: { slug: 'dumbbell-lateral-raise', note: 'Même élévation latérale, illustrée avec haltère plutôt qu’avec élastique.' },
    face_pull: { slug: 'band-face-pull', note: 'Même tirage vers le visage, illustré avec élastique plutôt qu’à la poulie.' },
    pec_deck_inverse: { slug: 'dumbbell-reverse-fly', note: 'Même mouvement d’arrière d’épaule, illustré avec haltères.' },
    tirage_vertical: { slug: 'pull-up', note: 'Tirage vertical illustré en traction au poids du corps ; la poulie n’est pas reproduite.' },
    tirage_elastique: { slug: 'pull-up', note: 'Tirage vertical illustré en traction au poids du corps ; l’élastique n’est pas reproduit.' },
    rowing_poulie: { slug: 'band-row', note: 'Même tirage horizontal, illustré avec élastique plutôt qu’à la poulie.' },
    triceps_poulie: { slug: 'band-triceps-pushdown', note: 'Même extension des coudes, illustrée avec élastique plutôt qu’à la poulie.' },
    pompes_serrees: { slug: 'push-up', note: 'Animation de pompe classique ; le placement serré des mains n’est pas reproduit.' },
    goblet: { slug: 'bodyweight-squat', note: 'Mouvement de squat illustré sans haltère tenu contre la poitrine.' },
    rdl_barre: { slug: 'dumbbell-romanian-deadlift', note: 'Même charnière de hanche, illustrée avec haltères plutôt qu’avec barre.' },
    leg_curl: { slug: 'prone-hamstring-curl', note: 'Même flexion de genou, illustrée au sol ; la machine n’est pas reproduite.' },
    dips: { slug: 'bench-dip', note: 'Poussée triceps illustrée en dips sur banc ; les barres parallèles et la position des jambes diffèrent.' },
    rowing_serviette: { slug: 'band-row', note: 'Tirage horizontal illustré avec élastique ; la serviette et la contraction isométrique ne sont pas reproduites.' },
    curl_serviette: { slug: 'dumbbell-biceps-curl', note: 'Flexion du coude illustrée avec haltères ; la serviette et le maintien isométrique ne sont pas reproduits.' },
    presse_cuisses: { slug: 'bodyweight-squat', note: 'Extension des genoux et des hanches illustrée en squat ; la presse guidée et son amplitude ne sont pas reproduites.' },
    nordic: { slug: 'prone-hamstring-curl', note: 'Flexion des genoux illustrée au sol ; l’inclinaison du corps et la phase excentrique du Nordic curl ne sont pas reproduites.' }
  };

  const ALL = [
    'ab-wheel-rollout','ankle-dorsiflexion-rock','band-ankle-dorsiflexion','band-ankle-plantarflexion','band-chest-press','band-external-rotation','band-face-pull','band-hip-adduction','band-internal-rotation','band-pallof-press','band-pull-apart','band-row','band-terminal-knee-extension','band-triceps-pushdown','barbell-back-squat','barbell-bench-press','barbell-bent-over-row','barbell-conventional-deadlift','barbell-front-squat','barbell-good-morning','barbell-overhead-press','bench-dip','bent-over-dumbbell-row','bicycle-crunch','bird-dog','bodyweight-squat','bulgarian-split-squat','cat-cow','cervical-lateral-flexion','cervical-rotation','childs-pose','chin-tuck','curl-up','dead-bug','dead-hang','dumbbell-biceps-curl','dumbbell-chest-fly','dumbbell-floor-press','dumbbell-front-raise','dumbbell-lateral-raise','dumbbell-pullover','dumbbell-reverse-fly','dumbbell-reverse-wrist-curl','dumbbell-romanian-deadlift','dumbbell-shoulder-press','dumbbell-side-bend','dumbbell-triceps-kickback','dumbbell-wrist-curl','fire-hydrant','forearm-plank','forearm-wall-slide','glute-bridge','half-kneeling-hip-flexor-stretch','hanging-knee-raise','hip-thrust','hollow-body-hold','inverted-row','landmine-press','landmine-row','lateral-lunge','lying-triceps-extension','ninety-ninety-hip-rotation','overhead-triceps-extension','pike-push-up','prone-hamstring-curl','prone-hip-extension','pull-up','push-up','quadruped-hip-extension','quadruped-thoracic-rotation','reverse-crunch','reverse-lunge','scapular-retraction','seated-band-hamstring-curl','seated-calf-raise','seated-knee-extension','seated-trunk-rotation','shoulder-pendulum','side-lying-clamshell','side-lying-dumbbell-external-rotation','side-lying-hip-abduction','side-plank','single-leg-glute-bridge','single-leg-romanian-deadlift','sit-to-stand','split-squat','standing-calf-raise','standing-hamstring-stretch','standing-hip-abduction','standing-hip-extension','standing-hip-flexion','step-up','straight-leg-raise','superman','supine-heel-slide','supine-pelvic-tilt','supine-serratus-punch','supine-trunk-rotation','thoracic-open-book','wall-sit'
  ];
  const byAlias = new Map();
  for (const [slug, names] of Object.entries(ALIASES)) for (const name of names) byAlias.set(normalize(name), slug);
  const known = new Set(ALL);
  function resolve(ex) {
    if (!ex) return null;
    const id = String(ex.id || '');
    if (ID_MODELS[id]) return ID_MODELS[id];
    if (ID_VARIANTS[id]) return ID_VARIANTS[id].slug;
    const name = normalize(ex.nom || ex.name || '');
    if (byAlias.has(name)) return byAlias.get(name);
    const english = name.replace(/\s+/g, '-');
    if (known.has(english)) return english;
    for (const slug of ALL) {
      const plain = normalize(slug.replace(/-/g, ' '));
      if (plain === name) return slug;
    }
    return null;
  }

  let enginePromise;
  function engine() {
    if (!enginePromise) enginePromise = (async () => {
      try {
        const [three, loader] = await Promise.all([
          import('https://cdn.jsdelivr.net/npm/three@0.160.0/+esm'),
          import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js/+esm')
        ]);
        return { THREE: three, GLTFLoader: loader.GLTFLoader };
      } catch (first) {
        const [three, loader] = await Promise.all([
          import('https://esm.sh/three@0.160.0'),
          import('https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js')
        ]);
        return { THREE: three, GLTFLoader: loader.GLTFLoader };
      }
    })();
    return enginePromise;
  }

  const original = FM.animationExercice;
  function node(tag, cls, label) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (label) el.textContent = label;
    return el;
  }
  function makeViewer(ex, slug, compact) {
    const shell = node('section', 'forge-exercise-3d');
    shell.dataset.model = slug;
    if (compact) shell.classList.add('forge-exercise-3d-compact');
    shell.setAttribute('aria-label', 'Démonstration 3D de ' + (ex.nom || ex.name || 'l’exercice'));
    const stage = node('div', 'forge-exercise-3d-stage');
    const status = node('div', 'forge-exercise-3d-status', 'Préparation de la démonstration 3D…');
    stage.append(status);
    const variant = ID_VARIANTS[String(ex.id || '')];
    const variantNote = variant ? node('p', 'forge-exercise-3d-variant-note', 'Animation indicative : ' + variant.note) : null;
    if (variantNote && compact) variantNote.hidden = true;
    const fallback = node('div', 'forge-exercise-3d-fallback');
    if (typeof original === 'function') {
      const visual = original.call(FM, ex, false);
      if (visual) fallback.append(visual);
    }
    const toolbar = node('div', 'forge-exercise-3d-toolbar');
    const play = node('button', 'btn primaire petit', 'Pause');
    play.type = 'button'; play.disabled = true;
    const restart = node('button', 'btn petit', 'Recommencer');
    restart.type = 'button'; restart.disabled = true;
    const speed = node('select', 'forge-exercise-3d-speed');
    speed.setAttribute('aria-label', 'Vitesse de l’animation');
    [['0.5','0,5×'],['0.75','0,75×'],['1','1×'],['1.25','1,25×'],['1.5','1,5×']].forEach(([v,t]) => { const o=node('option','',t);o.value=v;if(v==='1')o.selected=true;speed.append(o); });
    const zoomOut = node('button', 'btn petit forge-exercise-3d-icon', '−'); zoomOut.type = 'button'; zoomOut.setAttribute('aria-label', 'Éloigner le modèle'); zoomOut.disabled = true;
    const zoomIn = node('button', 'btn petit forge-exercise-3d-icon', '+'); zoomIn.type = 'button'; zoomIn.setAttribute('aria-label', 'Rapprocher le modèle'); zoomIn.disabled = true;
    const resetView = node('button', 'btn petit', 'Vue initiale'); resetView.type = 'button'; resetView.disabled = true;
    const hint = node('span', 'forge-exercise-3d-hint', 'Glisse pour tourner · Pince ou utilise − / + pour zoomer');
    toolbar.append(play, restart, speed, zoomOut, zoomIn, resetView, hint);
    toolbar.hidden = !!compact;
    shell.append(stage, toolbar);
    if (variantNote) shell.append(variantNote);
    shell.append(fallback);
    let disposed = false, raf = 0, renderer, observer, resize, mixer, action, camera, scene, model, THREE, clock, inViewport = false, drawFrame = null;
    let playing = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rotation = 0, targetRotation = 0, distance = 3.6, dragging = false, lastX = 0;
    const pointers = new Map(); let pinchStart = 0, pinchDistance = distance;
    function cleanup() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      observer?.disconnect(); resize?.disconnect();
      if (mixer) mixer.stopAllAction();
      if (model) {
        scene?.remove(model);
        model.traverse(o => {
          if (!o.isMesh) return;
          o.geometry?.dispose?.();
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) m?.dispose?.();
        });
      }
      renderer?.dispose();
      if (stage.isConnected) stage.replaceChildren();
    }
    function stopDraw() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      stage.dataset.rendering = 'false';
    }
    function scheduleDraw() {
      if (disposed || !drawFrame || !inViewport || document.visibilityState === 'hidden' || raf) return;
      stage.dataset.rendering = 'true';
      raf = requestAnimationFrame(drawFrame);
    }
    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') stopDraw();
      else scheduleDraw();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    const start = async () => {
      if (disposed || stage.dataset.started === 'true') return;
      stage.dataset.started = 'true';
      try {
        const libs = await engine(); THREE = libs.THREE;
        if (disposed) return;
        scene = new THREE.Scene();
        scene.background = new THREE.Color('#111a20');
        camera = new THREE.PerspectiveCamera(34, 1, 0.01, 100);
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1 : 1.35));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;
        renderer.shadowMap.enabled = !compact;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        stage.replaceChildren(renderer.domElement);
        const hemi = new THREE.HemisphereLight('#f4f7fa', '#3c4650', 2.1); scene.add(hemi);
        const key = new THREE.DirectionalLight('#ffffff', 3.0); key.position.set(-3, 5, 4); key.castShadow = !compact; scene.add(key);
        const fill = new THREE.DirectionalLight('#b4c8d8', 1.3); fill.position.set(3, 2, -3); scene.add(fill);
        if (!compact) {
          const floor = new THREE.Mesh(new THREE.CircleGeometry(1.05, 48), new THREE.MeshStandardMaterial({ color: '#202b32', roughness: .92 }));
          floor.rotation.x = -Math.PI / 2; floor.position.y = -.012; floor.receiveShadow = true; scene.add(floor);
        }
        const loader = new libs.GLTFLoader();
        const modelUrl = LOCAL_MODELS.has(slug) ? './assets/exercises/' + slug + '.glb' : BASE + 'exercises/' + slug + '.glb';
        const gltf = await loader.loadAsync(modelUrl);
        if (disposed) return;
        model = gltf.scene;
        const clip = gltf.animations.find(a => a.name === 'rep') || gltf.animations[0];
        if (!clip || clip.duration <= 0) throw new Error('Animation absente dans ce modèle.');
        stage.dataset.animation = clip.name || 'rep';
        stage.dataset.duration = String(clip.duration);
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
        const scale = 1.72 / Math.max(size.x, size.y, size.z, .01);
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
        const targetY = Math.max(.18, size.y * scale * .48);
        model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        scene.add(model);
        mixer = new THREE.AnimationMixer(model);
        clock = new THREE.Clock();
        action = mixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.timeScale = Number(speed.value);
        action.play();
        action.paused = !playing;
        camera.position.set(2.65, targetY + .65, distance);
        camera.lookAt(0, targetY, 0);
        const fit = () => {
          if (!renderer || disposed) return;
          const width = Math.max(220, stage.clientWidth || 320), height = Math.max(240, stage.clientHeight || 360);
          camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height);
        };
        resize = new ResizeObserver(fit); resize.observe(stage); fit();
        status.remove();
        play.disabled = false; restart.disabled = false; zoomOut.disabled = false; zoomIn.disabled = false; resetView.disabled = false;
        play.textContent = playing ? 'Pause' : 'Lire';
        const canvas = renderer.domElement;
        canvas.tabIndex = 0; canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', 'Modèle 3D animé de ' + (ex.nom || ex.name || 'cet exercice') + '. Flèches pour tourner, plus et moins pour zoomer.');
        canvas.style.touchAction = 'none';
        canvas.addEventListener('pointerdown', e => {
          pointers.set(e.pointerId, {x:e.clientX,y:e.clientY}); canvas.setPointerCapture?.(e.pointerId);
          if (pointers.size === 1) { dragging=true; lastX=e.clientX; }
          else if (pointers.size === 2) { const p=[...pointers.values()]; pinchStart=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y); pinchDistance=distance; dragging=false; }
        });
        canvas.addEventListener('pointermove', e => {
          if (!pointers.has(e.pointerId)) return;
          pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
          if (pointers.size >= 2) { const p=[...pointers.values()]; const span=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y); if(pinchStart>0) distance=THREE.MathUtils.clamp(pinchDistance*(pinchStart/Math.max(1,span)),2.1,5.6); }
          else if (dragging) { targetRotation+=(e.clientX-lastX)*.009; lastX=e.clientX; }
        });
        const endPointer = e => { pointers.delete(e.pointerId); dragging=pointers.size===1; if(dragging)lastX=[...pointers.values()][0].x; if(!pointers.size)pinchStart=0; };
        canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
        canvas.addEventListener('keydown', e => {
          if(e.key==='ArrowLeft'){targetRotation-=.16;e.preventDefault();}
          else if(e.key==='ArrowRight'){targetRotation+=.16;e.preventDefault();}
          else if(e.key==='+'||e.key==='='){distance=THREE.MathUtils.clamp(distance-.18,2.1,5.6);e.preventDefault();}
          else if(e.key==='-'||e.key==='_'){distance=THREE.MathUtils.clamp(distance+.18,2.1,5.6);e.preventDefault();}
          else if(e.key===' '){playing=!playing;action.paused=!playing;play.textContent=playing?'Pause':'Lire';e.preventDefault();}
        });
        renderer.domElement.addEventListener('wheel', e => { e.preventDefault();distance=THREE.MathUtils.clamp(distance+Math.sign(e.deltaY)*.14,2.1,5.6); }, { passive:false });
        drawFrame = () => {
          raf = 0;
          if (disposed) return;
          if (!shell.isConnected) { cleanup(); return; }
          if (!inViewport || document.visibilityState === 'hidden') return;
          rotation += (targetRotation - rotation) * .12;
          stage.dataset.zoom = distance.toFixed(2);
          model.rotation.y = rotation;
          camera.position.x = Math.sin(rotation) * distance;
          camera.position.z = Math.cos(rotation) * distance;
          camera.lookAt(0,targetY,0);
          const frameDelta = clock.getDelta();
          if (playing) mixer.update(Math.min(frameDelta, .1));
          renderer.render(scene,camera);
          scheduleDraw();
        };
        scheduleDraw();
      } catch (error) {
        console.warn('Forge Muscu — démonstration 3D indisponible :', error);
        if (!disposed) {
          stage.replaceChildren(node('div','forge-exercise-3d-error','La démonstration 3D n’a pas pu être chargée. La fiche classique reste disponible.'));
          shell.classList.add('forge-exercise-3d-unavailable');
          toolbar.hidden = true;
          if (variantNote) variantNote.hidden = true;
          fallback.hidden = false;
        }
      }
    };
    fallback.hidden = true;
    play.addEventListener('click', () => {
      playing = !playing;
      if (action) action.paused = !playing;
      play.textContent = playing ? 'Pause' : 'Lire';
    });
    restart.addEventListener('click', () => { if (action) { action.reset(); action.play(); action.paused = !playing; } });
    speed.addEventListener('change', () => { if (action) action.timeScale = Number(speed.value); });
    zoomIn.addEventListener('click', () => { distance = Math.max(2.1, distance - .28); });
    zoomOut.addEventListener('click', () => { distance = Math.min(5.6, distance + .28); });
    resetView.addEventListener('click', () => { targetRotation = 0; distance = 3.6; });
    shell.addEventListener('DOMNodeRemoved', () => { if (!shell.isConnected) cleanup(); }, { once: true });
    if ('IntersectionObserver' in w) {
      observer = new IntersectionObserver(entries => {
        const visible = entries.some(e => e.isIntersecting);
        inViewport = visible;
        if (visible) {
          if (stage.dataset.started !== 'true') start();
          else scheduleDraw();
        } else stopDraw();
      }, { rootMargin: '0px' });
      observer.observe(shell);
    } else {
      inViewport = true;
      start();
    }
    return shell;
  }

  FM.exercice3D = {
    catalogSize: ALL.length,
    resolve,
    has(ex) { return !!resolve(ex); },
    isVariant(ex) { return !!ID_VARIANTS[String(ex?.id || '')]; },
    createViewer(ex, compact) { const slug = resolve(ex); return slug ? makeViewer(ex, slug, !!compact) : null; }
  };
  FM.animationExercice = function (ex, compact) {
    const slug = resolve(ex);
    if (slug) return makeViewer(ex, slug, !!compact);
    return typeof original === 'function' ? original.call(FM, ex, compact) : null;
  };
})(window);
