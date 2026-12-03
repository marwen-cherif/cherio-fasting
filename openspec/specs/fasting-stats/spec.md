# fasting-stats Specification

## Purpose
Montre à l'utilisateur combien il a jeûné sur une période : le total, les moyennes, le plus long jeûne et l'atteinte de son Objectif.

## Requirements

### Requirement: Périodes
L'écran Statistiques SHALL proposer trois périodes : 7 jours, 30 jours et Tout, avec 7 jours par défaut. Une période de N jours SHALL couvrir aujourd'hui et les N − 1 jours d'avant. Seuls les Fasts terminés SHALL compter, chacun pour le jour de sa fin.

#### Scenario: Changer de période
- **WHEN** l'utilisateur choisit « 30 jours »
- **THEN** tous les chiffres et le graphique portent sur aujourd'hui et les 29 jours d'avant

### Requirement: Chiffres de la période
Pour la période choisie, l'écran SHALL montrer :
- le total des heures jeûnées et le nombre de Fasts ;
- la durée moyenne d'un Fast ;
- le plus long Fast et la date de sa fin ;
- le nombre de jours où l'Objectif est atteint, sur le nombre de jours de la période.

Sans Fast terminé dans la période, il SHALL dire qu'il n'y a pas encore de jeûne terminé, au lieu d'afficher des zéros.

#### Scenario: Sept jours
- **WHEN** sur 7 jours, 6 Fasts de 16, 17, 18, 16, 17 et 23 h 05 sont terminés, un par jour, et un jour n'a aucun jeûne
- **THEN** l'écran montre un total de 107 h 05 pour 6 jeûnes, une moyenne de 17 h 51 et un plus long jeûne de 23 h 05
- **AND** « Objectif atteint : 6 / 7 jours » avec un Objectif de 16 h

#### Scenario: Aucun jeûne
- **WHEN** aucun Fast ne s'est terminé dans la période
- **THEN** l'écran dit qu'il n'y a pas encore de jeûne terminé sur cette période

### Requirement: Graphique des heures par jour
Pour la période 7 jours, l'écran SHALL montrer une barre par jour, avec les heures jeûnées de ce jour, et une ligne à hauteur de l'Objectif. Une barre qui atteint l'Objectif SHALL être de la couleur d'accent, une barre en dessous SHALL être grise. Pour 30 jours et Tout, le graphique SHALL regrouper les heures par semaine.

#### Scenario: Barres de la semaine
- **WHEN** la période est de 7 jours
- **THEN** 7 barres s'affichent, du plus ancien jour à aujourd'hui, avec leurs heures au-dessus

### Requirement: Ramadans inchangés
La section Ramadans de l'écran Statistiques MUST rester telle qu'avant ce change.

#### Scenario: Section Ramadans
- **WHEN** l'utilisateur fait défiler les Statistiques
- **THEN** la section Ramadans montre les mêmes bilans qu'avant la mise à jour
