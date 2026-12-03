# Cherio Fasting

Application personnelle de jeûne : jeûne intermittent au quotidien (surtout OMAD), qui s'adapte automatiquement pendant le Ramadan.

## Language

Chaque terme a un nom canonique (en gras), utilisé dans le code et les discussions, et des _Libellés_ : les seuls mots affichés à l'utilisateur, dans la langue de son téléphone. Le nom canonique ne s'affiche jamais tel quel dans une langue où il a un autre libellé. _Avoid_ liste les synonymes à ne pas utiliser, ni comme nom ni à l'écran.

## Fasting

**Fast**:
Une période sans manger, démarrée et arrêtée à la main. Un Fast sans fin est en cours ; il n'y en a qu'un à la fois, et deux Fasts ne se chevauchent pas. Les Fasts copiés de l'ancien Plan gardent leurs heures.
_Libellés_: FR « Jeûne » · EN « Fast »
_Avoid_: Jeûne en cours, session, timer

**Completed**:
Historique : statut d'un Fast du Plan mené jusqu'à sa fin prévue. Il n'existe plus pour un Fast manuel.
_Libellés_: FR « Terminé » · EN « Completed »
_Avoid_: Réussi, validé, done

**Broken**:
Historique : statut d'un Fast du Plan interrompu avant sa fin prévue. Copié en Fast manuel qui finit à l'heure d'interruption.
_Libellés_: FR « Interrompu » · EN « Broken »
_Avoid_: Raté, échoué, rompu, cancelled

**Skipped**:
Historique : statut d'un Fast du Plan qui n'a pas eu lieu du tout. Il n'est pas copié en Fast manuel.
_Libellés_: FR « Sauté » · EN « Skipped »
_Avoid_: Annulé, ignoré

**Stage**:
Ce que le corps atteint après un nombre d'heures de Fast, d'après une étude citée : 12 h, 20 h, 24 h, 5 jours. Ce n'est pas un avis médical.
_Libellés_: FR « Étape » · EN « Stage »
_Avoid_: Palier, niveau, phase

**Daily goal**:
Le nombre d'heures de Fast visé par jour, de 12 h à 24 h (16 h par défaut). Les heures d'un Fast comptent pour le jour où il se termine.
_Libellés_: FR « Objectif » · EN « Goal »
_Avoid_: Cible, but, target

**Streak**:
Le nombre de jours successifs qui atteignent le Daily goal, jusqu'à aujourd'hui (ou hier si aujourd'hui ne l'a pas encore atteint).
_Libellés_: FR « Série » · EN « Streak »
_Avoid_: Chaîne, flamme, suite

## Planning

**Plan**:
Historique : l'ancien réglage qui produisait les Fasts : un Protocol, l'heure de l'Eating window et les jours où il s'applique. Il est en pause pendant la Ramadan period.
_Libellés_: FR « Plan » · EN « Plan »
_Avoid_: Planning, programme, schedule, routine

**Reminder**:
Une notification récurrente choisie par l'utilisateur (boire de l'eau, un thé…), active pendant le Fast en cours ou pendant l'Eating window qui suit le dernier Fast. Son libellé est saisi par l'utilisateur et n'est jamais traduit.
_Libellés_: FR « Rappel » · EN « Reminder »
_Avoid_: Rappel hydratation, alerte, alarme

**Eating window**:
La période entre deux Fasts pendant laquelle on mange : depuis la fin du dernier Fast.
_Libellés_: FR « Fenêtre alimentaire » · EN « Eating window »
_Avoid_: Feeding window, période de repas, repas

**Protocol**:
Historique : la règle du Plan qui fixait la durée d'un Fast et de l'Eating window (OMAD, 16:8, 18:6…).
_Libellés_: FR « Protocole » · EN « Protocol »
_Avoid_: Format, régime, programme

## Ramadan

**Ramadan period**:
Les jours du Ramadan d'une année donnée, dont les dates de début et de fin sont proposées par le calcul puis confirmées par l'utilisateur. Pendant cette période, le Plan est en pause et les Fasts suivent les horaires de l'imsak et du maghrib.
_Libellés_: FR « Ramadan » · EN « Ramadan »
_Avoid_: Mois sacré, saison

**Imsak**:
L'heure de début d'un Fast de Ramadan : le fajr moins un décalage réglable.
_Libellés_: FR « Imsak » · EN « Imsak »
_Avoid_: Heure de début, aube

**Suhoor**:
Le dernier repas avant l'Imsak, à la fin de l'Eating window de la nuit.
_Libellés_: FR « S'hour » · EN « Suhoor »
_Avoid_: Sahur, petit-déjeuner

**Iftar**:
La rupture du Fast de Ramadan, au maghrib.
_Libellés_: FR « Iftar » · EN « Iftar »
_Avoid_: Ftour, dîner, fin du jeûne

**Eid**:
Le jour qui suit la Ramadan period. Il n'y a pas de Fast ce jour-là, et le Plan reprend le lendemain.
_Libellés_: FR « Aïd » · EN « Eid »
_Avoid_: Fête
