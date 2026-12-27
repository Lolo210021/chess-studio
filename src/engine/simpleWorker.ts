/// <reference lib="webworker" />
import { findBestMoveAsync } from './simpleEngine'
import type { SearchOptions } from './types'

/** Worker du moteur simple : reçoit {fen, options} et renvoie un EngineResult. */

interface RequestMessage {
  id: number
  type: 'search'
  fen: string
  options: SearchOptions
}

type WorkerRequest = RequestMessage | { type: 'stop' }

const stopFlags = new Map<number, { stopped: boolean }>()
const workerContext = self as unknown as Worker

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data
  if (msg.type === 'search') {
    const flag = { stopped: false }
    stopFlags.set(msg.id, flag)
    // La recherche coopérative rend la main entre les coups racine : un message
    // stop peut ainsi être traité pendant le calcul, sans bloquer le worker.
    void (async () => {
      try {
        const result = await findBestMoveAsync(msg.fen, msg.options, flag)
        if (!flag.stopped) {
          workerContext.postMessage({ id: msg.id, type: 'result', result })
        }
      } catch (err) {
        if (!flag.stopped) {
          workerContext.postMessage({ id: msg.id, type: 'error', message: String(err) })
        }
      } finally {
        if (stopFlags.get(msg.id) === flag) stopFlags.delete(msg.id)
      }
    })()
  } else if (msg.type === 'stop') {
    for (const flag of stopFlags.values()) flag.stopped = true
  }
}
