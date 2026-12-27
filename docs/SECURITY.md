# Sécurité et dépendances de Chess Studio

Chess Studio est une application locale : les parties, préférences et statistiques
restent dans le stockage local du navigateur. Aucun secret client, jeton durable
ou donnée sensible ne doit être ajouté au bundle navigateur.

## Audit initial des dépendances

La première commande `npm audit --json` a signalé **26 vulnérabilités** : 8
modérées, 14 élevées et 4 critiques. Le correctif automatique non destructif
était insuffisant : `npm audit fix --dry-run --json` ne proposait aucun paquet à
ajouter ou à changer.

## Migration effectuée dans la copie autonome

Les outils ont été migrés vers les versions corrigées suivantes :

| Dépendance | Version utilisée |
|---|---|
| Vite | 8.4.6 |
| Vitest | 5.1.2 |
| React Router DOM | 7.18.8 |
| Electron | 45.8.2 |
| electron-builder | 26.18.1 |

Adaptations nécessaires : suppression de la prop `future` de `RouterProvider`
en React Router 7 et timeout de tests porté à 120 s pour les recherches moteur
et les bots humains sous charge. Le build Vite 8, la suite Vitest et les tests
PWA ont été validés après migration.

## Audit après migration

La dernière commande `npm audit --json` signale **8 vulnérabilités** : 7
modérées, 1 élevée et **0 critique**. Elles restent dans la chaîne
`electron-builder` (`minimatch`, `semver` et `tar`). Un second dry-run ne propose
aucun ajout ou changement supplémentaire ; il ne faut pas forcer le retour à
`electron-builder` 26.0.20, qui serait une régression avec changement cassant.

Les migrations futures doivent rester isolées, avec `npm ci`, toute la suite de
tests, le typecheck et les builds web, Android, iOS et Electron.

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
