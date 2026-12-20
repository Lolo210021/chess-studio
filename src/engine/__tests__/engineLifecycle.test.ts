/**
 * Non-régression audit 0.8.1 — cycle de vie des moteurs asynchrones.
 *
 *  E1 : `UciEngine` ignorait `info`/`bestmove` après le handshake, donc toute
 *       requête restait pendante (moteurs UCI externes inutilisables).
 *  E2 : `SimpleEngine.stop()` / `dispose()` ne rejetaient pas la promesse en
 *       attente ; le bouton stop était sans effet.
 *  E3 : le repli fil principal (file://) exécutait une recherche synchrone
 *       jusqu'à 800 ms : UI gelée, stop impossible.
 *
 * Les workers sont simulés : aucun binaire WASM n'est chargé.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UciEngine } from '../externalEngines'
import { SimpleEngine } from '../workerClient'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const KIWI = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'

/** Ce que le faux worker UCI répond à `go` (null = jamais de bestmove). */
let goReplies: (() => void) | null = null

class ScriptedWorker {
  static instances: ScriptedWorker[] = []
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: unknown) => void) | null = null
  sent: string[] = []
  terminated = false

  constructor(readonly path: string) {
    ScriptedWorker.instances.push(this)
  }

  postMessage(message: string): void {
    this.sent.push(message)
    if (message === 'uci') {
      setTimeout(() => this.onmessage?.({ data: 'id name Faux\nuciok' } as MessageEvent), 0)
    } else if (message === 'isready') {
      setTimeout(() => this.onmessage?.({ data: 'readyok' } as MessageEvent), 0)
    } else if (message.startsWith('go')) {
      setTimeout(() => {
        const reply = goReplies
        if (reply) reply()
      }, 0)
    }
  }

  terminate(): void {
    this.terminated = true
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`timeout ${ms}ms`)), ms)),
  ])
}

afterEach(() => {
  vi.unstubAllGlobals()
  goReplies = null
  ScriptedWorker.instances = []
})

describe('UciEngine — réception UCI après initialisation (E1)', () => {
  it('consomme info/bestmove après le handshake et résout la recherche', async () => {
    vi.stubGlobal('Worker', ScriptedWorker)
    const worker = { current: null as ScriptedWorker | null }
    goReplies = () => {
      const w = worker.current
      w?.onmessage?.({ data: 'info depth 4 score cp 33 pv e2e4 e7e5' } as MessageEvent)
      w?.onmessage?.({ data: 'bestmove e2e4' } as MessageEvent)
    }
    const engine = new UciEngine('engines/faux/faux.js', 'Faux UCI')
    // Capture l'instance créée par tryInit (le constructeur l'enregistre).
    ScriptedWorker.instances = []
    expect(await engine.tryInit()).toBe(true)
    worker.current = ScriptedWorker.instances[0] ?? null
    expect(worker.current).not.toBeNull()

    const res = await withTimeout(engine.getBestMove(START, { timeMs: 50 }), 1000)
    expect(res.bestMoveUci).toBe('e2e4')
    expect(res.scoreCp).toBe(33)
    expect(res.mateIn).toBeNull()
    expect(res.depth).toBe(4)
    expect(res.pvUci).toEqual(['e2e4', 'e7e5'])
    engine.dispose()
  })

  it('dispose rejette une requête en cours au lieu de la laisser pendante', async () => {
    vi.stubGlobal('Worker', ScriptedWorker)
    goReplies = null // le moteur ne répond jamais au `go`
    const engine = new UciEngine('engines/faux/faux.js', 'Faux UCI')
    expect(await engine.tryInit()).toBe(true)
    const pending = engine.getBestMove(START, { timeMs: 50 })
    engine.dispose()
    await expect(withTimeout(pending, 1000)).rejects.toThrow(/arrêté/)
    expect(ScriptedWorker.instances[0]?.terminated).toBe(true)
  })
})

describe('SimpleEngine — stop/dispose des recherches en attente (E2)', () => {
  function engineWithSilentWorker() {
    const engine = new SimpleEngine()
    const fake = {
      onmessage: null as ((e: MessageEvent) => void) | null,
      onerror: null as ((e: unknown) => void) | null,
      postMessage: vi.fn(),
      terminate: vi.fn(),
    }
    // Injection du worker : le test vérifie le contrat du client, pas le worker.
    ;(engine as unknown as { worker: unknown }).worker = fake
    return { engine, fake }
  }

  it('stop rejette la promesse en attente et ne relance pas de recherche', async () => {
    const { engine, fake } = engineWithSilentWorker()
    const pending = engine.getBestMove(START, { depth: 3, timeMs: 100 })
    engine.stop()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(fake.postMessage).toHaveBeenCalledWith({ type: 'stop' })
    engine.dispose()
  })

  it('dispose rejette la promesse en attente et termine le worker', async () => {
    const { engine, fake } = engineWithSilentWorker()
    const pending = engine.getBestMove(START, { depth: 3, timeMs: 100 })
    engine.dispose()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(fake.terminate).toHaveBeenCalled()
  })
})

describe('SimpleEngine — repli fil principal coopératif (E3)', () => {
  function mainThreadEngine() {
    const engine = new SimpleEngine()
    ;(engine as unknown as { workerBroken: boolean }).workerBroken = true
    return engine
  }

  it('rend la main pendant la recherche (l’UI n’est plus gelée)', async () => {
    const engine = mainThreadEngine()
    let ticks = 0
    const timer = setInterval(() => { ticks++ }, 5)
    const res = await engine.getBestMove(KIWI, { depth: 3, timeMs: 300 })
    clearInterval(timer)
    expect(res.bestMoveUci).not.toBeNull()
    expect(ticks, 'aucune macrotâche pendant la recherche').toBeGreaterThan(0)
  })

  it('stop interrompt le repli fil principal par un rejet, sans attendre le budget', async () => {
    const engine = mainThreadEngine()
    const pending = engine.getBestMove(KIWI, { depth: 4, timeMs: 800 })
    await new Promise((resolve) => setTimeout(resolve, 20))
    engine.stop()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  }, 10_000)
})
