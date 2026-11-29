# Cherio Fasting

Application personnelle de jeûne : jeûne intermittent au quotidien (surtout OMAD), qui s'adapte automatiquement pendant le Ramadan.

## Language

Chaque terme a un nom canonique (en gras), utilisé dans le code et les discussions, et des _Libellés_ : les seuls mots affichés à l'utilisateur, dans la langue de son téléphone. Le nom canonique ne s'affiche jamais tel quel dans une langue où il a un autre libellé. _Avoid_ liste les synonymes à ne pas utiliser, ni comme nom ni à l'écran.

## Fasting

**Fast**:
Une période sans manger, avec un début et une fin prévus. Un jeûne intermittent et un jour de Ramadan sont tous les deux un Fast.
_Libellés_: FR « Jeûne » · EN « Fast »
_Avoid_: Jeûne en cours, session, timer

**Completed**:
Statut d'un Fast mené jusqu'à sa fin prévue. C'est le statut par défaut quand on ne signale rien.
_Libellés_: FR « Terminé » · EN « Completed »
_Avoid_: Réussi, validé, done

**Broken**:
Statut d'un Fast interrompu avant sa fin prévue, à une heure connue.
_Libellés_: FR « Interrompu » · EN « Broken »
_Avoid_: Raté, échoué, rompu, cancelled

**Skipped**:
Statut d'un Fast prévu qui n'a pas eu lieu du tout.
_Libellés_: FR « Sauté » · EN « Skipped »
_Avoid_: Annulé, ignoré

## Planning

**Plan**:
Le réglage personnel qui produit les Fasts : un Protocol, l'heure de l'Eating window et les jours où il s'applique. Il est en pause pendant la Ramadan period.
_Libellés_: FR « Plan » · EN « Plan »
_Avoid_: Planning, programme, schedule, routine

**Reminder**:
Une notification récurrente choisie par l'utilisateur (boire de l'eau, un thé…), active pendant le Fast ou pendant l'Eating window. Son libellé est saisi par l'utilisateur et n'est jamais traduit.
_Libellés_: FR « Rappel » · EN « Reminder »
_Avoid_: Rappel hydratation, alerte, alarme

**Eating window**:
La période entre deux Fasts pendant laquelle on mange.
_Libellés_: FR « Fenêtre alimentaire » · EN « Eating window »
_Avoid_: Feeding window, période de repas, repas

**Protocol**:
La règle qui fixe la durée d'un Fast et de l'Eating window (OMAD, 16:8, 18:6…).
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
