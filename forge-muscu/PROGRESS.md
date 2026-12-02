## État courant — 2 décembre 2026

- La branche `main` contient la refonte des démonstrations d'exercices en 2D (PR #29), publiée sur GitHub Pages.
- Couverture de production vérifiée par CI : 72/72 exercices, dont 67 démonstrations par paires d'illustrations CC0 et 5 animations 2D historiques ; aucune vignette vectorielle générique.
- PR #30 (`fix/2d-offline-coverage-and-controls`) prépare le précache hors ligne des 72 paires CC0, améliore les commandes d'animation et ajoute des vérifications réelles du chargement des 134 images rendues.
- La PR #30 n'est pas encore fusionnée ; ne pas annoncer sa publication avant réussite du workflow de production GitHub Pages.

---

# Forge Muscu — suivi de la refonte

Dernière mise à jour : 2 décembre 2026 — état courant ci-dessus

## État général

La version de production est suivie sur `main` et publiée via GitHub Pages. Les changements non encore validés restent isolés dans leur PR ; l'état exact figure en tête de ce document.

## Sauvegarde et branches

- Branche de référence : `main`
- Commit de référence : `9ba36389d6e6e21e302bfcd88f659f592a286c30`
- Branche de sauvegarde : `backup/pre-forge-premium-2026-11-27`
- Branche de travail : `forge-premium-upgrade`
- PR de travail : https://github.com/Nazumacky-0312/Forge-muscu/pull/2
- Dernier commit de travail validé par CI avant cette mise à jour documentaire : `d6d2259cc9b9e020129056a72fea9ef25a714cf5`

## Audit réalisé

- Application PWA JavaScript sans framework, avec modules chargés par scripts.
- Navigation principale : Accueil, Séance, Coach, Rangs.
- La page Séance regroupe Programme, Exercices et Suivi dans `js/view-seance.js`.
- Le dépôt contient une archive `forge-muscu.zip` et un dossier de surcharge `forge-muscu/`.
- Le workflow Pages extrait l'archive, puis superpose le dossier `forge-muscu/`. Ce mécanisme est conservé.
- Le code déployé a été extrait depuis l'artefact GitHub Actions de la branche de travail afin d'inspecter les modules qui ne sont pas directement suivis dans le dépôt.
- Le stockage local utilise `localStorage`, avec import/export JSON.
- Le service worker gère le cache hors ligne.
- Le Coach Forge est implémenté localement et ne nécessite pas de clé API.
- Les médias d'exercices sont référencés dans `data/exercise-media.json`.

## Terminé

- [x] Inspection du dépôt, de la branche principale, de la structure suivie et du workflow Pages.
- [x] Création d'une branche de sauvegarde et d'une branche de travail.
- [x] Extraction de l'artefact de site généré par CI pour inspecter les modules de l'archive.
- [x] Vérification du projet Supabase existant : actif, région Paris, base publique initialement vide.
- [x] Migrations cloud appliquées : état JSON, historique, RPC à contrôle de révision, RLS et bucket photo privé.
- [x] Politiques de suppression cloud limitées à l'utilisateur.
- [x] Bandeau « Reprendre » lorsqu'une séance est active et navigation vers la séance.
- [x] Sauvegarde de sécurité sur pagehide, beforeunload et passage en arrière-plan.
- [x] Préservation de la séance active lors d'une modification du stockage depuis un autre onglet.
- [x] Types de séries, RPE/RIR et note par exercice ajoutés à l'interface de séance.
- [x] Conservation de ces métadonnées à travers la normalisation et les rechargements.
- [x] Séries d'échauffement exclues des records, du volume de travail et de la double progression.
- [x] Proposition de progression bloquée si RPE/RIR indique un effort trop élevé.
- [x] Pause/reprise du minuteur avec état conservé après rechargement.
- [x] Client Supabase facultatif intégré : Magic Link, synchronisation manuelle, auto-sync opt-in, gestion explicite des conflits et suppression de la sauvegarde cloud.
- [x] Cache PWA incrémenté à v23.
- [x] Tests Playwright étendus : reprise, pagehide, métadonnées, échauffement, pause/reprise et profil hors ligne.
- [x] Première couche de refonte visuelle globale : palette sombre premium, accent vert Forge, fonds et cartes en profondeur, typographie et boutons harmonisés, formulaires, navigation flottante mobile / intégrée desktop ; feuille dédiée chargée après les styles existants et incluse au cache hors ligne (v24).
- [x] Finition responsive de l'espace Séance : hiérarchie visuelle, onglets sticky, états actifs/focus, prise en compte de `prefers-reduced-motion` et boutons Modifier maintenus sur une seule ligne et actions Nouvelle séance / Régénérer sans chevauchement sur mobile.
- [x] Deuxième passe visuelle transversale : cartes et lignes de bibliothèque, tableaux, dialogues, formulaires, états désactivés, zones tactiles et prise en compte globale de la réduction des animations.
- [x] Correction du fallback des illustrations 3D dans les petites vignettes : le texte long ne déborde plus et laisse un repère compact « 3D » ; cache PWA incrémenté à v26.

## En cours / à faire

- [x] Validation CI de `premium.css` sur mobile et desktop : run `45942696341`, build et test Playwright réussis ; déploiement volontairement ignoré.
- [x] CI verte sur le commit `d6d2259cc9b9e020129056a72fea9ef25a714cf5` (run `45941941328`) : préparation, médias CC0, Playwright mobile + desktop, navigation responsive, bouton Modifier, absence de chevauchement des actions et captures QA ; déploiement ignoré.
- [ ] Configurer le Site URL et Redirect URL dans Supabase Auth.
- [ ] Tester réellement Magic Link, premier envoi cloud et restauration.
- [ ] Tester les conflits avec deux appareils / deux sessions authentifiées.
- [ ] Connecter l'envoi et la gestion des photos au bucket privé.
- [ ] Poursuivre la refonte visuelle écran par écran (Accueil, bibliothèque, Coach, suivi, rangs, profil) ; le thème global est posé mais les contrôles visuels détaillés de chaque écran restent à faire.
- [ ] Améliorer les filtres et les fiches de la bibliothèque d'exercices.
- [ ] Vérifier et enrichir les médias 3D exercice par exercice.
- [ ] Étendre les analyses de progression, le volume musculaire et les périodes.
- [ ] Relier plus profondément le Coach Forge aux données réelles sans supprimer son moteur local.
- [ ] Améliorer les vues de suivi physique, calendrier, nutrition et trophées.
- [ ] Étendre les tests d'import/export, hors-ligne, service worker et mise à jour PWA.
- [x] Rejouer la CI après les derniers changements : run 45944514105, tests Playwright mobile/desktop réussis, prévisualisation intégrée à l'artefact Pages construite avec succès. Déploiement Pages volontairement réservé à main.
- [ ] Rendre la prévisualisation accessible en URL publique indépendante (l'artefact de build seul n'est pas une URL de site).
- [ ] Faire une vérification visuelle manuelle Android et ordinateur.
- [ ] Fusionner puis publier uniquement après validation complète.

## Prévisualisation isolée en préparation

- Workflow ajusté pour les PR : reconstruire le site racine depuis `main`, puis placer la version de la branche sous `/preview/`.
- Objectif : permettre de voir la refonte dans Chrome sans remplacer le contenu de production à la racine.
- Le changement de workflow est enregistré dans le commit `0eb40c02db5a306b4999f1be90fde800f3de4c07`.
- **Non validé à ce stade** : le connecteur GitHub n'a pas déclenché de nouvelle exécution Actions après ce commit. Ne pas considérer le lien de prévisualisation comme disponible avant un run réussi et un contrôle HTTP réel.

## Dernière vérification CI

- Run `45942696341` sur le commit `5a0504330e299a65d9ca46510ac0fcf1f846c34b` : job `build` réussi, préparation du site, médias CC0, tests Playwright mobile/desktop et artefacts QA générés ; job `deploy` ignoré car la branche n'est pas `main`.
- La PR #2 est toujours ouverte, brouillon et mergeable. Aucun déploiement de production n'a été déclenché.

## Limites d'exécution rencontrées

- Le poste local connecté via Desktop Commander était hors ligne.
- Le navigateur cloud n'a pas pu démarrer : quota de crédits insuffisant.
- La configuration Site URL / Redirect URLs Supabase doit être faite dans le Dashboard.
- Aucun compte de test ni e-mail utilisateur n'a été créé ou utilisé.
- Aucune clé secrète ou service-role n'a été ajoutée au dépôt.

## Règle de reprise

Lire ce fichier avant toute reprise. Ne pas considérer les éléments non cochés comme terminés. Ne pas fusionner la PR avant les tests complets et la configuration Auth.


---

## Mise à jour du 27 novembre 2026 — reprise effective

Les sections historiques ci-dessus décrivent un état antérieur. L'état vérifié aujourd'hui est le suivant.

### État du code de référence

- La branche `main` contient déjà le tableau de bord, les modules de séance, le suivi, le coach, la nutrition, la synchronisation cloud et les rangs de base.
- Les branches historiques `forge-home-dashboard` et `forge-premium-upgrade` contiennent plusieurs fichiers déjà identiques à `main`. La branche `forge-intuitive-workout-ranks` contient une ancienne version de certains modules : ne pas la fusionner telle quelle.
- Le travail nouveau est isolé sur `forge-avatar-3d-integration`, PR #5. Ne pas confondre une prévisualisation de PR avec la production.

### Modifications de la branche PR #5

- Body Forge : modèles anatomiques 3D masculin/féminin, rotation, vues avant/arrière, sélection des groupes musculaires, rang et performances disponibles, bodygraph SVG de secours, crédits de licence.
- Photos de progression : galerie locale-first, compression, IndexedDB, téléchargement, suppression et synchronisation facultative vers le bucket privé Supabase.
- Progression : nouvelle destination principale regroupant rangs, Body Forge, statistiques/photos, records, historique, mensurations, récupération musculaire et nutrition.
- Récupération : estimation locale par groupe musculaire, séries validées, effort récent, volume 72 h / 7 jours et groupes peu sollicités ; les limites du modèle sont affichées.
- Séance : tempo par série, suivi gauche/droite/alterné, conservation après rechargement et calculateur de disques accessible pendant l'entraînement. Les types échauffement/dégressif, RPE/RIR et notes restent disponibles.
- PWA : cache v32 avec les nouveaux modules et feuilles de style.
- Supabase : table `forge_progress_photos` créée avec RLS ; migration appliquée en version `20261127121314`. Le bucket `forge-progress-photos` reste privé et limité au dossier de l'utilisateur.

### Validation

- Les suites Playwright Séance, Body Forge et Photos/Progression/Récupération ont réussi sur mobile et ordinateur.
- Séance vérifie aussi la conservation du tempo et du côté après rechargement, le sélecteur de type de série et le calculateur de barre.
- Photos vérifie l'ajout local, IndexedDB après rechargement, le mode hors ligne et la suppression.
- Dernière CI complète : run #322, succès complet. Le déploiement Pages utilise l'environnement distinct `github-pages-preview` et publie la candidate sous `/preview/` en conservant la racine issue de `main`.
- URL de prévisualisation publiée : `https://nazumacky-0312.github.io/Forge-muscu/preview/`. La production à la racine n'a pas été remplacée.
- L'inspection visuelle finale par navigateur automatisé n'a pas pu être faite dans cette session (crédits du navigateur de test épuisés) ; le succès du déploiement et des tests CI est confirmé.

### Limites externes restantes

- La configuration Supabase Auth `Site URL` / `Redirect URLs` n'est pas modifiable via les actions Supabase disponibles. Site URL attendu : `https://nazumacky-0312.github.io/Forge-muscu/` ; autoriser aussi `https://nazumacky-0312.github.io/Forge-muscu/preview/` pour les essais depuis l'aperçu.
- La synchronisation réelle des photos entre deux comptes/appareils n'a pas été testée avec un compte utilisateur authentifié.
- Les enchaînements Superset/Circuit avec alternance automatique des séries, le glisser-déposer des exercices, les classements entre amis et Health Connect restent à développer.
- Les favoris alimentaires dédiés ne sont pas encore ajoutés ; la recherche Open Food Facts et le scanner quand BarcodeDetector est disponible existent déjà.
- L'advisor Supabase signale que la protection contre les mots de passe compromis est désactivée. À activer dans le Dashboard si l'authentification par mot de passe est utilisée.
- La vérification visuelle sur un vrai téléphone Android, la configuration Auth externe et la publication en production restent à effectuer après validation finale.

### Règle de reprise

Continuer depuis la branche `forge-avatar-3d-integration`. Ne pas fusionner les anciennes branches PR #2, #3 ou #4 sans nouvelle comparaison. Ne pas annoncer la publication tant que le déploiement `main` et le site public n'ont pas été vérifiés.


---

## Mise à jour du 28 novembre 2026 — enchaînements et édition des programmes

- Supersets de deux exercices et circuits de deux exercices ou plus ajoutés aux séances actives.
- L'alternance automatique sélectionne le membre du groupe qui a le moins de séries validées ; la progression et l'ordre restent conservés après rechargement.
- L'éditeur du programme permet maintenant le glisser-déposer et la duplication d'une séance modèle. Les boutons Monter / Descendre restent disponibles.
- Les groupes d'entraînement sont validés par `tests/workout-structures-smoke.cjs` sur mobile et ordinateur ; le workflow Pages inclut cette suite.
- Cache hors ligne incrémenté à v34 pour les nouveaux fichiers.
- **À confirmer avant livraison** : exécution des quatre suites historiques après cette tranche, résultat CI sur la branche candidate, puis déploiement et vérification de la version publiée.

---

## Mise à jour du 28 novembre 2026 — bibliothèque d’exercices

- Recherche par nom, groupes musculaires principaux et secondaires, ou matériel, sans accents obligatoires.
- Filtres combinables par matériel, niveau et équipement renseigné dans le profil.
- Tri calculé depuis l’historique local des séances, par fréquence ou récence.
- Favoris enregistrés sur l’appareil avec vue filtrée et commandes accessibles.
- Cache PWA incrémenté à v35 ; test Playwright dédié ajouté au workflow.
- À valider sur la candidate : test de bibliothèque et suites existantes, contrôles CI, puis publication si tous les contrôles passent.


## Mise à jour du 29 novembre 2026 — Coach personnalisé

- PR #10 : ajout d'un premier bilan local de progression dans l'écran Coach, fondé sur les séries réellement validées.
- Le bilan compare les dernières expositions d'un même exercice, tient compte des RPE/RIR renseignés et affiche un 1RM estimé uniquement lorsqu'une série chargée permet le calcul.
- Les contrôles CI mobile/desktop et le contrôle de publication restent à effectuer. La PR n'est pas fusionnée et la production n'est pas modifiée.


## Mise à jour du 29 novembre 2026 — démonstrations 3D animées

- Intégration d'un lecteur Three.js / GLTF pour charger à la demande des animations 3D riggées issues du catalogue Kimorel (100 modèles CC0 1.0).
- Correspondance des principaux exercices de musculation, renforcement et mobilité ; les exercices non associés conservent leurs médias existants.
- Contrôles de lecture/pause, redémarrage, vitesse, rotation et zoom ; chargement différé et solution de repli en cas d'échec WebGL ou réseau.
- Cache PWA v37 : mise en cache à la demande des GLB déjà consultés et du moteur Three.js, sans télécharger les 100 modèles au premier lancement.
- Les assets Kimorel sont des prévisualisations éducatives en attente de revue visuelle ; aucune validation clinique n'est revendiquée.
- En attente : tests mobile/desktop et publication Pages.


## Mise à jour du 29 novembre 2026 — ergonomie des vues 3D

- Ajout du zoom multipoint sur écran tactile, en complément de la rotation.
- Contrôles explicites de zoom et de recentrage sur les deux expériences 3D.
- Navigation clavier et focus visible sur les canvas.
- À valider : tests automatisés mobile/desktop et publication Pages.


## 29 novembre 2026 — Extension de la bibliothèque d’exercices 3D

- Le mapping est maintenant fondé aussi sur les identifiants stables de la bibliothèque (et non seulement sur le nom affiché).
- 60 exercices sur 72 doivent être associés à un modèle animé ; les 28 correspondances où le matériel ou la variante diffère sont signalées clairement.
- Les exercices sans mouvement équivalent dans le catalogue restent sans lecteur 3D plutôt que d’utiliser une animation incorrecte.
- Contrôle automatisé de la couverture ajouté au test Playwright mobile/desktop. Publication en attente de CI.


## 29 novembre 2026 — Bilan hebdomadaire du Coach Forge

- Ajout d'une répartition du volume musculaire calculée à partir des séances réellement enregistrées.
- Comparaison des 7 derniers jours aux 7 jours précédents, séries directes et indirectes distinguées.
- Pondération secondaire transparente (0,5), échauffements exclus, état vide prévu.
- Test Playwright mobile/desktop ajouté au workflow. En attente de CI et de publication.


## Mise à jour du 29 novembre 2026 — Statistiques de progression

- Ajout d'une vue de tendance par exercice, calculée depuis les séances sauvegardées.
- Comparaison des six dernières expositions avec affichage du meilleur 1RM estimé par séance.
- Exclusion des échauffements dans les volumes de statistiques et les défis.
- Contrôle automatisé mobile/desktop ajouté ; publication en attente de CI.


## Mise à jour du 29 novembre 2026 — Rendu Body Forge 3D

- Refonte de la présentation 3D : matériaux physiques, peau translucide, éclairage studio, ombres et socle.
- Préservation des modèles masculin/féminin et du surlignage musculaire vert unique.
- Ajout d'une vérification automatisée du style studio au test avatar.
- À valider : CI mobile/desktop et publication Pages.


## Mise à jour du 30 novembre 2026 — fiabilisation des dates du Coach

- Correction du parseur du bilan par exercice : les timestamps numériques stockés sous forme de chaînes sont maintenant reconnus au lieu d'être interprétés comme des dates textuelles invalides.
- Extension du test Coach : la séance récente utilise volontairement un timestamp numérique en chaîne ; le bilan doit afficher la charge réellement enregistrée.
- Cette modification est isolée sur `fix/coach-insights-timestamp` et doit passer la CI mobile/desktop avant toute fusion ou publication.


## Mise à jour du 30 novembre 2026 — synchronisation des animations 3D

- Correction du lecteur 3D : les animations utilisent maintenant le temps réellement écoulé entre deux images, au lieu d'avancer d'une durée fixe par image. Leur vitesse reste donc cohérente sur les écrans 60 Hz, 90 Hz et 120 Hz.
- Le delta est plafonné après une mise en veille ou une longue interruption pour éviter un saut brutal de l'animation.
- Ajout d'une vérification de non-régression dans le test du lecteur 3D et incrémentation du cache PWA v45.
- En attente des tests CI mobile/desktop et du déploiement Pages.


## Mise à jour du 30 novembre 2026 — rendu 3D adaptatif à la visibilité

- Le lecteur d'exercices 3D ne planifie plus de rendu continu lorsque son modèle est hors écran ou lorsque l'onglet est en arrière-plan.
- Le rendu reprend lorsque le modèle redevient visible et lorsque l'utilisateur revient dans l'application ; la boucle est arrêtée au nettoyage du lecteur.
- Ajout d'un contrôle Playwright mobile/desktop qui vérifie la suspension hors écran et la reprise à l'affichage.
- Cache PWA incrémenté à v46. En attente de la CI avant fusion et publication.


## Mise à jour du 30 novembre 2026 — horodatages de récupération

- La récupération musculaire normalise désormais les timestamps Unix numériques exprimés en secondes vers les millisecondes, sans modifier les timestamps déjà en millisecondes ni les dates textuelles.
- Le test de récupération vérifie côte à côte une séance récente stockée en millisecondes et une séance stockée en secondes, sur mobile et desktop.
- Cache PWA incrémenté à v47. Validation CI requise avant fusion et publication.

## Mise à jour du 30 novembre 2026 — optimisation de Body Forge 3D

- L'avatar anatomique homme/femme suspend maintenant sa boucle WebGL quand il sort de l'écran ou quand l'application passe en arrière-plan.
- Le rendu reprend automatiquement au retour dans la zone visible ; le nettoyage déconnecte aussi l'observateur et l'écouteur de visibilité.
- Ajout d'une vérification Playwright de suspension/reprise dans le test Body Forge.
- Cache PWA v47 partagé avec le correctif récupération fusionné sur main.


## Mise à jour du 30 novembre 2026 — cohérence des aperçus 3D

- La bibliothèque d'exercices utilise désormais le même fichier GLB et la même animation que la fiche détaillée, au lieu de l'ancienne illustration compacte.
- Les vignettes compactes conservent le même personnage et le même mouvement, sans barre de commandes ; leur rendu est allégé (résolution réduite, ombres et socle désactivés).
- Le chargement reste différé à l'entrée dans la zone visible et le rendu est suspendu hors écran / en arrière-plan.
- Les exercices sans correspondance 3D conservent leur média de secours ; aucune animation approximative n'est attribuée artificiellement.
- Cache PWA incrémenté à v48 ; test Playwright étendu pour comparer le modèle de la vignette avec le mapping de la fiche sur mobile et desktop.
