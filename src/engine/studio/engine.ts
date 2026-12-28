/**
 * Studio Engine — façade publique.
 * Implémente l'interface ChessEngine partagée avec Stockfish.
 * Aucune règle dupliquée : la légalité vient de chess.js.
 */
import { Chess } from 'chess.js'
import type { EngineAnalysis } from '../../types'
import type { ChessEngine, EngineName, EngineResult, SearchOptions } from '../types'
import { evaluate } from './evaluation'
import { mateInFromScore, searchBestMoveAsync } from './search'
import { perspectiveToWhite, mateInToWhite } from '../workerClient'
import { STUDIO_ENGINE_VERSION } from './types'
import type { StudioBenchmark, StudioSearchOptions } from './types'

export { STUDIO_ENGINE_VERSION } from './types'

export class StudioEngine implements ChessEngine {
  readonly name: EngineName = 'simple'
  readonly label = `Studio Engine v${STUDIO_ENGINE_VERSION}`
  /** Signaux d'arrêt des recherches en cours (le moteur n'est plus synchrone). */
  private readonly activeStops = new Set<{ stopped: boolean }>()

  isAvailable(): boolean {
    return true
  }

  async getBestMove(fen: string, options: SearchOptions = {}): Promise<EngineResult> {
    // searchBestMoveAsync rend la main entre les itérations/coups racine :
    // l'interface ne gèle plus pendant une analyse ou le benchmark.
    const stopSignal = { stopped: false }
    this.activeStops.add(stopSignal)
    try {
      const res = await searchBestMoveAsync(fen, {
        depth: options.depth ?? 3,
        timeMs: options.timeMs,
        multipv: options.multipv,
        personality: options.personality,
      }, stopSignal)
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
    } finally {
      this.activeStops.delete(stopSignal)
    }
  }

  async analyzePosition(fen: string, options: SearchOptions = {}): Promise<EngineAnalysis[]> {
    const res = await this.getBestMove(fen, { depth: options.depth ?? 3, timeMs: options.timeMs ?? 1500, multipv: options.multipv, personality: options.personality })
    if (!res.bestMoveUci) return []
    const main: EngineAnalysis = {
      fen,
      scoreCp: perspectiveToWhite(res.scoreCp, fen),
      mateIn: mateInToWhite(res.mateIn, fen),
      depth: res.depth,
      bestMoveUci: res.bestMoveUci,
      pvSan: res.pvSan,
      engineName: this.label,
    }
    const lines = [main]
    const turnWhite = fen.split(' ')[1] !== 'b'
    for (const line of (res.rootMoves ?? []).slice(1, 4)) {
      // Un score de mat dans une variante doit rester un mat (`#N`), pas
      // 999.0 cp : la distance est calculée depuis le score brut du coup
      // racine (perspective du camp au trait) puis convertie en perspective
      // blanche comme la ligne principale.
      const mate = mateInFromScore(line.score)
      lines.push({
        fen,
        // line.score est la valeur de la position APRÈS le coup racine, du point
        // de vue du camp au trait à la racine. Convention d'affichage : positif
        // = avantage blanc → on ne change le signe que si les noirs au trait.
        scoreCp: turnWhite ? line.score : -line.score,
        mateIn: mate == null ? null : mateInToWhite(mate, fen),
        depth: res.depth,
        bestMoveUci: line.uci,
        pvSan: [line.san],
        engineName: this.label,
      })
    }
    return lines
  }

  stop(): void {
    for (const signal of this.activeStops) signal.stopped = true
  }

  dispose(): void {
    /* pas de ressources persistantes */
  }

  /** Évaluation statique exposée pour l'interface. */
  evaluate(fen: string): number {
    return evaluate(new Chess(fen), undefined, undefined, true)
  }
}

/** Benchmark mesuré : positions de référence, recherche réelle, timing réel. */
export const BENCHMARK_FENS: { fen: string; label: string; depth: number }[] = [
  { fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1', label: 'Début d\'ouverture (italienne)', depth: 4 },
  { fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', label: 'Position complexe (kiwipete)', depth: 3 },
  { fen: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', label: 'Finale de pions (position 3)', depth: 5 },
]

export async function runBenchmark(engine: StudioEngine, personality?: StudioSearchOptions['personality']): Promise<StudioBenchmark[]> {
  const out: StudioBenchmark[] = []
  for (const { fen, label, depth } of BENCHMARK_FENS) {
    const t0 = performance.now()
    const res = await engine.getBestMove(fen, { depth, timeMs: 5000, personality })
    const timeMs = Math.max(1, Math.round(performance.now() - t0))
    out.push({
      fen,
      label,
      // Mesure réelle : on publie la profondeur ATTEINTE, la cible reste
      // lisible dans targetDepth.
      depth: res.depth,
      targetDepth: depth,
      nodes: res.nodes,
      timeMs,
      nodesPerSec: Math.round((res.nodes / timeMs) * 1000),
      bestMoveUci: res.bestMoveUci ?? '',
      scoreCp: res.scoreCp ?? 0,
    })
  }
  return out
}

/** Comparaison mesurée des personnalités sur une même position.
 *  Utilise searchBestMoveAsync (coopératif) : ne bloque jamais le fil
 *  principal, même pendant la mesure. */
export async function runPersonalityComparison(fen: string, depth: number): Promise<
  { personality: string; nodes: number; timeMs: number; nodesPerSec: number; bestMoveUci: string; scoreCp: number }[]
> {
  const { PERSONALITY_LABELS } = await import('./types')
  const out = []
  for (const p of Object.keys(PERSONALITY_LABELS)) {
    const t0 = performance.now()
    const res = await searchBestMoveAsync(fen, { depth, timeMs: 2000, personality: p as StudioSearchOptions['personality'] })
    const timeMs = Math.max(1, Math.round(performance.now() - t0))
    out.push({
      personality: PERSONALITY_LABELS[p as keyof typeof PERSONALITY_LABELS],
      nodes: res.nodes,
      timeMs,
      nodesPerSec: Math.round((res.nodes / timeMs) * 1000),
      bestMoveUci: res.bestMoveUci ?? '',
      scoreCp: res.scoreCp ?? 0,
    })
  }
  return out
}

/** Montée en profondeur : mesure nodes/s pour chaque profondeur 1..max.
 *  Utilise searchBestMoveAsync (coopératif) : ne bloque jamais le fil
 *  principal, même pendant la mesure. */
export async function runDepthScaling(fen: string, maxDepth: number): Promise<
  { depth: number; nodes: number; timeMs: number; nodesPerSec: number; bestMoveUci: string }[]
> {
  const out = []
  for (let d = 1; d <= maxDepth; d++) {
    const t0 = performance.now()
    const res = await searchBestMoveAsync(fen, { depth: d, timeMs: 4000 })
    const timeMs = Math.max(1, Math.round(performance.now() - t0))
    out.push({
      depth: d,
      nodes: res.nodes,
      timeMs,
      nodesPerSec: Math.round((res.nodes / timeMs) * 1000),
      bestMoveUci: res.bestMoveUci ?? '',
    })
    if (timeMs > 3500) break // limite raisonnable pour l'UI
  }
  return out
}
