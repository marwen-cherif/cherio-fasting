# Tasks

## 1. Préparation : l'entité `fasts` et le glossaire

- [x] 1.1 Ajouter la table `fasts` à `MIGRATIONS` (`app/src/storage/db.ts`), l'entité à `ENTITIES` de `backupFormat.ts` (validation : `end_at` nul ou supérieur à `start_at`), puis `server/migrations/0003_fasts.sql` et l'entité dans `server/src/sync.rs`. Vérifier que `backupFormat.test.ts` couvre un aller-retour et un refus sur `fasts`, que `npm test` passe, et que `cargo test --locked` passe contre une base jetable.
- [x] 1.2 Mettre à jour `GLOSSARY.md` :
  - Fast redéfini : démarré et arrêté à la main ;
  - nouveaux termes avec leurs _Libellés_ : Stage « Étape », Daily goal « Objectif », Streak « Série » ;
  - Plan, Protocol et Skipped marqués historiques.

  Vérifier que les textes de l'app utilisent ces libellés.

## 2. Démarrer, arrêter, et l'accueil

- [x] 2.1 Écrire `engine/fasts.ts` test d'abord : le type `ManualFast`, la validation `fastError` (fin avant le début, fin dans le futur, chevauchement, deux jeûnes en cours) et l'état de l'accueil (aucun jeûne, Fenêtre alimentaire depuis, jeûne en cours depuis). Vérifier que `fasts.test.ts` couvre chaque scénario « Heures d'un jeûne valides » et « États de l'accueil ».
- [x] 2.2 Écrire `engine/stages.ts` test d'abord, avec les 4 étapes et leurs sources (`design.md`, D5), `stageAt` et `nextStage`. Vérifier que `stages.test.ts` couvre 8 h 38, 11 h 59, 12 h, 16 h 42, 23 h 05 et 5 jours et 2 h.
- [x] 2.3 Écrire `storage/fasts.ts` : lire, démarrer, arrêter, enregistrer, supprimer (tombstone). Chaque écriture appelle `rescheduleNotifications`.
- [x] 2.4 Refaire l'accueil (`app/src/app/index.tsx`) en trois états, d'après les écrans 1, 2 et 3 du prototype : « Démarrer le jeûne », « J'ai commencé plus tôt » (sélecteur natif), compteur, carte de l'étape, « Modifier l'heure de début », « Arrêter le jeûne ». Tous les textes dans `i18n/fr.ts` et `en.ts`, sans couleur ni taille en dur. Vérifier avec `npm run typecheck` et `npm test`.
- [x] 2.5 Ajouter la feuille « Arrêter le jeûne » (heure de fin réglable, « Continuer à jeûner ») et l'écran « Jeûne terminé ». L'Objectif et la Série du groupe 4 s'y ajoutent une fois disponibles. Vérifier que le test d'état de `fasts.test.ts` couvre l'arrêt à une heure passée.

## 3. Corriger, ajouter, supprimer

- [x] 3.1 Ajouter l'écran `fast/[id]` « Modifier le jeûne » (début et fin, durée, message d'erreur de `fastError`), qui sert aussi à « Ajouter un jeûne oublié » et à corriger le début du jeûne en cours. Ajouter Supprimer, avec une confirmation. Vérifier que les scénarios d'ajout et de suppression passent dans `fasts.test.ts`, puis `npm run typecheck`.

## 4. Calendrier, Objectif et Série

- [x] 4.1 Ajouter à `engine/fasts.ts`, test d'abord : les heures par jour (au jour de la fin), la Série actuelle et la meilleure, et l'atteinte de l'Objectif. Vérifier que `fasts.test.ts` couvre « à cheval sur minuit », « deux jeûnes le même jour » et les trois scénarios de Série.
- [x] 4.2 Ajouter l'Objectif aux Réglages (puces de 12 h à 24 h, 16 h par défaut, dans `storage/settings.ts`). Retirer les interrupteurs de début de jeûne, de fin de jeûne et de fin de Fenêtre alimentaire. Vérifier que le changement d'Objectif recalcule la Série (test) et que `npm run typecheck` passe.
- [x] 4.3 Ajouter les écrans `calendar` et `day/[date]`, d'après les écrans 7 et 8 du prototype, en reprenant la grille et l'accessibilité de `history.tsx`. Ajouter la Série sur l'accueil et sur « Jeûne terminé ». Vérifier `npm run typecheck`, et que l'annonce TalkBack d'un jour vient d'une clé i18n.

- [x] 4.4 Ajouter l'animation de félicitation A à « Jeûne terminé » (`design.md`, D9). Elle se joue une fois quand le jour atteint l'Objectif, et se saute si le téléphone demande de réduire les animations. Vérifier `npm run typecheck`, et que le choix « animation ou non » vient d'une fonction pure testée.

## 5. Étapes du jeûne et Statistiques

- [x] 5.1 Ajouter l'écran `stages` (écran 6 du prototype : frise, sources, mention « pas un avis médical »), et le lien « Voir toutes les étapes » sur l'accueil. Vérifier avec `npm run typecheck`.
- [x] 5.2 Ajouter les chiffres des Statistiques à `engine/fasts.ts`, test d'abord : les périodes, le total, la moyenne, le plus long jeûne, l'Objectif atteint, les barres par jour et les barres par semaine (`design.md`, D7). Vérifier que le scénario « Sept jours » donne 107 h 05, 17 h 51, 23 h 05 et 6 / 7.
- [x] 5.3 Refaire `app/src/app/stats.tsx` d'après l'écran 10 du prototype, en gardant la section Ramadans telle quelle. Vérifier `npm run typecheck` et que `stats.test.ts` (Ramadans) passe toujours.

## 6. Retrait du Plan, copie de l'historique, Rappels

- [x] 6.1 Écrire `fromPlanHistory` test d'abord (`design.md`, D3 et D4) et la copie au premier lancement, dans une transaction avec le drapeau `fasts.imported`. Vérifier, avec de vraies versions de Plan, des nouvelles heures et des statuts, que les Fasts Terminés et Interrompus sont copiés, que les Sautés ne le sont pas, que le Fast en cours devient le jeûne en cours, et que deux copies donnent les mêmes ids.
- [x] 6.2 Brancher les Rappels sur les jeûnes manuels (`engine/reminders.ts`, `design.md`, D6) et retirer les notifications de jeûne prévues de `notifications.ts`, en gardant celles du S'hour, de l'Iftar et de la confirmation du Ramadan. Vérifier que `reminders.test.ts` et `notifications.test.ts`, adaptés, couvrent « Rappel pendant le jeûne » et « L'arrêt coupe les rappels du jeûne ».
- [x] 6.3 Retirer `plan.tsx`, `history.tsx`, `fast/[plannedStart].tsx`, `EditFastLink`, `FastStatusCard`, et les clés i18n devenues inutiles. Mettre le menu à jour (Calendrier, Statistiques, Étapes du jeûne, Rappels, Réglages) dans `_layout.tsx`. Vérifier que `npm run typecheck`, `npm test -- --ci` et le test i18n passent, et que plus rien n'importe le Plan hors de la copie de l'historique et du Ramadan.

## 7. Intégration

- [x] 7.1 Lancer toutes les vérifications de « Checks » (`app/` et `server/`), puis la recette du Plan de test de `design.md`. Les lignes « écran » se jouent sur le téléphone, ou passent BLOCKED pour Stamina à STOP 2.
