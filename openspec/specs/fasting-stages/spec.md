# fasting-stages Specification

## Purpose
Encourage l'utilisateur pendant son jeûne, en lui montrant ce que le corps atteint après un certain nombre d'heures. Chaque étape est appuyée sur une étude citée.

## Requirements

### Requirement: Liste des étapes
L'app SHALL connaître ces étapes, dans cet ordre :
- 12 h, « Bascule vers les graisses » (Anton et al., Obesity, 2018) ;
- 20 h, « Les cétones montent » (Halberg et al., J Appl Physiol, 2005) ;
- 24 h, « Réserves du foie entamées » (Rothman et al., Science, 1991) ;
- 5 jours, « Hormone de croissance en hausse » (Ho et al., J Clin Invest, 1988).

Chaque étape MUST afficher une phrase prudente et sa source. L'app MUST NOT présenter l'autophagie, la cétose ou un bénéfice santé comme atteints à une heure précise.

#### Scenario: Chaque étape a sa source
- **WHEN** l'utilisateur ouvre « Étapes du jeûne »
- **THEN** les 4 étapes s'affichent avec leur heure, leur nom, leur phrase et « Source : » suivi de la référence
- **AND** l'écran rappelle que ce sont des repères moyens et pas un avis médical

### Requirement: Étape atteinte et prochaine étape
Pendant un Fast, l'étape atteinte SHALL être la dernière dont le seuil est inférieur ou égal au temps écoulé. La prochaine étape SHALL être la première dont le seuil est supérieur au temps écoulé, avec le temps restant pour l'atteindre. L'accueil et l'écran « Étapes du jeûne » SHALL les montrer. Avant 12 h, aucune étape n'est atteinte.

#### Scenario: À 16 h 42
- **WHEN** un Fast est en cours depuis 16 h 42
- **THEN** l'étape atteinte est « Bascule vers les graisses »
- **AND** la prochaine est « Les cétones montent », dans 3 h 18

#### Scenario: Avant la première étape
- **WHEN** un Fast est en cours depuis 8 h 38
- **THEN** aucune étape n'est atteinte
- **AND** la prochaine est « Bascule vers les graisses », dans 3 h 22

#### Scenario: Après la dernière étape
- **WHEN** un Fast dure depuis 5 jours et 2 h
- **THEN** l'étape atteinte est « Hormone de croissance en hausse » et il n'y a pas de prochaine étape

### Requirement: Étape d'un jeûne terminé
Un Fast terminé SHALL montrer l'étape atteinte à sa durée finale, sur l'écran « Jeûne terminé » et dans le détail d'un jour.

#### Scenario: Jeûne de 23 h 05
- **WHEN** l'utilisateur ouvre le détail d'un jour avec un Fast de 23 h 05
- **THEN** ce Fast affiche « Étape atteinte : Les cétones montent »
