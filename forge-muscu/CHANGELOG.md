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
