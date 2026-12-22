# Fusion Studio Engine ↔ Stockfish — préparation

> Document de préparation (v0.8.3). Aucun changement comportemental n'est
> fait dans cette étape : on fige d'abord les contrats et la feuille de route.
> Tout ce qui est décrit ici vient de la lecture réelle du code
> (`src/engine/studio/`, `src/engine/stockfishAdapter.ts`, `src/engine/types.ts`,
> `src/types/index.ts`).

## État des lieux (mesuré dans le code)

| | Studio Engine 4.1 | Stockfish (adaptateur) |
|---|---|---|
| Fichiers | `src/engine/studio/{engine,search,searchCore,evaluation,time,transposition,types}.ts` | `src/engine/stockfishAdapter.ts` (UCI via Web Worker WASM, Stockfish.js 10) |
| Contrat de sortie | `StudioResult` (`studio/types.ts`) | `EngineAnalysis` (`src/types/index.ts`) via `ChessEngine.analyzePosition()` |
| Options | `StudioSearchOptions { depth, timeMs, multipv, personality }` | `SearchOptions` (UCI go) |
| Point de vue du score | **camp au trait** (`scoreCp` documenté dans `StudioResult`) | **blancs** (`perspectiveToWhite` dans l'adaptateur) |
| Multipv | oui (`rootMoves: StudioLine[]`) | non (un seul PV, `pvUci` tronqué à 12) |
| SAN du PV | produit nativement | re-joué coup par coup avec chess.js (repli sur UCI si illisible) |
| Particularités | personnalités (`PERSONALITY_WEIGHTS`, `PERSONALITY_SEARCH`), benchmark réel | worker séquentiel : une requête à la fois, réponses `info`/`bestmove` parsées à la main |

Deux différences structurantes à résoudre avant toute fusion :

1. **Convention de score** : `StudioResult.scoreCp` est du point de vue du
   camp au trait, `EngineAnalysis.scoreCp` du point de vue des blancs.
   Toute couche commune devra imposer UNE convention (proposition : blancs,
   comme `EngineAnalysis`, et conversion explicite à la frontière).
2. **Multipv** : CX (`humanBots.ts`) et Maestro dépendent de
   `StudioResult.rootMoves` ; Stockfish.js 10 le gère côté UCI mais
   l'adaptateur ne l'expose pas. Le contrat commun doit le prévoir
   (`rootMoves` optionnel), avec repli mono-PV.

## Feuille de route (petits bouts, chacun vérifiable)

1. **Étape 1 — faite (ce document)** : figer l'état des lieux et les deux
   points de friction. Aucun code touché.
2. **Étape 2 — faite (0.9.2, Studio Engine 5)** : `src/engine/unified.ts` avec
   `UnifiedEngine { analyze(fen, opts): UnifiedAnalysis ; name }`,
   `UnifiedAnalysis` reprend le score **blancs** + `rootMoves?` optionnel +
   PV en SAN et UCI. Adaptateurs fins `unifiedFromStudio` /
   `unifiedFromStockfish` / `unifiedFromEngine`, et conversion retour
   `unifiedToAnalysisList` vers le contrat d'affichage de l'app. La friction
   multipv est résolue côté Stockfish : `setoption name MultiPV` posé avant
   chaque recherche (jusqu'à 4 lignes), parseur UCI extrait dans un
   collecteur pur (`UciInfoCollector`) testé sans worker.
   `analyzeWithFallback` (`src/engine/index.ts`) passe par le contrat unifié
   avec `multipv: 3` : l'onglet Analyse affiche désormais de vraies
   multi-lignes Stockfish. Tests : `src/engine/__tests__/unified.test.ts`
   (mat en 1 blanc → +1, mat en 1 noir → -1, promotion, position calme,
   roundtrip des scores de mat, multi-PV UCI synthétique). **Reste** : les
   pages ne consomment pas encore toutes le contrat (Play/Arène gardent
   `ChessEngine`), l'orchestration finale est aux étapes 4-5.
3. **Étape 3 — évaluateur remplaçable** : extraire derrière une interface
   `Evaluator { evaluate(game): number }` ce que `searchCore.ts` appelle dans
   `evaluation.ts`, pour pouvoir brancher plus tard une évaluation externe
   (type NNUE) sans toucher la recherche. Vérification : benchmarks
   `StudioBenchmark` inchangés avant/après (aucune régression mesurée).
4. **Étape 4 — greffe progressive** : remplacer des morceaux choisis de
   l'évaluation Studio par des signaux Stockfish (via son analyse hors-ligne),
   en mesurant à chaque pas ( Elo local contre les bots, suites
   `studio.test.ts` / `limits.test.ts`).
5. **Étape 5 — fusion** : Studio Engine devient une couche d'orchestration
   (personnalités, CX, Maestro) au-dessus d'un noyau unique.

## Règles pendant la préparation

- Chaque étape garde `npx tsc --noEmit`, `npm test` et `npm run build` verts.
- Aucune donnée inventée : les gains se mesurent (nodes/s, profondeur atteinte,
  Elo local), jamais affirmés.
- Les contrats publics (`EngineAnalysis`, `StudioResult`) ne cassent pas tant
  que Play/Arena/Analyse/Maestro les consomment.
