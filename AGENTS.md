# Chess Studio — équipe de développement

Ce fichier est la référence de l'équipe utilisée pour **chaque demande** sur ce
projet. L'agent principal coordonne ; les quatre rôles ci-dessous sont exécutés
par des sous-agents et rendent un rapport vérifiable.

## Rôles et périmètres

1. **Moteur** — `src/engine/**`, `docs/engine-design.md`
   Recherche, évaluation, quiescence, table de transposition, PV, force réelle,
   performance du calcul, contrats `EngineAnalysis`. Ne touche pas à l'UI.

2. **Interface** — `src/pages/Play.tsx`, `src/pages/Settings.tsx`,
   `src/pages/Arena.tsx`, `src/components/**`, `src/index.css`
   Jouabilité, historique, horloge, accessibilité, responsive, thèmes,
   cohérence Luxe. Ne touche pas au moteur.

3. **Qualité / bugs** — `src/native/**`, `src/lib/chessUtils.ts`,
   `src/lib/__tests__/**`, `src/data/*.test.ts`, `src/store/*.test.ts`
   Pont natif, validation FEN, tests manquants, faux positifs, données de
   puzzles. Ne modifie pas les pages ni le moteur.

4. **Architecture / performance** — `src/App.tsx`, `src/main.tsx`,
   `src/pages/Home.tsx`, `src/lib/version.ts`, `vite.config.ts`,
   `vitest.config.ts`, `package.json`, `lancer.sh`, `docs/**`
   Découpage, bundling, lazy loading, cohérence des versions, outillage,
   dette structurelle. Ne modifie pas la logique moteur.

## Règles d'exécution

- Quatre sous-agents en parallèle quand la demande couvre plusieurs domaines ;
  un seul rôle si la demande est strictement locale.
- Périmètres disjoints : un fichier n'appartient qu'à un rôle à la fois.
- Chaque rôle vérifie par `npx tsc --noEmit` et par des tests ciblés, et rend :
  fichiers modifiés, preuves, tests ajoutés, points restants.
- Pas de `git init`, de commit, de suppression d'asset volumineux ou de
  réécriture destructive sans accord explicite de l'utilisateur.
- Pas de données inventées : toute affirmation doit venir d'une lecture, d'une
  mesure ou d'un test réel.
- Interface en français, application 100 % locale.

## Coordination

L'agent principal consolide les quatre rapports, vérifie les diffs qui se
recouvrent, relance la suite complète (`npm test`, `npx tsc --noEmit`,
`npm run build`) et n'annonce comme terminé que ce qui est réellement exécuté.
