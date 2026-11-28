# Le téléphone est la source de vérité, le serveur sert de sauvegarde et de synchronisation

L'app est à usage personnel et doit fonctionner à vie, y compris hors ligne. Les données vivent donc d'abord dans la base SQLite du téléphone : l'app lit, écrit et calcule tout en local. Le serveur (API Rust + PostgreSQL) ne sert qu'à sauvegarder et synchroniser, pour pouvoir restaurer sur un nouveau téléphone ou ajouter plus tard un client iOS ou web.

## Considered Options

- **Serveur comme source de vérité, app en ligne** : rejeté, l'app deviendrait inutilisable sans réseau (avion, voyage, panne du VPS).
- **Local uniquement, avec export JSON manuel** : rejeté, une perte du téléphone effacerait l'historique si l'export n'a pas été fait.

## Consequences

- Les identifiants sont des UUID générés sur l'appareil. En cas de conflit, la dernière modification gagne (`updated_at`). Les suppressions sont marquées (tombstones) pour se propager.
- Une panne du serveur ne bloque jamais l'usage quotidien. Elle retarde seulement la synchronisation.
