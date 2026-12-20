/**
 * Façade de compatibilité : l'ancien « moteur simple » est désormais
 * Studio Engine. Le worker (simpleWorker.ts) continue d'appeler
 * findBestMove / evaluate ci-dessous.
 */
import { Chess } from 'chess.js'
import { searchBestMove } from './studio/search'
import { evaluate as evaluateStudio } from './studio/evaluation'
import type { StudioResult } from './studio/types'
import type { EngineResult, SearchOptions } from './types'

export { STUDIO_ENGINE_VERSION } from './studio/types'

export function findBestMove(fen: string, options: SearchOptions = {}, stopSignal?: { stopped: boolean }): EngineResult {
  const res: StudioResult = searchBestMove(
    fen,
    { depth: options.depth, timeMs: options.timeMs, multipv: options.multipv, personality: options.personality },
    stopSignal,
  )
  return {
    bestMoveUci: res.bestMoveUci,
    scoreCp: res.scoreCp,
    mateIn: res.mateIn,
    depth: res.depth,
    pvUci: res.pvUci,
    pvSan: res.pvSan,
    nodes: res.nodes,
    rootMoves: res.rootMoves,
  }
}

/** Évaluation statique (cp, perspective blanche). */
export function evaluate(game: Chess): number {
  return evaluateStudio(game)
}

/** Analyse : évalue chaque coup légal pour produire une estimation de position. */
export function analyzeSimple(fen: string, options: SearchOptions = {}): EngineResult {
  return findBestMove(fen, options)
}
