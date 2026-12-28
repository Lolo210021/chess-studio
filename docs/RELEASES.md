# Versions et releases d’Autonomy Chess

> **Édition expérimentale autonome :** les versions de cette branche sont des refontes créées en autonomie par Mistral Vibe, distinctes du Chess Studio classique.

## Schéma de version

Chess Studio utilise une version applicative unique au format SemVer
`MAJOR.MINOR.PATCH`, sans suffixe `B` ni nom de plateforme :

- `0.12.0` est la version alpha courante de cette branche ;
- une fonctionnalité ou une refonte incrémente le mineur (`0.12.x` → `0.12.0`) ;
- une correction incrémente le patch (`0.12.0` → `0.12.1`) ;
- le majeur reste à `0` tant que le projet n'est pas déclaré stable.

`APP_BUILD_NUMBER` dans `src/lib/version.ts` est le compteur natif commun à
Android et Apple. Il vaut `97` pour cette version et augmente à chaque build
natif. Les valeurs sont alignées dans :

- `package.json` et `package-lock.json` ;
- `android/app/build.gradle` (`versionName` et `versionCode`) ;
- `ios/App/App.xcodeproj/project.pbxproj` (`MARKETING_VERSION` et
  `CURRENT_PROJECT_VERSION`) ;
- `public/sw.js` (nom du cache) ;
- l'en-tête de `CHANGELOG` dans `src/lib/version.ts`.

Le test `src/lib/__tests__/version.test.ts` vérifie cette cohérence.

## Releases GitHub

Une release GitHub appartient au **dépôt**, pas à une branche. Une branche ne
peut donc pas posséder une collection de releases indépendante. Les releases
`0.9.x` existantes ne sont pas supprimées par la branche
`vibe/autonomie-chess-studio`.

Pour une nouvelle release, utiliser un tag unique `v<version>` (par exemple
`v0.12.0`) et regrouper les artefacts des plateformes dans cette release. Ne pas
reprendre l'ancien schéma `android-v…`, `linux-v…`, `macos-v…` ou `windows-v…`
pour les nouvelles releases.

## Construction locale

```bash
npm test
npx tsc --noEmit
npm run build
./scripts/android-build.sh
npm run release:linux
npm run release:mac
npm run release:win
npm run ios:sync
```

Le build Vite génère aussi `.vite/manifest.json` ; `scripts/inject-pwa-manifest.mjs`
injecte les chunks de routes lazy dans `dist/sw.js`, sans suivre les imports
des gros moteurs ni les binaires WASM/ONNX.

Les commandes de build ne publient rien. La compilation iOS, sa signature et
son archive necessit une installation Xcode complète. Les builds Electron et
Android locaux ne sont pas signés pour une distribution store par défaut.

## Publication explicite

Après validation des tests, des artefacts et de la version, créer la release
manuellement avec `gh release create` et le tag `v<version>`. Ne pas exécuter
cette commande depuis un hook de commit et ne pas modifier `main` depuis la
copie autonome. Les releases existantes ne sont pas effacées pendant cette
opération.
