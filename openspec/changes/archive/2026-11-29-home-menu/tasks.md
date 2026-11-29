# Tasks

## 1. Menu de l'accueil

- [x] 1.1 Ajouter `menu.open` et `menu.close` dans `app/src/i18n/fr.ts` et `en.ts` ; vérifier que `npm test -- --ci i18n` passe
- [x] 1.2 Ajouter le token `scrim` (clair et sombre) dans `app/src/ui/theme.ts` et le composant `Menu` dans `app/src/ui/index.tsx` (bouton, `Modal`, fond assombri, panneau, croix, lignes de 48 de haut, rôles et libellés d'accessibilité) ; vérifier que `npm run typecheck` passe
- [x] 1.3 Brancher `Menu` en `headerLeft` de l'écran `index` dans `app/src/app/_layout.tsx`, avec les quatre lignes et `router.push` après fermeture ; vérifier que `npm run typecheck` passe
- [x] 1.4 Retirer les quatre liens du bas de `app/src/app/index.tsx` et l'import devenu inutile ; vérifier que `npm run typecheck` et `npm test -- --ci` passent
- [x] 1.5 Retirer le lien « Modifier le jeûne suivant » de `app/src/app/index.tsx` (le calcul `after` avec lui) et la clé `home.editFollowingFast` de `fr.ts` et `en.ts` ; vérifier que `npm run typecheck` et `npm test -- --ci` passent

## 2. Vérification d'ensemble

- [x] 2.1 Jouer la recette manuelle de `design.md` sur le téléphone (ou la remettre à l'owner si aucun téléphone n'est branché) ; vérifier que chaque ligne a un verdict — aucun téléphone branché : les 11 lignes sont BLOCKED et remises à l'owner, qui les joue après le merge
