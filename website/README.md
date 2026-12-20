# Site de présentation Chess Studio

Site marketing distinct de l'application. Projet Vite + React + TypeScript qui réutilise les
dépendances racine (`node_modules` à la racine du dépôt) et les données réelles de l'application
(`src/lib/skins.ts`, `src/lib/accents.ts`, `src/components/board/pieces.tsx`).

## Commandes (depuis la racine du dépôt)

```bash
npm run site:dev       # lance le jeu (http://localhost:5173) ET le site (http://localhost:5180)
npm run site:build     # build dans website/dist/
npm run site:preview   # sert website/dist, http://localhost:4180
npx tsc -p website/tsconfig.json --noEmit                                     # vérification de types
npx vitest run --root website --environment node --config /dev/null           # logique du plateau et puzzles
```

Sur Mac : double-cliquer sur `Lancer le site.command` à la racine fait la même chose et ouvre le site.

## Lien vers l'application

Le bouton « Lancer l'application » et le pied de page pointent vers `APP_URL`
(`website/src/config.ts`). Par défaut : `http://localhost:4173/`, l'adresse de `npm run preview`
(voir README racine). Pour un déploiement, définir l'adresse publique au build :

```bash
VITE_APP_URL=https://votre-domaine.example/ node node_modules/vite/bin/vite.js build --config website/vite.config.ts
```

## Contenu et exactitude

- Chaque fonction présentée existe dans l'application (vérifiée dans le code ou à l'écran).
- Les captures de `public/shots/` sont des captures réelles de l'application (version 0.8.1).
- La fonction de chat de l'application n'est pas présentée sur le site ; les captures ne la montrent pas.
- Le « résumé de fin de partie » est présenté comme fonction expérimentale, désactivée par défaut.
- Les chiffres (55 bots, 10 personnalités, 11 skins, 12 accents, 3 300+ problèmes) viennent de la base
  de code. Si ces données changent, mettre à jour `website/src/sections/*.tsx` et `components/Hero.tsx`.

## Structure

- `src/App.tsx` : assemblage des sections.
- `src/components/ChessBoard.tsx` : plateau interactif (coups légaux, glisser-déposer, clavier).
- `src/lib/chessState.ts` : règles et état du plateau (chess.js), tests dans `chessState.test.ts`.
- `src/hooks/motion.tsx` : apparitions au défilement, halo du pointeur, parallaxe, inclinaison.
- `src/sections/` : Plateau, Analyse, Adversaires, En ligne, Personnalisation, Application, clôture.
- `src/styles.css` : design system (noir profond, laiton, verre) et `prefers-reduced-motion`.
