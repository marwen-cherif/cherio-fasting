# Les notifications sont programmées sur le téléphone, sans push serveur

Les notifications de début et de fin de Fast, du suhoor, de l'iftar et des Reminders se calculent toutes à l'avance à partir du Plan, de la Ramadan period et de la position. Elles sont donc programmées en notifications locales par l'app (Expo Notifications, alarmes exactes Android), pas envoyées par le serveur. Elles fonctionnent hors ligne, sans Firebase, et restent fiables même quand le VPS est en panne.

## Consequences

- Quand le Plan, un Fast, un Reminder ou la position change, l'app doit reprogrammer les notifications concernées.
- L'app doit demander l'autorisation des alarmes exactes sur Android (12 et plus). Sans elle, les heures peuvent dériver.
- Le serveur n'a aucun rôle d'ordonnancement. N'y ajoutez pas de push sans revoir cette décision.
