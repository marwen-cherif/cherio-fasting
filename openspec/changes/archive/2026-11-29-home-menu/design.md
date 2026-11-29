# Design

## Context

Voir `proposal.md` pour le pourquoi et `prototype.md` pour l'écran validé (lien du prototype, un point par écran).

L'app navigue avec un `Stack` d'Expo Router (`app/src/app/_layout.tsx`) et n'a ni tiroir, ni librairie d'icônes, ni librairie UI (ADR 0003). Les modules d'un tiroir natif (`react-native-gesture-handler`, `react-native-reanimated`, `@react-navigation/drawer`) ne sont pas installés ; les ajouter touche `app/package.json`, zone protégée, et demande un nouvel APK.

## Goals / Non-Goals

**Goals:**

- Livrer le menu en mise à jour OTA : aucune dépendance, aucun fichier protégé.
- Garder le design system maison : tokens de `theme.ts`, composant dans `app/src/ui/`.

**Non-Goals:**

- Ouvrir le menu par glissement depuis le bord.
- Animation soignée du panneau.

## Decisions

1. **Un `Modal` de React Native, pas un tiroir natif.** `Modal` transparent, plein écran : un `Pressable` pour le fond assombri, une `View` pour le panneau. `onRequestClose` donne le bouton retour d'Android sans code. Alternative écartée : `expo-router/drawer`, pour les trois modules natifs qu'il demande.
2. **Le menu vit dans l'en-tête, pas dans l'écran.** `_layout.tsx` donne à l'écran `index` un `headerLeft` qui rend le bouton et porte l'état ouvert/fermé. `index.tsx` perd ses quatre liens et ne sait rien du menu. Alternative écartée : `Stack.Screen options` depuis `index.tsx`, qui mêlerait le menu à l'écran du compteur.
3. **Un composant `Menu` dans `app/src/ui/index.tsx`**, qui reçoit ses lignes (`{ href, label }[]`) : le bouton, le `Modal`, le panneau. Les lignes sont déclarées dans `_layout.tsx` avec les libellés `screens.*` déjà traduits.
4. **Icônes dessinées avec des `View`** (trois barres ; deux barres tournées pour la croix), en couleur `text`. Alternative écartée : `@expo/vector-icons`, une dépendance pour deux icônes.
5. **Navigation** : une ligne appelle `router.push(href)` après avoir fermé le menu, pour que le retour revienne sur l'accueil menu fermé.
6. **Fond assombri** : un token `scrim` ajouté à `theme.ts` (clair et sombre), pas une couleur écrite dans le composant. `animationType="fade"` : pas de glissement du panneau, c'est le compromis de la décision 1.
7. **Deux libellés ajoutés** dans `app/src/i18n/` : `menu.open`, `menu.close`.

## Risks / Trade-offs

- [Pas de test de composant : le projet n'a pas de librairie de rendu de test] → les scénarios d'écran se jouent à la main sur le téléphone ; en ajouter une est une dépendance, hors de ce change.
- [Le panneau apparaît en fondu, sans glisser] → accepté avec l'owner ; un vrai tiroir reste possible plus tard, avec un nouvel APK.
- [`headerLeft` décale le titre sur Android] → vérifié à la recette, écran 1 du prototype.

## Plan de test

### Tests automatisés

- **Un seul point de test : `app/src/i18n/i18n.test.ts`** (test unitaire jest existant). Il vérifie que `menu.open` et `menu.close` existent en français et en anglais, comme pour toutes les clés.
- `npm run typecheck` vérifie les routes des lignes du menu (routes typées d'Expo Router).
- Le comportement du menu (ouvrir, fermer, naviguer) n'a pas de test automatisé : voir Risks.

### Recette manuelle

Toutes les lignes sont de la pile « écran » : elles demandent un téléphone listé par `adb devices` avec un build de développement. Sans lui, elles sont BLOCKED et reviennent à l'owner au STOP 2.

| # | Scénario | Pile | Actions | Résultat attendu |
|---|---|---|---|---|
| 1 | Ouvrir le menu | écran | Sur l'accueil, appuyer sur l'icône en haut à gauche | Le panneau s'ouvre à gauche avec Historique, Statistiques, Rappels, Réglages ; le reste est assombri |
| 2 | Le bouton de menu n'est que sur l'accueil | écran | Ouvrir Réglages depuis le menu | L'en-tête montre la flèche de retour, pas l'icône de menu |
| 3 | Ouvrir les Réglages | écran | Menu ouvert, appuyer sur « Réglages », puis retour | Réglages s'ouvre ; le retour ramène à l'accueil, menu fermé |
| 4 | Fermer par le fond assombri | écran | Menu ouvert, appuyer à droite du panneau | Le menu se ferme, l'accueil est inchangé |
| 5 | Fermer par le bouton retour d'Android | écran | Menu ouvert, bouton retour d'Android | Le menu se ferme, l'app reste sur l'accueil |
| 6 | Fermer par la croix | écran | Menu ouvert, appuyer sur la croix | Le menu se ferme, l'accueil est inchangé |
| 7 | Accueil allégé | écran | Ouvrir l'app | Le bouton du Plan est là ; aucun lien Historique, Statistiques, Rappels, Réglages en bas |
| 7b | Pendant un Fast | écran | Ouvrir l'app pendant un Fast | « Modifier ce jeûne » est là, pas « Modifier le jeûne suivant » |
| 7c | Pendant l'Eating window | écran | Ouvrir l'app pendant l'Eating window | « Modifier le prochain jeûne » est là |
| 8 | Mode sombre | écran | Passer le téléphone en sombre, ouvrir le menu | Panneau et texte aux couleurs sombres, lisibles |
| 9 | Lecteur d'écran | écran | TalkBack activé, se poser sur l'icône de menu | Annonce « Ouvrir le menu, bouton » |
