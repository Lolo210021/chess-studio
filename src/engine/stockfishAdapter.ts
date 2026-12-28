import type { EngineAnalysis } from '../types'
import type { ChessEngine, EngineResult, SearchOptions, EngineName, EngineLine } from './types'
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
 *
 * Studio Engine 5 : le parseur UCI est un collecteur **pur** (testable sans
 * worker) qui agrège les lignes `info` — y compris le multi-variantes UCI
 * (`setoption name MultiPV`), absent des versions précédentes. Le contrat
 * commun vit dans `src/engine/unified.ts`.
 */

function isFileProtocol(): boolean {
  return typeof location !== 'undefined' && location.protocol === 'file:'
}

/** Convertit un UCI racine en SAN (repli : l'UCI brut si illisible). */
function sanOfUci(fen: string, uci: string): string {
  try {
    const g = new Chess(fen)
    const mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    return mv?.san ?? uci
  } catch {
    return uci
  }
}

interface UciLine {
  depth: number
  scoreCp: number | null
  mateIn: number | null
  pvUci: string[]
}

/**
 * Collecteur UCI pur : on lui donne les lignes `info`/`bestmove` telles
 * qu'arrivées du worker, il reconstruit la ligne principale et les variantes
 * racine. Exporté pour les tests — aucun worker requis.
 */
export class UciInfoCollector {
  private lines = new Map<number, UciLine>()

  /** Une ligne `info` UCI. Les infos plus profondes remplacent les anciennes. */
  feedInfo(line: string): void {
    if (!line.startsWith('info') || !line.includes(' pv ')) return
    const depthMatch = line.match(/depth (\d+)/)
    const cpMatch = line.match(/score cp (-?\d+)/)
    const mateMatch = line.match(/score mate (-?\d+)/)
    const pvMatch = line.match(/ pv (.+)$/)
    const mpvMatch = line.match(/ multipv (\d+)/)
    const depth = depthMatch ? parseInt(depthMatch[1], 10) : 0
    const index = mpvMatch ? parseInt(mpvMatch[1], 10) : 1
    const previous = this.lines.get(index)
    if (previous && previous.depth > depth) return
    this.lines.set(index, {
      depth,
      scoreCp: cpMatch ? parseInt(cpMatch[1], 10) : null,
      mateIn: mateMatch ? parseInt(mateMatch[1], 10) : null,
      pvUci: pvMatch ? pvMatch[1].trim().split(/\s+/) : [],
    })
  }

  /** Nombre de variantes racine réellement reçues. */
  get lineCount(): number {
    return this.lines.size
  }

  private line(index: number): UciLine | undefined {
    return this.lines.get(index)
  }

  /** Ligne principale (multipv 1). */
  main(): UciLine | undefined {
    return this.line(1)
  }

  /**
   * Variantes racine triées par index UCI, score en convention « camp au
   * trait » (le UCI rapporte les scores du point de vue du camp au trait).
   * Un mat UCI est converti sur l'échelle du moteur (`MATE_SCORE - ply`),
   * la même que Studio Engine : `mateInFromScore` reste roundtrip.
   */
  rootLines(fen: string): EngineLine[] {
    const out: EngineLine[] = []
    for (const index of [...this.lines.keys()].sort((a, b) => a - b)) {
      const l = this.line(index)
      if (!l || l.pvUci.length === 0) continue
      const score = l.mateIn != null ? mateToCampScore(l.mateIn) : (l.scoreCp ?? 0)
      out.push({ uci: l.pvUci[0], san: sanOfUci(fen, l.pvUci[0]), score })
    }
    return out
  }
}

/** Score de mat UCI → score numérique convention « camp au trait » (mat en 1 ≈ 99999). */
function mateToCampScore(mateIn: number): number {
  const sign = Math.sign(mateIn) || 1
  return sign * (100_000 - (2 * Math.abs(mateIn) - 1))
}

export class StockfishEngine implements ChessEngine {
  readonly name: EngineName = 'stockfish'
  readonly label: string
  private worker: Worker | null = null
  private tried = false
  private available = false
  private pending: {
    resolve: (r: EngineResult) => void
    timer: ReturnType<typeof setTimeout>
    /** Timer interne de secours (non tracké avant ce correctif) : doit être
     *  annulé quand le bestmove arrive pour éviter une double résolution. */
    fallbackTimer: ReturnType<typeof setTimeout> | null
    fen: string
  } | null = null
  private chain: Promise<unknown> = Promise.resolve()
  private collector = new UciInfoCollector()
  private bestMove: string | null = null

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
    if (line.startsWith('bestmove')) {
      const best = line.split(/\s+/)[1]
      this.bestMove = best === '(none)' ? null : best
      this.resolvePending()
    } else {
      this.collector.feedInfo(line)
    }
  }

  private resolvePending(): void {
    const p = this.pending
    if (!p) return
    // Annuler les DEUX timers avant de résoudre : le timer principal ET le
    // timer de secours interne. Sans cela, le secours peut résoudre une
    // seconde fois (ou résoudre une requête déjà terminée par bestmove).
    this.pending = null
    clearTimeout(p.timer)
    if (p.fallbackTimer) clearTimeout(p.fallbackTimer)
    const main = this.collector.main()
    const fen = p.fen
    const rootMoves = this.collector.rootLines(fen)
    p.resolve({
      bestMoveUci: this.bestMove,
      scoreCp: main?.scoreCp ?? null,
      mateIn: main?.mateIn ?? null,
      depth: main?.depth ?? 0,
      pvUci: (main?.pvUci ?? []).slice(0, 12),
      pvSan: [],
      nodes: 0,
      rootMoves: rootMoves.length > 1 ? rootMoves : undefined,
    })
    this.collector = new UciInfoCollector()
    this.bestMove = null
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
      this.collector = new UciInfoCollector()
      this.bestMove = null
      // Filet de sécurité : si aucun bestmove n'arrive, on résout proprement.
      const budget = (options.timeMs ?? 3000) + 6000
      const timer = setTimeout(() => {
        this.worker?.postMessage('stop')
        // Timer de secours TRACKÉ : stocké dans this.pending pour être
        // annulé si un bestmove arrive entre-temps.
        const fallbackTimer = setTimeout(() => {
          if (this.pending) this.resolvePending()
        }, 1500)
        if (this.pending) this.pending.fallbackTimer = fallbackTimer
      }, budget)
      this.pending = { resolve, timer, fallbackTimer: null, fen }
      this.worker!.postMessage(`position fen ${fen}`)
      // Multi-variantes UCI : l'option est posée avant chaque recherche, les
      // workers UCI conservent les options entre deux `go`.
      const multipv = Math.max(1, Math.min(4, options.multipv ?? 1))
      this.worker!.postMessage(`setoption name MultiPV value ${multipv}`)
      this.worker!.postMessage(options.timeMs ? `go movetime ${Math.max(30, options.timeMs)}` : `go depth ${options.depth ?? 12}`)
    })
  }

  async analyzePosition(fen: string, options: SearchOptions = {}): Promise<EngineAnalysis[]> {
    const res = await this.getBestMove(fen, options)
    if (!res.bestMoveUci) return []
    // Le PV Stockfish est en UCI : on le rejoue pour l'afficher en SAN.
    const replay = (uciList: string[]): string[] => {
      const san: string[] = []
      try {
        const g = new Chess(fen)
        for (const uci of uciList.slice(0, 8)) {
          const mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
          if (!mv) break
          san.push(mv.san)
        }
      } catch {
        /* PV illisible : on garde les UCI */
      }
      return san.length ? san : uciList
    }
    const turnWhite = fen.split(' ')[1] !== 'b'
    const main: EngineAnalysis = {
      fen,
      scoreCp: perspectiveToWhite(res.scoreCp, fen),
      mateIn: mateInToWhite(res.mateIn, fen),
      depth: res.depth,
      bestMoveUci: res.bestMoveUci,
      pvSan: replay(res.pvUci),
      engineName: this.label,
    }
    const lines = [main]
    // Multi-variantes : chaque ligne racine devient une EngineAnalysis, même
    // convention de signe que StudioEngine (positif = avantage blanc).
    for (const line of (res.rootMoves ?? []).slice(1, 4)) {
      const mateIn = mateInToWhite(mateFromCampScore(line.score), fen)
      lines.push({
        fen,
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
    this.worker?.postMessage('stop')
    // Résoudre la requête en attente immédiatement : sans cela, la promesse
    // reste pendante jusqu'au timer de secours (plusieurs secondes de latence
    // pour l'appelant qui a demandé l'annulation).
    if (this.pending) {
      const p = this.pending
      this.pending = null
      clearTimeout(p.timer)
      if (p.fallbackTimer) clearTimeout(p.fallbackTimer)
      p.resolve({
        bestMoveUci: this.bestMove,
        scoreCp: null,
        mateIn: null,
        depth: 0,
        pvUci: [],
        pvSan: [],
        nodes: 0,
      })
      this.collector = new UciInfoCollector()
      this.bestMove = null
    }
  }

  dispose(): void {
    this.stop()
    this.worker?.terminate()
    this.worker = null
    this.available = false
    this.tried = false
  }
}

/** Inverse de `mateToCampScore` : score numérique → mat en N (camp au trait). */
function mateFromCampScore(score: number): number | null {
  if (!Number.isFinite(score) || Math.abs(score) <= 90_000) return null
  const sign = Math.sign(score)
  return sign * Math.max(1, Math.ceil((100_000 - Math.abs(score)) / 2))
}
