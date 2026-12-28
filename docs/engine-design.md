# Studio Engine — document de conception

Version de ce document : 1.4 (correctifs d'audit 5.1.0 — clé TT halfmove et prolongement de PV, évaluateur remplaçable).
Statut : **référence de conception** — toute évolution majeure du moteur doit
être validée contre les objectifs et critères ci-dessous, et ce document doit
être mis à jour en même temps que le code.

## 1. Contraintes fondatrices

- **Règles** : aucune règle d'échecs dupliquée. La légalité, le mat, la nulle,
  les promotions viennent de `chess.js` (API `moves()/move()/undo()/isCheck…`).
  Le moteur ne produit que des coups légaux — testé par non-régression.
- **Environnement** : navigateur, un seul thread JS (chess.js n'est pas
  bitboard) → l'objectif n'est pas la vitesse brute de Stockfish mais la
  **qualité de coup par nœud** et la **réactivité** (pas de gel de l'UI,
  limite de temps logicielle honorée, annulation propre).
- **Personnalités** : 10 personnalités = poids d'évaluation (`EvalWeights`)
  + réglages de recherche (`SearchTuning`) réellement distincts, testés.

## 2. Architecture (décisions 4.1)

| Module | Rôle | Décision |
|---|---|---|
| `transposition.ts` | table de transposition | classe dédiée, **capacité plafonnée** avec vieillissement, entrées `depth/flag/score/best`, scores de mat **ajustés par ply** |
| `search.ts` | racine | approfondissement itératif, limite souple, **PV réelle** (meilleur enfant + prolongement TT, rejouée pour la légalité), rendu du **dernier niveau terminé** uniquement, aucun score fabriqué |
| `searchCore.ts` | recherche interne | negamax alpha-bêta, **PVS** (fenêtre nulle + re-recherche), null-move avec prise en passant effacée, LMR, **LMP**, futilité à profondeur 1, extension d'échec, quiescence avec **parades d'échec**, delta-pruning, **bornes fail-soft finies** ; évaluation statique déléguée à `Evaluator` via `evalForTurn` |
| `time.ts` | gestion du temps | limite **souple** (estimation ×3 de l'itération précédente) et limite **dure** (abort dans negamax ET quiescence) ; `stop()` vérifié partout |
| `evaluation.ts` | évaluation | **taperée** (PST milieu/finale interpolées), matériel, mobilité **pseudo-légale** sans génération de coups, pions (doublés/isolés/liés/passés), tours (colonnes, 7e), paire de fous, sécurité du roi, mop-up |
| `evaluator.ts` | contrat d'évaluation | interface `Evaluator { evaluate(game): number }` (cp, perspective blanches, position jouable) + implémentation maison `StudioEvaluator` (poids de personnalité + bruit rng) ; seule dépendance de la recherche à l'évaluation |

### Évaluateur remplaçable (étape 3 de la fusion)

- **Contrat** : `Evaluator.evaluate(game: Chess): number` rend un score en
  centipawns du point de vue des **blancs**. La position est supposée
  **jouable** : la recherche a déjà écarté mat, pat et nulles ; l'évaluateur
  ne génère pas de coups. Appelé à chaque feuille, il doit rester peu coûteux.
- **Évaluateur maison** : `StudioEvaluator(weights, rng)` délègue à
  `evaluate(game, weights, rng, false, { assumePlayable: true })` — exactement
  ce que faisait `searchCore.ts` avant l'extraction (poids de la personnalité,
  bruit déterministe `creatif`/`romantique` inclus).
- **Injection** : `SearchContext.evaluator` est renseigné par
  `createContext(personality, tt, time, rng, evaluator)` ou
  `new Searcher(evaluator)` ; sans évaluateur injecté,
  `studioEvaluatorFor(personality, rng)` est utilisé. La recherche
  (`searchCore.ts`, `search.ts`) n'importe plus `evaluation.ts`.
- **Constantes matérielles** : `PIECE_VALUES` vit dans `types.ts` (ré-exporté
  par `evaluation.ts`), partagé par l'ordonnancement, le delta-pruning et
  l'évaluation.
- **Garde-fou** : `evalForTurn` borne les scores non finis
  (`finiteScore(..., 0)`) avant de changer de signe — un évaluateur externe
  défaillant ne peut pas injecter `NaN`/`Infinity` dans l'arbre ni dans la TT.
- **Non-régression mesurée** : empreinte déterministe de 10 cas
  position × personnalité à profondeur fixe (nœuds, score, coup, PV, variantes
  racine) identique avant/après ; validé par `evaluator.test.ts` (équivalence
  `StudioEvaluator` ↔ `evaluate()`, injection d'un évaluateur arbitraire,
  neutralisation des scores non finis).

### Évaluation 4.1

- Tables PST écrites du point de vue des blancs (a1 = index 0), miroir vertical
  pour les noirs.
- Phase = matériel non-pion / 6000 ; les PST de roi milieu/finale sont
  interpolées. Les pièces gardent leur PST de milieu de jeu.
- Structure de pions : doublés, isolés, liés, passés avec bonus par rangée
  (`0, 5, 10, 20, 35, 60, 100`).
- Tours : +18 colonne ouverte, +8 semi-ouverte, +18 sur la 7e rangée adverse.
- Paire de fous : +30.
- Roi : PST taperée, bouclier de pions, colonnes ouvertes hostiles.
- Mobilité : **pseudo-légale**, calculée sur le plateau pour les deux camps ;
  pas de `game.moves()` dans chaque feuille.
- Mop-up : matériel ≥ 5 pions et adversaire réduit à ≤ 1 pion ; pousse le roi
  faible au bord (`70` par rangée d'éloignement) et rapproche le roi fort
  (`25` par pas de Manhattan). Corrige les nulles par répétition en K+Q vs K.
- Bruit `creatif` / `romantique` conservé, injecté uniquement quand fourni.

### Recherche 4.1

- **PVS** : premier coup en fenêtre pleine, suivants en fenêtre nulle, puis
  re-recherche si le score dépasse alpha ; LMR appliquée avant la re-recherche.
- **LMP** : à profondeur ≤ 2, les coups calmes au-delà du 14e ne sont pas
  recherchés ; les captures, promotions et échecs restent toujours examinés.
- **Futilité** : profondeur 1 uniquement, marge 120 cp, hors échec.
- **Historique** indexé par `couleur:lan` pour éviter les collisions entre
  camps ; tueurs par ply conservés.
- **Null-move** : FEN reconstruite avec le trait inversé, case e.p. effacée et
  compteurs remis à zéro ; matériel non-pion suffisant requis.
- **Terminaison** : détection du mat/pat après génération des coups, sans
  appeler `isCheckmate()` qui régénérait tous les coups à chaque nœud.
- **Quiescence** : parades complètes en échec (budget borné), captures et
  promotions hors échec, delta-pruning, stand-pat fail-soft.
- **Finitude des scores** : aucun score infini ne sort d'un nœud ni n'entre dans
  la TT (`finiteScore`, garde dans `TranspositionTable.store`). Si LMP et
  futilité écartent tous les coups, le nœud rend une borne fail-soft finie
  (`alpha` s'il est fini, sinon l'évaluation statique) au lieu de `-Infinity`.
- **PV** : la ligne publiée est celle réellement remontée par le meilleur enfant
  à la racine, prolongée par la chaîne des meilleurs coups de la TT quand la
  recherche s'arrête sur une coupure, puis **rejouée** sur l'échiquier : seuls
  des demi-coups légaux sortent, une ligne tronquée remplace une ligne inventée.
  `pvUci[0] === bestMoveUci`, `pvUci.length === pvSan.length`, ≤ 8 demi-coups.
- **Distance de mat** : `mateInFromScore()` convertit le score racine
  (`MATE_SCORE - ply`) en coups, refuse toute valeur non finie ; `EngineAnalysis`
  est en perspective blanche, `EngineResult` en perspective du camp au trait.

## 3. Qualité de jeu — critères mesurables

- **Tactique** : mat de dernière rangée, mat en 1, prise de dame gratuite,
  conversion K+Q vs K, fourchette et parades d'échec.
- **Bench reproductible** : `runBenchmark()` dans `engine.ts` (italienne,
  kiwipete, finale de pions) ; `npx tsx` peut l'exécuter hors UI.
- **Légalité** : zéro coup illégal dans tous les tests (invariant absolu).
- **Déterminisme** : même FEN + même profondeur + même budget → même coup,
  hors bruit explicitement demandé.

### Mesures 4.1 sur cette machine

| Position | Profondeur | Nœuds | Temps | Nœuds/s | Meilleur coup |
|---|---:|---:|---:|---:|---|
| Italienne | 4 | 22 803 | 5 000 ms | 4 561 | `b1c3` |
| Kiwipete | 3 | 13 164 | 5 001 ms | 2 632 | `e2a6` |
| Finale de pions | 5 | 17 603 | 5 001 ms | 3 520 | `b4f4` |

Les profondeurs de ce tableau sont les **cibles** historiques de `runBenchmark`.
Depuis les correctifs d'audit, le benchmark publie `depth` = profondeur
réellement atteinte et conserve la cible dans `targetDepth` ; sous charge, les
mesures observées étaient 3 / 2 / 4. Ne pas comparer `depth` à l'ancien tableau
sans lire `targetDepth`.

Ces chiffres sont des mesures réelles, pas des estimations. Ils dépendent de
la machine et du budget ; ils servent de référence de non-régression.

### Correctifs d'audit sur la base 4.1.0

Cinq défauts reproduits puis corrigés, chacun couvert par un test de
non-régression dans `src/engine` (`studio/limits.test.ts`,
`__tests__/uciMate.test.ts`) :

1. **Score non fini** (`searchCore.ts`, negamax) : `best = -Infinity` pouvait
   être retourné et stocké quand LMP + futilité écartaient tous les coups
   (reproduit sur `8/8/8/8/8/1p6/8/K6k w` : nœud à `-Infinity`, entrée TT à
   `-Infinity`, relue ensuite comme un score exact). Corrigé : borne fail-soft
   finie par nœud, garde `Number.isFinite` avant `TT.store` et dans `TT.store`.
2. **PV mensongère** (`search.ts`) : les 4 premiers coups racine étaient publiés
   comme PV (`pvUci` = 4 coups, `pvSan` = 1 seul légal). Corrigé : PV du meilleur
   enfant (+ TT), rejouée et tronquée à la première illégalité.
3. **Stand-pat en échec** (`quiesce3`) : à `depth <= 0`, s'il ne restait que des
   blocages calmes, le stand-pat était rendu (reproduit : 229 cp pour une
   position en échec qui perd une tour, donc un fail-high). Corrigé : borne fail-soft
   finie (`alpha`) quand aucune parade n'est cherchable, budget d'échecs épuisé
   compris.
4. **`mateIn` non normalisé** (`externalEngines.ts`) : `UciEngine` publiait le
   `mateIn` du protocole UCI (perspective du camp au trait) dans
   `EngineAnalysis` (perspective blanche) — un mat noir s'affichait comme un mat
   blanc. Corrigé par `mateInToWhite`, comme Stockfish et le moteur simple.
5. **Score fabriqué** (`search.ts`) : sans itération terminée, la racine
   publiait `cp = 0`, `depth = 0` et 4 coups racine en PV. Corrigé : coup légal,
   `depth = 0`, **évaluation statique réelle**, PV d'un coup. Au passage, les
   coups non encore recherchés ne sont plus classés avec un score `0` de façade
   (`Map` de scores mesurés uniquement).

### Correctifs d'audit 5.1.0

Non-régression complète : `src/engine/studio/audit-5.1.test.ts` (21 tests).
Points structurants :

- **Clé TT avec halfmove clock** (`searchCore.ts`) : la clé de la table de
  transposition inclut désormais les 5 premiers champs du FEN (position, trait,
  roque, prise en passant, **halfmove clock**). Deux positions identiques en
  plateau mais à des compteurs de nulle différents (règle des 50 coups) ne
  partagent plus la même entrée. **Invariant associé** : tout lecteur de la TT
  doit utiliser la MÊME clé à 5 champs — le prolongement TT de la PV
  (`buildPv`, `search.ts`) sondé à 4 champs ne trouvait plus aucune entrée et
  tronquait la PV au coup racine (mat en 2 publié sans sa PV complète). Corrigé
  et couvert par `limits.test.ts` (PV de mat rejouée jusqu'au mat).
- **Itération racine interrompue** : une itération avortée ne publie plus de
  classement partiel — seul le dernier niveau **terminé** est rendu.
- **Quiescence** : mat détecté même sans budget d'échecs restant (aucune
  parade = mat, pas une borne), pat rendu 0 avant évaluation, nulle 0 avant
  évaluation (l'évaluateur n'est jamais appelé sur une position terminale).
- **Deadline dure** : `hardExceeded()` interrompt negamax ET quiescence, et
  **aucune écriture TT après la deadline** ou un abort.
- **multipv** respecté dans `rootMoves` (défaut 5, plafond 8).
- **CX (bots humains)** : `isOpening` estimé depuis le champ fullmove du FEN
  (l'historique est vide après chargement d'un FEN) et la personnalité du bot
  est transmise au moteur.
- **Bots** : `chooseBotMove` ne retourne jamais un coup illégal (repli légal
  après exception moteur) ; styles distincts `opening`/`endgame`/`counter`
  (libra, finale, contre).
- **Worker/timers** : recherche asynchrone coopérative dans le worker
  (stop/dispose effectifs), timers UCI de secours trackés et annulés, benchmarks
  non bloquants (`searchBestMoveAsync`).

### Points restants connus

- **Mat en 3 non testé de bout en bout** : sur chess.js, une finale de tours
  atteint tout juste la profondeur 4 en ≈ 9 s (mesuré : 17 731 nœuds / 9,2 s à
  profondeur 4) et la profondeur 5 n'est pas atteinte dans un budget de 20 s.
  La distance est donc couverte par `mateInFromScore` (1, 2, 3, signes, refus
  des valeurs non finies) et par deux recherches réelles (mat en 1 et mat en 2,
  PV vérifiée jusqu'au mat).
- **Blocages calmes sous l'horizon** : quand la quiescence ne peut chercher que
  roi + captures, une parade calme (blocage) reste invisible ; la borne rendue
  est volontairement pessimiste (`alpha`) et peut surestimer un échec à
  l'horizon. Supprimer cette restriction ferait exploser le nombre de nœuds
  (parades × captures × échecs en chaîne) — assumé, documenté.
- **`UciEngine.pvSan`** : l'adaptateur générique renvoie encore les UCI en
  `pvSan` quand le moteur externe n'en fournit pas (`res.pvSan.length ? … :
  res.pvUci`). Conversion SAN locale possible, hors périmètre de cet audit.
- **Prolongement TT de la PV** : purement descriptif ; il ne participe jamais au
  choix du coup et peut mêler des entrées de profondeurs différentes.

## 4. Politique de versions du moteur

- **Majeure** (1.0 → 2.0 → 3.0 → 4.0 → 5.0) : refonte (architecture/recherche/
  évaluation repensés), exige un benchmark avant/après et la mise à jour de
  ce document.
- **Mineure** (4.0 → 4.1, 5.0 → 5.1…) : amélioration additive, tests verts,
  pas de changement d'architecture.
- Chaque livraison moteur = un backup zip du dépôt avant modification.

## 5. Hors périmètre

- Multi-threading, bitboards, tablebases, NNUE : impossible/inutile dans le
  navigateur avec chess.js — documenté comme choix, pas comme dette.
- Stockfish distant : hors périmètre du moteur maison (support via adaptateur
  UCI externe, inchangé).
