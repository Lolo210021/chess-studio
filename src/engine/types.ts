import type { EngineAnalysis } from '../types'

export interface SearchOptions {
  depth?: number
  /** Budget de temps en millisecondes */
  timeMs?: number
  /** Nombre de lignes pour l’analyse multi-variantes (best-effort) */
  multipv?: number
  /** Personnalité de jeu (Studio Engine uniquement). */
  personality?: import('./studio/types').Personality
}

export interface EngineLine {
  uci: string
  san: string
  /** Score du point de vue du camp au trait (cp). */
  score: number
}

export interface EngineResult {
  bestMoveUci: string | null
  /** Score du point de vue du camp au trait, en centipawns (ou mat). */
  scoreCp: number | null
  mateIn: number | null
  depth: number
  pvUci: string[]
  pvSan: string[]
  nodes: number
  /** Meilleures lignes racine (multi-variantes best-effort). */
  rootMoves?: EngineLine[]
}

export type EngineName = 'simple' | 'stockfish' | 'none'

/**
 * Interface commune à tous les moteurs (moteur simple de repli, Stockfish…).
 * Les méthodes sont asynchrones et n’entraînent jamais de blocage de l’UI.
 */
export interface ChessEngine {
  readonly name: EngineName
  readonly label: string
  isAvailable(): boolean
  getBestMove(fen: string, options?: SearchOptions): Promise<EngineResult>
  /** Analyse une position et éventuellement plusieurs variantes. */
  analyzePosition(fen: string, options?: SearchOptions): Promise<EngineAnalysis[]>
  stop(): void
  dispose(): void
}

export const ENGINE_UNAVAILABLE: EngineAnalysis[] = []
