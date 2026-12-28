/// <reference lib="webworker" />
import { searchBestMoveAsync } from './studio/search'
import { evaluate as evaluateStudio } from './studio/evaluation'
import { Chess } from 'chess.js'
import type { SearchOptions } from './types'
import type { EngineResult } from './types'

/** Worker du moteur simple : reçoit {fen, options} et renvoie un EngineResult.
 *
 * La recherche est ASYNCHRONE (searchBestMoveAsync) : elle rend la main
 * entre les coups racine, ce qui permet au worker de traiter les messages
 * `stop` pendant le calcul — une recherche synchrone bloquerait le thread
 * du worker et rendrait stop()/dispose() inopérants.
 */

interface RequestMessage {
  id: number
  type: 'search'
  fen: string
  options: SearchOptions
}

const stopFlags = new Map<number, { stopped: boolean }>()

self.onmessage = (e: MessageEvent<RequestMessage | { type: 'stop' }>) => {
  const msg = e.data
  if (msg.type === 'search') {
    const req = msg as RequestMessage
    const flag = { stopped: false }
    stopFlags.set(req.id, flag)
    searchBestMoveAsync(
      req.fen,
      {
        depth: req.options.depth,
        timeMs: req.options.timeMs,
        multipv: req.options.multipv,
        personality: req.options.personality,
      },
      flag,
    )
      .then((res) => {
        const result: EngineResult = {
          bestMoveUci: res.bestMoveUci,
          scoreCp: res.scoreCp,
          mateIn: res.mateIn,
          depth: res.depth,
          pvUci: res.pvUci,
          pvSan: res.pvSan,
          nodes: res.nodes,
          rootMoves: res.rootMoves,
        }
        if (flag.stopped) {
          ;(self as unknown as Worker).postMessage({ id: req.id, type: 'error', message: 'AbortError' })
        } else {
          ;(self as unknown as Worker).postMessage({ id: req.id, type: 'result', result })
        }
      })
      .catch((err) => {
        ;(self as unknown as Worker).postMessage({ id: req.id, type: 'error', message: String(err) })
      })
      .finally(() => {
        stopFlags.delete(req.id)
      })
  } else if (msg.type === 'stop') {
    for (const flag of stopFlags.values()) flag.stopped = true
  }
}

/** Évaluation statique exposée pour d'éventuels consumers du worker. */
export function evaluate(fen: string): number {
  return evaluateStudio(new Chess(fen))
}
