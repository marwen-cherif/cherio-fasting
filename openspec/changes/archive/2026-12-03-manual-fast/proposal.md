# Proposition : jeûne manuel

## Why

Au briefing du 2026-12-02, Stamina a jugé la version actuelle inutilisable : le Plan programmé décide à sa place quand le jeûne commence et finit. Il veut démarrer et arrêter son jeûne à la main, et voir combien d'heures il a jeûné. Il a validé un prototype complet le 2026-12-03 (`prototype.md`).

La refonte compte plusieurs changes. Celui-ci est le premier et livre le cœur de l'app : le jeûne manuel, ses étapes, le calendrier, la série et les statistiques. Comme un merge est une release, ce change doit laisser une app cohérente : il remplace d'un seul coup l'accueil, l'Historique et les Statistiques, qui lisent tous les jeûnes du Plan.

## What Changes

- **Jeûne manuel.** L'utilisateur démarre un Fast par « Démarrer le jeûne », ou par « J'ai commencé plus tôt » pour donner l'heure de début. Il l'arrête par « Arrêter le jeûne », avec une heure de fin réglable. Il peut aussi corriger le début et la fin d'un Fast, ajouter un jeûne oublié et supprimer un Fast. Deux Fasts ne se chevauchent jamais, et un seul est en cours à la fois.
- **Accueil, trois états :** premier lancement, entre deux jeûnes (la Fenêtre alimentaire depuis la fin du dernier Fast) et jeûne en cours. Pendant un jeûne, l'accueil affiche le compteur du temps écoulé, l'étape atteinte et la prochaine.
- **Jeûne terminé.** Un écran récapitule la durée, l'étape atteinte, la série et les heures du jour. Quand l'Objectif du jour est atteint, il joue l'animation de félicitation A (coche et ondes), choisie par Stamina. Sous l'Objectif, l'écran reste sobre.
- **Étapes du jeûne.** Un écran présente 4 étapes : 12 h, 20 h, 24 h et 5 jours. Chacune a une phrase prudente et sa source scientifique (`design.md`, décision D5).
- **Calendrier.** Il remplace l'Historique. Il montre les heures jeûnées par jour, un Fast comptant pour le jour où il se termine. Il distingue les jours où l'Objectif est atteint, ceux en dessous et ceux sans jeûne. Il affiche la série actuelle et la meilleure série. Le détail d'un jour liste ses jeûnes, avec Modifier et Supprimer.
- **Objectif et série.** L'Objectif est réglable et vaut 16 h par défaut. La Série compte les jours consécutifs dont les jeûnes terminés atteignent l'Objectif.
- **Statistiques**, sur 7 jours, 30 jours ou tout l'historique : total, moyenne par jeûne, plus long jeûne, jours où l'Objectif est atteint, et un graphique des heures par jour. La section Ramadans reste telle quelle.
- **Historique gardé.** Au premier lancement après la mise à jour, les jeûnes vécus du Plan (Terminés et Interrompus, pas les Sautés) sont copiés dans les nouveaux jeûnes.
- **BREAKING : le Plan disparaît.** Plus d'écran Plan, plus de bouton du Plan sur l'accueil. Les notifications de début et de fin de jeûne disparaissent aussi, ainsi que l'avertissement de fin de Fenêtre alimentaire : il n'y a plus d'heure prévue. Les données du Plan restent en base sans être lues, pour ne rien détruire.
- **Rappels.** Ceux « pendant le jeûne » sonnent pendant le Fast en cours. Ceux « pendant la fenêtre alimentaire » sonnent entre deux jeûnes.
- **Menu :** Calendrier, Statistiques, Étapes du jeûne, Rappels et Réglages.
- **Synchronisation et sauvegarde :** une nouvelle entité `fasts`, côté téléphone et côté serveur.

Hors de ce change :
- **Notification quand une étape est atteinte :** change `stage-notifications`.
- **Mode Ramadan des écrans 17 à 23 :** change `ramadan-mode`, validé par Stamina (le jeûne va tout seul de l'Imsak à l'Iftar). D'ici là, le calcul du Ramadan, ses réglages, ses notifications (S'hour, Iftar) et la section Ramadans des Statistiques restent inchangés. Pendant une Ramadan period, l'accueil reste en jeûne manuel, et les Rappels « pendant le jeûne » ne se déplacent plus vers la nuit (`design.md`, D6).

## Capabilities

### New Capabilities

- `manual-fast` : démarrer, arrêter, corriger, ajouter et supprimer un Fast. Couvre aussi les états de l'accueil, l'écran Jeûne terminé, la copie de l'historique du Plan et les Rappels liés au Fast en cours.
- `fasting-stages` : les étapes du jeûne, leurs seuils, leurs sources et leur affichage.
- `fasting-calendar` : les heures jeûnées par jour, le calendrier, le détail d'un jour, l'Objectif et la Série.
- `fasting-stats` : l'écran Statistiques des jeûnes manuels.

### Modified Capabilities

- `app-navigation` : le menu liste Calendrier, Statistiques, Étapes du jeûne, Rappels et Réglages. L'accueil n'a plus de bouton du Plan. « Modifier ce jeûne » devient « Modifier l'heure de début ».

## Impact

- **App :**
  - stockage : une table SQLite `fasts`, nouvelle entrée dans `MIGRATIONS` de `app/src/storage/db.ts` ;
  - moteur : un nouveau module `app/src/engine/fasts.ts` et des étapes dans `app/src/engine/stages.ts` ;
  - écrans : l'accueil, les nouveaux `fast/[id]`, `calendar`, `day/[date]` et `stages`, puis `stats` et `settings` ;
  - suppression de `plan.tsx`, `history.tsx` et `fast/[plannedStart].tsx` ;
  - textes dans `app/src/i18n/` ; adaptation de `notifications.ts` et `engine/reminders.ts`.
- **Serveur :**
  - la migration `server/migrations/0003_fasts.sql` et l'entité `fasts` dans `server/src/sync.rs` ;
  - le format de sauvegarde (`backupFormat.ts`) gagne l'entité `fasts`.
- **Zone protégée :** le change touche `server/migrations/`. Le pilote ne peut donc pas le merger seul : la PR attend Stamina.
- **Dépendances :** aucune nouvelle. Le merge produit une mise à jour OTA, pas une nouvelle APK.
- **Glossaire :**
  - Fast est redéfini : il commence quand on le démarre, sans fin prévue ;
  - nouveaux termes : Stage (« Étape »), Daily goal (« Objectif »), Streak (« Série ») ;
  - Plan, Protocol et Skipped deviennent historiques.
