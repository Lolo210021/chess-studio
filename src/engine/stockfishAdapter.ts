import type { EngineAnalysis } from '../types'
import type { ChessEngine, EngineResult, SearchOptions, EngineName } from './types'
import { perspectiveToWhite, mateInToWhite } from './workerClient'
import { Chess } from 'chess.js'

/**
 * Adaptateur Stockfish (UCI via Web Worker WASM).
 *
 * Deux builds sont livrés :
 *  - `public/stockfish-fast/` : Stockfish.js 10, WASM ≈ 360 Ko, prêt en moins
 *    d'une seconde — utilisé pour l'analyse en direct et la revue de partie ;
 *  - `public/stockfish/` : build plus lourd, réservé aux analyses profondes
 *    lorsqu'il parvient à s'initialiser.
 *
 * Les requêtes sont sérialisées : un seul `go` à la fois, sinon un bestmove
 * pouvait résoudre la requête suivante (les workers UCI ne sont pas
 * réentrants).
 */

function isFileProtocol(): boolean {
  return typeof location !== 'undefined' && location.protocol === 'file:'
}

export class StockfishEngine implements ChessEngine {
  readonly name: EngineName = 'stockfish'
  readonly label: string
  private worker: Worker | null = null
  private tried = false
  private available = false
  private pending: { resolve: (r: EngineResult) => void; timer: ReturnType<typeof setTimeout> } | null = null
  private chain: Promise<unknown> = Promise.resolve()
  private info = { depth: 0, scoreCp: null as number | null, mateIn: null as number | null, pvUci: [] as string[], bestMove: null as string | null }

  constructor(private readonly workerPath: string, label: string) {
    this.label = label
  }

  isAvailable(): boolean {
    return this.available
  }

  /** Tente de charger le worker Stockfish ; résout true si prêt. */
  async tryInit(): Promise<boolean> {
    if (this.tried) return this.available
    this.tried = true
    if (typeof Worker === 'undefined' || isFileProtocol()) return false
    try {
      await new Promise<void>((resolve, reject) => {
        const w = new Worker(this.workerPath)
        const timeout = setTimeout(() => reject(new Error('timeout')), 10_000)
        w.onmessage = (e: MessageEvent) => {
          const data = typeof e.data === 'string' ? e.data : String(e.data)
          if (data.includes('uciok')) {
            clearTimeout(timeout)
            w.postMessage('isready')
          } else if (data.includes('readyok')) {
            clearTimeout(timeout)
            this.worker = w
            this.available = true
            resolve()
          } else {
            this.handleLine(data)
          }
        }
        w.onerror = (err) => {
          clearTimeout(timeout)
          reject(err)
        }
        w.postMessage('uci')
      })
      return true
    } catch {
      this.available = false
      return false
    }
  }

  private handleLine(line: string): void {
    if (line.startsWith('info') && line.includes(' pv ')) {
      const depthMatch = line.match(/depth (\d+)/)
      const cpMatch = line.match(/score cp (-?\d+)/)
      const mateMatch = line.match(/score mate (-?\d+)/)
      const pvMatch = line.match(/ pv (.+)$/)
      if (depthMatch) this.info.depth = parseInt(depthMatch[1], 10)
      if (cpMatch) {
        this.info.scoreCp = parseInt(cpMatch[1], 10)
        this.info.mateIn = null
      }
      if (mateMatch) {
        this.info.mateIn = parseInt(mateMatch[1], 10)
        this.info.scoreCp = null
      }
      if (pvMatch) this.info.pvUci = pvMatch[1].trim().split(/\s+/)
    } else if (line.startsWith('bestmove')) {
      const best = line.split(/\s+/)[1]
      this.info.bestMove = best === '(none)' ? null : best
      this.resolvePending()
    }
  }

  private resolvePending(): void {
    const p = this.pending
    this.pending = null
    if (!p) return
    clearTimeout(p.timer)
    const { scoreCp, mateIn, depth, pvUci, bestMove } = this.info
    p.resolve({
      bestMoveUci: bestMove,
      scoreCp,
      mateIn,
      depth,
      pvUci: pvUci.slice(0, 12),
      pvSan: [],
      nodes: 0,
    })
    this.info = { depth: 0, scoreCp: null, mateIn: null, pvUci: [], bestMove: null }
  }

  getBestMove(fen: string, options: SearchOptions = {}): Promise<EngineResult> {
    const run = () => this.runSearch(fen, options)
    const task = this.chain.then(run, run)
    this.chain = task.catch(() => undefined)
    return task
  }

  private runSearch(fen: string, options: SearchOptions): Promise<EngineResult> {
    if (!this.available || !this.worker) return Promise.reject(new Error('Stockfish indisponible'))
    return new Promise<EngineResult>((resolve) => {
      this.info = { depth: 0, scoreCp: null, mateIn: null, pvUci: [], bestMove: null }
      // Filet de sécurité : si aucun bestmove n'arrive, on résout proprement.
      const budget = (options.timeMs ?? 3000) + 6000
      const timer = setTimeout(() => {
        this.worker?.postMessage('stop')
        setTimeout(() => {
          if (this.pending) this.resolvePending()
        }, 1500)
      }, budget)
      this.pending = { resolve, timer }
      this.worker!.postMessage(`position fen ${fen}`)
      this.worker!.postMessage(options.timeMs ? `go movetime ${Math.max(30, options.timeMs)}` : `go depth ${options.depth ?? 12}`)
    })
  }

  async analyzePosition(fen: string, options: SearchOptions = {}): Promise<EngineAnalysis[]> {
    const res = await this.getBestMove(fen, options)
    if (!res.bestMoveUci) return []
    // Le PV Stockfish est en UCI : on le rejoue pour l'afficher en SAN.
    const pvSan: string[] = []
    try {
      const g = new Chess(fen)
      for (const uci of res.pvUci.slice(0, 8)) {
        const mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
        if (!mv) break
        pvSan.push(mv.san)
      }
    } catch {
      /* PV illisible : on garde les UCI */
    }
    return [
      {
        fen,
        scoreCp: perspectiveToWhite(res.scoreCp, fen),
        mateIn: mateInToWhite(res.mateIn, fen),
        depth: res.depth,
        bestMoveUci: res.bestMoveUci,
        pvSan: pvSan.length ? pvSan : res.pvUci,
        engineName: this.label,
      },
    ]
  }

  stop(): void {
    this.worker?.postMessage('stop')
  }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.available = false
    this.tried = false
  }
}
