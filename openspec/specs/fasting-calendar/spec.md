# fasting-calendar Specification

## Purpose
Motive l'utilisateur par la régularité. Le calendrier montre les heures jeûnées chaque jour, et la Série compte les jours consécutifs où il atteint son Objectif.

## Requirements

### Requirement: Heures jeûnées d'un jour
Les heures jeûnées d'un jour SHALL être la somme des durées des Fasts terminés qui finissent ce jour-là, en heure locale. Un Fast SHALL compter entièrement pour le jour de sa fin, même s'il a commencé la veille. Le Fast en cours MUST NOT compter.

#### Scenario: Jeûne à cheval sur minuit
- **WHEN** un Fast va de dimanche 19:10 à lundi 18:15
- **THEN** lundi compte 23 h 05 et dimanche ne compte rien pour ce Fast

#### Scenario: Deux jeûnes le même jour
- **WHEN** deux Fasts de 10 h et de 7 h finissent mardi
- **THEN** mardi compte 17 h

### Requirement: Objectif
L'Objectif SHALL être une durée par jour, de 16 h par défaut, réglable dans les Réglages par paliers d'une heure, de 12 h à 24 h. Un jour atteint l'Objectif quand ses heures jeûnées sont supérieures ou égales à l'Objectif.

#### Scenario: Changer l'Objectif
- **WHEN** l'utilisateur règle l'Objectif sur 18 h
- **THEN** un jour de 17 h est affiché « en dessous » dans le calendrier, et la Série est recalculée

### Requirement: Série
La Série actuelle SHALL compter les jours consécutifs qui atteignent l'Objectif, en remontant depuis aujourd'hui. Aujourd'hui SHALL compter s'il atteint déjà l'Objectif. Sinon, la Série SHALL partir d'hier sans être perdue. La meilleure série SHALL être la plus longue suite de tels jours de tout l'historique.

#### Scenario: Aujourd'hui pas encore atteint
- **WHEN** les 6 jours d'avant ont atteint l'Objectif et aujourd'hui n'a encore aucun Fast terminé
- **THEN** la Série actuelle est de 6 jours

#### Scenario: Aujourd'hui atteint
- **WHEN** les 6 jours d'avant ont atteint l'Objectif et l'utilisateur arrête aujourd'hui un Fast de 16 h 42, avec un Objectif de 16 h
- **THEN** la Série actuelle passe à 7 jours

#### Scenario: Un jour manqué casse la série
- **WHEN** avant-hier n'a pas atteint l'Objectif et hier l'a atteint
- **THEN** la Série actuelle est de 1 jour

### Requirement: Calendrier
L'écran Calendrier SHALL montrer un mois à la fois, avec des flèches pour le mois précédent et le suivant. Chaque jour SHALL afficher ses heures jeûnées et être marqué de l'une de ces trois façons : Objectif atteint (plein, en vert), en dessous (contour en pointillé) ou aucun jeûne. Aujourd'hui SHALL être signalé. L'écran SHALL montrer la Série actuelle, la meilleure série et le total du mois.

#### Scenario: Un mois
- **WHEN** l'utilisateur ouvre le Calendrier sur novembre 2026
- **THEN** chaque jour montre ses heures, par exemple « 18h », ou « – » sans jeûne
- **AND** les jours à 16 h ou plus sont pleins, ceux entre 0 et 16 h sont en pointillé

#### Scenario: Lecteur d'écran
- **WHEN** TalkBack lit un jour
- **THEN** il annonce la date et les heures jeûnées, ou « aucun jeûne »

### Requirement: Détail d'un jour
Toucher un jour SHALL ouvrir son détail : les heures jeûnées ce jour-là, l'atteinte de l'Objectif, la liste des Fasts qui finissent ce jour-là avec début, fin, durée et étape atteinte, et pour chacun Modifier et Supprimer. Le détail SHALL proposer « Ajouter un jeûne oublié ».

#### Scenario: Ouvrir un jour
- **WHEN** l'utilisateur touche le 30 novembre, qui a un Fast de dimanche 19:10 à lundi 18:15
- **THEN** le détail montre 23 h 05, « Objectif 16 h atteint » et ce Fast avec Modifier et Supprimer
