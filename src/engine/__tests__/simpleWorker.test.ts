import { Chess } from 'chess.js'
import { afterEach, describe, expect, it, vi } from 'vitest'

interface FakeWorkerGlobal {
  onmessage: ((event: MessageEvent) => void) | null
  postMessage: ReturnType<typeof vi.fn>
}

async function loadWorker(): Promise<FakeWorkerGlobal> {
  const fake: FakeWorkerGlobal = { onmessage: null, postMessage: vi.fn() }
  vi.stubGlobal('self', fake)
  await import('../simpleWorker')
  return fake
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('simpleWorker — annulation pendant le calcul', () => {
  it('publie le résultat d’une recherche terminée', async () => {
    const worker = await loadWorker()
    worker.onmessage?.({
      data: { id: 7, type: 'search', fen: new Chess().fen(), options: { depth: 1, timeMs: 200 } },
    } as MessageEvent)

    await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalled(), { timeout: 1000 })
    expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ id: 7, type: 'result' }))
  }, 2000)

  it('traite stop pendant une recherche longue sans publier de résultat tardif', async () => {
    const worker = await loadWorker()
    worker.onmessage?.({
      data: { id: 8, type: 'search', fen: new Chess().fen(), options: { depth: 5, timeMs: 1000 } },
    } as MessageEvent)
    worker.onmessage?.({ data: { type: 'stop' } } as MessageEvent)

    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(worker.postMessage).not.toHaveBeenCalled()
  }, 2000)
})
