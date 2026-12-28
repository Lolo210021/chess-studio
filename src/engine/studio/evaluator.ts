/**
 * Studio Engine — contrat d'évaluation remplaçable (étape 3 de la fusion
 * Studio Engine ↔ Stockfish, voir docs/engine-fusion.md).
 *
 * La recherche (`searchCore.ts`) ne dépend que de l'interface `Evaluator` :
 * elle n'importe plus `evaluation.ts` pour évaluer une position. Brancher une
 * évaluation externe (NNUE, signaux Stockfish…) revient à fournir une autre
 * implémentation au contexte de recherche (`createContext(..., evaluator)` ou
 * `new Searcher(evaluator)`), sans toucher à la recherche.
 */
import type { Chess } from 'chess.js'
import { evaluate } from './evaluation'
import type { EvalWeights, Personality } from './types'
import { PERSONALITY_WEIGHTS } from './types'

/** Évaluateur statique d'une position. */
export interface Evaluator {
  /**
   * Évalue une position **jouable** (mat, pat et nulles déjà écartés par la
   * recherche) et rend un score en centipawns du point de vue des **blancs**.
   * Appelé à chaque feuille de l'arbre : doit rester peu coûteux.
   */
  evaluate(game: Chess): number
}

/** Option d'évaluation interne : la position n'est pas terminale. */
const PLAYABLE_EVAL = { assumePlayable: true } as const

/**
 * Évaluateur maison : délègue à `evaluation.ts` avec les poids de la
 * personnalité et, si fourni, le bruit déterministe de la recherche
 * (`assumePlayable` : la recherche a déjà écarté les positions terminales,
 * aucune génération de coups n'est payée par feuille).
 */
export class StudioEvaluator implements Evaluator {
  constructor(
    private readonly weights: EvalWeights = PERSONALITY_WEIGHTS.equilibre,
    private readonly rng?: () => number,
  ) {}

  evaluate(game: Chess): number {
    // withMobility = true (défaut) : la mobilité pseudo-légale est calculée
    // sur le plateau (pas de game.moves()), conforme au comportement
    // historique. assumePlayable : la recherche a déjà écarté les positions
    // terminales.
    return evaluate(game, this.weights, this.rng, true, PLAYABLE_EVAL)
  }
}

/** Évaluateur maison d'une personnalité (poids dédiés + bruit du rng). */
export function studioEvaluatorFor(personality: Personality, rng?: () => number): Evaluator {
  return new StudioEvaluator(PERSONALITY_WEIGHTS[personality], rng)
}
