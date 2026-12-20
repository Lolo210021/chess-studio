import type { EngineAnalysis, Color } from '../types'
import type { ChessEngine, EngineResult, SearchOptions, EngineName } from './types'
import { mateInFromScore, searchBestMoveAsync } from './studio/search'

/** Recherche annulée par stop()/dispose() — ne doit jamais déclencher de repli. */
export class EngineCancelledError extends Error {
  constructor(message = 'Recherche annulée') {
    super(message)
    this.name = 'AbortError'
  }
}

function isCancelled(err: unknown): boolean {
  return err instanceof EngineCancelledError || (err instanceof Error && err.name === 'AbortError')
}

/**
 * Client du moteur simple exécuté dans un Web Worker.
 * Repli automatique : si le worker échoue, la recherche tourne dans le fil
 * principal avec un budget de temps réduit (l’UI reste utilisable).
 */
export class SimpleEngine implements ChessEngine {
  readonly name: EngineName = 'simple'
  readonly label = 'Moteur simple intégré'
  private worker: Worker | null = null
  private workerBroken = false
  private nextId = 1
  private pending = new Map<number, { resolve: (r: EngineResult) => void; reject: (e: Error) => void }>()
  /** Signaux d'arrêt des recherches en cours sur le fil principal (file://). */
  private mainStops = new Set<{ stopped: boolean }>()

  isAvailable(): boolean {
    return true
  }

  private rejectPending(err: Error): void {
    const entries = [...this.pending.values()]
    this.pending.clear()
    for (const p of entries) p.reject(err)
  }

  private ensureWorker(): Worker | null {
    if (this.workerBroken) return null
    // Protocole file:// : les Web Workers sont bloqués par la plupart des
    // navigateurs — on utilise directement le repli fil principal.
    if (typeof location !== 'undefined' && location.protocol === 'file:') return null
    if (this.worker) return this.worker
    try {
      const w = new Worker(new URL('./simpleWorker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent) => {
        const { id, type, result, message } = e.data
        const p = this.pending.get(id)
        if (!p) return
        this.pending.delete(id)
        if (type === 'result') p.resolve(result as EngineResult)
        else p.reject(new Error(message || 'Échec du worker moteur'))
      }
      w.onerror = () => {
        this.workerBroken = true
        this.worker = null
        this.rejectPending(new Error('Worker moteur indisponible'))
      }
      this.worker = w
      return w
    } catch {
      this.workerBroken = true
      return null
    }
  }

  async getBestMove(fen: string, options: SearchOptions = {}): Promise<EngineResult> {
    const worker = this.ensureWorker()
    if (worker) {
      const id = this.nextId++
      try {
        return await new Promise<EngineResult>((resolve, reject) => {
          this.pending.set(id, { resolve, reject })
          worker.postMessage({ id, type: 'search', fen, options })
        })
      } catch (err) {
        // Une annulation explicite (stop/dispose) est une réponse, pas une
        // panne : relancer la recherche sur le fil principal serait un bug.
        if (isCancelled(err)) throw err
        // Repli sur le fil principal
      }
    }
    return this.searchOnMainThread(fen, options)
  }

  /**
   * Repli fil principal (file://) : recherche coopérative qui rend la main
   * entre les coups racine. L'UI reste réactive et stop() l'interrompt.
   */
  private async searchOnMainThread(fen: string, options: SearchOptions): Promise<EngineResult> {
    const signal = { stopped: false }
    this.mainStops.add(signal)
    try {
      const res = await searchBestMoveAsync(
        fen,
        {
          depth: options.depth,
          timeMs: Math.min(options.timeMs ?? 800, 800),
          multipv: options.multipv,
          personality: options.personality,
        },
        signal,
      )
      if (signal.stopped) throw new EngineCancelledError()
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
      this.mainStops.delete(signal)
    }
  }

  async analyzePosition(fen: string, options: SearchOptions = {}): Promise<EngineAnalysis[]> {
    const res = await this.getBestMove(fen, { depth: options.depth ?? 3, timeMs: options.timeMs ?? 1500, multipv: options.multipv, personality: options.personality })
    if (!res.bestMoveUci) return []
    const turnWhite = fen.split(' ')[1] !== 'b'
    // Ligne principale d’abord.
    const main: EngineAnalysis = {
      fen,
      scoreCp: res.mateIn != null ? null : perspectiveToWhite(res.scoreCp, fen),
      mateIn: mateInToWhite(res.mateIn, fen),
      depth: res.depth,
      bestMoveUci: res.bestMoveUci,
      pvSan: res.pvSan,
      engineName: this.label,
    }
    const lines = [main]
    // Variantes secondaires : score affiché après le coup racine (perspective blanche).
    for (const line of (res.rootMoves ?? []).slice(1, 4)) {
      const rootMate = mateInFromScore(line.score)
      const mateIn = rootMate == null ? null : mateInToWhite(rootMate, fen)
      lines.push({
        fen,
        // Même convention que StudioEngine.analyzePosition : positif = blancs.
        scoreCp: mateIn != null ? null : (turnWhite ? line.score : -line.score),
        mateIn,
        depth: res.depth,
        bestMoveUci: line.uci,
        pvSan: [line.san],
        engineName: this.label,
      })
    }
    return lines
  }

  stop(): void {
    this.worker?.postMessage({ type: 'stop' })
    // Toute promesse en attente est rendue au demandeur (jamais laissée
    // pendante) ; les recherches fil principal observent aussi l'arrêt.
    this.rejectPending(new EngineCancelledError())
    for (const signal of this.mainStops) signal.stopped = true
  }

  dispose(): void {
    this.rejectPending(new EngineCancelledError('Moteur arrêté'))
    for (const signal of this.mainStops) signal.stopped = true
    this.mainStops.clear()
    this.worker?.terminate()
    this.worker = null
  }
}

/** Convertit un score « camp au trait » en score blanc. */
export function perspectiveToWhite(scoreCp: number | null, fen: string): number | null {
  if (scoreCp == null) return null
  const turnWhite = fen.split(' ')[1] !== 'b'
  return turnWhite ? scoreCp : -scoreCp
}

/** Convertit un mat « camp au trait » en mat « blancs » (positif = blancs matent). */
export function mateInToWhite(mateIn: number | null, fen: string): number | null {
  if (mateIn == null) return null
  const turnWhite = fen.split(' ')[1] !== 'b'
  return turnWhite ? mateIn : -mateIn
}

export function sideOf(color: Color): 'w' | 'b' {
  return color === 'white' ? 'w' : 'b'
}
