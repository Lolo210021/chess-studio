import type { EngineAnalysis } from '../types'
import type { ChessEngine, EngineResult, SearchOptions } from './types'
import { perspectiveToWhite, mateInToWhite } from './workerClient'

/**
 * Moteurs UCI externes open-source.
 *
 * Chaque moteur est un binaire WASM/JS autonome (worker) placé dans
 * `public/engines/<id>/`. Le protocole UCI est identique à celui de
 * Stockfish (uci → uciok → isready → readyok, info/bestmove).
 * Chess Studio n'embarque AUCUN code de ces moteurs : ils sont chargés
 * tels quels, chacun sous sa propre licence (voir engine.license).
 */
function isFileProtocol(): boolean {
  return typeof location !== 'undefined' && location.protocol === 'file:'
}

/** Moteurs open-source reconnus, à déposer dans public/engines/<id>/. */
export interface KnownEngine {
  id: string
  name: string
  license: string
  /** Nom attendu du fichier worker */
  workerFile: string
  note: string
}

export const KNOWN_ENGINES: KnownEngine[] = [
  { id: 'torch', name: 'Torch', license: 'GPL-3.0', workerFile: 'torch.js', note: 'Moteur fort de ChessBase, dérivé de l’écosystème Stockfish, réseau NNUE.' },
  { id: 'lc0', name: 'Leela Chess Zero (Lc0)', license: 'GPL-3.0', workerFile: 'lc0.js', note: 'Moteur neuronal (MCTS + réseaux profonds). Builds WASM communautaires.' },
  { id: 'ethereal', name: 'Ethereal', license: 'GPL-3.0', workerFile: 'ethereal.js', note: 'Moteur classique solide, top 20 CCRL.' },
  { id: 'berserk', name: 'Berserk', license: 'GPL-3.0', workerFile: 'berserk.js', note: 'Moteur fort et bien architecturé (Björn Karlsson).' },
  { id: 'rubichess', name: 'RubiChess', license: 'BSD-3-Clause', workerFile: 'rubichess.js', note: 'Licence permissive, excellent moteur hobby.' },
  { id: 'seer', name: 'Seer', license: 'GPL-3.0', workerFile: 'seer.js', note: 'Moteur neuronal léger.' },
  { id: 'stash', name: 'Stash', license: 'GPL-3.0', workerFile: 'stash.js', note: 'Moteur rentable en calcul, très régulier.' },
  { id: 'igel', name: 'Igel', license: 'GPL-3.0', workerFile: 'igel.js', note: 'Fork d’Ethereal orienté force pragmatique.' },
  { id: 'viridithas', name: 'Viridithas', license: 'AGPL-3.0', workerFile: 'viridithas.js', note: 'Moteur Rust moderne, progression rapide en CCRL.' },
]

/** Adaptateur UCI générique : même protocole que Stockfish, chemin configurable. */
export class UciEngine implements ChessEngine {
  readonly name: 'stockfish' = 'stockfish' as const
  readonly label: string
  private worker: Worker | null = null
  private tried = false
  private available = false
  private pending: {
    resolve: (r: EngineResult) => void
    reject: (e: Error) => void
    timer: ReturnType<typeof setTimeout>
  } | null = null
  private info = { depth: 0, scoreCp: null as number | null, mateIn: null as number | null, pvUci: [] as string[], bestMove: null as string | null }

  constructor(private workerPath: string, label: string) {
    this.label = label
  }

  isAvailable(): boolean {
    return this.available
  }

  async tryInit(): Promise<boolean> {
    if (this.tried) return this.available
    this.tried = true
    if (typeof Worker === 'undefined' || isFileProtocol()) return false
    let created: Worker | null = null
    try {
      await new Promise<void>((resolve, reject) => {
        const w = new Worker(this.workerPath)
        created = w
        const timeout = setTimeout(() => reject(new Error('timeout')), 8000)
        let ready = false
        w.onmessage = (e: MessageEvent) => {
          const data = typeof e.data === 'string' ? e.data : String(e.data)
          for (const raw of data.split(/\r?\n/)) {
            const line = raw.trim()
            if (!line) continue
            if (!ready && line.includes('uciok')) {
              clearTimeout(timeout)
              w.postMessage('isready')
              continue
            }
            if (!ready && line.includes('readyok')) {
              clearTimeout(timeout)
              ready = true
              this.worker = w
              this.available = true
              resolve()
              continue
            }
            // Après le handshake, les `info`/`bestmove` doivent atteindre le
            // parseur : sans cela la promesse de getBestMove n'était jamais
            // résolue et les moteurs UCI externes restaient inutilisables.
            if (ready) this.handleLine(line)
          }
        }
        w.onerror = (err) => {
          clearTimeout(timeout)
          reject(err instanceof Error ? err : new Error(String(err)))
        }
        w.postMessage('uci')
      })
      return true
    } catch {
      // Le worker créé n'est pas suivi par le flux de types (affectation dans
      // le callback) : cast explicite avant de le terminer.
      ;(created as Worker | null)?.terminate()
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
      if (cpMatch) { this.info.scoreCp = parseInt(cpMatch[1], 10); this.info.mateIn = null }
      if (mateMatch) { this.info.mateIn = parseInt(mateMatch[1], 10); this.info.scoreCp = null }
      if (pvMatch) this.info.pvUci = pvMatch[1].trim().split(/\s+/)
    } else if (line.startsWith('bestmove')) {
      const best = line.split(/\s+/)[1]
      this.info.bestMove = best === '(none)' ? null : best
      const p = this.pending
      this.pending = null
      if (!p) return
      clearTimeout(p.timer)
      const { scoreCp, mateIn, depth, pvUci, bestMove } = this.info
      p.resolve({ bestMoveUci: bestMove, scoreCp, mateIn, depth, pvUci: pvUci.slice(0, 12), pvSan: [], nodes: 0 })
      this.info = { depth: 0, scoreCp: null, mateIn: null, pvUci: [], bestMove: null }
    }
  }

  async getBestMove(fen: string, options: SearchOptions = {}): Promise<EngineResult> {
    if (!this.available || !this.worker) throw new Error(`${this.label} indisponible`)
    return new Promise<EngineResult>((resolve, reject) => {
      this.info = { depth: 0, scoreCp: null, mateIn: null, pvUci: [], bestMove: null }
      const budget = (options.timeMs ?? 3000) + 4000
      const timer = setTimeout(() => {
        this.worker?.postMessage('stop')
        // Filet de sécurité : résout avec la meilleure info dispo.
        setTimeout(() => {
          const p = this.pending
          if (p) {
            this.pending = null
            clearTimeout(p.timer)
            p.resolve({
              bestMoveUci: this.info.bestMove,
              scoreCp: this.info.scoreCp,
              mateIn: this.info.mateIn,
              depth: this.info.depth,
              pvUci: this.info.pvUci.slice(0, 12),
              pvSan: [],
              nodes: 0,
            })
          }
        }, 1400)
      }, budget)
      this.pending = { resolve, reject, timer }
      this.worker!.postMessage(`position fen ${fen}`)
      this.worker!.postMessage(options.timeMs ? `go movetime ${options.timeMs}` : `go depth ${options.depth ?? 12}`)
    })
  }

  async analyzePosition(fen: string, options: SearchOptions = {}): Promise<EngineAnalysis[]> {
    const res = await this.getBestMove(fen, options)
    if (!res.bestMoveUci) return []
    return [{
      fen,
      scoreCp: perspectiveToWhite(res.scoreCp, fen),
      // Convention `EngineAnalysis` : mateIn est du point de vue des BLANCS
      // (> 0 = les blancs matent). Le protocole UCI l'exprime du point de vue
      // du camp au trait : sans conversion, un mat noir s'affichait comme un
      // mat blanc (défaut corrigé — même normalisation que StockfishEngine).
      mateIn: mateInToWhite(res.mateIn, fen),
      depth: res.depth,
      bestMoveUci: res.bestMoveUci,
      pvSan: res.pvSan.length ? res.pvSan : res.pvUci,
      engineName: this.label,
    }]
  }

  stop(): void {
    this.worker?.postMessage('stop')
  }

  dispose(): void {
    const p = this.pending
    this.pending = null
    if (p) {
      clearTimeout(p.timer)
      p.reject(new Error(`${this.label} arrêté`))
    }
    this.worker?.terminate()
    this.worker = null
    this.available = false
    this.tried = false
  }
}

/** Teste la disponibilité réelle d'un moteur connu (worker + handshake UCI). */
export async function detectEngine(engine: KnownEngine): Promise<boolean> {
  const uci = new UciEngine(`engines/${engine.id}/${engine.workerFile}`, engine.name)
  const ok = await uci.tryInit()
  uci.dispose()
  return ok
}
