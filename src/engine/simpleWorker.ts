/// <reference lib="webworker" />
import { findBestMove } from './simpleEngine'
import type { SearchOptions } from './types'

/** Worker du moteur simple : reçoit {fen, options} et renvoie un EngineResult. */

interface RequestMessage {
  id: number
  type: 'search'
  fen: string
  options: SearchOptions
}

const stopFlags = new Map<number, { stopped: boolean }>()

self.onmessage = (e: MessageEvent<RequestMessage>) => {
  const msg = e.data
  if (msg.type === 'search') {
    const flag = { stopped: false }
    stopFlags.set(msg.id, flag)
    try {
      const result = findBestMove(msg.fen, msg.options, flag)
      ;(self as unknown as Worker).postMessage({ id: msg.id, type: 'result', result })
    } catch (err) {
      ;(self as unknown as Worker).postMessage({ id: msg.id, type: 'error', message: String(err) })
    } finally {
      stopFlags.delete(msg.id)
    }
  } else if (msg.type === 'stop') {
    for (const flag of stopFlags.values()) flag.stopped = true
  }
}
