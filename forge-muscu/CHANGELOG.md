## 18 décembre 2026 — Bibliothèque élargie : 419 exercices animés (v62)

- Nouveau `js/exercices-plus.js` (chargé juste après `data.js`) : 347 exercices de plus, soit toutes les illustrations CC0 de hitmanrepo/open-exercise-illustrations (commit 2786aef) encore inutilisées. Chacun a un nom français, des consignes, des erreurs à éviter, ses muscles, son matériel, son niveau et son animation 2D (départ → fin, ou pose tenue). Les 44 « variantes » du dépôt (image d'un autre exercice) ne sont pas reprises.
- Ces exercices portent `bib: true` : le générateur de programme ne les choisit pas tout seul (programmes générés identiques à la V3, vérifié sur 27 profils). Ils sont proposés dans Exercices, Ajouter, Séance libre et Remplacer.
- `FM.alternatives` : après les alternatives et le même mouvement, tous les exercices du même muscle principal (hors échauffement, étirement, cardio).
- Matériel en plus (Profil) : kettlebell, sangles de suspension, swiss ball / médecine-ball, rouleau de massage, machines cardio, cordes. « Salle complète » les inclut ; les profils existants ne changent pas.
- `exercise-2d.js` : `ex.asset` prioritaire, cadrage `FM.CADRAGE_PLUS` mesuré automatiquement sur chaque image (athlète entier sur les deux images, marge 5 %), poses tenues `FM.POSES_TENUES_PLUS`. Fiche coach : « position à tenir » pour une pose tenue.
- Données : rien ne change de format. Copie `forge-muscu:v2:copie-avant-bibliotheque` au premier lancement.
- Hors ligne : les 634 images en plus sont mises en cache à l'installation (≈20 Mo, sans bloquer l'appli si une image manque). `exercise-2d-smoke` vérifie maintenant 72 + bibliothèque.
- Cache PWA incrémenté à v62 (v61 = zip de retour V2).

## 18 décembre 2026 — Forge Muscu V3 : progression intelligente et Paramètres (v60)

- Données : toujours la clé `forge-muscu:v2` au format 2, avec des champs en plus (`cycle`, `parametres`, `materielReel`, `plateauxIgnores`, `infoV3`, `decharge` sur une séance, `degressive` sur un exercice du programme). Copie `forge-muscu:v2:copie-avant-v3` au premier lancement. La V2 relit les données enregistrées par la V3 (testé).
- Cycles : 3 à 6 semaines de travail puis une semaine de décharge automatique (≈60 % des séries, charges −10 %, ne compte pas pour les propositions). Repousser, avancer ou recommencer le cycle ; séance normale possible pendant la décharge. Page `#/cycle` réécrite (« Cycle et plateaux »), bandeau sur l'accueil, carte dans le hub Progression.
- Plateaux : aucun progrès (charge, répétitions ou temps) depuis 3 séances et 2 semaines. Solutions : changer de variante (programme modifié), nouvelle fourchette de répétitions, repartir à −10 %, ou « Plus tard ».
- Remplacer en séance : choix « pour cette séance seulement » ou « pour toutes les prochaines séances » (programme modifié). Les exercices personnels du même muscle sont proposés. Le superset est conservé.
- Séries dégressives et repos-pause : bloc « Finir fort » une fois les séries faites, dégressive prévue dans le programme (case à cocher). Pas de repos avant une dégressive, 15 s avant un repos-pause. Ces séries ne servent pas de référence pour la charge suivante.
- Charges arrondies au matériel réel : barre + disques (combinaisons réelles), haltères (pas ou liste), machines (écart des plaques). Les hausses, baisses, séances allégées et décharges utilisent ces charges ; en séance, les disques par côté sont affichés.
- Paramètres (`#/parametres`, roue dentée dans l'en-tête) : 10 thèmes et couleurs libres (principale, fond, texte), taille du texte, animations réduites, minuteur, cycles, plateaux, arrondi, matériel. Le thème réécrit à la volée toutes les couleurs codées en dur des feuilles de style ; le thème d'origine ne modifie rien. Texte toujours lisible (contraste vérifié).
- `session-enhancements.js` : nouveau type de série « Repos-pause ». 3D, rangs et illustrations 2D suivent la couleur principale.
- Tests : nouveau `tests/v3-smoke.cjs` (320, 360 et 1365 px, hors ligne, retour V2 si `FORGE_SITE_V2`), fixture `tests/fixtures/sauvegarde-v2.json` produite par la V2 ; `progress-photos-smoke` adapté (11 cartes du hub Progression).
- Cache PWA incrémenté à v60.

## 16 décembre 2026 — Sans Supabase (v59)

- Supabase retiré pour qu'aucun service ne puisse mettre l'application en pause. L'application ne contacte plus aucun serveur de données : tout reste sur l'appareil (localStorage + photos dans IndexedDB).
- Nouvelle « Sauvegarde complète » dans Profil (`js/sauvegarde-complete.js`) : un seul fichier JSON avec séances, programme, réglages ET photos. Sur téléphone, « Envoyer » ouvre le partage Android (Google Drive, e-mail…) ; sinon téléchargement. Restauration : copie de sécurité de l'état actuel gardée, photos seulement ajoutées (jamais supprimées). Le fichier reste lisible par « Importer un fichier JSON » (sans les photos).
- Photos de progression : synchronisation cloud remplacée par un bouton « Créer une sauvegarde complète ». Les anciennes fiches photo jamais téléchargées sur l'appareil sont gardées et signalées.
- `js/cloud-sync.js` n'est plus chargé ; l'ancien classement en ligne Body Forge (déjà remplacé par `js/body-forge-ranks.js`) est retiré de `js/start-ranks.js`.
- Tests : nouveau `tests/sauvegarde-complete-smoke.cjs` ; `seance-smoke` et `progress-photos-smoke` adaptés.
- Cache PWA incrémenté à v59.

## 16 décembre 2026 — Forge Muscu V2

- Données : nouvelle clé `forge-muscu:v2`. Reprise automatique des données V1 au premier lancement, avec contrôle des comptes (séances, cardio, mesures, repas). La clé `forge-muscu:v1` n'est jamais modifiée ; copie supplémentaire `forge-muscu:v1:copie-avant-v2`.
- Retour arrière : export au format V1 (Profil) et retour aux données V1 de l'appareil (l'état V2 est gardé en copie).
- Calculs corrigés : deux haltères comptés ×2, exercices unilatéraux ×2 (sauf série notée sur un seul côté), exercices au temps exclus des kilos et du 1RM, échauffements exclus.
- Programme : répartition des séries selon des cibles hebdomadaires par muscle et la durée ; mollets jamais à 0 ; poly 3 séries de départ.
- Nouveautés : exercices personnels, séance libre, séance allégée, ajout d'exercice en séance, analyses d'équilibre, objectifs, mobilité guidée, calendrier .ics, disques mémorisés, page Nouveautés.
- Tests : `tests/v2-smoke.cjs` (320, 360 et 1365 px) ; tests existants adaptés à la clé V2, au programme équilibré et aux 10 cartes du hub Progression.
- Animations 2D recadrées : chaque illustration est cadrée sur la zone mesurée de l'athlète (départ et fin compris) et affichée entière, sans tête ni pieds coupés, sur les fiches, la liste des exercices, le programme, la séance et le coach. Les fiches prennent la forme de l'illustration (large ou haute).
- Correction : les vignettes du programme montraient un coin de l'image ; elles sont agrandies (84 × 76 px) et cadrées.
- 5 exercices passent d'une ancienne illustration à une vraie démonstration : planche, planche latérale, suspension (pose tenue, image fixe sans bouton Pause), pompes piquées et rowing inversé (images dédiées). Shrugs élastique : illustration poulie, la plus proche.
- Texte corrigé sous la démonstration : « 2D » au lieu de « 3D ».
- Cache PWA incrémenté à v56.
- Body Forge 3D : un clic sur le corps donne le muscle précis et non plus le groupe (biceps ou triceps au lieu de « bras », deltoïde antérieur/latéral/postérieur, pectoral haut/milieu/bas, trapèze supérieur/moyen/inférieur, grand droit ou obliques, vastes et droit fémoral, biceps fémoral ou semi-tendineux, gastrocnémiens ou soléaire, etc.). Le muscle touché s'allume en jaune pâle, avec son rôle et le groupe suivi dans l'app ; les muscles sans rang (dentelé, rhomboïdes, tibial…) le disent clairement. Nouveau fichier `js/body-forge-zones.js`.
- Cache PWA incrémenté à v57.
- Body Forge 3D : le moteur 3D (three.js 0.160.0, MIT) et les deux modèles anatomiques (open-anatomy-3d, CC BY 4.0) sont maintenant fournis avec l'appli (`vendor/`, `models/`). Le modèle ne dépend plus d'un CDN extérieur : fini l'erreur « Le modèle anatomique n'a pas pu être chargé » quand le CDN est bloqué ou lent, et il marche hors ligne après la première visite. Le CDN reste en secours.
- Cache PWA incrémenté à v58.

## 2 décembre 2026 — Fiabilisation des animations 2D et du mode hors ligne

- Le service worker précharge les 72 paires CC0 associées aux correspondances d'exercices (144 images WebP), au lieu de ne précacher qu'un sous-ensemble.
- Cache PWA incrémenté à v52.
- Correction du redémarrage des animations générées : réinitialisation réelle des animations CSS.
- Commandes lecture/pause avec état accessible `aria-pressed` et libellés explicites.
- Correction des correspondances du développé couché haltères et du squat au poids du corps ; suppression des clés dupliquées dans le dictionnaire d'alias.
- Test 2D renforcé : contrôle de chaque paire d'images, absence de solution vectorielle de secours inattendue, validation des correspondances et du cache hors ligne, vérification pause/reprise/redémarrage.
- PR #30 : validation CI mobile/ordinateur en cours avant fusion et publication.

## 1er décembre 2026 — Retour aux animations 2D

- Retrait du lecteur de démonstration 3D des fiches et de la bibliothèque.
- Restauration prioritaire des animations 2D historiques ; ajout d'une couche commune pour compléter les exercices sans animation dédiée.
- Animation des deux phases d'illustrations CC0, avec un personnage vectoriel animé en solution de repli.
- Commandes lecture/pause et recommencer sur les fiches ; vignettes compactes dans la bibliothèque.
- Cache PWA v51 et tests Playwright mobile/ordinateur pour toute la bibliothèque.

## 29 novembre 2026 — Attribution musculaire du Body Forge

- Les rangs de l'avatar utilisent maintenant les muscles principaux déclarés pour chaque exercice, plutôt que des mots-clés dans le nom.
- Les exercices qui sollicitent un muscle secondaire sont affichés séparément et ne faussent plus son rang direct.
- Les avant-bras et trapèzes ne récupèrent plus artificiellement le rang d'autres groupes musculaires.
- Ajout de vérifications mobiles et ordinateur sur les attributions pectoraux/triceps ; cache PWA v41.

## 29 novembre 2026 — Récupération musculaire plus précise

- Remplacement de la détection par mots-clés par les groupes musculaires principaux et secondaires déjà définis pour chaque exercice.
- Comptabilisation transparente du volume : 1 série pour un muscle principal, 0,5 pour un muscle secondaire, avec détail des deux contributions.
- Les séries d'échauffement restent exclues ; l'estimation de récupération reste explicitement indicative.
- Cache PWA incrémenté à v40 et test dédié sur mobile et ordinateur.


## 29 novembre 2026 — Couverture 3D étendue

- Association par identifiant stable des exercices Forge, en plus des noms et synonymes.
- Couverture élargie à 60 exercices sur les 72 de la bibliothèque de base ; les correspondances de mouvement dont le matériel ou la variante diffère sont explicitement signalées dans la fiche.
- Ajout des démonstrations pour les écartés haltères, oiseau, rowing barre/haltère, flexion/extension des poignets, suspension, squat poids du corps, hip thrust, pont fessier unilatéral, mollets assis, relevés de jambes, roue abdominale, planche, dead bug et Pallof press.
- Les mouvements sans animation réellement équivalente restent sur leur illustration actuelle plutôt que d'afficher un geste trompeur.
- Contrôle CI de la couverture et du nombre de variantes signalées ; cache PWA v39.
## 29 novembre 2026 — Démonstrations 3D animées

- Ajout d'un lecteur de véritables animations 3D riggées sur les fiches d'exercices compatibles.
- Contrôles : lecture/pause, redémarrage, vitesse, rotation et zoom.
- Catalogue source : 100 modèles Kimorel, CC0 1.0, chargés individuellement depuis un commit figé ; les autres exercices gardent leur illustration/vidéo actuelle.
- Chargement différé, solution de repli si le WebGL ou le réseau échoue et cache PWA à la demande (v37).
- Prévisualisations éducatives non validées cliniquement ; contrôle visuel et tests CI avant publication.

## 29 novembre 2026 — Bilan personnalisé du Coach Forge

- Ajout d'un panneau qui analyse les dernières expositions aux exercices réellement enregistrées.
- Comparaison des performances sur le même exercice et recommandations prudentes selon les tendances et les champs RPE/RIR.
- Estimation du 1RM clairement identifiée comme telle ; les échauffements sont exclus et aucune tendance n'est affichée sans données comparables.
- Ajout du cache PWA v36.
- Modifications en attente des contrôles CI mobile/desktop ; non publiées sur la production.

# Changelog Forge Muscu

## 28 novembre 2026 — Bibliothèque d'exercices

- Recherche par nom, groupe musculaire principal ou secondaire et matériel, sans dépendre des accents.
- Filtres combinables par groupe, matériel, niveau et équipement du profil.
- Tri par date ou fréquence des séances réellement enregistrées.
- Favoris conservés sur l'appareil, filtre dédié et commandes adaptées au mobile.
- Nouveau test Playwright dédié ; cache PWA incrémenté à v35.

## 28 novembre 2026 — Enchaînements et édition rapide des programmes

- Ajout des supersets (deux exercices) et circuits (deux exercices ou plus) pendant une séance.
- Les séries alternent automatiquement entre les exercices du groupe ; l'état et l'ordre restent sauvegardés après rechargement.
- Ajout du glisser-déposer des exercices dans l'éditeur de programme, avec des contrôles de déplacement accessibles en complément.
- Ajout de la duplication d'une séance modèle pour construire un programme plus vite.
- Ajout de tests Playwright mobile et ordinateur pour vérifier ces parcours réels ; cache PWA incrémenté à v34.
- La validation de ces changements et leur publication restent en attente du résultat complet des contrôles.

## 27 novembre 2026 — Première tranche de la refonte premium

- Création d'une branche de sauvegarde et de la branche `forge-premium-upgrade`, avec PR brouillon #2.
- Audit de l'architecture PWA, du déploiement Pages, des modules et de la sauvegarde locale.
- Extraction de l'artefact CI pour inspecter les modules fournis dans l'archive ZIP.
- Ajout du schéma cloud local-first Supabase : état JSON versionné, historique des révisions, RPC avec contrôle optimiste, RLS et bucket privé photo.
- Ajout des politiques DELETE limitées à l'utilisateur pour permettre la suppression de ses propres données cloud.
- Ajout d'un bandeau persistant pour reprendre une séance active depuis les autres rubriques.
- Ajout de sauvegardes de sécurité à la fermeture, à la mise en arrière-plan et avant le rechargement PWA.
- Préservation de la séance active lors d'une mise à jour du stockage inter-onglets.
- Ajout des types de séries : travail, échauffement, dégressive, échec, temps sous tension et distance.
- Ajout des champs RPE/RIR et de la note par exercice, avec conservation dans les sauvegardes.
- Exclusion des séries d'échauffement des records, du volume de travail et des recommandations de double progression.
- Prise en compte d'un RPE élevé ou d'un RIR très faible pour éviter une hausse de charge inadaptée.
- Ajout de la pause/reprise du minuteur et de la persistance de son état.
- Ajout du client cloud facultatif : Magic Link, synchronisation manuelle, auto-sync activable, gestion explicite des conflits et suppression de la sauvegarde cloud.
- Ajout des tests Playwright correspondants et incrément du cache PWA jusqu'à v22.

La branche reste en brouillon. La connexion e-mail réelle, la synchronisation multi-appareils et l'envoi des photos doivent encore être validés.

## 27 novembre 2026 — Finition de l'espace Séance

- Amélioration de la hiérarchie visuelle de l'espace Séance et de son en-tête.
- Navigation Programme / Exercices / Suivi mise en évidence, sticky et adaptée aux petits écrans.
- États actif, survol et focus clavier clarifiés ; animations désactivées si l'utilisateur préfère réduire les mouvements.
- Ajout d'assertions Playwright sur la navigation responsive, l'onglet actif, les débordements horizontaux et les libellés de boutons sur une seule ligne.
- Inspection des captures Playwright : correction du retour à la ligne du bouton « Modifier » en mobile, sans forcer les autres boutons à déborder.
- Les actions « Nouvelle séance » et « Régénérer le programme » conservent leur espace et ne se chevauchent plus.
- Validation CI réussie sur mobile et desktop (runs `45941596067`, `45941761861` et `45941941328`, derniers commits `b0eed459`, `2852879f` et `d6d2259`).


## 27 novembre 2026 — Première couche du nouveau design Forge

- Ajout de `css/premium.css`, une feuille de style globale chargée après les styles existants pour harmoniser les couleurs, la profondeur des cartes, la typographie, les boutons, les formulaires et les composants de suivi.
- Palette sombre graphite avec accent vert Forge, fonds atmosphériques, cartes plus lisibles et navigation mobile flottante ; navigation desktop replacée dans le flux.
- Ajout de la feuille au précache PWA et incrément du cache de v23 à v24.
- Ajout d'une assertion Playwright vérifiant le chargement du thème, la couleur d'accent et le positionnement de la navigation sur mobile et desktop.
- Cette première couche constitue la base du relooking ; les ajustements visuels détaillés de chaque écran restent à faire après inspection des nouvelles captures.


## 27 novembre 2026 — Validation de la couche visuelle globale

- Confirmation du run CI `45942696341` : build du site, médias CC0, tests Playwright mobile (390×844) et desktop (1365×900) réussis.
- L'artefact Pages est construit et conservé pour QA ; le déploiement reste ignoré sur la branche de travail afin de protéger la production.


## 29 novembre 2026 — interactions 3D enrichies

- Zoom tactile à deux doigts réellement pris en charge sur l'avatar anatomique et les démonstrations d'exercices.
- Contrôles de zoom visibles, retour à la vue initiale et rotation au doigt/souris.
- Commandes clavier accessibles (flèches, + et −), canvas focalisable et libellés accessibles.
- Gestes multipoints séparés de la sélection musculaire pour éviter les sélections involontaires pendant le zoom.
- Cache PWA incrémenté à v38.


## 29 novembre 2026 — Volume musculaire hebdomadaire dans Coach Forge

- Ajout d'une vue de répartition des séries validées par groupe musculaire sur les 7 derniers jours.
- Comparaison avec les 7 jours précédents, avec distinction des sollicitations directes et indirectes.
- Les échauffements sont exclus ; les muscles secondaires comptent 0,5 série équivalente.
- L'indicateur est présenté comme un repère de répartition, sans prétendre mesurer l'hypertrophie ou la récupération.
- Cache PWA incrémenté à v42 et test mobile/ordinateur ajouté.


## 29 novembre 2026 — Tendances de progression dans les statistiques

- Ajout d'une comparaison des meilleures performances estimées par exercice sur les six dernières expositions.
- Les séries d'échauffement sont exclues des volumes statistiques et des défis.
- Les tendances utilisent uniquement les séries de travail chargées (1 à 12 répétitions) et signalent clairement que le 1RM est estimé.
- Cache PWA incrémenté à v43 ; test Playwright mobile/desktop ajouté.


## 29 novembre 2026 — Refonte visuelle du Body Forge 3D

- Reprise des matériaux anatomiques en rendu physique : muscles mats et mieux modelés, peau translucide plus lisible, finition de surface plus douce.
- Éclairage studio retravaillé avec lumière principale, contre-jour, remplissage et ombres douces.
- Ajout d'un socle discret et d'une ombre de contact pour mieux ancrer le corps dans la scène.
- Fond studio profond avec halo, sans modifier la géométrie anatomique source ni les données de rang.
- Conservation de l'accent vert unique sur les groupes suivis, des deux modèles, des vues avant/arrière et des interactions tactiles.
- Cache PWA incrémenté à v44 ; test visuel ajouté au contrôle Body Forge mobile/desktop.
