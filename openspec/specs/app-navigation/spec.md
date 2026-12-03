# app-navigation Specification

## Purpose
Décrit comment l'utilisateur passe de l'accueil aux autres écrans de l'app : le menu de l'accueil et ce qui reste directement sur l'accueil.

## Requirements

### Requirement: Menu de l'accueil
L'accueil SHALL afficher dans son en-tête, en haut à gauche, un bouton de menu. Ce bouton SHALL ouvrir un panneau latéral gauche qui liste, dans cet ordre, Calendrier, Statistiques, Étapes du jeûne, Rappels et Réglages, avec les libellés de la langue du téléphone.

#### Scenario: Ouvrir le menu
- **WHEN** l'utilisateur appuie sur le bouton de menu de l'accueil
- **THEN** un panneau s'ouvre depuis la gauche avec les lignes Calendrier, Statistiques, Étapes du jeûne, Rappels et Réglages
- **AND** le reste de l'accueil est assombri

#### Scenario: Le bouton de menu n'est que sur l'accueil
- **WHEN** l'utilisateur est sur un autre écran que l'accueil
- **THEN** l'en-tête montre la flèche de retour et pas de bouton de menu

### Requirement: Aller à un écran depuis le menu
Choisir une ligne du menu SHALL fermer le menu et ouvrir l'écran correspondant. Le retour depuis cet écran SHALL ramener à l'accueil, menu fermé.

#### Scenario: Ouvrir les Réglages
- **WHEN** le menu est ouvert et l'utilisateur appuie sur « Réglages »
- **THEN** l'écran Réglages s'ouvre
- **AND** un retour ramène à l'accueil avec le menu fermé

### Requirement: Fermer le menu sans naviguer
Le menu SHALL se fermer, sans changer d'écran, par sa croix, par un appui sur le fond assombri ou par le bouton retour d'Android.

#### Scenario: Fermer par le fond assombri
- **WHEN** le menu est ouvert et l'utilisateur appuie sur le fond assombri
- **THEN** le menu se ferme et l'accueil est inchangé

#### Scenario: Fermer par le bouton retour d'Android
- **WHEN** le menu est ouvert et l'utilisateur appuie sur le bouton retour d'Android
- **THEN** le menu se ferme et l'app reste sur l'accueil

#### Scenario: Fermer par la croix
- **WHEN** le menu est ouvert et l'utilisateur appuie sur la croix du panneau
- **THEN** le menu se ferme et l'accueil est inchangé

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

### Requirement: Accessibilité et thèmes du menu
Le bouton de menu et la croix SHALL être annoncés comme des boutons avec un libellé parlé (« Ouvrir le menu », « Fermer le menu ») dans la langue du téléphone. Chaque zone tactile du menu SHALL faire au moins 48 de haut. Le menu SHALL suivre le thème clair ou sombre du système.

#### Scenario: Mode sombre
- **WHEN** le téléphone est en mode sombre et l'utilisateur ouvre le menu
- **THEN** le panneau et son texte utilisent les couleurs sombres de l'app

#### Scenario: Lecteur d'écran
- **WHEN** un lecteur d'écran se pose sur le bouton de menu
- **THEN** il annonce « Ouvrir le menu, bouton »
