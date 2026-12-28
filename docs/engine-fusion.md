# Fusion Studio Engine ↔ Stockfish — préparation

> Document de préparation (v0.8.3). Aucun changement comportemental n'est
> fait dans cette étape : on fige d'abord les contrats et la feuille de route.
> Tout ce qui est décrit ici vient de la lecture réelle du code
> (`src/engine/studio/`, `src/engine/stockfishAdapter.ts`, `src/engine/types.ts`,
> `src/types/index.ts`).

## État des lieux (mesuré dans le code)

| | Studio Engine 5.1 | Stockfish (adaptateur) |
|---|---|---|
| Fichiers | `src/engine/studio/{engine,search,searchCore,evaluation,evaluator,time,transposition,types}.ts` | `src/engine/stockfishAdapter.ts` (UCI via Web Worker WASM, Stockfish.js 10) |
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
3. **Étape 3 — faite (0.9.2, Studio Engine 5)** : évaluateur remplaçable.
   `src/engine/studio/evaluator.ts` définit le contrat
   `Evaluator { evaluate(game: Chess): number }` (centipawns, point de vue
   blancs, position supposée jouable) et l'implémentation maison
   `StudioEvaluator` (poids de la personnalité + bruit rng, délègue à
   `evaluate(..., { assumePlayable: true })`). `SearchContext` porte un
   `evaluator` ; `searchCore.ts` n'importe plus `evaluation.ts` pour évaluer
   (`evalForTurn` appelle `ctx.evaluator.evaluate(game)` et borne les scores
   non finis par `finiteScore`) ; `PIECE_VALUES` est déplacé dans `types.ts`
   et ré-exporté par `evaluation.ts`. Injection : `createContext(...,
   evaluator)` ou `new Searcher(evaluator)` ; sans évaluateur, l'évaluateur
   maison de la personnalité est utilisé. Tests :
   `src/engine/studio/evaluator.test.ts` (7 tests : équivalence exacte avec
   `evaluate()`, évaluateur injecté qui pilote le choix du coup, parité
   recherche injectée ↔ recherche par défaut, `evalForTurn` perspective du
   trait, neutralisation des scores non finis `NaN`/`±Infinity`).

   Vérification avant/après (même machine, même script, profondeur fixe,
   budget 120 s non contraignant) : **10/10 cas identiques** — nœuds, score,
   coup, PV et variantes racine :

   | Cas | Prof. | Nœuds | Score cp | Coup |
   |---|---:|---:|---:|---|
   | départ (equilibre) | 3 | 4 010 | 41 | `b1c3` |
   | italienne (equilibre) | 4 | 32 758 | 15 | `d2d4` |
   | kiwipete (equilibre) | 3 | 17 198 | 288 | `e2a6` |
   | finale de pions (equilibre) | 5 | 26 963 | 99 | `b4f4` |
   | mat en 1 (equilibre) | 1 | 66 | 99 999 | `a1a8` |
   | italienne (noirs au trait, equilibre) | 4 | 31 005 | 7 | `a7a6` |
   | finale dame (equilibre) | 4 | 15 646 | 1 012 | `a1g7` |
   | italienne (agressif) | 3 | 11 327 | 48 | `c4b5` |
   | italienne (creatif) | 3 | 9 939 | 48 | `b1c3` |
   | kiwipete (positionnel) | 2 | 3 714 | 245 | `e2a6` |

   `runBenchmark` (equilibre / positionnel / creatif, budget 5 s par
   position) garde les mêmes coups et scores ; ses nœuds varient d'une passe à
   l'autre sur le **même code** (itérations avortées à l'horloge) : deux passes
   après sur l'italienne (equilibre) rendent `c4d5/88` puis `b1c3/58`, la
   seconde égale à la mesure avant ; kiwipete `e2a6/288` et finale de pions
   `b4f4/99` sont inchangés. L'empreinte déterministe ci-dessus est la
   référence de non-régression.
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
