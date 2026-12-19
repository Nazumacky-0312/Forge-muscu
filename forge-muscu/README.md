# Forge Muscu — édition Liftoff

Application web progressive (PWA) en français pour Android, Windows et navigateur. Le fonctionnement local reste disponible sans compte et sans connexion ; exporter régulièrement une sauvegarde JSON depuis Profil > Mes données.

## Application

- Production actuelle : https://nazumacky-0312.github.io/Forge-muscu/
- Dépôt : https://github.com/Nazumacky-0312/Forge-muscu
- Branche principale publiée : `main`
- Déploiement continu : GitHub Actions → GitHub Pages

## Android

1. Ouvrir https://nazumacky-0312.github.io/Forge-muscu/ dans Chrome.
2. Menu ⋮ puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».
3. Lancer Forge Muscu depuis l'écran d'accueil. Après le premier chargement, les écrans principaux restent disponibles hors ligne.

## Windows

- En ligne : ouvrir le même lien dans Chrome ou Edge, puis menu > « Installer Forge Muscu » / « Installer cette page en tant qu'application ».
- En local : installer Python 3, extraire le dossier, puis double-cliquer sur demarrer-pc.bat. Le navigateur s'ouvre sur http://localhost:8000. Garder la fenêtre noire ouverte pendant l'utilisation.

## Fonctions existantes et améliorations de la branche

- Programmes et séances guidées, séries, répétitions, charges, minuteur de repos et progression double.
- Rappel permanent pour reprendre une séance active depuis les autres rubriques.
- Sauvegarde de sécurité sur fermeture, arrière-plan et mise à jour PWA.
- Types de séries : travail, échauffement, dégressive, échec, temps sous tension et distance.
- Champs RPE/RIR et note par exercice, conservés dans les sauvegardes JSON.
- Séries d'échauffement exclues du volume de travail, des records et des propositions de progression.
- Le coach de progression évite de proposer une hausse de charge quand les indicateurs RPE/RIR montrent un effort excessif.
- Minuteur de repos avec pause/reprise et conservation de l'état après rechargement.
- Historique, records personnels, graphiques et export CSV.
- Rangs et XP Forge, défis hebdomadaires, série de jours actifs.
- Cycle d'entraînement progressif sur quatre semaines.
- Bodygraph schématique, suivi de 17 mensurations, journal nutritionnel et objectifs de macronutriments.
- Sauvegarde/import JSON et fonctionnement hors ligne via service worker.
- Coach Forge local, sans clé API obligatoire.
- Illustrations d'exercices intégrées sous forme de ressources WebP.
- Sauvegarde complète en un fichier (séances + photos), à envoyer sur Google Drive depuis Profil. Aucun compte ni serveur : rien ne peut être mis en pause.

La version publiée correspond à la branche `main`. Chaque mise à jour passe par les tests automatisés mobile et ordinateur avant le déploiement GitHub Pages. Le détail du projet figure dans [PROGRESS.md](PROGRESS.md) et [TESTS.md](TESTS.md).

## Architecture de publication

Le workflow GitHub Pages extrait `forge-muscu.zip`, puis superpose le dossier `forge-muscu/`. L'archive est donc encore une source de référence importante. Ne pas la supprimer ou remplacer le mécanisme de déploiement avant d'avoir migré et testé l'intégralité des modules.

## Supabase (retiré en v59)

Depuis la v59, l'application n'utilise plus Supabase (le projet gratuit se mettait en pause faute d'activité). La sauvegarde passe par le fichier « Sauvegarde complète » de Profil. `js/cloud-sync.js`, `supabase/` et [SUPABASE_SETUP.md](SUPABASE_SETUP.md) ne sont gardés que comme archive.

## Documentation de développement

- [PROGRESS.md](PROGRESS.md) — état du travail et tâches restantes.
- [CHANGELOG.md](CHANGELOG.md) — modifications par date.
- [TESTS.md](TESTS.md) — couverture et résultats de tests.
- [SUPABASE_SETUP.md](SUPABASE_SETUP.md) — schéma, sécurité et configuration cloud.

## Limites

Les rangs Forge et les XP sont des indicateurs personnels, pas des classements officiels Liftoff ni des normes de force. Le bodygraph ne mesure pas la masse musculaire. La nutrition est saisie manuellement et les valeurs Open Food Facts doivent être vérifiées. Les classements mondiaux, amis, widgets natifs et Apple Watch nécessitent une infrastructure ou des API externes et ne sont pas simulés.

## Animations 2D des exercices

Les fiches et la bibliothèque utilisent une démonstration 2D cohérente : 67 exercices disposent d'une paire d'illustrations CC0 (départ et arrivée) animée en boucle ; 5 conservent leurs animations 2D historiques. Le service worker précharge les 72 paires CC0 utilisées par les correspondances d'exercices (144 images WebP), y compris les variantes disponibles pour rester disponibles hors ligne après l'installation de la nouvelle version. Le rendu ne dépend pas de WebGL. Les animations proposent lecture, pause et redémarrage, et respectent le réglage système de réduction des mouvements.


## Illustrations des exercices

Les images de démonstration intégrées dans `images/exercises/` proviennent du projet [Open Exercise Illustrations](https://github.com/hitmanrepo/open-exercise-illustrations), diffusé sous licence CC0 1.0. Elles sont fournies à titre indicatif : les détails de certains équipements ou trajectoires peuvent être imparfaits. Vérifie toujours la technique d'un mouvement avec une source qualifiée.
