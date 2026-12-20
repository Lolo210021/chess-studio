# Architecture — coque, routes et découpage

Notes de référence pour le rôle Architecture / Performance. Elles décrivent des
invariants du code, pas des intentions.

## Coque et frontière Suspense

- `src/main.tsx` crée le routeur (`createHashRouter`) et monte
  `<RouterProvider router={router} future={{ v7_startTransition: true }} />`
  directement sous l'`ErrorBoundary`. Il n'y a **aucune** frontière Suspense
  au-dessus du `RouterProvider`.
- `src/App.tsx` porte la coque (barre latérale, en-tête mobile, pied de page) et
  place l'unique frontière Suspense dans `<main>`, autour du `<Outlet />`.
- Conséquence : une route paresseuse qui se charge ne démonte plus `App`, donc
  ni la navigation, ni le header, ni l'état du menu. Le repli
  « Chargement de la page… » ne s'affiche qu'au tout premier rendu ; en
  navigation, `v7_startTransition` fait passer la mise à jour du routeur dans
  `React.startTransition`, qui garde l'ancienne page affichée jusqu'au commit de
  la nouvelle.
- Toute nouvelle route doit rester un `lazy(() => import(...))` déclaré dans
  `main.tsx` : ne pas remonter de `Suspense` au-dessus de `RouterProvider`, cela
  réintroduirait le démontage de la coque à chaque première visite.

## Découpage par route

Chaque page est un chunk séparé. Le barrel moteur (`src/engine/index.ts` :
profils `BOTS`, adaptateur Stockfish, client worker) forme son propre chunk,
chargé uniquement par les pages qui jouent ou analysent.

`src/pages/Home.tsx` n'importe **pas** `../engine` : il ne consommait que
`BOTS.length` et payait pour cela le barrel complet (≈ 22 kB + 15 kB de client
worker + la dépendance chess.js). Le compteur est tenu localement
(`BOT_COUNT`, vérifié à 55) avec un commentaire de mise en phase. La correction
de fond — un module de données bots partagé que `src/engine/index.ts`
ré-exporterait — appartient au périmètre moteur : ce module est le seul endroit
où supprimer la duplication sans créer de cycle.

## Build et service

- `npm run build` = `tsc -b && vite build`, sortie dans `dist/`.
- `dist/` doit être servi par un serveur statique (`npm run preview`,
  `./lancer.sh`, nginx, GitHub Pages) : le bundle est en modules ES et le routeur
  est basé sur le hash, donc `file://` ne fonctionne pas.
- `./lancer.sh` ne reconstruit que si `dist/index.html` manque ;
  `CHESS_STUDIO_REBUILD=1` force la reconstruction.
- `vite.config.ts` ne contient que le build ; `vitest.config.ts` est la source
  unique de la configuration des tests (`src/**/*.test.ts` et `*.test.tsx`,
  `jsx: react-jsx` venant de `tsconfig.json`, donc aucune dépendance en plus).

## Routeur

- `react-router-dom` est déclaré `^6.26.0` et résolu en **6.30.6** dans
  `package-lock.json`. La v6 est en maintenance ; passer à la v7 (packages
  `react-router` / `react-router-dom` séparés, futures par défaut) est une
  migration à part entière, pas une simple montée de version. Les flags
  `future={{ v7_startTransition: true }}` de `src/main.tsx` préparent déjà le
  comportement de transition.
- **Sécurité (ARCH-12, npm audit du 18/12/2026)** : `react-router@6.30.6` est
  signalé *high* (open redirect via backslash/tab, injection de constructeur
  dans `deserializeErrors()` SSR, ReDoS dans `matchPath`/`matchRoutes`) et
  `react-router-dom` *moderate* par transitivité. Les plages d'avis couvrent
  `6.0.0 – 7.18.2` : aucune version corrigée n'est proposée à ce jour. Le
  `HashRouter` local réduit l'exposition (pas de SSR, pas de redirections
  serveur) sans l'annuler ; surveiller les avis et planifier une montée v7
  vérifiée plutôt qu'un simple `npm update`.
- Le routeur est un `createHashRouter` : les URLs (`/#/jouer`) fonctionnent sur
  un hébergement statique sans réécriture serveur, y compris GitHub Pages et le
  serveur local du `.deb`.

## PWA hors ligne

- `public/sw.js` est un service worker minimal : il précache la coque
  (`index.html`, `manifest.webmanifest`, icônes, SVG) et les assets same-origin
  à la première visite, avec réseau d'abord pour les navigations et repli sur
  `index.html`. Il ne met **jamais** en cache les WASM, ONNX ni
  `stockfish*`/`ort/` : les moteurs et modèles gardent leurs caches dédiés.
- L'enregistrement se fait dans `src/main.tsx`, uniquement en build de
  production (`import.meta.env.PROD`), pour ne pas masquer le HMR de Vite.
- Les icônes `public/icons/{icon-192,icon-512,apple-touch-icon}.png` sont
  générées depuis `public/chess-studio.svg` par
  `node scripts/generate-icons.mjs` ; elles sont versionnées (pas de génération
  au build).
- `scripts/serve-dist.mjs` applique la même CSP que `public/_headers` et
  compresse à la volée les types texte (gzip) ; `sw.js` est servi en
  `Cache-Control: no-cache`.

## Dette identifiée, hors périmètre de cette passe

- **ARCH-13 — horloge** : `src/components/game/Clock.tsx` recrée un
  `setInterval(250 ms)` à chaque changement de `remainingMs`, alors que
  `Play.tsx` rafraîchit déjà `clocks` toutes les 250 ms. Le surcoût est faible
  (intervalles recréés, rendus redondants) et le `clearInterval` est présent :
  pas de fuite. Correction = supprimer l'intervalle local et dériver
  l'affichage du temps fourni par le parent, mais elle touche l'UI
  (`Clock.tsx`) et n'a pas été appliquée ici.
- **ARCH-12 — react-router** : voir la section Routeur (avis npm sans version
  corrigée dans les plages 6.x–7.18.2).
- **ARCH-03/04/06** (préchargement du modèle, workers non libérés, fuites de
  workers UCI) restent des constats moteur/UI, non modifiés par cette passe.
