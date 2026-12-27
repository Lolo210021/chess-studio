# Sécurité et dépendances de Chess Studio

Chess Studio est une application locale : les parties, préférences et statistiques
restent dans le stockage local du navigateur. Aucun secret client, jeton durable
ou donnée sensible ne doit être ajouté au bundle navigateur.

## Audit local des dépendances

La commande `npm audit --json` a été exécutée dans la copie autonome. Elle
signale **26 vulnérabilités** : 8 modérées, 14 élevées et 4 critiques. Les
correctifs automatiques non destructifs sont insuffisants :
`npm audit fix --dry-run --json` ne propose aucun paquet à ajouter ou à changer
(`add: []`, `change: []`).

Les migrations suivantes sont donc à planifier séparément, avec tests et builds
sur toutes les plateformes :

| Dépendance | Ligne utilisée | Correctif proposé par npm |
|---|---|---|
| Vite | 5.x | 8.4.6 — changement majeur |
| Vitest | 2.x | 5.1.2 — changement majeur |
| React Router DOM | 6.x | 7.18.8 — changement majeur |
| Electron | 33.x | 45.8.2 — changement majeur |
| electron-builder | 25.x | 26.18.0 — changement majeur |

Il ne faut pas appliquer `npm audit fix --force` sans lire les migrations et
valider le résultat. Chaque migration doit être isolée, suivie de `npm ci`, de
toute la suite de tests, du typecheck et des builds web, Android, iOS et Electron.

## Règles de sécurité locales

- Ne pas committer de `.env`, de certificat, de clé privée ou de donnée utilisateur.
- Garder `package-lock.json` à jour et exécuter `npm audit` avant toute release.
- Limiter les origines OAuth et les moteurs externes aux besoins réels du jeu.
- Tester HTTPS, CSP et les workers après tout changement d'hébergement.
- Les modèles locaux et les binaires WASM/ONNX restent gérés par leurs caches
  dédiés ; ils ne sont pas précachés par le service worker.
- Signaler une vulnérabilité via le canal privé de sécurité du dépôt GitHub
  lorsqu'il est disponible, sans publier de détails sensibles dans une issue.

## Vérifications avant publication

```bash
npm ci
npm test
npm run test:pwa
npx tsc --noEmit
npm run build
npm run android:build
npm run ios:sync
```

La compilation, la signature et l'archive iOS nécessitent Xcode complet. Aucun
build local ne publie une release GitHub ni ne modifie une application installée.
