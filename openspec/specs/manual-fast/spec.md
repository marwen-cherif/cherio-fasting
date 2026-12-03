# manual-fast Specification

## Purpose
Permet à l'utilisateur de démarrer et d'arrêter son jeûne à la main, de corriger ou d'ajouter un jeûne après coup, et de voir son jeûne en cours sur l'accueil.

## Requirements

### Requirement: Démarrer un jeûne
Quand aucun Fast n'est en cours, l'accueil SHALL proposer « Démarrer le jeûne », qui démarre un Fast à l'heure actuelle. Il SHALL aussi proposer « J'ai commencé plus tôt », qui démarre un Fast à une heure passée choisie par l'utilisateur. Un seul Fast MUST être en cours à la fois.

#### Scenario: Démarrer maintenant
- **WHEN** aucun Fast n'est en cours et l'utilisateur appuie sur « Démarrer le jeûne » à 20:00
- **THEN** un Fast en cours commence à 20:00
- **AND** l'accueil passe à l'état « Jeûne en cours »

#### Scenario: Démarrer plus tôt
- **WHEN** aucun Fast n'est en cours, l'utilisateur appuie sur « J'ai commencé plus tôt » à 21:00 et choisit 19:30
- **THEN** un Fast en cours commence à 19:30

#### Scenario: Début avant la fin du jeûne précédent
- **WHEN** le dernier Fast s'est terminé à 12:00 et l'utilisateur choisit un début à 11:00
- **THEN** le Fast n'est pas démarré
- **AND** l'app explique qu'un jeûne ne peut pas chevaucher un autre jeûne

### Requirement: Arrêter un jeûne
Pendant un Fast, l'accueil SHALL proposer « Arrêter le jeûne ». Cette action SHALL ouvrir une confirmation qui montre la durée du Fast et l'heure de fin, réglée sur maintenant et modifiable. Confirmer SHALL terminer le Fast à cette heure. « Continuer à jeûner » SHALL fermer la confirmation sans rien changer.

#### Scenario: Arrêter maintenant
- **WHEN** un Fast a commencé hier à 20:00 et l'utilisateur confirme l'arrêt à 12:42
- **THEN** le Fast se termine à 12:42 et dure 16 h 42
- **AND** l'écran « Jeûne terminé » s'ouvre

#### Scenario: Arrêter avec une heure de fin passée
- **WHEN** l'utilisateur règle l'heure de fin sur 11:30, puis confirme à 12:42
- **THEN** le Fast se termine à 11:30

#### Scenario: Continuer à jeûner
- **WHEN** la confirmation est ouverte et l'utilisateur appuie sur « Continuer à jeûner »
- **THEN** le Fast reste en cours

### Requirement: Heures d'un jeûne valides
Un Fast MUST avoir un début dans le passé. Un Fast terminé MUST avoir une fin après son début et au plus à l'heure actuelle. Deux Fasts MUST NOT se chevaucher. L'app SHALL refuser toute saisie qui enfreint une de ces règles, et SHALL en expliquer la raison.

#### Scenario: Fin avant le début
- **WHEN** l'utilisateur enregistre un Fast qui commence à 20:00 et finit à 19:00 le même jour
- **THEN** l'enregistrement est refusé avec le message « la fin doit être après le début »

#### Scenario: Fin dans le futur
- **WHEN** l'utilisateur règle une heure de fin plus tard que maintenant
- **THEN** l'enregistrement est refusé

#### Scenario: Chevauchement
- **WHEN** un Fast va de lundi 19:10 à mardi 18:15 et l'utilisateur ajoute un Fast de mardi 08:00 à mardi 20:00
- **THEN** l'ajout est refusé avec le message « un jeûne ne peut pas chevaucher un autre jeûne »

### Requirement: Corriger, ajouter et supprimer un jeûne
L'utilisateur SHALL pouvoir corriger le début d'un Fast en cours, depuis « Modifier l'heure de début » sur l'accueil. Il SHALL pouvoir corriger le début et la fin d'un Fast terminé, et ajouter un jeûne oublié, depuis le détail d'un jour. Il SHALL pouvoir supprimer un Fast, après une confirmation. Ces écrans SHALL afficher la durée qui résulte des heures choisies.

#### Scenario: Corriger le début du jeûne en cours
- **WHEN** un Fast est en cours depuis 20:00 et l'utilisateur règle son début sur 19:00
- **THEN** le compteur de l'accueil compte depuis 19:00

#### Scenario: Ajouter un jeûne oublié
- **WHEN** l'utilisateur ajoute un Fast de dimanche 19:10 à lundi 18:15
- **THEN** ce Fast de 23 h 05 apparaît dans le calendrier, le lundi

#### Scenario: Supprimer un jeûne
- **WHEN** l'utilisateur supprime un Fast et confirme
- **THEN** le Fast n'apparaît plus nulle part, et ses heures ne comptent plus

### Requirement: États de l'accueil
L'accueil SHALL afficher un de ces trois états :
- « Pas de jeûne en cours », quand aucun Fast n'a jamais été enregistré ;
- « Fenêtre alimentaire », avec le temps écoulé depuis la fin du dernier Fast, entre deux jeûnes ;
- « Jeûne en cours », avec le temps écoulé depuis le début, en heures et minutes et les secondes en petit.

Le compteur MUST rester juste quand l'app revient au premier plan.

#### Scenario: Premier lancement
- **WHEN** aucun Fast n'existe
- **THEN** l'accueil montre « Pas de jeûne en cours », « Démarrer le jeûne » et « J'ai commencé plus tôt »

#### Scenario: Entre deux jeûnes
- **WHEN** le dernier Fast s'est terminé à 12:42 et il est 15:54
- **THEN** l'accueil montre « Fenêtre alimentaire », 3 h 12 et le résumé du dernier jeûne

#### Scenario: Jeûne en cours
- **WHEN** un Fast a commencé hier à 20:00 et il est 12:42:07
- **THEN** l'accueil montre « Jeûne en cours » et 16 h 42, avec 07 en petit
- **AND** il montre l'étape atteinte et le temps restant avant la prochaine

### Requirement: Écran Jeûne terminé
Après la confirmation de l'arrêt, l'app SHALL afficher un écran « Jeûne terminé » qui montre la durée, le début et la fin, l'étape atteinte, la Série et les heures jeûnées du jour. Un Fast qui fait atteindre l'Objectif du jour SHALL être salué par « Bravo » et le signaler. Sinon, l'écran SHALL dire combien d'heures il manque pour l'Objectif du jour.

#### Scenario: Objectif atteint
- **WHEN** l'Objectif est de 16 h et l'utilisateur arrête un Fast de 16 h 42, le seul du jour
- **THEN** l'écran dit « Bravo, jeûne terminé » et « objectif 16 h atteint »
- **AND** la Série compte ce jour

#### Scenario: Animation de félicitation
- **WHEN** l'arrêt d'un Fast fait atteindre l'Objectif du jour
- **THEN** l'écran « Jeûne terminé » joue une seule fois l'animation de félicitation : la pastille apparaît, la coche se trace, deux ondes s'élargissent, puis le reste de l'écran monte
- **AND** si le téléphone demande de réduire les animations, l'écran s'affiche directement dans son état final

#### Scenario: Sous l'objectif
- **WHEN** l'Objectif est de 16 h et l'utilisateur arrête un Fast de 12 h 10, le seul du jour
- **THEN** l'écran dit « Jeûne terminé » et « encore 3 h 50 pour l'objectif »
- **AND** aucune animation ne se joue

### Requirement: Historique du Plan gardé
Au premier lancement après la mise à jour, l'app SHALL copier chaque Fast déjà vécu du Plan, y compris les Fasts de Ramadan, avec les heures où il a été vécu. Un Fast Terminé SHALL être copié avec ses heures prévues, ou ses nouvelles heures s'il en avait. Un Fast Interrompu SHALL être copié avec une fin à son heure d'interruption. Un Fast Sauté MUST NOT être copié. La copie MUST pouvoir se répéter sans rien dupliquer, y compris sur un second téléphone synchronisé.

#### Scenario: Copie de l'historique
- **WHEN** le Plan a produit un Fast Terminé de 20:00 à 12:00, un Fast Interrompu à 09:30 et un Fast Sauté
- **THEN** le calendrier montre deux jeûnes : 16 h et celui interrompu à 09:30
- **AND** le Fast Sauté n'apparaît pas

#### Scenario: Copie répétée
- **WHEN** la copie a lieu sur deux téléphones qui se synchronisent ensuite
- **THEN** chaque jeûne du Plan n'apparaît qu'une fois

### Requirement: Plus de Plan programmé
L'app MUST NOT proposer de créer ou de modifier un Plan. Elle MUST NOT notifier le début ou la fin d'un jeûne prévu, ni la fin de la Fenêtre alimentaire. Les données du Plan déjà enregistrées MUST rester dans la sauvegarde et dans la synchronisation.

#### Scenario: Aucun Plan à l'écran
- **WHEN** l'utilisateur parcourt l'accueil, le menu et les Réglages
- **THEN** aucun écran ni bouton ne parle du Plan

#### Scenario: Plus de notification prévue
- **WHEN** l'utilisateur avait un Plan avant la mise à jour
- **THEN** aucune notification « début du jeûne », « fin du jeûne » ni « fin de la fenêtre alimentaire » ne sonne après la mise à jour

### Requirement: Rappels et jeûne en cours
Un Reminder « pendant le jeûne » SHALL sonner à partir du début du Fast en cours, jusqu'à ce qu'il soit arrêté. Un Reminder « pendant la fenêtre alimentaire » SHALL sonner entre la fin du dernier Fast et le début du suivant. Démarrer ou arrêter un Fast SHALL reprogrammer ces Rappels.

#### Scenario: Rappel pendant le jeûne
- **WHEN** un Reminder « pendant le jeûne » sonne toutes les 2 h et que l'utilisateur démarre un Fast à 20:00
- **THEN** le Reminder sonne à 22:00, puis à minuit, et ainsi de suite jusqu'à l'arrêt du Fast

#### Scenario: L'arrêt coupe les rappels du jeûne
- **WHEN** l'utilisateur arrête le Fast à 12:42
- **THEN** plus aucun Reminder « pendant le jeûne » ne sonne après 12:42
- **AND** les Reminders « pendant la fenêtre alimentaire » commencent
