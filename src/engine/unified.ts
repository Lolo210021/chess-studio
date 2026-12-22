/**
 * Contrat unifié Studio Engine ↔ Stockfish — Studio Engine 5.
 *
 * Étape 2 de docs/engine-fusion.md : les deux moteurs répondent au même
 * contrat d'analyse, quelle que soit leur mécanique interne.
 *
 * Conventions imposées par ce contrat (les deux frictions historiques) :
 *  1. **Score du point de vue des BLANCS** partout (`scoreCpWhite`,
 *     `mateInWhite` — positif = avantage blanc / blancs matent). Les moteurs
 *     internes gardent leur convention propre (camp au trait pour Studio,
 *     camp au trait UCI pour Stockfish) : la conversion se fait à la
 *     frontière, une seule fois, ici.
 *  2. **Multi-variantes** : `rootMoves` est optionnel — un moteur qui ne sait
 *     pas faire de multipv renvoie la ligne principale seule (repli mono-PV
 *     documenté), un moteur qui sait (Studio natif, Stockfish via
 *     `setoption name MultiPV`) renvoie ses lignes racine triées.
 *
 * Les PV sont toujours livrées en SAN (lisible) ET en UCI (fiable).
 */
import { Chess } from 'chess.js'
import type { ChessEngine } from './types'
import type { EngineAnalysis } from '../types'
import { perspectiveToWhite, mateInToWhite } from './workerClient'
import { mateInFromScore } from './studio/search'
import type { StudioEngine } from './studio/engine'
import type { StockfishEngine } from './stockfishAdapter'

export interface UnifiedLine {
  uci: string
  san: string
  /** Score du point de vue des blancs (centipawns). */
  scoreCpWhite: number | null
  /** Mat du point de vue des blancs (positif = blancs matent). */
  mateInWhite: number | null
}

export interface UnifiedAnalysis {
  fen: string
  depth: number
  bestMoveUci: string | null
  scoreCpWhite: number | null
  mateInWhite: number | null
  pvUci: string[]
  pvSan: string[]
  /** Variantes racine (multipv), ligne principale en tête. Optionnel : repli mono-PV. */
  rootMoves?: UnifiedLine[]
  engineName: string
}

export interface UnifiedOptions {
  depth?: number
  timeMs?: number
  multipv?: number
}

export interface UnifiedEngine {
  readonly name: string
  readonly label: string
  analyze(fen: string, options?: UnifiedOptions): Promise<UnifiedAnalysis>
}

/**
 * Score d'une variante racine (convention « camp au trait à la racine »,
 * telle que publiée par les deux moteurs) → perspective blanche.
 * Convention identique à `StudioEngine.analyzePosition` : on ne change le
 * signe que si les noirs sont au trait à la racine.
 */
function rootScoreToWhite(score: number, fen: string): number {
  return fen.split(' ')[1] !== 'b' ? score : -score
}

/** PV UCI → SAN (rejouée coup par coup avec chess.js, repli UCI brut). */
function pvSanFromUci(fen: string, pvUci: string[]): string[] {
  const san: string[] = []
  try {
    const g = new Chess(fen)
    for (const uci of pvUci.slice(0, 8)) {
      const mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      if (!mv) break
      san.push(mv.san)
    }
  } catch {
    /* PV illisible : on garde les UCI */
  }
  return san.length ? san : pvUci
}

/** Adaptateur fin Studio Engine → contrat unifié. */
export function unifiedFromStudio(engine: StudioEngine): UnifiedEngine {
  return {
    name: 'studio',
    label: engine.label,
    async analyze(fen, options = {}) {
      const res = await engine.getBestMove(fen, {
        depth: options.depth ?? 12,
        timeMs: options.timeMs,
        multipv: options.multipv,
      })
      if (!res.bestMoveUci) {
        return { fen, depth: 0, bestMoveUci: null, scoreCpWhite: null, mateInWhite: null, pvUci: [], pvSan: [], engineName: engine.label }
      }
      const rootMoves: UnifiedLine[] = (res.rootMoves ?? []).map((line) => {
        const mate = mateInFromScore(line.score)
        return {
          uci: line.uci,
          san: line.san,
          scoreCpWhite: mate != null ? null : rootScoreToWhite(line.score, fen),
          mateInWhite: mate == null ? null : mateInToWhite(mate, fen),
        }
      })
      return {
        fen,
        depth: res.depth,
        bestMoveUci: res.bestMoveUci,
        scoreCpWhite: perspectiveToWhite(res.scoreCp, fen),
        mateInWhite: mateInToWhite(res.mateIn, fen),
        pvUci: res.pvUci,
        pvSan: res.pvSan,
        rootMoves: rootMoves.length > 1 ? rootMoves : undefined,
        engineName: engine.label,
      }
    },
  }
}

/** Adaptateur fin Stockfish → contrat unifié. */
export function unifiedFromStockfish(engine: StockfishEngine): UnifiedEngine {
  return {
    name: 'stockfish',
    label: engine.label,
    async analyze(fen, options = {}) {
      const res = await engine.getBestMove(fen, {
        depth: options.depth,
        timeMs: options.timeMs,
        multipv: options.multipv,
      })
      if (!res.bestMoveUci) {
        return { fen, depth: 0, bestMoveUci: null, scoreCpWhite: null, mateInWhite: null, pvUci: [], pvSan: [], engineName: engine.label }
      }
      const rootMoves: UnifiedLine[] = (res.rootMoves ?? []).map((line) => {
        // line.score : convention « camp au trait » (les scores UCI sont du
        // point de vue du camp au trait) — même conversion que Studio.
        const mate = mateInFromScore(line.score)
        return {
          uci: line.uci,
          san: line.san,
          scoreCpWhite: mate != null ? null : rootScoreToWhite(line.score, fen),
          mateInWhite: mate == null ? null : mateInToWhite(mate, fen),
        }
      })
      return {
        fen,
        depth: res.depth,
        bestMoveUci: res.bestMoveUci,
        scoreCpWhite: perspectiveToWhite(res.scoreCp, fen),
        mateInWhite: mateInToWhite(res.mateIn, fen),
        pvUci: res.pvUci,
        pvSan: pvSanFromUci(fen, res.pvUci),
        rootMoves: rootMoves.length > 1 ? rootMoves : undefined,
        engineName: engine.label,
      }
    },
  }
}

/** Vue unifiée de n'importe quel moteur du contrat `ChessEngine`. */
export function unifiedFromEngine(engine: ChessEngine): UnifiedEngine {
  if (engine.name === 'stockfish') return unifiedFromStockfish(engine as StockfishEngine)
  return unifiedFromStudio(engine as StudioEngine)
}

/**
 * Conversion retour vers le contrat d'affichage de l'app (`EngineAnalysis`,
 * score blancs) : la ligne principale d'abord, puis jusqu'à 3 variantes.
 */
export function unifiedToAnalysisList(a: UnifiedAnalysis): EngineAnalysis[] {
  const main: EngineAnalysis = {
    fen: a.fen,
    scoreCp: a.scoreCpWhite,
    mateIn: a.mateInWhite,
    depth: a.depth,
    bestMoveUci: a.bestMoveUci,
    pvSan: a.pvSan,
    engineName: a.engineName,
  }
  const lines = [main]
  for (const line of (a.rootMoves ?? []).slice(1, 4)) {
    lines.push({
      fen: a.fen,
      scoreCp: line.scoreCpWhite,
      mateIn: line.mateInWhite,
      depth: a.depth,
      bestMoveUci: line.uci,
      pvSan: [line.san],
      engineName: a.engineName,
    })
  }
  return lines
}
