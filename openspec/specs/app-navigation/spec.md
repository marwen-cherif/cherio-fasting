# app-navigation Specification

## Purpose
Décrit comment l'utilisateur passe de l'accueil aux autres écrans de l'app : le menu de l'accueil et ce qui reste directement sur l'accueil.

## Requirements

### Requirement: Menu de l'accueil
L'accueil SHALL afficher dans son en-tête, en haut à gauche, un bouton de menu. Ce bouton SHALL ouvrir un panneau latéral gauche qui liste, dans cet ordre, Historique, Statistiques, Rappels et Réglages, avec les libellés de la langue du téléphone.

#### Scenario: Ouvrir le menu
- **WHEN** l'utilisateur appuie sur le bouton de menu de l'accueil
- **THEN** un panneau s'ouvre depuis la gauche avec les lignes Historique, Statistiques, Rappels et Réglages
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
L'accueil MUST NOT afficher de lien vers Historique, Statistiques, Rappels ou Réglages en dehors du menu. Le bouton du Plan (« Modifier mon plan », ou « Configurer mon plan » sans Plan) SHALL rester sur l'accueil.

#### Scenario: Accueil allégé
- **WHEN** l'utilisateur ouvre l'app, menu fermé
- **THEN** l'accueil montre le bouton du Plan
- **AND** aucun lien Historique, Statistiques, Rappels ou Réglages n'est visible

### Requirement: Modifier un Fast depuis l'accueil
Pendant un Fast, l'accueil SHALL proposer de modifier ce Fast et MUST NOT proposer de modifier le Fast suivant. Le Fast suivant SHALL rester modifiable depuis l'accueil une fois l'Eating window ouverte.

#### Scenario: Pendant un Fast
- **WHEN** un Fast est en cours
- **THEN** l'accueil montre « Modifier ce jeûne »
- **AND** ne montre pas « Modifier le jeûne suivant »

#### Scenario: Pendant l'Eating window
- **WHEN** l'Eating window est ouverte
- **THEN** l'accueil montre « Modifier le prochain jeûne »

### Requirement: Accessibilité et thèmes du menu
Le bouton de menu et la croix SHALL être annoncés comme des boutons avec un libellé parlé (« Ouvrir le menu », « Fermer le menu ») dans la langue du téléphone. Chaque zone tactile du menu SHALL faire au moins 48 de haut. Le menu SHALL suivre le thème clair ou sombre du système.

#### Scenario: Mode sombre
- **WHEN** le téléphone est en mode sombre et l'utilisateur ouvre le menu
- **THEN** le panneau et son texte utilisent les couleurs sombres de l'app

#### Scenario: Lecteur d'écran
- **WHEN** un lecteur d'écran se pose sur le bouton de menu
- **THEN** il annonce « Ouvrir le menu, bouton »
