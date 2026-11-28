# Design system maison : tokens et composants, sans librairie UI

Les écrans répétaient les mêmes `StyleSheet` avec des couleurs et des tailles en dur. L'app a maintenant un design system à elle dans `app/src/ui/` : des tokens (couleurs claires et sombres, espacements, tailles de texte, rayons) et une dizaine de composants React Native (bouton, puce, carte, écran, grand compteur, texte, lien, champ, alerte). Les écrans n'utilisent plus que ces tokens et ces composants.

L'ambiance est calme et sobre. Le fond est un blanc cassé chaud, il n'y a qu'un seul accent (vert profond) et beaucoup d'espace. La police est celle du système. Les formes sont douces : rayons de 12, puces en pilule, zones tactiles d'au moins 48 dp. L'accueil met en avant un grand compteur à chiffres tabulaires, sous une étiquette colorée selon l'état (Fast ou Eating window). Les couleurs ont un sens : Completed est en vert (l'accent), Broken en rouge, Skipped en gris. Ramadan n'est pas un statut : c'est un marqueur ocre qui s'ajoute au statut. Le mode sombre suit le réglage du système, parce qu'on ouvre souvent l'app la nuit (Suhoor, Imsak). Le texte garde un contraste d'au moins 4,5:1 dans les deux modes. La référence visuelle est l'artifact « Cherio Fasting » (design system), et le code dans `app/src/ui/` fait foi.

## Considered Options

- **Librairie UI (React Native Paper, Tamagui, NativeWind…)** : rejetée. C'est une dépendance lourde pour une dizaine de composants, elle évolue à son rythme et pas à celui d'Expo, et elle impose son propre style.
- **Police chargée (Inter, Nunito…)** : rejetée. Il faudrait `expo-font`, donc une APK de plus, alors que la police système suit déjà la taille de texte choisie dans Android.
- **Anneau de progression autour du compteur** : écarté pour l'instant, parce qu'il demande `react-native-svg`. On pourra le prototyper plus tard.

## Consequences

- Un écran ou un composant n'écrit plus de couleur ni de taille en dur. S'il lui manque une valeur, on ajoute un token.
- Le mode sombre demande `expo-system-ui` et `userInterfaceStyle: "automatic"`. Ce sont des changements natifs : le merge qui les introduit produit une nouvelle APK, pas une mise à jour OTA.
