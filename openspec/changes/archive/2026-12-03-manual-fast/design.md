# Design : jeûne manuel

## Context

Voir `proposal.md` (Why). Le prototype validé et ce qui a été validé écran par écran sont dans `prototype.md`.

État actuel :
- Tout jeûne vient du Plan. `fastsBetween` (`app/src/engine/schedule.ts:101`) calcule les Fasts à partir des versions de Plan, des nouvelles heures (`fast_overrides`) et du Ramadan. Les statuts déclarés (`fast_statuses`) disent si un Fast est Interrompu ou Sauté.
- L'accueil (`app/src/app/index.tsx`), l'Historique (`history.tsx`, via `monthDays`), la Série (`currentStreak`, `schedule.ts:209`), les Statistiques (`engine/stats.ts`), les Rappels (`engine/reminders.ts:22`) et les notifications (`engine/notifications.ts`, `app/src/notifications.ts`) lisent tous ces Fasts calculés.
- Le téléphone est la source de vérité (ADR-0001). Chaque entité synchronisée est déclarée trois fois, et les trois doivent rester identiques :
  - dans `MIGRATIONS` de `app/src/storage/db.ts` ;
  - dans `ENTITIES` de `app/src/storage/backupFormat.ts:41` ;
  - dans `ENTITIES` de `server/src/sync.rs:52`, avec sa table dans `server/migrations/`.
- Tout le calcul de temps vit dans `app/src/engine/`, et les écrans n'utilisent que les tokens et les composants de `app/src/ui/` (« Review rules »).

## Goals / Non-Goals

**Goals :**
- Un Fast devient un enregistrement : un début, et une fin absente tant qu'il est en cours. Tout ce qui s'affiche se calcule à partir de ces enregistrements, dans le moteur, en TypeScript pur et testable.
- Ne rien détruire : les tables du Plan restent, sauvegardées et synchronisées.

**Non-Goals :**
- Notification d'étape (change `stage-notifications`).
- Mode Ramadan (change `ramadan-mode`). Ce change ne touche ni `engine/ramadan.ts`, ni `engine/prayerTimes.ts`, ni leurs réglages, ni les notifications S'hour et Iftar.

## Decisions

- **D1 — Où stocker les jeûnes manuels ?** (auto, **à confirmer par Stamina** : zone protégée)
  - Options :
    - A. Une nouvelle entité synchronisée `fasts` (`id`, `start_at`, `end_at` nullable, `updated_at`, `deleted`), avec la migration serveur `0003_fasts.sql` ;
    - B. Réutiliser `fast_overrides`, avec `planned_start = start_at`, et ranger le jeûne en cours dans `settings` ;
    - C. Garder les jeûnes manuels sur le téléphone seulement, sans synchronisation.
  - Choix : **A**. B détourne une table dont le sens est « nouvelles heures d'un Fast du Plan », et `end_at` n'y est pas nullable (`0002_sync.sql`). C perdrait l'historique avec le téléphone, ce que l'ADR-0001 exclut. La migration est additive : une table en plus, rien de modifié ni de supprimé.
  - Confiance : haute sur le choix. Mais `server/migrations/` est dans « Protected » (`docs/agents/workflow.md`) : le pilote ne merge pas seul, et la PR attend Stamina.
  - Pour revenir dessus : C retire les tâches serveur, mais la sauvegarde manuelle devient le seul filet.

- **D2 — À quel jour compte un jeûne ?** Le jour de sa fin, en entier. C'est l'hypothèse 3 validée avec le prototype (`prototype.md`), et c'est déjà la règle de `monthDays` (`schedule.ts:179`). Ce n'est pas une décision nouvelle, donc pas d'entrée.

- **D3 — Comment copier l'historique du Plan ?** (auto)
  - Options :
    - A. Au premier lancement après la mise à jour, copier les Fasts vécus. Chaque copie a un id déterministe, `plan-<plannedStart en ms>`, et un drapeau `fasts.imported` dans `settings` marque la copie faite ;
    - B. Copier avec des UUID ;
    - C. Lire les deux sources à l'affichage, sans copier.
  - Choix : **A**. Les Fasts vécus sont tous les Fasts passés de `fastsBetween`, passés par `asLived` (`schedule.ts:59`), Ramadan compris : `asLived` termine un Fast Interrompu à son heure d'interruption et écarte un Fast Sauté. Avec un id déterministe, deux téléphones qui copient chacun le même Fast écrivent le même enregistrement, et la synchronisation les fusionne (la dernière version gagne). Avec B, chaque jeûne apparaîtrait deux fois. Avec C, il faudrait garder tout le moteur du Plan dans chaque calcul.
  - Confiance : haute.
  - Écart à noter : l'ADR-0001 dit « UUID générés sur l'appareil ». Les jeûnes copiés ont un id texte non UUID, ce que le schéma (`TEXT`) accepte. Les jeûnes créés à la main gardent des UUID.
  - Pour revenir dessus : B suffit si un seul téléphone est utilisé, mais on perd la protection contre les doublons.
  - À l'implémentation : la copie écrit avec `INSERT OR IGNORE` (un enregistrement déjà là, copié ou modifié, est gardé) et `updated_at` à l'heure de la copie, pour que la synchronisation les envoie. Le drapeau n'est posé que s'il existe un Plan : un téléphone neuf qui n'a pas encore reçu le Plan par la synchronisation refait la copie à un lancement suivant. Un jeûne en cours du Plan n'est pas copié si un jeûne manuel est déjà en cours. Reste un cas étroit : un second téléphone qui copie avant d'avoir reçu la correction d'un jeûne copié faite sur le premier écrase cette correction (la dernière version gagne).

- **D4 — Que devient le Fast en cours quand la copie a lieu ?** (auto)
  - Options : A. On ne copie que les Fasts déjà terminés, et l'utilisateur redémarre son jeûne à la main · B. On copie aussi le Fast en cours du Plan comme jeûne en cours.
  - Choix : **B**. Un Fast du Plan en cours et non déclaré devient un jeûne manuel en cours, avec son début prévu. Avec A, l'utilisateur qui jeûne au moment de la mise à jour perdrait son compteur.
  - Confiance : moyenne.
  - Pour revenir dessus : A retire un test et une branche de la copie.

- **D5 — Quelles étapes, et à quels seuils ?** (auto)
  - Options : A. Les 4 étapes du prototype, avec la dernière à 120 h (5 jours) · B. La dernière à 48 h, le seuil souvent cité ailleurs.
  - Choix : **A**. Ho et al. (J Clin Invest, 1988, doi:10.1172/JCI113450) mesurent la hausse de l'hormone de croissance au jour 5 d'un jeûne de 5 jours. Le « 48 h » courant n'est pas dans l'article. Les autres seuils et les phrases suivent la vérification des sources : 12 h (Anton 2018, doi:10.1002/oby.22065), 20 h (Halberg 2005, doi:10.1152/japplphysiol.00683.2005), 24 h (Rothman 1991, doi:10.1126/science.1948033). L'autophagie et la « cétose à 16 h » sont écartées : aucun seuil humain n'est établi pour elles. Le prototype affichait « Plusieurs jours » pour la dernière étape ; l'app affichera « 5 jours ».
  - Confiance : haute.
  - Pour revenir dessus : un seul tableau dans `engine/stages.ts`.

- **D6 — Que deviennent les Rappels et les notifications ?** (auto)
  - Options :
    - A. Les Rappels « pendant le jeûne » sonnent du début du Fast en cours jusqu'à l'horizon des notifications, et sont reprogrammés à l'arrêt. Les Rappels « pendant la fenêtre alimentaire » sonnent de la fin du dernier Fast jusqu'à l'horizon, ou jusqu'au début du Fast en cours. Les notifications de début et de fin de Fast et de fin de Fenêtre alimentaire sont retirées ;
    - B. Plafonner un jeûne en cours à une durée supposée.
  - Choix : **A**. Un jeûne manuel n'a pas de fin prévue. La reprogrammation existe déjà à chaque écriture (`rescheduleNotifications`). Les interrupteurs `fastStart`, `fastEnd` et `eatingWindowEnding` disparaissent des Réglages, et leurs valeurs restent en base sans être lues.
  - Conséquence : le déplacement des Rappels « pendant le jeûne » vers la nuit pendant le Ramadan (`reminders.ts:35`) n'a plus de Fast de Ramadan sur lequel s'appuyer. Il revient avec `ramadan-mode`. D'ici là, pendant un Ramadan, ces Rappels suivent le jeûne manuel.
  - Confiance : moyenne. C'est le seul effet visible du change sur le Ramadan, et le prochain Ramadan commence vers le 8 février 2027.
  - Pour revenir dessus : garder `reminders.ts` sur l'ancien moteur pendant une Ramadan period.

- **D7 — Quel graphique pour 30 jours et Tout ?** (auto)
  - Options : A. Des barres par semaine · B. 30 barres fines · C. Pas de graphique.
  - Choix : **A**. 30 barres ne tiennent pas lisiblement dans 390 px avec des zones tactiles de 48 dp. Le prototype ne montre que la vue 7 jours.
  - Confiance : moyenne.
  - Pour revenir dessus : une fonction de regroupement en moins.

- **D8 — Comment borner l'Objectif ?** (auto)
  - Options : A. De 12 h à 24 h, par heure, choisi avec des puces (`Chip`, comme les minutes du S'hour) · B. Saisie libre.
  - Choix : **A**. La saisie au clavier est rejetée par l'ADR-0003. 12 à 24 h couvre du 12:12 à l'OMAD.
  - Confiance : moyenne.

- **D9 — Comment jouer l'animation A ?** (auto)
  - Options : A. L'API `Animated` de React Native, sur des `View` : échelle de la pastille, opacité et échelle des deux ondes, montée du contenu. La coche reste une icône qui apparaît en fondu · B. `react-native-reanimated` ou `react-native-svg`, pour tracer la coche.
  - Choix : **A**. B ajoute un module natif, donc une nouvelle APK, et touche `app/package.json` (« Protected »). Le tracé de la coche du prototype devient un fondu avec mise à l'échelle. `AccessibilityInfo.isReduceMotionEnabled()` décide s'il faut sauter l'animation.
  - Confiance : haute.
  - Pour revenir dessus : un tracé exact demande `react-native-svg`, et donc une APK.

- **Architecture.**
  - `engine/fasts.ts` (pur) : type `ManualFast = { id; start: Date; end?: Date }`, validation (`fastError` : fin avant le début, fin dans le futur, chevauchement, deux jeûnes en cours), état de l'accueil, heures par jour, Série actuelle et meilleure, chiffres des Statistiques, et `fromPlanHistory`, qui transforme le résultat de `fastsBetween` et `asLived` en `ManualFast[]`.
  - `engine/stages.ts` : le tableau des étapes, `stageAt(elapsedMs)` et `nextStage(elapsedMs)`.
  - `storage/fasts.ts` : lecture et écriture. Une suppression pose `deleted = 1` (tombstone, ADR-0001).
  - Les écrans lisent par `useStored` (`app/src/useStored.ts`), comme aujourd'hui.

## Risks / Trade-offs

- [Le téléphone se met à jour avant le serveur : un serveur sans la table `fasts` refuse les changements `fasts`] → Le serveur part en premier (Migration Plan). Une synchronisation qui échoue ne bloque jamais l'usage (ADR-0001), elle reprend au déploiement.
- [Copie de l'historique interrompue au milieu] → Copie dans une seule transaction, et le drapeau est posé dans la même transaction.
- [Un Fast de plus de 24 h casse les hypothèses de l'ancien code (`brokenAtFromClock`, « moins de 24 heures »)] → Le nouveau moteur ne suppose aucune durée maximale. Ses tests couvrent un jeûne de 5 jours.
- [Retirer des écrans (Plan, Historique, Modifier un Fast du Plan) laisse des textes i18n orphelins] → Les clés inutiles sont supprimées de `fr.ts` et `en.ts`. Le test i18n vérifie que les deux langues ont les mêmes clés.

## Migration Plan

1. Déployer le serveur avec `0003_fasts.sql` (additive). L'ancienne app continue de fonctionner : elle n'envoie pas de `fasts`.
2. Publier l'app (mise à jour OTA, aucune dépendance native nouvelle). Au premier lancement, la migration SQLite crée `fasts`, puis la copie de l'historique a lieu.
3. Retour arrière : revenir à l'ancienne app OTA. Les tables du Plan sont intactes, et les jeûnes manuels saisis entre-temps restent dans `fasts` sans être lus. La table serveur peut rester.

## Plan de test

### Tests automatisés

Deux points de test, tous deux en tests unitaires Jest sur du TypeScript pur, sans écran :

1. **`engine/fasts.ts`**, le point principal. Il porte la validation des heures, l'état de l'accueil, les heures par jour, la Série, les Statistiques et la copie de l'historique (`fromPlanHistory`, sur des versions de Plan, des nouvelles heures et des statuts réels). Fichier `engine/fasts.test.ts`.
2. **`engine/stages.ts`** : les seuils, l'étape atteinte et la prochaine, aux bornes (11 h 59, 12 h, 5 jours et 2 h). Fichier `engine/stages.test.ts`.

S'y ajoutent les tests existants qui suivent l'entité :
- `storage/backupFormat.test.ts` : une sauvegarde avec `fasts` s'exporte et se réimporte, et une ligne `fasts` invalide est refusée ;
- côté serveur, le test qui compare les colonnes de `sync.rs` à la base (`cargo test`), avec la table `fasts`.

### Recette manuelle

| Scénario | Pile | Actions | Résultat attendu |
|---|---|---|---|
| Démarrer maintenant | moteur + écran | test `fasts.test.ts` ; sur le téléphone, « Démarrer le jeûne » | un Fast en cours ; l'accueil compte depuis l'heure du démarrage |
| Démarrer plus tôt | moteur + écran | « J'ai commencé plus tôt », 19:30 | le compteur part de 19:30 |
| Début avant la fin du jeûne précédent | moteur | test de chevauchement | refus « un jeûne ne peut pas chevaucher un autre jeûne » |
| Arrêter maintenant | écran (téléphone) | « Arrêter le jeûne », confirmer | l'écran « Jeûne terminé » montre la durée |
| Arrêter avec une heure de fin passée | moteur + écran | régler la fin sur 11:30, confirmer | le Fast finit à 11:30 |
| Continuer à jeûner | écran (téléphone) | ouvrir la confirmation, « Continuer à jeûner » | le Fast reste en cours |
| Fin avant le début | moteur | test | refus « la fin doit être après le début » |
| Fin dans le futur | moteur | test | refus |
| Chevauchement | moteur | test : lun. 19:10 → mar. 18:15, puis mar. 08:00 → 20:00 | refus |
| Corriger le début du jeûne en cours | écran (téléphone) | « Modifier l'heure de début », 19:00 | le compteur compte depuis 19:00 |
| Ajouter un jeûne oublié | moteur + écran | test ; sur le téléphone, depuis le détail d'un jour | 23 h 05 apparaît le lundi |
| Supprimer un jeûne | moteur + écran | test ; sur le téléphone, Supprimer puis confirmer | le jeûne et ses heures disparaissent |
| Premier lancement | écran (téléphone) | installer sur un téléphone sans données | « Pas de jeûne en cours » et les deux boutons |
| Entre deux jeûnes | moteur + écran | test de l'état ; sur le téléphone, après un arrêt | « Fenêtre alimentaire » et le temps écoulé |
| Jeûne en cours | moteur + écran | test de l'état et de l'étape ; sur le téléphone | compteur, étape atteinte, prochaine étape |
| Objectif atteint (Jeûne terminé) | moteur + écran | test ; sur le téléphone, arrêter un jeûne de 16 h ou plus | « Bravo, jeûne terminé », « objectif 16 h atteint » |
| Animation de félicitation | écran (téléphone) | arrêter un jeûne qui atteint l'Objectif, puis recommencer avec « Supprimer les animations » activé dans Android | l'animation se joue une fois ; avec le réglage, l'écran s'affiche directement fini |
| Sous l'objectif | moteur + écran | test ; sur le téléphone, arrêter un jeûne court | « encore … pour l'objectif », sans animation |
| Copie de l'historique | moteur + écran | test `fromPlanHistory` ; sur le téléphone, mettre à jour une app qui a un Plan | jeûnes Terminés et Interrompus copiés, pas les Sautés |
| Copie répétée | moteur + serveur | test : deux copies donnent les mêmes ids ; `cargo test` sur la fusion | aucun doublon |
| Aucun Plan à l'écran | écran (téléphone) | parcourir l'accueil, le menu et les Réglages | aucune mention du Plan |
| Plus de notification prévue | moteur | test : la liste des notifications de jeûne est vide | aucune notification de début, de fin ni de fin de fenêtre |
| Rappel pendant le jeûne | moteur | test `reminders` : toutes les 2 h depuis 20:00 | 22:00, 00:00, … |
| L'arrêt coupe les rappels du jeûne | moteur | test : arrêt à 12:42 | plus de rappel de jeûne après 12:42, les rappels de fenêtre commencent |
| Chaque étape a sa source | écran (téléphone) | ouvrir « Étapes du jeûne » | 4 étapes, chacune avec sa source, et la mention « pas un avis médical » |
| À 16 h 42 | moteur | test `stages.test.ts` | « Bascule vers les graisses », la prochaine dans 3 h 18 |
| Avant la première étape | moteur | test, à 8 h 38 | aucune étape atteinte, la prochaine dans 3 h 22 |
| Après la dernière étape | moteur | test, à 5 jours et 2 h | dernière étape, pas de prochaine |
| Jeûne de 23 h 05 | moteur | test | « Les cétones montent » |
| Jeûne à cheval sur minuit | moteur | test | lundi compte 23 h 05 |
| Deux jeûnes le même jour | moteur | test | 17 h |
| Changer l'Objectif | moteur + écran | test ; sur le téléphone, Réglages, 18 h | le jour de 17 h passe en pointillé, la Série est recalculée |
| Aujourd'hui pas encore atteint | moteur | test | Série de 6 jours |
| Aujourd'hui atteint | moteur | test | Série de 7 jours |
| Un jour manqué casse la série | moteur | test | Série de 1 jour |
| Un mois | écran (téléphone) | ouvrir le Calendrier | heures par jour, plein ou pointillé, aujourd'hui marqué |
| Lecteur d'écran | écran (téléphone) | TalkBack sur un jour | date et heures annoncées |
| Ouvrir un jour | écran (téléphone) | toucher un jour | détail avec Modifier et Supprimer |
| Changer de période | moteur + écran | test des bornes ; sur le téléphone, « 30 jours » | les chiffres portent sur 30 jours |
| Sept jours | moteur | test avec les 6 jeûnes de la spec | 107 h 05, 17 h 51, 23 h 05, 6 / 7 |
| Aucun jeûne | moteur + écran | test ; sur le téléphone, sans données | « pas encore de jeûne terminé » |
| Barres de la semaine | écran (téléphone) | Statistiques, 7 jours | 7 barres et la ligne de l'Objectif |
| Section Ramadans | écran (téléphone) | Statistiques, faire défiler | la section Ramadans est inchangée |
| Ouvrir le menu | écran (téléphone) | ☰ | Calendrier, Statistiques, Étapes du jeûne, Rappels, Réglages |
| Le bouton de menu n'est que sur l'accueil | écran (téléphone) | ouvrir un autre écran | la flèche de retour, pas de ☰ |
| Accueil allégé | écran (téléphone) | accueil sans jeûne | pas de lien hors du menu, pas de Plan |
| Pendant un jeûne (lien des étapes) | écran (téléphone) | « Voir toutes les étapes » | l'écran Étapes du jeûne s'ouvre |
| Pendant un Fast (modifier) | écran (téléphone) | accueil pendant un jeûne | « Modifier l'heure de début » |
| Entre deux jeûnes (modifier) | écran (téléphone) | accueil sans jeûne | aucun lien pour modifier |

Les lignes de la pile « écran » se jouent sur le téléphone : sans téléphone branché en développement, elles sont BLOCKED (« écran à jouer sur le téléphone ») et vont à Stamina à STOP 2.
