# Proposal

## Why

Le bas de l'accueil empile quatre liens (Historique, Statistiques, Rappels, Réglages) sous le bouton du Plan. Sur le téléphone, le dernier passe sous la barre de navigation d'Android, et l'accueil se lit moins bien : le compteur et la carte du Fast devraient y être seuls.

## What Changes

- Une icône de menu apparaît en haut à gauche de l'en-tête de l'accueil.
- Elle ouvre un panneau latéral gauche qui liste Historique, Statistiques, Rappels et Réglages.
- Le panneau se ferme par sa croix, par un appui sur le fond assombri ou par le bouton retour d'Android. Choisir une ligne le ferme et ouvre l'écran.
- Les quatre liens disparaissent du bas de l'accueil. Le bouton « Modifier mon plan » (ou « Configurer mon plan ») y reste.
- Pendant un Fast, le lien « Modifier le jeûne suivant » disparaît de l'accueil : l'owner ne s'en sert pas. Le Fast suivant reste modifiable dès que l'Eating window s'ouvre (« Modifier le prochain jeûne »).

Hors périmètre, écartés avec l'owner : le Plan dans le menu, une icône par ligne, un tiroir natif ouvert par glissement (il demanderait des modules natifs, donc un nouvel APK).

## Capabilities

### New Capabilities

- `app-navigation` : comment on passe de l'accueil aux autres écrans de l'app.

### Modified Capabilities

Aucune : `openspec/specs/` est vide, l'accueil n'a pas encore de spec.

## Impact

- `app/src/app/_layout.tsx` : l'icône dans l'en-tête de l'accueil.
- `app/src/app/index.tsx` : les quatre liens retirés.
- `app/src/ui/index.tsx` : le composant du menu.
- `app/src/i18n/fr.ts`, `en.ts` : deux libellés d'accessibilité.
- Aucune dépendance ajoutée, aucun fichier protégé touché : le change part en mise à jour OTA.
