/* Body Forge — découpage précis des muscles du modèle 3D (V2, 16/12/2026).
   Le modèle Open Anatomy regroupe plusieurs muscles dans un seul maillage
   (ex. « muscles du bras » = biceps + brachial + triceps). Ce fichier découpe
   chaque maillage en muscles précis à partir de la position et de l'orientation
   de la surface touchée, dans le repère du corps :
   x = côté (le côté gauche du corps est en x positif), y = hauteur, z = avant.
   Les coordonnées u* sont normalisées dans la boîte du maillage (0 à 1) :
   lat = 0 côté milieu du corps → 1 côté extérieur ; av = 0 arrière → 1 avant ; h = 0 bas → 1 haut. */
(function (w) {
  'use strict';

  /* groupe = groupe suivi par l'app (rangs, exercices) ; '' = pas de rang direct. */
  const MUSCLES = {
    biceps: { nom: 'Biceps', detail: 'Biceps brachial : plie le coude et tourne la paume vers le haut.', groupe: 'biceps' },
    brachial: { nom: 'Brachial', detail: 'Sous le biceps, il plie le coude dans toutes les positions de main (curl marteau).', groupe: 'biceps' },
    triceps: { nom: 'Triceps', detail: 'Arrière du bras : tend le coude (dips, pompes serrées, extensions).', groupe: 'triceps' },
    flechisseurs_avantbras: { nom: 'Fléchisseurs de l’avant-bras', detail: 'Face paume : plient le poignet et serrent la prise.', groupe: 'forearms' },
    extenseurs_avantbras: { nom: 'Extenseurs de l’avant-bras', detail: 'Face dos de la main : relèvent le poignet et stabilisent la prise.', groupe: 'forearms' },
    brachioradial: { nom: 'Brachio-radial', detail: 'Côté pouce, près du coude : très sollicité par le curl marteau et le curl inversé.', groupe: 'forearms' },
    main: { nom: 'Muscles de la main', detail: 'Prise et force des doigts (suspension, marche du fermier).', groupe: 'forearms' },
    deltoide_anterieur: { nom: 'Deltoïde antérieur', detail: 'Avant de l’épaule : lève le bras devant (développés, pompes).', groupe: 'shoulders' },
    deltoide_lateral: { nom: 'Deltoïde latéral', detail: 'Côté de l’épaule : écarte le bras (élévations latérales). Donne la largeur.', groupe: 'shoulders' },
    deltoide_posterieur: { nom: 'Deltoïde postérieur', detail: 'Arrière de l’épaule : tire le bras en arrière (oiseau, face pull).', groupe: 'shoulders' },
    coiffe: { nom: 'Coiffe des rotateurs', detail: 'Sus-épineux, sous-épineux et petit rond : stabilisent l’épaule (face pull, rotations).', groupe: 'shoulders' },
    grand_rond: { nom: 'Grand rond et sous-scapulaire', detail: 'Sous l’aisselle, contre l’omoplate : aident le grand dorsal à tirer.', groupe: 'back' },
    dentele: { nom: 'Dentelé antérieur', detail: 'Sur les côtes, sous l’aisselle : plaque l’omoplate (pompes, développés).', groupe: 'chest' },
    petit_pectoral: { nom: 'Petit pectoral', detail: 'Sous le grand pectoral : abaisse l’épaule vers l’avant.', groupe: 'chest' },
    dentele_posterieur: { nom: 'Dentelé postérieur inférieur', detail: 'Bas du dos, sur les dernières côtes : aide la respiration et le gainage.', groupe: 'back' },
    rhomboides: { nom: 'Rhomboïdes et élévateur de l’omoplate', detail: 'Entre la colonne et l’omoplate : rapprochent les omoplates (rowing).', groupe: 'back' },
    pectoral_haut: { nom: 'Pectoral, partie haute', detail: 'Faisceau claviculaire : développé incliné, pompes pieds surélevés.', groupe: 'chest' },
    pectoral_milieu: { nom: 'Pectoral, partie centrale', detail: 'Faisceau sternal : développé couché, écarté.', groupe: 'chest' },
    pectoral_bas: { nom: 'Pectoral, partie basse', detail: 'Faisceau abdominal : dips, écarté poulie haute vers le bas.', groupe: 'chest' },
    trapeze_superieur: { nom: 'Trapèze supérieur', detail: 'Entre le cou et l’épaule : hausse les épaules (shrugs).', groupe: 'traps' },
    trapeze_moyen: { nom: 'Trapèze moyen', detail: 'Entre les omoplates : les rapproche (rowing, face pull).', groupe: 'traps' },
    trapeze_inferieur: { nom: 'Trapèze inférieur', detail: 'Sous les omoplates : les abaisse (Y-T-W, tractions).', groupe: 'traps' },
    erecteurs_haut: { nom: 'Érecteurs du rachis', detail: 'Le long de la colonne, du milieu du dos : gardent le dos droit (rowing, soulevé de terre).', groupe: 'back' },
    lombaires: { nom: 'Lombaires (érecteurs du rachis)', detail: 'Bas du dos : soulevé de terre, gainage du dos.', groupe: 'back' },
    grand_droit: { nom: 'Grand droit (abdominaux)', detail: 'La « tablette » : enroule le buste (crunch, relevés de jambes).', groupe: 'abs' },
    obliques: { nom: 'Obliques', detail: 'Côtés de la taille : rotation et inclinaison du buste (woodchop, Pallof, marche valise).', groupe: 'abs' },
    intercostaux: { nom: 'Intercostaux', detail: 'Entre les côtes : respiration et stabilité du tronc.', groupe: 'abs' },
    psoas: { nom: 'Psoas-iliaque', detail: 'Fléchisseur de la hanche : relevés de jambes, gainage.', groupe: '' },
    grand_fessier: { nom: 'Grand fessier', detail: 'Tend la hanche : hip thrust, squat, soulevé de terre roumain.', groupe: 'glutes' },
    moyen_fessier: { nom: 'Moyen fessier', detail: 'Haut et côté de la fesse : stabilise le bassin (fentes, pont une jambe).', groupe: 'glutes' },
    tenseur_fascia: { nom: 'Tenseur du fascia lata et bandelette ilio-tibiale', detail: 'Côté de la hanche et de la cuisse : stabilise le bassin et le genou.', groupe: 'glutes' },
    droit_femoral: { nom: 'Droit fémoral', detail: 'Centre de la cuisse : tend le genou et plie la hanche.', groupe: 'quads' },
    vaste_externe: { nom: 'Vaste externe', detail: 'Extérieur de la cuisse : le plus gros des quadriceps.', groupe: 'quads' },
    vaste_interne: { nom: 'Vaste interne', detail: 'Intérieur, au-dessus du genou (« goutte d’eau ») : protège le genou.', groupe: 'quads' },
    sartorius: { nom: 'Couturier', detail: 'Longe la cuisse en diagonale : plie et tourne la hanche.', groupe: 'quads' },
    biceps_femoral: { nom: 'Biceps fémoral', detail: 'Arrière-extérieur de la cuisse : plie le genou, tend la hanche.', groupe: 'hamstrings' },
    semi_tendineux: { nom: 'Semi-tendineux et semi-membraneux', detail: 'Arrière-intérieur de la cuisse : leg curl, nordic curl, soulevé roumain.', groupe: 'hamstrings' },
    adducteurs: { nom: 'Adducteurs', detail: 'Intérieur de la cuisse : resserrent les jambes, stabilisent le squat et les fentes.', groupe: '' },
    gastrocnemiens: { nom: 'Gastrocnémiens (jumeaux)', detail: 'Haut du mollet : mollets debout, jambe tendue.', groupe: 'calves' },
    soleaire: { nom: 'Soléaire', detail: 'Bas et côtés du mollet : mollets assis, genou plié.', groupe: 'calves' },
    fibulaires: { nom: 'Fibulaires (péroniers)', detail: 'Extérieur de la jambe : stabilisent la cheville.', groupe: 'calves' },
    tibial: { nom: 'Tibial antérieur', detail: 'Devant du tibia : relève le pied, protège des douleurs de tibia.', groupe: 'calves' },
    nuque: { nom: 'Muscles de la nuque', detail: 'Splénius et semi-épineux : tiennent la tête droite.', groupe: '' },
    cou: { nom: 'Muscles du cou', detail: 'Sterno-cléido-mastoïdien et scalènes : tiennent et tournent la tête.', groupe: '' },
    pied: { nom: 'Muscles du pied', detail: 'Équilibre et appui.', groupe: '' },
    diaphragme: { nom: 'Diaphragme', detail: 'Muscle de la respiration, sous les côtes.', groupe: '' },
    plancher_pelvien: { nom: 'Plancher pelvien', detail: 'Ferme le bas du bassin : participe au gainage.', groupe: '' }
  };

  /* Maillages pris en charge (sans le suffixe _l / _r). */
  const MAILLAGES = ['upper_arm_muscles', 'forearm_muscles', 'hand_muscles', 'deltoid', 'rotator_cuff', 'shoulder_muscles',
    'chest_muscles', 'trapezius', 'back_muscles', 'abdominal_muscles', 'intercostals', 'iliopsoas', 'gluteal', 'quadriceps',
    'hamstrings', 'adductors', 'calf', 'shin_muscles', 'neck_muscles', 'foot_muscles', 'diaphragm', 'pelvic_floor'];

  function base(nom) { return String(nom || '').replace(/_(l|r)$/, ''); }
  function connu(nom) { return MAILLAGES.includes(base(nom)); }

  /* p : position {x,y,z} ; n : normale {x,y,z} ; b : boîte {min,max} du maillage ; tout dans le repère du corps. */
  function zone(nom, p, n, b) {
    const m = base(nom);
    const cote = /_r$/.test(nom) ? -1 : (/_l$/.test(nom) ? 1 : (p.x >= 0 ? 1 : -1));
    const dx = Math.max(1e-6, b.max.x - b.min.x), dy = Math.max(1e-6, b.max.y - b.min.y), dz = Math.max(1e-6, b.max.z - b.min.z);
    const ux = (p.x - b.min.x) / dx;
    const lat = cote > 0 ? ux : 1 - ux;              // 0 = vers le milieu du corps, 1 = vers l'extérieur
    const av = (p.z - b.min.z) / dz;                 // 0 = arrière, 1 = avant
    const h = (p.y - b.min.y) / dy;                  // 0 = bas, 1 = haut
    const nl = n.x * cote;                           // normale vers l'extérieur (> 0)
    const nz = n.z;                                  // normale vers l'avant (> 0)
    const absX = Math.abs(p.x);
    switch (m) {
      case 'upper_arm_muscles':
        if (nz > 0.2 || (nz > -0.2 && av > 0.55)) return h < 0.3 && nl > 0.1 ? 'brachial' : 'biceps';
        return 'triceps';
      case 'forearm_muscles':
        if (h > 0.55 && nl > 0.35 && av > 0.35) return 'brachioradial';
        return nz > 0 ? 'flechisseurs_avantbras' : 'extenseurs_avantbras';
      case 'hand_muscles': return 'main';
      case 'deltoid':
        if (av > 0.64) return 'deltoide_anterieur';
        if (av < 0.36) return 'deltoide_posterieur';
        return 'deltoide_lateral';
      case 'rotator_cuff': return 'coiffe';
      case 'shoulder_muscles':
        if (nz > 0.1 && av > 0.55) return h > 0.55 ? 'petit_pectoral' : 'dentele';
        if (nl > 0.45 && av > 0.35) return 'dentele';
        if (h < 0.35) return 'dentele_posterieur';
        if (lat < 0.45 && av < 0.5) return 'rhomboides';
        return 'grand_rond';
      case 'chest_muscles':
        if (h > 0.72) return 'pectoral_haut';
        if (h < 0.4) return 'pectoral_bas';
        return 'pectoral_milieu';
      case 'trapezius':
        if (h > 0.7) return 'trapeze_superieur';
        if (h > 0.4) return 'trapeze_moyen';
        return 'trapeze_inferieur';
      case 'back_muscles':
        // Ce maillage regroupe les muscles profonds du dos (le grand dorsal est dans « shoulder_muscles »).
        if (av > 0.7) return h > 0.8 ? 'cou' : 'intercostaux';
        if (h > 0.82) return 'nuque';
        return h < 0.45 ? 'lombaires' : 'erecteurs_haut';
      case 'abdominal_muscles':
        return absX < 0.055 && nz > 0.35 ? 'grand_droit' : 'obliques';
      case 'intercostals': return 'intercostaux';
      case 'iliopsoas': return 'psoas';
      case 'gluteal':
        if (h < 0.55) return 'tenseur_fascia';
        if (h > 0.8 && lat > 0.45) return 'moyen_fessier';
        return 'grand_fessier';
      case 'quadriceps':
        // Position seule : les normales de ce maillage sont trop irrégulières.
        if (lat > 0.66) return 'vaste_externe';
        if (lat < 0.38 && h < 0.55) return 'vaste_interne';
        if (lat < 0.3) return 'sartorius';
        return 'droit_femoral';
      case 'hamstrings': return lat > 0.5 ? 'biceps_femoral' : 'semi_tendineux';
      case 'adductors': return 'adducteurs';
      case 'calf':
        if (nl > 0.55 && av > 0.35) return 'fibulaires';
        if (av > 0.62) return 'fibulaires';
        return h > 0.5 ? 'gastrocnemiens' : 'soleaire';
      case 'shin_muscles': return nl > 0.6 ? 'fibulaires' : 'tibial';
      case 'neck_muscles': return 'cou';
      case 'foot_muscles': return 'pied';
      case 'diaphragm': return 'diaphragme';
      case 'pelvic_floor': return 'plancher_pelvien';
      default: return '';
    }
  }

  w.ForgeMuscleZones = { MUSCLES, MAILLAGES, base, connu, zone };
})(window);
