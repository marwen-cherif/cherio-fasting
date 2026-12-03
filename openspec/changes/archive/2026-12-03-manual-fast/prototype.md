# Prototype

Prototype Design : https://claude.ai/artifact/C4iQnMkKtEbTxc5Gi8XdPw (« Cherio Fasting · Refonte jeûne manuel »), en clair et en sombre, jouable avec Play.

Validé par Stamina le 2026-12-03, via /briefing : « Oui, je valide ». Cette validation porte sur la version à 12 écrans et sur trois hypothèses :
1. le jeûne manuel remplace le Plan programmé ;
2. les jeûnes déjà enregistrés sont gardés, convertis en heures jeûnées ;
3. un jour compte pour la Série quand ses jeûnes terminés atteignent l'Objectif (16 h par défaut, réglable), un jeûne comptant pour le jour où il se termine.

| Écran | Ce qui a été validé | Dans ce change |
|---|---|---|
| 1 · Accueil, premier lancement | « Pas de jeûne en cours », « Démarrer le jeûne », « J'ai commencé plus tôt » | oui |
| 2 · Accueil entre deux jeûnes | Fenêtre alimentaire depuis la fin du jeûne, dernier jeûne, Série, heures du jour | oui |
| 3 · Accueil, jeûne en cours | Compteur du temps écoulé, « Modifier l'heure de début », carte de l'étape avec la prochaine, Série, « Arrêter le jeûne » | oui |
| 4 · Arrêter le jeûne | Feuille de confirmation avec la durée, l'heure de fin réglable, « Continuer à jeûner » | oui |
| 5 · Jeûne terminé | Durée, début et fin, étape atteinte, Série +1, heures du jour, sans animation | oui |
| 6 · Étapes du jeûne | Frise des 4 étapes, sources, mention « pas un avis médical » | oui |
| 7 · Calendrier | Mois, heures par jour, Objectif atteint, en dessous ou aucun jeûne, Série actuelle et meilleure, total du mois | oui |
| 8 · Détail d'un jour | Heures du jour, jeûnes avec Modifier et Supprimer, « Ajouter un jeûne oublié » | oui |
| 9 · Modifier / ajouter un jeûne | Début et fin (jour et heure), durée, message d'erreur | oui |
| 10 · Statistiques | 7 jours / 30 jours / Tout, graphique avec la ligne de l'Objectif, quatre tuiles | oui |
| 11 · Menu | Calendrier, Statistiques, Étapes du jeûne, Rappels, Réglages | oui |
| 12 · Réglages | Objectif par jour | oui, sauf la ligne « Notifier quand une étape est atteinte » (change `stage-notifications`) |
| 13 · Félicitation A (coche et ondes) | Choisie par Stamina le 2026-12-03 (via /briefing : « A ») : jouée à l'arrêt d'un jeûne qui fait atteindre l'Objectif du jour | oui |
| 14, 15 · Félicitations B et C | Écartées | non |
| 16 · Sous l'objectif | Écran sobre, sans animation | oui |
| 17 à 23 · Mode Ramadan | Validé le 2026-12-03 (via /briefing : « 2a, 3a ») : le jeûne va tout seul de l'Imsak à l'Iftar ; un jour de Ramadan compte pour la Série quand le jeûne va jusqu'à l'Iftar | non, change `ramadan-mode` |
