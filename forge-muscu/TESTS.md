# Tests Forge Muscu

Dernière mise à jour : 2 décembre 2026

## État actuel de la validation

- La version `main` publiée par GitHub Pages passe les tests automatisés mobiles (390×844) et desktop (1365×900), y compris la couverture 2D des 72 exercices.
- PR #30 renforce `tests/exercise-2d-smoke.cjs` : chargement réel des 134 images utilisées, vérification des 72 paires d'alias, absence de correspondances dupliquées, inclusion des images dans le cache PWA, et interactions pause/reprise/redémarrage.
- La validation de la PR #30 est en cours ; ne pas compter ces nouveaux contrôles comme réussis avant la fin du workflow.

## Couverture Playwright ajoutée

Le test `tests/seance-smoke.cjs` est exécuté sur deux viewports :
- mobile : 390×844 ;
- ordinateur : 1365×900.

Parcours couverts :
- ouverture de Séance et vérification des quatre rubriques principales ;
- vérification des trois onglets Programme / Exercices / Suivi ;
- vérification du chargement de `css/premium.css`, de la palette d'accent Forge et de la navigation flottante sur mobile / intégrée sur desktop ;
- vérification du style responsive de la navigation Séance : position sticky, trois colonnes, onglet actif et absence de débordement horizontal sur mobile et desktop ;
- vérification que le bouton « Modifier » reste sur une seule ligne et que son libellé tient dans sa zone sur mobile et desktop ;
- vérification que les boutons « Nouvelle séance » et « Régénérer le programme » ne se chevauchent pas ;
- création d'un superset puis d'un circuit dans une séance, alternance automatique des séries, et conservation des structures après rechargement ;
- glisser-déposer des exercices dans un programme et duplication d'une séance modèle, avec conservation après rechargement ;
- recherche, ouverture d'une fiche exercice et retour ;
- affichage de l'état vide du suivi ;
- rappel de reprise d'une séance active ;
- déclenchement de la sauvegarde de sécurité sur pagehide ;
- saisie du type de série, RPE, RIR et note d'exercice ;
- conservation de ces champs après rechargement ;
- exclusion des séries d'échauffement du volume de travail ;
- pause du minuteur, rechargement et reprise ;
- ouverture du profil hors ligne et présence de la sauvegarde complète (aucun service en ligne).

`tests/sauvegarde-complete-smoke.cjs` crée une sauvegarde complète (séances + photo) sur un appareil, la restaure sur un appareil vide, vérifie la copie de sécurité et l'absence de tout appel Supabase.

## Récupération musculaire

\`tests/recovery-metadata-smoke.cjs\` vérifie sur mobile et ordinateur que les séries sont attribuées aux muscles principaux et secondaires déclarés dans la bibliothèque, que les séries indirectes comptent pour 0,5, et que la page reste sans débordement horizontal.

## Body Forge — attribution musculaire

Le test `tests/body-forge-avatar-smoke.cjs` vérifie que le développé couché alimente le rang direct des pectoraux, mais reste une sollicitation indirecte des triceps, sans leur attribuer un rang direct.

## CI

- Workflow : Deploy Forge Muscu to GitHub Pages
- Dernier run de référence main : succès, commit `9ba36389d6e6e21e302bfcd88f659f592a286c30`
- Run de référence : https://github.com/Nazumacky-0312/Forge-muscu/actions/runs/45938636091
- Dernier run de la branche : `45942696341` sur le commit `5a0504330e299a65d9ca46510ac0fcf1f846c34b` — job `build` réussi, job `deploy` ignoré (attendu pour une PR).
- Les jobs de la branche ne déploient pas sur GitHub Pages ; le déploiement est limité à `main`.

## Structures d'entraînement

`tests/workout-structures-smoke.cjs` vérifie les supersets/circuits, l'alternance automatique, la persistance locale des groupes, le glisser-déposer de l'éditeur de programme et la duplication d'une séance sur les viewports mobile et ordinateur. Le workflow GitHub Actions exécute ce scénario avec les autres suites.

## Bibliothèque d'exercices

`tests/exercise-library-smoke.cjs` couvre sur mobile (390×844) et ordinateur (1365×900) la recherche sans accents dans les noms, muscles et équipements, les filtres par groupe principal/secondaire, matériel et niveau, le tri selon l'historique réel, les favoris locaux, le rechargement, la suppression et l'absence de débordement des commandes.

## Dernière exécution

- `45942696341` : préparation du site réussie, médias CC0 ajoutés, smoke tests Playwright mobile et desktop réussis, captures QA produites, artefact Pages construit. Aucun déploiement n'a eu lieu.

## Tests non encore effectués

- [ ] Connexion réelle avec Magic Link sur l'URL GitHub Pages.
- [ ] Première sauvegarde cloud avec un compte de test.
- [ ] Restauration d'une sauvegarde distante.
- [ ] Conflit de révision avec deux sessions/appareils.
- [ ] Suppression de la sauvegarde cloud avec vérification que le local reste intact.
- [ ] Upload et suppression de photos dans le bucket privé (interface non intégrée).
- [ ] Import/export CSV et JSON sans perte des nouveaux champs.
- [ ] Coach Forge sans réseau et sans API après les dernières modifications.
- [ ] Vérification visuelle manuelle sur un vrai Android et sur ordinateur.

## Limites

Le poste distant était hors ligne et le navigateur cloud était indisponible faute de crédits. Les tests de navigateur sont automatisés par GitHub Actions ; aucun test manuel sur un appareil physique n'est revendiqué.


## Coach Forge — bilan de progression

- [ ] Vérifier le chargement du module d'analyse après le Coach.
- [ ] Tester l'état vide sans historique.
- [ ] Tester une seule exposition et deux expositions comparables.
- [ ] Vérifier l'exclusion des échauffements et la prise en compte du RPE/RIR.
- [ ] Vérifier l'agrégation des doublons d'exercice dans une même séance.
- [ ] Vérifier l'affichage mobile et desktop ainsi que le cache hors ligne v36.
- Statut : en attente d'une exécution CI sur la PR #10 ; aucun test n'est revendiqué comme réussi à ce stade.


## Interactions 3D — amélioration du 29 novembre 2026

- [ ] Lecteur d'exercice : commandes de zoom rapprocher/éloigner et retour à la vue initiale.
- [ ] Lecteur d'exercice : canvas focalisable, commandes clavier et zoom tactile multipoint.
- [ ] Body Forge : boutons de zoom/recentrage, rotation tactile et zoom multipoint sans sélection musculaire parasite.
- [ ] Contrôle des deux expériences sur mobile 390×844 et desktop 1365×900.


## Coach Forge — volume musculaire hebdomadaire

`tests/coach-weekly-load-smoke.cjs` vérifie sur mobile et ordinateur le calcul du volume sur 7 jours, la comparaison avec les 7 jours précédents, la pondération des muscles secondaires à 0,5, l'exclusion des échauffements et l'état vide sans historique récent.


## Statistiques — progression par exercice

`tests/stats-exercise-trends-smoke.cjs` vérifie l'état vide, le calcul du 1RM estimé sur deux expositions, l'exclusion des échauffements, l'affichage du graphique et l'absence de débordement sur mobile et desktop.


## Body Forge — rendu studio 3D

Le test `tests/body-forge-avatar-smoke.cjs` vérifie également la présence du fond studio et, lorsque le modèle GLB est chargé, l'activation du rendu `studio-v2`. Les contrôles existants couvrent le fallback, les deux morphologies, les vues, le zoom, les détails musculaires et le responsive.


- Stabilisation de la capture pleine page du scénario de séance : délai étendu et animations CSS neutralisées pour limiter les échecs intermittents de screenshot en CI.
