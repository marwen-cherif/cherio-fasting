# Spec Delta

## MODIFIED Requirements

### Requirement: Menu de l'accueil
L'accueil SHALL afficher dans son en-tête, en haut à gauche, un bouton de menu. Ce bouton SHALL ouvrir un panneau latéral gauche qui liste, dans cet ordre, Calendrier, Statistiques, Étapes du jeûne, Rappels et Réglages, avec les libellés de la langue du téléphone.

#### Scenario: Ouvrir le menu
- **WHEN** l'utilisateur appuie sur le bouton de menu de l'accueil
- **THEN** un panneau s'ouvre depuis la gauche avec les lignes Calendrier, Statistiques, Étapes du jeûne, Rappels et Réglages
- **AND** le reste de l'accueil est assombri

#### Scenario: Le bouton de menu n'est que sur l'accueil
- **WHEN** l'utilisateur est sur un autre écran que l'accueil
- **THEN** l'en-tête montre la flèche de retour et pas de bouton de menu

### Requirement: Ce qui reste sur l'accueil
L'accueil MUST NOT afficher de lien vers Calendrier, Statistiques, Étapes du jeûne, Rappels ou Réglages en dehors du menu, à une exception près : pendant un Fast, la carte de l'étape SHALL proposer « Voir toutes les étapes ». L'accueil MUST NOT afficher de bouton du Plan.

#### Scenario: Accueil allégé
- **WHEN** l'utilisateur ouvre l'app, menu fermé, sans jeûne en cours
- **THEN** l'accueil montre « Démarrer le jeûne » et « J'ai commencé plus tôt »
- **AND** aucun lien Calendrier, Statistiques, Étapes du jeûne, Rappels, Réglages ou Plan n'est visible

#### Scenario: Pendant un jeûne
- **WHEN** un Fast est en cours
- **THEN** la carte de l'étape montre « Voir toutes les étapes », qui ouvre l'écran Étapes du jeûne

### Requirement: Modifier un Fast depuis l'accueil
Pendant un Fast, l'accueil SHALL proposer « Modifier l'heure de début » pour ce Fast. Entre deux jeûnes, l'accueil MUST NOT proposer de modifier un Fast : les Fasts terminés se modifient depuis le détail d'un jour du Calendrier.

#### Scenario: Pendant un Fast
- **WHEN** un Fast est en cours
- **THEN** l'accueil montre « Modifier l'heure de début »

#### Scenario: Pendant l'Eating window
- **WHEN** aucun Fast n'est en cours et la Fenêtre alimentaire est ouverte
- **THEN** l'accueil ne montre aucun lien pour modifier un Fast
