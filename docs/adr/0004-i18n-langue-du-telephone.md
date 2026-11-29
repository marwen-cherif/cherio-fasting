# Internationalisation : langue du téléphone, i18next, moteur sans texte

L'UI affichait les noms canoniques anglais du glossaire (« Eating window », « Completed ») au milieu de phrases françaises. Désormais, l'app affiche uniquement les _Libellés_ du glossaire, dans la langue du téléphone (`expo-localization`). Elle supporte FR et EN, et retombe sur EN pour toute autre langue. Il n'y a pas de sélecteur de langue dans l'app : depuis Android 13, la langue par app se règle dans les paramètres du système. Les chaînes passent par `i18next` (`app/src/i18n/`), avec des clés typées : une clé absente d'une langue est une erreur de compilation. Sans `react-i18next` : l'app appelle `t` directement, et remonte ses écrans quand Android change la langue en cours de route. Le moteur (`engine/`) ne produit plus aucun texte : il renvoie des `kind` et des données, et la couche app les traduit. Les dates suivent la locale du téléphone ; les heures restent en 24 h (ADR 0003).

## Considered Options

- **Dictionnaire typé maison** (`fr`/`en` partagent un même type, `Intl.PluralRules` pour les pluriels) : écarté. Il suffit pour deux langues, mais l'app peut grandir : plus de langues (l'arabe), des traducteurs qui travaillent hors du code avec des outils comme Crowdin ou Lokalise, et des pluriels plus riches. `i18next` gère tout ça dès le départ, et migrer plus tard coûterait plus cher que d'adopter la librairie maintenant.
- **Sélecteur de langue dans l'app** : rejeté, parce qu'Android le fournit déjà par app.
- **Arabe dès maintenant** : repoussé, car il demande le RTL.

## Consequences

- Les notifications sont programmées à l'avance, dans la langue active à ce moment-là. Si la langue a changé, l'app les reprogramme à la prochaine ouverture.
- Le libellé d'un Reminder est du contenu saisi par l'utilisateur : on ne le traduit jamais.
