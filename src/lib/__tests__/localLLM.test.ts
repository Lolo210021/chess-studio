import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LOCAL_LLM_CACHE_NAME,
  LOCAL_LLM_DEFAULT_MODEL_ID,
  LOCAL_LLM_DTYPES,
  LOCAL_LLM_MODEL,
  LOCAL_LLM_MODELS,
  LOCAL_LLM_REVISION,
  LOCAL_LLM_MODEL_BYTES,
  LOCAL_LLM_TRANSFORMERS_DEFAULT_MODEL_ID,
  LOCAL_LLM_WASM_ASSETS,
  LOCAL_LLM_WASM_MODEL_BYTES,
  LocalLLMClient,
  LocalLLMError,
  detectLocalLLMWebGPU,
  getLocalLLMModel,
  isLocalLLMModelId,
  isTransformersModel,
  isWebLLMModel,
  localLLM,
  resolveLocalLLMAssetUrls,
  resolveLocalLLMModel,
  type LocalLLMChatMessage,
  type LocalLLMGenerateOptions,
  type LocalLLMModelId,
  type LocalLLMState,
  type LocalLLMWorkerEvent,
  type LocalLLMWorkerGenerateOptions,
  type LocalLLMWorkerRequest,
} from '../localLLM'
import { createLocalLLMRuntime } from '../../workers/localLLM.worker'
import { MINI_CHAT_MAX_LENGTH, miniChatReply } from '../miniChat'
import { botReplyTo } from '../botChat'
import { cleanLLMReply } from '../../components/chat/llmPersona'
import { useLocalLLM } from '../../components/chat/useLocalLLM'
import localLLMSource from '../localLLM.ts?raw'
import workerSource from '../../workers/localLLM.worker.ts?raw'

// Contrats du LLM local et du repli chat. Le paquet `@huggingface/transformers`
// est entièrement mocké : aucun poids n'est téléchargé, aucun modèle n'est
// évalué. Les seuls octets lus sont les constantes et les sources (garde-fous
// de dépendance et de réseau).

const mocks = vi.hoisted(() => {
  const env = {
    allowLocalModels: true,
    allowRemoteModels: true,
    useBrowserCache: false,
    useFS: true,
    logLevel: 0,
    backends: {
      onnx: {
        wasm: {
          proxy: true,
          numThreads: 4,
          wasmPaths: undefined as unknown,
        },
      },
    },
  }
  const pipeline = vi.fn()
  class InterruptableStoppingCriteria {
    interrupted = 0
    interrupt(): void {
      this.interrupted += 1
    }
  }
  interface StreamerOptions {
    callback_function?: (token: string) => void
  }
  class TextStreamer {
    readonly options: StreamerOptions
    constructor(_tokenizer: unknown, options: StreamerOptions = {}) {
      this.options = options
    }
    put(): void {}
    end(): void {}
  }
  return { env, pipeline, InterruptableStoppingCriteria, TextStreamer }
})

vi.mock('@huggingface/transformers', () => ({
  env: mocks.env,
  pipeline: mocks.pipeline,
  LogLevel: { ERROR: 40, WARNING: 30 },
  TextStreamer: mocks.TextStreamer,
  InterruptableStoppingCriteria: mocks.InterruptableStoppingCriteria,
}))

// Double du paquet WebLLM : aucun moteur réel, aucun téléchargement. Chaque
// `CreateWebWorkerMLCEngine` rend un moteur avec `chat.completions.create`
// pilotable ; `prebuiltAppConfig.model_list` reprend les identifiants MLC du
// catalogue pour que la configuration épinglée soit vérifiable.
const webllmMocks = vi.hoisted(() => {
  interface EngineLike {
    chat: { completions: { create: ReturnType<typeof vi.fn> } }
    interruptGenerate: ReturnType<typeof vi.fn>
    unload: ReturnType<typeof vi.fn>
  }
  interface CreateCall {
    worker: unknown
    modelId: string
    engineConfig: Record<string, unknown> | undefined
    engine: EngineLike
  }
  const calls: CreateCall[] = []
  const defaultCreate = async (
    worker: unknown,
    modelId: string,
    engineConfig?: Record<string, unknown>,
  ): Promise<EngineLike> => {
    const initProgressCallback = engineConfig?.initProgressCallback as
      | ((report: unknown) => void)
      | undefined
    initProgressCallback?.({ progress: 0.5, text: 'Chargement du modèle WebLLM' })
    const engine: EngineLike = {
      chat: { completions: { create: vi.fn() } },
      interruptGenerate: vi.fn(),
      unload: vi.fn(async () => {}),
    }
    calls.push({ worker, modelId, engineConfig, engine })
    return engine
  }
  const create = vi.fn(defaultCreate)
  const reset = (): void => {
    calls.length = 0
    create.mockReset()
    create.mockImplementation(defaultCreate)
  }
  const prebuiltAppConfig = {
    model_list: [
      { model_id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', model: 'https://huggingface.co/mlc-ai/Qwen2.5-1.5B-Instruct-q4f16_1-MLC' },
      { model_id: 'gemma3-1b-it-q4f16_1-MLC', model: 'https://huggingface.co/mlc-ai/gemma3-1b-it-q4f16_1-MLC' },
      { model_id: 'SmolLM2-360M-Instruct-q4f16_1-MLC', model: 'https://huggingface.co/mlc-ai/SmolLM2-360M-Instruct-q4f16_1-MLC' },
    ],
  }
  return { calls, create, prebuiltAppConfig, reset }
})

vi.mock('@mlc-ai/web-llm', () => ({
  CreateWebWorkerMLCEngine: webllmMocks.create,
  prebuiltAppConfig: webllmMocks.prebuiltAppConfig,
  WebWorkerMLCEngineHandler: class {},
}))

function stubWebGPU(options: { shaderF16?: boolean; adapter?: boolean } = {}): void {
  const adapter = options.adapter === false
    ? null
    : { features: { has: (name: string) => options.shaderF16 !== false && name === 'shader-f16' } }
  Object.defineProperty(navigator, 'gpu', {
    configurable: true,
    writable: true,
    value: { requestAdapter: vi.fn(async () => adapter) },
  })
}

/** Laisse se dérouler les microtâches d’un chargement WebLLM (import dynamique inclus). */
async function flushMicrotasks(turns = 12): Promise<void> {
  for (let i = 0; i < turns; i += 1) await Promise.resolve()
}

class FakeWorker {
  static instances: FakeWorker[] = []
  readonly url: string | URL
  readonly options: WorkerOptions | undefined
  onmessage: ((event: MessageEvent<LocalLLMWorkerEvent>) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  onmessageerror: (() => void) | null = null
  readonly posted: LocalLLMWorkerRequest[] = []
  terminated = false

  constructor(url: string | URL, options?: WorkerOptions) {
    this.url = url
    this.options = options
    FakeWorker.instances.push(this)
  }

  postMessage(message: LocalLLMWorkerRequest): void {
    this.posted.push(message)
  }

  terminate(): void {
    this.terminated = true
  }

  emit(event: LocalLLMWorkerEvent): void {
    this.onmessage?.({ data: event } as MessageEvent<LocalLLMWorkerEvent>)
  }

  emitError(message: string): void {
    this.onerror?.({ message } as ErrorEvent)
  }

  triggerMessageError(): void {
    this.onmessageerror?.()
  }
}

const MESSAGES: LocalLLMChatMessage[] = [
  { role: 'system', content: 'Tu es un coach d’échecs francophone.' },
  { role: 'user', content: 'Bonjour !' },
]

function lastEvent<T extends LocalLLMWorkerEvent>(events: readonly T[]): T | undefined {
  return events[events.length - 1]
}

function lastPosted(worker: FakeWorker): LocalLLMWorkerRequest {
  const sent = worker.posted[worker.posted.length - 1]
  if (!sent) throw new Error('aucun message envoyé au worker')
  return sent
}

function lastGenerate(worker: FakeWorker): Extract<LocalLLMWorkerRequest, { type: 'generate' }> {
  const sent = lastPosted(worker)
  if (sent.type !== 'generate') throw new Error('message generate attendu')
  return sent
}

function loadRequest(): Extract<LocalLLMWorkerRequest, { type: 'load' }> {
  return {
    type: 'load',
    model: LOCAL_LLM_MODEL,
    revision: LOCAL_LLM_REVISION,
    dtypes: LOCAL_LLM_DTYPES,
    wasmPaths: {
      wasm: 'http://localhost/ort/ort-wasm-simd-threaded.asyncify.wasm',
      mjs: 'http://localhost/ort/ort-wasm-simd-threaded.asyncify.mjs',
    },
    allowWebGPU: true,
  }
}

const WORKER_OPTIONS: LocalLLMWorkerGenerateOptions = {
  maxNewTokens: 16,
  doSample: false,
  repetitionPenalty: 1.1,
}

function generateRequest(id: number): Extract<LocalLLMWorkerRequest, { type: 'generate' }> {
  return { type: 'generate', id, messages: MESSAGES, options: WORKER_OPTIONS }
}

interface CapturedStreamer {
  options?: { callback_function?: (token: string) => void }
}

function makeGenerator(text: string, tokens: string[] = []): ReturnType<typeof vi.fn> {
  return vi.fn(
    async (
      messages: unknown,
      config: { streamer?: CapturedStreamer },
    ) => {
      for (const token of tokens) config.streamer?.options?.callback_function?.(token)
      return [
        {
          generated_text: [...(messages as unknown[]), { role: 'assistant', content: text }],
        },
      ]
    },
  )
}

async function readyClient(): Promise<{ client: LocalLLMClient; worker: FakeWorker }> {
  const client = new LocalLLMClient()
  const loading = client.load()
  const worker = FakeWorker.instances[FakeWorker.instances.length - 1]
  worker.emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
  await loading
  return { client, worker }
}

/** Envoie une génération, lit le message du worker et la termine aussitôt. */
async function sentOptions(options?: LocalLLMGenerateOptions): Promise<LocalLLMWorkerGenerateOptions> {
  const { client, worker } = await readyClient()
  const pending = client.generate(MESSAGES, options)
  const sent = lastGenerate(worker)
  worker.emit({ type: 'result', id: sent.id, text: 'ok' })
  await pending
  return sent.options
}

function staticValueImports(source: string): string[] {
  const found: string[] = []
  const re = /\bimport\s+(?!type\b)(?:[^'"`;]+?)\s+from\s+['"`]([^'"`]+)['"`]/g
  for (const match of source.matchAll(re)) found.push(match[1])
  return found
}

function lastProgress(events: readonly LocalLLMWorkerEvent[]): number {
  const values = events
    .filter((event): event is Extract<LocalLLMWorkerEvent, { type: 'progress' }> => event.type === 'progress')
    .map((event) => event.progress)
  return values.length > 0 ? values[values.length - 1] : -1
}

beforeEach(() => {
  FakeWorker.instances = []
  webllmMocks.reset()
  vi.stubGlobal('Worker', FakeWorker)
  mocks.pipeline.mockReset()
  mocks.env.allowLocalModels = true
  mocks.env.allowRemoteModels = true
  mocks.env.useBrowserCache = false
  mocks.env.useFS = true
  mocks.env.logLevel = 0
  mocks.env.backends.onnx.wasm.proxy = true
  mocks.env.backends.onnx.wasm.numThreads = 4
  mocks.env.backends.onnx.wasm.wasmPaths = undefined
})

afterEach(() => {
  vi.unstubAllGlobals()
  delete (navigator as unknown as { gpu?: unknown }).gpu
  vi.restoreAllMocks()
})

describe('constantes, assets et garde-fous de dépendance', () => {
  it('expose le modèle cible, ses poids et les chemins WASM locaux', () => {
    // Le modèle par défaut est désormais un modèle WebLLM (WebGPU).
    expect(LOCAL_LLM_MODEL).toBe('mlc-ai/Qwen2.5-1.5B-Instruct-q4f16_1-MLC')
    expect(LOCAL_LLM_REVISION).toBe('9bd564b064631febf14deadcac492efb761d60c3')
    expect(LOCAL_LLM_DEFAULT_MODEL_ID).toBe('qwen2.5-1.5b-webllm')
    // Les dtypes historiques décrivent le repli Transformers.js par défaut.
    expect(LOCAL_LLM_TRANSFORMERS_DEFAULT_MODEL_ID).toBe('qwen2.5-0.5b-tf')
    expect(LOCAL_LLM_DTYPES).toEqual({ webgpu: 'q4f16', wasm: 'q8' })
    expect(Object.isFrozen(LOCAL_LLM_DTYPES)).toBe(true)
    // Poids WebLLM du modèle par défaut (880 Mo) et repli WASM (512 Mo).
    expect(LOCAL_LLM_MODEL_BYTES).toBe(880_289_238)
    expect(LOCAL_LLM_WASM_MODEL_BYTES).toBe(512_096_557)
    expect(LOCAL_LLM_WASM_ASSETS).toEqual({
      wasm: 'ort-wasm-simd-threaded.asyncify.wasm',
      mjs: 'ort-wasm-simd-threaded.asyncify.mjs',
    })
    expect(LOCAL_LLM_CACHE_NAME).toBe('transformers-cache')
  })

  it('résout les assets WASM depuis une base fournie, y compris un sous-répertoire', () => {
    expect(resolveLocalLLMAssetUrls('http://localhost:5173/chess/')).toEqual({
      wasm: 'http://localhost:5173/chess/ort/ort-wasm-simd-threaded.asyncify.wasm',
      mjs: 'http://localhost:5173/chess/ort/ort-wasm-simd-threaded.asyncify.mjs',
    })
  })

  it('résout les assets par défaut depuis la base de la page', () => {
    const base = document.baseURI && document.baseURI !== 'about:blank' ? document.baseURI : 'http://localhost/'
    const urls = resolveLocalLLMAssetUrls()
    expect(urls.wasm).toBe(new URL(`ort/${LOCAL_LLM_WASM_ASSETS.wasm}`, base).href)
    expect(urls.mjs).toBe(new URL(`ort/${LOCAL_LLM_WASM_ASSETS.mjs}`, base).href)
  })

  it('retombe sur http://localhost/ pour une base invalide', () => {
    expect(resolveLocalLLMAssetUrls('pas une url')).toEqual({
      wasm: 'http://localhost/ort/ort-wasm-simd-threaded.asyncify.wasm',
      mjs: 'http://localhost/ort/ort-wasm-simd-threaded.asyncify.mjs',
    })
  })

  it('localLLM.ts n’importe aucun module : ni moteur, ni Transformers.js, ni réseau', () => {
    expect(staticValueImports(localLLMSource)).toEqual([])
    expect(localLLMSource).not.toMatch(/from\s+['"][^'"]+['"]/)
    expect(localLLMSource).not.toMatch(/\brequire\s*\(/)
  })

  it('le worker n’importe Transformers.js que dynamiquement et aucun module du moteur', () => {
    expect(staticValueImports(workerSource)).toEqual([])
    expect(workerSource).toMatch(/import\(\s*['"]@huggingface\/transformers['"]\s*\)/)
    // Tous les imports statiques du worker sont des imports de types, effacés
    // à la compilation : aucun code (moteur ou bibliothèque) n'est embarqué.
    const statements = workerSource.match(/^\s*import\s[^;]*?from\s+['"][^'"]+['"]/gm) ?? []
    expect(statements.length).toBeGreaterThan(0)
    for (const statement of statements) expect(statement).toMatch(/^\s*import\s+type\b/)
    const specifiers = [...workerSource.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1])
    expect(new Set(specifiers)).toEqual(new Set(['../lib/localLLM', '@huggingface/transformers']))
    for (const specifier of specifiers) {
      expect(specifier).not.toMatch(/engine|store|chessUtils|chess\.js|miniChat|botChat|stockfish/i)
    }
  })

  it('aucun appel réseau direct dans le client ni dans le worker', () => {
    const sources: Array<[string, string]> = [
      ['localLLM.ts', localLLMSource],
      ['localLLM.worker.ts', workerSource],
    ]
    for (const [name, source] of sources) {
      expect(source, name).not.toMatch(/\bfetch\s*\(/)
      expect(source, name).not.toMatch(/\bXMLHttpRequest\b/)
      expect(source, name).not.toMatch(/\bWebSocket\b/)
      expect(source, name).not.toMatch(/\bEventSource\b/)
      expect(source, name).not.toMatch(/\bsendBeacon\b/)
    }
  })
})

describe('catalogue multi-modèles et chargement sélectif', () => {
  it('expose six modèles distincts (WebLLM + Transformers), figés, avec dépôt et révision épinglés', () => {
    expect(LOCAL_LLM_MODELS.map((model) => model.id)).toEqual([
      'qwen2.5-1.5b-webllm',
      'gemma3-1b-webllm',
      'smollm2-360m-webllm',
      'qwen2.5-0.5b-tf',
      'smollm2-360m-tf',
      'qwen2.5-1.5b-tf',
    ])
    expect(LOCAL_LLM_DEFAULT_MODEL_ID).toBe('qwen2.5-1.5b-webllm')
    expect(Object.isFrozen(LOCAL_LLM_MODELS)).toBe(true)
    expect(new Set(LOCAL_LLM_MODELS.map((m) => m.id)).size).toBe(6)
    expect(new Set(LOCAL_LLM_MODELS.map((m) => m.repo)).size).toBe(6)
    expect(new Set(LOCAL_LLM_MODELS.map((m) => m.revision)).size).toBe(6)
    const webllm = LOCAL_LLM_MODELS.filter(isWebLLMModel)
    const transformers = LOCAL_LLM_MODELS.filter(isTransformersModel)
    expect(webllm.map((m) => m.id)).toEqual([
      'qwen2.5-1.5b-webllm',
      'gemma3-1b-webllm',
      'smollm2-360m-webllm',
    ])
    expect(transformers.map((m) => m.id)).toEqual([
      'qwen2.5-0.5b-tf',
      'smollm2-360m-tf',
      'qwen2.5-1.5b-tf',
    ])
    for (const model of LOCAL_LLM_MODELS) {
      expect(Object.isFrozen(model)).toBe(true)
      expect(Object.isFrozen(model.bytes)).toBe(true)
      expect(model.revision).toMatch(/^[0-9a-f]{40}$/)
      expect(model.label.length).toBeGreaterThan(0)
      expect(model.description.length).toBeGreaterThan(0)
      expect(model.recommendedRamMb).toBeGreaterThan(0)
      expect(model.recommendedDiskMb).toBeGreaterThan(0)
      expect(['light', 'balanced', 'quality']).toContain(model.quality)
      expect(model.bytes.webgpu).toBeGreaterThan(0)
    }
    for (const model of webllm) {
      expect(model.engine).toBe('webllm')
      expect(model.repo).toMatch(/^mlc-ai\//)
      expect(model.webllmModelId.length).toBeGreaterThan(0)
      expect(model.quantization).toBe('q4f16_1')
      expect(model.vramMb).toBeGreaterThan(0)
      expect(model.requiredFeatures).toEqual(['webgpu', 'shader-f16'])
      expect(Object.isFrozen(model.requiredFeatures)).toBe(true)
      // Un modèle WebLLM n'a pas de poids WASM : il exige WebGPU.
      expect(model.bytes.wasm).toBeNull()
      // Chaque repli est un modèle Transformers.js du catalogue.
      expect(isTransformersModel(getLocalLLMModel(model.fallback))).toBe(true)
    }
    for (const model of transformers) {
      expect(model.engine).toBe('transformers')
      expect(model.repo).toMatch(/^onnx-community\//)
      expect(model.dtypes).toEqual({ webgpu: 'q4f16', wasm: 'q8' })
      expect(Object.isFrozen(model.dtypes)).toBe(true)
      expect(model.bytes.wasm).toBeGreaterThan(0)
      expect(model.fallback).toBeNull()
    }
    // Replis attendus : sans WebGPU, le léger Qwen2.5 0.5B ou SmolLM2 360M prend le relais.
    expect(getLocalLLMModel('qwen2.5-1.5b-webllm').fallback).toBe('qwen2.5-0.5b-tf')
    expect(getLocalLLMModel('gemma3-1b-webllm').fallback).toBe('qwen2.5-0.5b-tf')
    expect(getLocalLLMModel('smollm2-360m-webllm').fallback).toBe('smollm2-360m-tf')
    const byId = Object.fromEntries(LOCAL_LLM_MODELS.map((m) => [m.id, m]))
    expect(byId['qwen2.5-1.5b-webllm'].quality).toBe('quality')
    expect(byId['gemma3-1b-webllm'].quality).toBe('balanced')
    expect(byId['smollm2-360m-webllm'].quality).toBe('light')
    expect(byId['qwen2.5-0.5b-tf'].quality).toBe('balanced')
    expect(byId['smollm2-360m-tf'].quality).toBe('light')
    expect(byId['qwen2.5-1.5b-tf'].quality).toBe('quality')
    // Le modèle recommandé (défaut) est bien WebLLM, et sa taille dépasse le repli.
    expect(byId['qwen2.5-1.5b-webllm'].label).toMatch(/recommandé/i)
    expect(byId['qwen2.5-1.5b-webllm'].bytes.webgpu).toBeGreaterThan(byId['qwen2.5-0.5b-tf'].bytes.webgpu)
    const webllmById = Object.fromEntries(webllm.map((m) => [m.id, m]))
    expect(webllmById['qwen2.5-1.5b-webllm'].vramMb).toBeGreaterThan(webllmById['gemma3-1b-webllm'].vramMb)
    expect(webllmById['gemma3-1b-webllm'].vramMb).toBeGreaterThan(webllmById['smollm2-360m-webllm'].vramMb)
    // Les constantes historiques décrivent toujours le modèle par défaut (WebLLM)
    // et les dtypes/poids WASM son repli Transformers.js.
    const fallback = getLocalLLMModel()
    expect(isWebLLMModel(fallback)).toBe(true)
    expect(LOCAL_LLM_MODEL).toBe(fallback.repo)
    expect(LOCAL_LLM_REVISION).toBe(fallback.revision)
    expect(LOCAL_LLM_MODEL_BYTES).toBe(fallback.bytes.webgpu)
    const tfFallback = getLocalLLMModel(LOCAL_LLM_TRANSFORMERS_DEFAULT_MODEL_ID)
    expect(isTransformersModel(tfFallback)).toBe(true)
    expect(LOCAL_LLM_DTYPES).toBe(tfFallback.dtypes)
    expect(LOCAL_LLM_WASM_MODEL_BYTES).toBe(tfFallback.bytes.wasm)
  })

  it('résout une fiche par identifiant (canonique ou historique) et refuse un identifiant inconnu', () => {
    expect(getLocalLLMModel('smollm2-360m-tf')).toBe(LOCAL_LLM_MODELS[4])
    expect(getLocalLLMModel('gemma3-1b-webllm')).toBe(LOCAL_LLM_MODELS[1])
    expect(getLocalLLMModel('qwen2.5-1.5b-tf').repo).toBe('onnx-community/Qwen2.5-1.5B-Instruct')
    // Les identifiants historiques pointent vers le modèle Transformers correspondant.
    expect(getLocalLLMModel('qwen2.5-0.5b')).toBe(getLocalLLMModel('qwen2.5-0.5b-tf'))
    expect(getLocalLLMModel('smollm2-360m')).toBe(getLocalLLMModel('smollm2-360m-tf'))
    expect(getLocalLLMModel('qwen2.5-1.5b')).toBe(getLocalLLMModel('qwen2.5-1.5b-tf'))
    // Sans identifiant, le défaut est le modèle WebLLM recommandé.
    expect(getLocalLLMModel(null)).toBe(getLocalLLMModel('qwen2.5-1.5b-webllm'))
    expect(getLocalLLMModel(undefined)).toBe(getLocalLLMModel('qwen2.5-1.5b-webllm'))
    for (const valid of [
      'qwen2.5-1.5b-webllm',
      'gemma3-1b-webllm',
      'smollm2-360m-webllm',
      'qwen2.5-0.5b-tf',
      'smollm2-360m-tf',
      'qwen2.5-1.5b-tf',
      'qwen2.5-0.5b',
      'smollm2-360m',
      'qwen2.5-1.5b',
    ]) {
      expect(isLocalLLMModelId(valid), valid).toBe(true)
    }
    for (const invalid of ['', 'Qwen2.5-0.5B', 'gpt', 'gemma3-1b', 'onnx-community/Qwen2.5-0.5B-Instruct', 'mlc-ai/Qwen2.5-1.5B-Instruct-q4f16_1-MLC', null, undefined, 42]) {
      expect(isLocalLLMModelId(invalid)).toBe(false)
    }
    expect(() => getLocalLLMModel('inconnu')).toThrow(LocalLLMError)
    try {
      getLocalLLMModel('inconnu')
    } catch (error) {
      expect(error).toMatchObject({ code: 'invalid-input' })
    }
  })

  it('résout le modèle exécutable selon WebGPU et shader-f16, sans jamais exécuter un WebLLM sans capacités', () => {
    const noGpu = { webgpu: false, shaderF16: false }
    const gpuNoF16 = { webgpu: true, shaderF16: false }
    const gpuFull = { webgpu: true, shaderF16: true }

    expect(resolveLocalLLMModel(null, noGpu).id).toBe('qwen2.5-0.5b-tf')
    expect(resolveLocalLLMModel(undefined, noGpu).id).toBe('qwen2.5-0.5b-tf')
    expect(resolveLocalLLMModel('qwen2.5-1.5b-webllm', noGpu).id).toBe('qwen2.5-0.5b-tf')
    expect(resolveLocalLLMModel('gemma3-1b-webllm', noGpu).id).toBe('qwen2.5-0.5b-tf')
    expect(resolveLocalLLMModel('smollm2-360m-webllm', noGpu).id).toBe('smollm2-360m-tf')
    expect(resolveLocalLLMModel('qwen2.5-1.5b-webllm', gpuNoF16).id).toBe('qwen2.5-0.5b-tf')
    expect(resolveLocalLLMModel('smollm2-360m-webllm', gpuNoF16).id).toBe('smollm2-360m-tf')
    expect(resolveLocalLLMModel('qwen2.5-1.5b-webllm', { webgpu: false, shaderF16: true }).id).toBe('qwen2.5-0.5b-tf')

    expect(resolveLocalLLMModel(null, gpuFull).id).toBe('qwen2.5-1.5b-webllm')
    expect(resolveLocalLLMModel('gemma3-1b-webllm', gpuFull).id).toBe('gemma3-1b-webllm')
    expect(resolveLocalLLMModel('smollm2-360m-webllm', gpuFull).id).toBe('smollm2-360m-webllm')
    // Un modèle Transformers reste inchangé, avec ou sans WebGPU/shader-f16.
    for (const capability of [noGpu, gpuNoF16, gpuFull]) {
      expect(resolveLocalLLMModel('qwen2.5-0.5b-tf', capability).id).toBe('qwen2.5-0.5b-tf')
      expect(resolveLocalLLMModel('smollm2-360m-tf', capability).id).toBe('smollm2-360m-tf')
      expect(resolveLocalLLMModel('qwen2.5-1.5b-tf', capability).id).toBe('qwen2.5-1.5b-tf')
    }
    // Un repli WebLLM ne pointe jamais vers un autre WebLLM.
    for (const model of LOCAL_LLM_MODELS.filter(isWebLLMModel)) {
      expect(isTransformersModel(getLocalLLMModel(model.fallback))).toBe(true)
    }
  })

  it('load(modelId) envoie le dépôt et la révision du modèle choisi et met à jour l’état', async () => {
    const client = new LocalLLMClient()
    const states: LocalLLMState[] = []
    client.onStatus((state) => states.push(state))

    const loading = client.load('smollm2-360m-tf')
    expect(FakeWorker.instances).toHaveLength(1)
    const worker = FakeWorker.instances[0]
    const message = worker.posted[0]
    expect(message).toMatchObject({
      type: 'load',
      model: 'onnx-community/SmolLM2-360M-Instruct-ONNX',
      revision: 'fe7c7db4c8921c9e3fa1c65cfd296fb3b1b1a8f9',
      dtypes: { webgpu: 'q4f16', wasm: 'q8' },
      allowWebGPU: true,
    })
    expect(client.selectedModel).toBe('smollm2-360m-tf')
    expect(client.state.modelId).toBe('smollm2-360m-tf')
    expect(client.state.selectedModel).toBe('smollm2-360m-tf')
    expect(client.state).toMatchObject({ status: 'loading', progress: 0, error: null })

    worker.emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await loading
    expect(client.state).toMatchObject({
      status: 'ready',
      modelId: 'smollm2-360m-tf',
      selectedModel: 'smollm2-360m-tf',
      device: 'wasm',
      engine: 'transformers',
      effectiveModelId: 'smollm2-360m-tf',
    })
    expect(states[states.length - 1].selectedModel).toBe('smollm2-360m-tf')

    // Idempotent pour le même modèle : aucun nouveau worker.
    await client.load('smollm2-360m-tf')
    expect(FakeWorker.instances).toHaveLength(1)

    // Un identifiant inconnu est refusé sans toucher au worker ni à l’état.
    await expect(client.load('modele-inexistant')).rejects.toMatchObject({ code: 'invalid-input' })
    expect(FakeWorker.instances).toHaveLength(1)
    expect(client.state).toMatchObject({ status: 'ready', selectedModel: 'smollm2-360m-tf' })
    expect(worker.terminated).toBe(false)
  })

  it('changer de modèle libère l’ancien worker et charge le nouveau dépôt', async () => {
    const { client, worker } = await readyClient()
    // Sans WebGPU dans jsdom, le défaut WebLLM est exécuté par son repli Transformers.
    expect(client.selectedModel).toBe('qwen2.5-1.5b-webllm')

    const switching = client.load('qwen2.5-1.5b-tf')
    expect(worker.terminated).toBe(true)
    expect(FakeWorker.instances).toHaveLength(2)
    const next = FakeWorker.instances[1]
    expect(next.posted[0]).toMatchObject({
      type: 'load',
      model: 'onnx-community/Qwen2.5-1.5B-Instruct',
      revision: 'd54957e3af1be04546436e874a60fe386041b244',
    })
    expect(client.status).toBe('loading')
    expect(client.state).toMatchObject({
      modelId: 'qwen2.5-1.5b-tf',
      selectedModel: 'qwen2.5-1.5b-tf',
      progress: 0,
      device: null,
    })

    next.emit({ type: 'ready', device: 'webgpu', dtype: 'q4f16' })
    await switching
    expect(client.state).toMatchObject({
      status: 'ready',
      modelId: 'qwen2.5-1.5b-tf',
      selectedModel: 'qwen2.5-1.5b-tf',
      device: 'webgpu',
      effectiveModelId: 'qwen2.5-1.5b-tf',
    })
  })

  it('un chargement remplacé par un autre modèle rejette le premier en disposed', async () => {
    const client = new LocalLLMClient()
    const first = client.load('qwen2.5-0.5b-tf')
    const firstExpectation = expect(first).rejects.toMatchObject({ code: 'disposed' })
    const second = client.load('smollm2-360m-tf')
    await firstExpectation

    expect(FakeWorker.instances).toHaveLength(2)
    expect(FakeWorker.instances[0].terminated).toBe(true)
    const worker = FakeWorker.instances[1]
    expect(worker.posted[0]).toMatchObject({ type: 'load', model: 'onnx-community/SmolLM2-360M-Instruct-ONNX' })
    worker.emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await second
    expect(client.state).toMatchObject({ status: 'ready', selectedModel: 'smollm2-360m-tf' })
  })

  it('load() sans argument recharge le modèle sélectionné, y compris après dispose()', async () => {
    const client = new LocalLLMClient()
    const first = client.load('smollm2-360m-tf')
    FakeWorker.instances[0].emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await first
    expect(client.selectedModel).toBe('smollm2-360m-tf')

    client.dispose()
    expect(client.status).toBe('idle')
    expect(client.state.selectedModel).toBe('smollm2-360m-tf')

    const reload = client.load()
    expect(FakeWorker.instances).toHaveLength(2)
    expect(FakeWorker.instances[1].posted[0]).toMatchObject({
      type: 'load',
      model: 'onnx-community/SmolLM2-360M-Instruct-ONNX',
    })
    FakeWorker.instances[1].emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await reload
    expect(client.status).toBe('ready')
  })

  it('refuse un modèle inconnu dès l’appel sans créer de worker', async () => {
    const client = new LocalLLMClient()
    await expect(client.load('gpt-4o' as LocalLLMModelId)).rejects.toBeInstanceOf(LocalLLMError)
    await expect(client.load('gpt-4o' as LocalLLMModelId)).rejects.toMatchObject({ code: 'invalid-input' })
    expect(FakeWorker.instances).toHaveLength(0)
    expect(client.status).toBe('idle')
    expect(client.selectedModel).toBe('qwen2.5-1.5b-webllm')
  })
})

describe('WebGPU et chargement WebLLM', () => {
  it('détecte WebGPU et shader-f16 sans jamais lever', async () => {
    await expect(detectLocalLLMWebGPU()).resolves.toEqual({ webgpu: false, shaderF16: false })

    stubWebGPU({ adapter: false })
    await expect(detectLocalLLMWebGPU()).resolves.toEqual({ webgpu: false, shaderF16: false })

    stubWebGPU({ shaderF16: false })
    await expect(detectLocalLLMWebGPU()).resolves.toEqual({ webgpu: true, shaderF16: false })

    stubWebGPU()
    await expect(detectLocalLLMWebGPU()).resolves.toEqual({ webgpu: true, shaderF16: true })

    Object.defineProperty(navigator, 'gpu', {
      configurable: true,
      value: { requestAdapter: () => { throw new Error('contexte perdu') } },
    })
    await expect(detectLocalLLMWebGPU()).resolves.toEqual({ webgpu: false, shaderF16: false })
  })

  it('charge un modèle WebLLM dans le worker WebGPU avec la révision du catalogue épinglée', async () => {
    stubWebGPU()
    const client = new LocalLLMClient()
    const states: LocalLLMState[] = []
    client.onStatus((state) => states.push(state))

    const loading = client.load('gemma3-1b-webllm')
    await vi.waitFor(() => {
      expect(webllmMocks.create).toHaveBeenCalledTimes(1)
    })

    const worker = FakeWorker.instances[0]
    expect(worker).toBeTruthy()
    expect(String(worker.url)).toMatch(/webllm\.worker/)
    expect(worker.options?.type).toBe('module')
    expect(worker.options?.name).toBe('chess-studio-webllm')

    const [passedWorker, modelId, config] = webllmMocks.create.mock.calls[0] as [
      unknown,
      string,
      { appConfig?: { model_list?: Array<{ model_id?: string; model?: string }> }; initProgressCallback?: unknown },
    ]
    expect(passedWorker).toBe(worker)
    expect(modelId).toBe('gemma3-1b-it-q4f16_1-MLC')
    expect(typeof config.initProgressCallback).toBe('function')
    const record = config.appConfig?.model_list?.find((entry) => entry.model_id === modelId)
    // L'URL distante est figée sur la révision du catalogue, jamais sur `main`.
    expect(record?.model).toBe(
      'https://huggingface.co/mlc-ai/gemma3-1b-it-q4f16_1-MLC/resolve/0f6103ed635931ff91a95db543365f0a77cbfb7d/',
    )

    await loading
    expect(client.state).toMatchObject({
      status: 'ready',
      modelId: 'gemma3-1b-webllm',
      selectedModel: 'gemma3-1b-webllm',
      effectiveModelId: 'gemma3-1b-webllm',
      engine: 'webllm',
      device: 'webgpu',
      progress: 1,
      file: null,
      error: null,
    })
    // La progression WebLLM est relayée pendant le chargement, sans régresser.
    expect(states.some((s) => s.status === 'loading' && s.progress === 0.5 && s.file === 'Chargement du modèle WebLLM')).toBe(true)
    expect(states.some((s) => s.engine === 'webllm' && s.effectiveModelId === 'gemma3-1b-webllm')).toBe(true)

    // Idempotent pour le même modèle : aucun second worker ni second moteur.
    await client.load('gemma3-1b-webllm')
    expect(FakeWorker.instances).toHaveLength(1)
    expect(webllmMocks.create).toHaveBeenCalledTimes(1)
  })

  it('sans WebGPU, un modèle WebLLM bascule sur son repli Transformers.js sans importer WebLLM', async () => {
    const client = new LocalLLMClient()
    const loading = client.load('gemma3-1b-webllm')
    expect(FakeWorker.instances).toHaveLength(1)
    const worker = FakeWorker.instances[0]
    expect(String(worker.url)).toMatch(/localLLM\.worker/)
    expect(worker.posted[0]).toMatchObject({
      type: 'load',
      model: 'onnx-community/Qwen2.5-0.5B-Instruct',
    })
    expect(client.state).toMatchObject({
      status: 'loading',
      modelId: 'gemma3-1b-webllm',
      selectedModel: 'gemma3-1b-webllm',
      effectiveModelId: 'qwen2.5-0.5b-tf',
      engine: 'transformers',
    })
    expect(webllmMocks.create).not.toHaveBeenCalled()

    worker.emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await loading
    expect(client.state).toMatchObject({
      status: 'ready',
      modelId: 'gemma3-1b-webllm',
      selectedModel: 'gemma3-1b-webllm',
      effectiveModelId: 'qwen2.5-0.5b-tf',
      engine: 'transformers',
      device: 'wasm',
    })
  })

  it('sans WebGPU, le repli d’un WebLLM léger reste le SmolLM2 Transformers correspondant', async () => {
    const client = new LocalLLMClient()
    const loading = client.load('smollm2-360m-webllm')
    const worker = FakeWorker.instances[0]
    expect(worker.posted[0]).toMatchObject({
      type: 'load',
      model: 'onnx-community/SmolLM2-360M-Instruct-ONNX',
    })
    expect(client.state).toMatchObject({
      effectiveModelId: 'smollm2-360m-tf',
      engine: 'transformers',
    })
    expect(webllmMocks.create).not.toHaveBeenCalled()
    worker.emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await loading
    expect(client.state.effectiveModelId).toBe('smollm2-360m-tf')
  })

  it('WebGPU sans shader-f16 : le WebLLM demandé retombe sur Transformers.js, sans créer de worker WebLLM', async () => {
    stubWebGPU({ shaderF16: false })
    const client = new LocalLLMClient()
    const loading = client.load('qwen2.5-1.5b-webllm')
    await vi.waitFor(() => {
      expect(FakeWorker.instances).toHaveLength(1)
    })
    const worker = FakeWorker.instances[0]
    expect(String(worker.url)).toMatch(/localLLM\.worker/)
    expect(worker.posted[0]).toMatchObject({
      type: 'load',
      model: 'onnx-community/Qwen2.5-0.5B-Instruct',
    })
    expect(webllmMocks.create).not.toHaveBeenCalled()
    expect(client.state).toMatchObject({
      selectedModel: 'qwen2.5-1.5b-webllm',
      effectiveModelId: 'qwen2.5-0.5b-tf',
      engine: 'transformers',
    })
    worker.emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await loading
    expect(client.state.status).toBe('ready')
    expect(client.state.effectiveModelId).toBe('qwen2.5-0.5b-tf')
  })

  it('un chargement WebLLM en échec backend retente une seule fois sur le repli Transformers.js', async () => {
    stubWebGPU()
    webllmMocks.create.mockRejectedValueOnce(new Error('WebGPU device lost'))
    const client = new LocalLLMClient()

    const loading = client.load('smollm2-360m-webllm')
    await vi.waitFor(() => {
      expect(FakeWorker.instances).toHaveLength(2)
    })
    const [first, second] = FakeWorker.instances
    expect(String(first.url)).toMatch(/webllm\.worker/)
    expect(first.terminated).toBe(true)
    expect(String(second.url)).toMatch(/localLLM\.worker/)
    expect(second.posted[0]).toMatchObject({
      type: 'load',
      model: 'onnx-community/SmolLM2-360M-Instruct-ONNX',
    })
    expect(client.state).toMatchObject({
      status: 'loading',
      selectedModel: 'smollm2-360m-webllm',
      effectiveModelId: 'smollm2-360m-tf',
      engine: 'transformers',
    })

    second.emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await loading
    expect(client.state).toMatchObject({
      status: 'ready',
      selectedModel: 'smollm2-360m-webllm',
      effectiveModelId: 'smollm2-360m-tf',
      engine: 'transformers',
      device: 'wasm',
      error: null,
    })
    expect(webllmMocks.create).toHaveBeenCalledTimes(1)
  })

  it('un chargement WebLLM en échec réseau ne retombe pas sur Transformers pour masquer l’erreur', async () => {
    stubWebGPU()
    webllmMocks.create.mockRejectedValueOnce(new Error('Failed to fetch'))
    const client = new LocalLLMClient()
    const loading = client.load('gemma3-1b-webllm')
    await expect(loading).rejects.toMatchObject({ code: 'network' })

    expect(FakeWorker.instances).toHaveLength(1)
    expect(FakeWorker.instances[0].terminated).toBe(true)
    expect(webllmMocks.calls).toHaveLength(0)
    expect(client.state).toMatchObject({
      status: 'error',
      device: null,
      engine: null,
      effectiveModelId: null,
    })
    expect(client.state.error).toMatch(/Téléchargement du modèle local impossible/)
  })

  it('génère en flux avec le moteur WebLLM et transmet les options bornées', async () => {
    stubWebGPU()
    const client = new LocalLLMClient()
    const loading = client.load('smollm2-360m-webllm')
    await vi.waitFor(() => {
      expect(webllmMocks.create).toHaveBeenCalledTimes(1)
    })
    await loading
    const engine = webllmMocks.calls[0].engine
    engine.chat.completions.create.mockImplementation(async () => (async function* () {
      yield { choices: [{ delta: { content: 'Bon' } }] }
      yield { choices: [{ delta: {} }] }
      yield { choices: [{ delta: { content: 'jour' } }] }
    })())

    const tokens: string[] = []
    const text = await client.generate(MESSAGES, {
      maxNewTokens: 32,
      temperature: 0.4,
      topP: 0.9,
      repetitionPenalty: 1.1,
      doSample: true,
      onToken: (token) => tokens.push(token),
    })
    expect(text).toBe('Bonjour')
    expect(tokens).toEqual(['Bon', 'jour'])
    const request = engine.chat.completions.create.mock.calls[0][0] as Record<string, unknown>
    expect(request).toMatchObject({
      messages: MESSAGES,
      stream: true,
      max_tokens: 32,
      temperature: 0.4,
      top_p: 0.9,
      repetition_penalty: 1.1,
    })
  })

  it('annule une génération WebLLM via interruptGenerate et rejette en aborted', async () => {
    stubWebGPU()
    const client = new LocalLLMClient()
    const loading = client.load('smollm2-360m-webllm')
    await vi.waitFor(() => {
      expect(webllmMocks.create).toHaveBeenCalledTimes(1)
    })
    await loading
    const engine = webllmMocks.calls[0].engine
    let release!: (stream: AsyncIterable<unknown>) => void
    engine.chat.completions.create.mockImplementation(
      () => new Promise<AsyncIterable<unknown>>((resolve) => { release = resolve }),
    )

    const controller = new AbortController()
    const pending = client.generate(MESSAGES, { signal: controller.signal })
    await flushMicrotasks()
    controller.abort()
    await expect(pending).rejects.toMatchObject({ code: 'aborted' })
    expect(engine.interruptGenerate).toHaveBeenCalledTimes(1)
    release((async function* () {
      yield { choices: [{ delta: { content: 'trop tard' } }] }
    })())
    await flushMicrotasks()
    // Le client reste utilisable pour une génération suivante.
    engine.chat.completions.create.mockImplementation(async () => (async function* () {
      yield { choices: [{ delta: { content: 'ok' } }] }
    })())
    await expect(client.generate(MESSAGES)).resolves.toBe('ok')
  })
})

describe('LocalLLMClient — états et cycle de chargement', () => {
  it('expose un singleton localLLM inactif et un abonnement désinscriptible', () => {
    expect(localLLM).toBeInstanceOf(LocalLLMClient)
    expect(localLLM.status).toBe('idle')
    const unsubscribe = localLLM.onStatus(() => {})
    expect(typeof unsubscribe).toBe('function')
    unsubscribe()
    // Un abonnement non-fonctionnel est ignoré sans lever.
    expect(typeof localLLM.onStatus(null as unknown as () => void)).toBe('function')
  })

  it('LocalLLMError porte un code et un nom d’abandon pour aborted/disposed', () => {
    const aborted = new LocalLLMError('aborted', 'Génération annulée.')
    expect(aborted).toBeInstanceOf(Error)
    expect(aborted.code).toBe('aborted')
    expect(aborted.name).toBe('AbortError')
    expect(new LocalLLMError('disposed', 'Libéré.').name).toBe('AbortError')
    expect(new LocalLLMError('network', 'Réseau.').name).toBe('LocalLLMError')
  })

  it('démarre idle, charge dans un worker module et expose la progression', async () => {
    const client = new LocalLLMClient()
    const states: LocalLLMState[] = []
    const unsubscribe = client.onStatus((state) => states.push(state))

    expect(client.status).toBe('idle')
    expect(client.state).toMatchObject({ status: 'idle', progress: null, device: null, error: null })
    expect(Object.isFrozen(client.state)).toBe(true)
    expect(states).toEqual([]) // pas d'appel à l'inscription

    const loading = client.load()
    expect(client.status).toBe('loading')
    expect(FakeWorker.instances).toHaveLength(1)
    const worker = FakeWorker.instances[0]
    expect(worker.options?.type).toBe('module')
    expect(String(worker.url)).toMatch(/localLLM\.worker/)

    const message = worker.posted[0]
    expect(message.type).toBe('load')
    if (message.type !== 'load') throw new Error('message load attendu')
    // Sans WebGPU, le modèle WebLLM par défaut est exécuté par son repli Transformers.js.
    expect(client.state.selectedModel).toBe('qwen2.5-1.5b-webllm')
    expect(client.state.effectiveModelId).toBe('qwen2.5-0.5b-tf')
    expect(client.state.engine).toBe('transformers')
    expect(message.model).toBe('onnx-community/Qwen2.5-0.5B-Instruct')
    expect(message.dtypes).toEqual({ webgpu: 'q4f16', wasm: 'q8' })
    expect(message.allowWebGPU).toBe(true)
    expect(message.wasmPaths.wasm).toMatch(/\/ort\/ort-wasm-simd-threaded\.asyncify\.wasm$/)
    expect(message.wasmPaths.mjs).toMatch(/\/ort\/ort-wasm-simd-threaded\.asyncify\.mjs$/)

    // Un second appel pendant le chargement ne recrée pas de worker.
    const second = client.load()
    expect(second).toBe(loading)
    expect(FakeWorker.instances).toHaveLength(1)

    worker.emit({ type: 'progress', progress: 0.42, file: 'onnx/model_q4f16.onnx' })
    expect(client.state.progress).toBe(0.42)
    expect(client.state.file).toBe('onnx/model_q4f16.onnx')

    worker.emit({ type: 'ready', device: 'webgpu', dtype: 'q4f16' })
    await loading
    expect(client.status).toBe('ready')
    expect(client.state).toMatchObject({
      status: 'ready',
      progress: 1,
      device: 'webgpu',
      error: null,
      engine: 'transformers',
      effectiveModelId: 'qwen2.5-0.5b-tf',
    })
    expect(states.map((s) => s.status)).toEqual(['loading', 'loading', 'ready'])
    expect(states[states.length - 1].device).toBe('webgpu')

    // Une fois prêt, load() est un no-op sans nouveau worker.
    await client.load()
    expect(FakeWorker.instances).toHaveLength(1)
    unsubscribe()
  })

  it('notifie chaque changement, respecte le désabonnement et isole un auditeur défaillant', async () => {
    const client = new LocalLLMClient()
    const seen: string[] = []
    const off = client.onStatus((state) => seen.push(state.status))
    const offBroken = client.onStatus(() => {
      throw new Error('auditeur cassé')
    })

    const loading = client.load()
    const worker = FakeWorker.instances[0]
    expect(seen).toEqual(['loading'])

    worker.emit({ type: 'progress', progress: 0.1, file: 'a' })
    expect(seen).toEqual(['loading', 'loading'])
    // Même progression + même fichier : aucun changement, aucune notification.
    worker.emit({ type: 'progress', progress: 0.1, file: 'a' })
    expect(seen).toEqual(['loading', 'loading'])

    off()
    worker.emit({ type: 'progress', progress: 0.2, file: 'b' })
    expect(seen).toEqual(['loading', 'loading'])

    // L'auditeur défaillant n'empêche ni l'état d'avancer ni les autres auditeurs.
    const other = client.onStatus((state) => seen.push(`autre:${state.status}`))
    worker.emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await loading
    expect(client.status).toBe('ready')
    expect(seen[seen.length - 1]).toBe('autre:ready')
    other()
    offBroken()
  })

  it('borne la progression entre 0 et 1 et ignore les événements hors chargement', async () => {
    const client = new LocalLLMClient()
    const loading = client.load()
    const worker = FakeWorker.instances[0]

    worker.emit({ type: 'progress', progress: 7, file: 'a' })
    expect(client.state.progress).toBe(1)
    worker.emit({ type: 'progress', progress: -3, file: 'b' })
    expect(client.state.progress).toBe(0)
    worker.emit({ type: 'progress', progress: Number.NaN, file: 'c' })
    expect(client.state.progress).toBe(0)

    worker.emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await loading
    worker.emit({ type: 'progress', progress: 0.2, file: 'd' })
    expect(client.state.progress).toBe(1)
    expect(client.state.file).toBeNull()
  })

  it('passe en error sur échec de chargement puis permet un nouvel essai', async () => {
    const client = new LocalLLMClient()
    const first = client.load()
    const firstExpectation = expect(first).rejects.toMatchObject({ code: 'network' })
    const worker = FakeWorker.instances[0]
    worker.emit({ type: 'load-error', code: 'network', message: 'Téléchargement impossible.' })

    await firstExpectation
    expect(client.status).toBe('error')
    expect(client.state.error).toBe('Téléchargement impossible.')
    expect(worker.terminated).toBe(true)

    const retry = client.load()
    expect(FakeWorker.instances).toHaveLength(2)
    const second = FakeWorker.instances[1]
    second.emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await retry
    expect(client.status).toBe('ready')
    expect(client.state.device).toBe('wasm')
  })

  it('passe en unsupported sur événement du worker et termine le worker', async () => {
    const client = new LocalLLMClient()
    const loading = client.load()
    const expectation = expect(loading).rejects.toMatchObject({ code: 'unsupported' })
    const worker = FakeWorker.instances[0]
    worker.emit({ type: 'unsupported', message: 'navigateur trop ancien' })
    await expectation
    expect(client.status).toBe('unsupported')
    expect(client.state.error).toBe('navigateur trop ancien')
    expect(worker.terminated).toBe(true)
  })

  it('signale unsupported sans Worker et rejette generate', async () => {
    vi.stubGlobal('Worker', undefined)
    const client = new LocalLLMClient()
    expect(client.isSupported()).toBe(false)

    await expect(client.load()).rejects.toMatchObject({ code: 'unsupported' })
    expect(client.status).toBe('unsupported')
    expect(client.state.error).toContain('Worker')

    await expect(client.generate(MESSAGES)).rejects.toBeInstanceOf(LocalLLMError)
    await expect(client.generate(MESSAGES)).rejects.toMatchObject({ code: 'unsupported' })
  })

  it('passe en error si le worker plante (onerror)', async () => {
    const client = new LocalLLMClient()
    const loading = client.load()
    const expectation = expect(loading).rejects.toMatchObject({ code: 'worker' })
    const worker = FakeWorker.instances[0]
    worker.emitError('boom')
    await expectation
    expect(client.status).toBe('error')
    expect(client.state.error).toContain('boom')
    expect(worker.terminated).toBe(true)
  })

  it('passe en error sur onmessageerror du worker', async () => {
    const client = new LocalLLMClient()
    const loading = client.load()
    const expectation = expect(loading).rejects.toMatchObject({ code: 'worker' })
    FakeWorker.instances[0].triggerMessageError()
    await expectation
    expect(client.status).toBe('error')
    expect(FakeWorker.instances[0].terminated).toBe(true)
  })

  it('dispose() rejette un chargement en cours et revient à idle', async () => {
    const client = new LocalLLMClient()
    const loading = client.load()
    const expectation = expect(loading).rejects.toMatchObject({ code: 'disposed' })
    const worker = FakeWorker.instances[0]
    client.dispose()
    await expectation
    expect(worker.terminated).toBe(true)
    expect(client.status).toBe('idle')
    expect(client.state.progress).toBeNull()
  })
})

describe('LocalLLMClient — messages et validation des options', () => {
  it('rejette generate avant chargement avec not-ready', async () => {
    const client = new LocalLLMClient()
    await expect(client.generate(MESSAGES)).rejects.toMatchObject({ code: 'not-ready' })
  })

  it('normalise les messages : rôles valides, contenu conservé, champs superflus retirés', async () => {
    const { client, worker } = await readyClient()
    const messy = [
      { role: 'system', content: 'Tu es Ada.', ts: 1, name: 'x' },
      { role: 'user', content: '  Bonjour  ' },
      { role: 'assistant', content: 'Salut.' },
    ] as unknown as LocalLLMChatMessage[]
    const pending = client.generate(messy)
    const sent = lastGenerate(worker)
    expect(sent.messages).toEqual([
      { role: 'system', content: 'Tu es Ada.' },
      { role: 'user', content: '  Bonjour  ' },
      { role: 'assistant', content: 'Salut.' },
    ])
    for (const message of sent.messages) {
      expect(Object.keys(message).sort()).toEqual(['content', 'role'])
    }
    worker.emit({ type: 'result', id: sent.id, text: 'ok' })
    await expect(pending).resolves.toBe('ok')
  })

  it('refuse les messages invalides sans bloquer le client', async () => {
    const { client, worker } = await readyClient()
    const invalid: unknown[] = [
      null,
      undefined,
      'texte',
      42,
      {},
      [],
      [null],
      [{ role: 'user' }],
      [{ content: 'x' }],
      [{ role: 'tool', content: 'x' }],
      [{ role: 'user', content: 42 }],
      [{ role: 'user', content: '   ' }],
    ]
    for (const input of invalid) {
      await expect(client.generate(input as LocalLLMChatMessage[])).rejects.toMatchObject({
        code: 'invalid-input',
      })
    }
    // Rien n'a été envoyé au worker et une génération valide reste possible.
    expect(worker.posted.filter((m) => m.type === 'generate')).toHaveLength(0)
    const pending = client.generate(MESSAGES)
    const sent = lastGenerate(worker)
    worker.emit({ type: 'result', id: sent.id, text: 'ok' })
    await expect(pending).resolves.toBe('ok')
  })

  it('applique les valeurs par défaut des options', async () => {
    const defaults: LocalLLMWorkerGenerateOptions = {
      maxNewTokens: 128,
      doSample: true,
      temperature: 0.7,
      topP: 0.9,
      repetitionPenalty: 1.1,
    }
    expect(await sentOptions()).toEqual(defaults)
    expect(await sentOptions({})).toEqual(defaults)
  })

  it('borne chaque option et retombe sur le défaut pour les valeurs non finies', async () => {
    expect(
      await sentOptions({ maxNewTokens: 9999, temperature: 9, topP: 3, repetitionPenalty: 10 }),
    ).toEqual({ maxNewTokens: 512, doSample: true, temperature: 2, topP: 1, repetitionPenalty: 2 })

    expect(
      await sentOptions({ maxNewTokens: 0, temperature: -1, topP: 0, repetitionPenalty: 0 }),
    ).toEqual({ maxNewTokens: 1, doSample: false, repetitionPenalty: 1 })

    expect(
      await sentOptions({
        maxNewTokens: Number.NaN,
        temperature: Number.POSITIVE_INFINITY,
        topP: Number.NaN,
        repetitionPenalty: Number.NaN,
      }),
    ).toEqual({ maxNewTokens: 128, doSample: true, temperature: 0.7, topP: 0.9, repetitionPenalty: 1.1 })

    expect(await sentOptions({ maxNewTokens: 12.6 })).toMatchObject({ maxNewTokens: 13 })
  })

  it('doSample pilote la présence de temperature et topP', async () => {
    expect(await sentOptions({ temperature: 0.4, doSample: false })).toEqual({
      maxNewTokens: 128,
      doSample: false,
      repetitionPenalty: 1.1,
    })
    expect(await sentOptions({ temperature: 0, doSample: true })).toEqual({
      maxNewTokens: 128,
      doSample: true,
      temperature: 0,
      topP: 0.9,
      repetitionPenalty: 1.1,
    })
    // Température nulle sans doSample explicite : génération déterministe.
    expect(await sentOptions({ temperature: 0 })).toEqual({
      maxNewTokens: 128,
      doSample: false,
      repetitionPenalty: 1.1,
    })
  })

  it('transmet messages et options normalisées, relaie les jetons et le résultat', async () => {
    const { client, worker } = await readyClient()
    const tokens: string[] = []
    const pending = client.generate(MESSAGES, {
      maxNewTokens: 999,
      temperature: 0,
      topP: 0.7,
      repetitionPenalty: 1.3,
      onToken: (token) => tokens.push(token),
    })
    const sent = lastGenerate(worker)
    expect(sent.messages).toEqual(MESSAGES)
    expect(sent.options).toEqual({
      maxNewTokens: 512,
      doSample: false,
      repetitionPenalty: 1.3,
    })

    worker.emit({ type: 'token', id: sent.id, token: 'Salut' })
    worker.emit({ type: 'token', id: sent.id, token: ' !' })
    worker.emit({ type: 'result', id: sent.id, text: 'Salut !' })

    await expect(pending).resolves.toBe('Salut !')
    expect(tokens).toEqual(['Salut', ' !'])
  })

  it('ignore les jetons et résultats d’une autre génération', async () => {
    const { client, worker } = await readyClient()
    const tokens: string[] = []
    const pending = client.generate(MESSAGES, { onToken: (token) => tokens.push(token) })
    const sent = lastGenerate(worker)

    worker.emit({ type: 'token', id: sent.id + 50, token: 'intrus' })
    worker.emit({ type: 'result', id: sent.id + 50, text: 'faux' })
    worker.emit({ type: 'token', id: sent.id, token: 'vrai' })
    worker.emit({ type: 'result', id: sent.id, text: 'vrai' })

    await expect(pending).resolves.toBe('vrai')
    expect(tokens).toEqual(['vrai'])
  })

  it('un onToken défaillant n’interrompt pas la génération', async () => {
    const { client, worker } = await readyClient()
    const pending = client.generate(MESSAGES, {
      onToken: () => {
        throw new Error('affichage cassé')
      },
    })
    const sent = lastGenerate(worker)
    worker.emit({ type: 'token', id: sent.id, token: 'A' })
    worker.emit({ type: 'result', id: sent.id, text: 'A' })
    await expect(pending).resolves.toBe('A')
  })

  it('refuse une seconde génération simultanée avec busy', async () => {
    const { client, worker } = await readyClient()
    const first = client.generate(MESSAGES)
    await expect(client.generate(MESSAGES)).rejects.toMatchObject({ code: 'busy' })
    const sent = lastGenerate(worker)
    worker.emit({ type: 'result', id: sent.id, text: 'ok' })
    await expect(first).resolves.toBe('ok')
  })

  it('annule via AbortSignal, envoie cancel et ignore un résultat tardif', async () => {
    const { client, worker } = await readyClient()
    const controller = new AbortController()
    const pending = client.generate(MESSAGES, { signal: controller.signal })
    const sent = lastGenerate(worker)

    const expectation = expect(pending).rejects.toMatchObject({ code: 'aborted' })
    controller.abort()
    await expectation
    expect(worker.posted.some((m) => m.type === 'cancel' && m.id === sent.id)).toBe(true)

    // Un résultat qui arrive après l'annulation est ignoré sans erreur.
    worker.emit({ type: 'result', id: sent.id, text: 'trop tard' })

    // Le client reste utilisable pour la génération suivante.
    const next = client.generate(MESSAGES)
    const nextSent = lastGenerate(worker)
    expect(nextSent.id).not.toBe(sent.id)
    worker.emit({ type: 'result', id: nextSent.id, text: 'encore' })
    await expect(next).resolves.toBe('encore')
  })

  it('rejette immédiatement si le signal est déjà annulé', async () => {
    const { client, worker } = await readyClient()
    const controller = new AbortController()
    controller.abort()
    await expect(client.generate(MESSAGES, { signal: controller.signal })).rejects.toMatchObject({
      code: 'aborted',
    })
    expect(worker.posted.filter((m) => m.type === 'generate')).toHaveLength(0)
  })

  it('propage generation-error et cancelled du worker', async () => {
    const { client, worker } = await readyClient()

    const first = client.generate(MESSAGES)
    const firstSent = lastGenerate(worker)
    worker.emit({
      type: 'generation-error',
      id: firstSent.id,
      code: 'generation-failed',
      message: 'Échec de la génération.',
    })
    await expect(first).rejects.toMatchObject({
      code: 'generation-failed',
      message: 'Échec de la génération.',
    })

    const second = client.generate(MESSAGES)
    const secondSent = lastGenerate(worker)
    worker.emit({ type: 'cancelled', id: secondSent.id })
    await expect(second).rejects.toMatchObject({ code: 'aborted' })
    expect(client.state.status).toBe('ready')
  })

  it('dispose() rejette la génération en cours et termine le worker', async () => {
    const { client, worker } = await readyClient()
    const pending = client.generate(MESSAGES)
    const expectation = expect(pending).rejects.toMatchObject({ code: 'disposed' })
    client.dispose()
    await expectation
    expect(worker.terminated).toBe(true)
    expect(client.status).toBe('idle')
    await expect(client.generate(MESSAGES)).rejects.toMatchObject({ code: 'not-ready' })
  })
})

describe('createLocalLLMRuntime — protocole du worker (Transformers.js mocké)', () => {
  it('configure le backend WASM local, relaie la progression et charge q8', async () => {
    const generator = makeGenerator('Bonjour !')
    mocks.pipeline.mockResolvedValue(generator)
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))

    await runtime.handle(loadRequest())

    expect(mocks.pipeline).toHaveBeenCalledTimes(1)
    const [task, model, options] = mocks.pipeline.mock.calls[0] as [
      string,
      string,
      {
        device: string
        dtype: string
        progress_callback: (info: unknown) => void
      },
    ]
    expect(task).toBe('text-generation')
    expect(model).toBe(LOCAL_LLM_MODEL)
    expect(options.device).toBe('wasm')
    expect(options.dtype).toBe('q8')
    expect(mocks.env.allowLocalModels).toBe(false)
    expect(mocks.env.allowRemoteModels).toBe(true)
    expect(mocks.env.backends.onnx.wasm.proxy).toBe(false)
    expect(mocks.env.backends.onnx.wasm.numThreads).toBe(1)
    expect(mocks.env.backends.onnx.wasm.wasmPaths).toEqual(loadRequest().wasmPaths)
    expect(events).toContainEqual({ type: 'ready', device: 'wasm', dtype: 'q8' })

    options.progress_callback({
      status: 'progress_total',
      name: LOCAL_LLM_MODEL,
      progress: 50,
      loaded: 50,
      total: 100,
      files: { 'onnx/model_quantized.onnx': { loaded: 50, total: 100 } },
    })
    const progress = events.find((event) => event.type === 'progress')
    expect(progress).toMatchObject({ type: 'progress', progress: 0.5, file: 'onnx/model_quantized.onnx' })
  })

  it('rend la progression monotone et la borne à 1', async () => {
    mocks.pipeline.mockResolvedValue(makeGenerator('ok'))
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))
    await runtime.handle(loadRequest())

    const options = mocks.pipeline.mock.calls[0][2] as { progress_callback: (info: unknown) => void }
    const report = options.progress_callback
    report({ status: 'initiate', file: 'onnx/a.onnx' })
    report({
      status: 'progress_total',
      loaded: 60,
      total: 100,
      files: { 'onnx/b.onnx': { loaded: 60, total: 100 } },
    })
    // Une baisse du fichier en cours ne fait jamais reculer la progression.
    report({ status: 'progress', file: 'onnx/b.onnx', loaded: 20, total: 100 })
    // Un dépassement est borné à 1.
    report({ status: 'progress', file: 'onnx/c.onnx', loaded: 150, total: 100 })

    const progressValues = events
      .filter((event): event is Extract<LocalLLMWorkerEvent, { type: 'progress' }> => event.type === 'progress')
      .map((event) => event.progress)
    expect(progressValues.length).toBeGreaterThan(0)
    for (let i = 1; i < progressValues.length; i++) {
      expect(progressValues[i]).toBeGreaterThanOrEqual(progressValues[i - 1])
    }
    expect(progressValues[progressValues.length - 1]).toBe(1)
  })

  it('ne fait avancer la barre que sur les fichiers de poids (pas sur le tokenizer)', async () => {
    mocks.pipeline.mockResolvedValue(makeGenerator('ok'))
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))
    await runtime.handle(loadRequest())
    const options = mocks.pipeline.mock.calls[0][2] as { progress_callback: (info: unknown) => void }
    const report = options.progress_callback

    report({ status: 'initiate', file: 'onnx/model_q4f16.onnx' })
    // Un petit fichier qui se termine (tokenizer, config) ne pilote pas la barre.
    report({ status: 'progress', file: 'tokenizer.json', loaded: 100, total: 100 })
    report({ status: 'done', file: 'tokenizer.json' })
    expect(lastProgress(events)).toBe(0)

    report({ status: 'progress', file: 'onnx/model_q4f16.onnx', loaded: 30, total: 100 })
    expect(lastProgress(events)).toBeGreaterThanOrEqual(0.3)
    expect(lastProgress(events)).toBeLessThan(1)

    // Seul le poids terminé amène la barre à 100 %.
    report({ status: 'done', file: 'onnx/model_q4f16.onnx' })
    expect(lastProgress(events)).toBe(1)
  })

  it('un second load une fois prêt répond ready sans recharger le pipeline', async () => {
    mocks.pipeline.mockResolvedValue(makeGenerator('ok'))
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))
    await runtime.handle(loadRequest())
    events.length = 0

    await runtime.handle(loadRequest())

    expect(mocks.pipeline).toHaveBeenCalledTimes(1)
    expect(events).toEqual([{ type: 'ready', device: 'wasm', dtype: 'q8' }])
  })

  it('bascule sur WASM q8 quand WebGPU échoue après détection', async () => {
    Object.defineProperty(navigator, 'gpu', {
      configurable: true,
      value: {
        requestAdapter: async () => ({ features: { has: (name: string) => name === 'shader-f16' } }),
      },
    })
    const generator = makeGenerator('ok')
    mocks.pipeline
      .mockRejectedValueOnce(new Error('WebGPU device lost'))
      .mockResolvedValueOnce(generator)
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))

    await runtime.handle(loadRequest())

    expect(mocks.pipeline).toHaveBeenCalledTimes(2)
    const first = mocks.pipeline.mock.calls[0][2] as { device: string; dtype: string }
    const second = mocks.pipeline.mock.calls[1][2] as { device: string; dtype: string }
    expect(first).toMatchObject({ device: 'webgpu', dtype: 'q4f16' })
    expect(second).toMatchObject({ device: 'wasm', dtype: 'q8' })
    expect(lastEvent(events)).toEqual({ type: 'ready', device: 'wasm', dtype: 'q8' })
  })

  it('utilise WASM directement quand WebGPU n’offre pas shader-f16', async () => {
    Object.defineProperty(navigator, 'gpu', {
      configurable: true,
      value: {
        requestAdapter: async () => ({ features: { has: () => false } }),
      },
    })
    mocks.pipeline.mockResolvedValue(makeGenerator('ok'))
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))

    await runtime.handle(loadRequest())

    expect(mocks.pipeline).toHaveBeenCalledTimes(1)
    expect(mocks.pipeline.mock.calls[0][2]).toMatchObject({ device: 'wasm', dtype: 'q8' })
    expect(lastEvent(events)).toEqual({ type: 'ready', device: 'wasm', dtype: 'q8' })
  })

  it('mappe erreur réseau, quota, modèle introuvable, backend et générique en load-error', async () => {
    const cases: Array<{ error: Error; code: string; message: string }> = [
      {
        error: Object.assign(new Error('QuotaExceededError: exceeded'), { name: 'QuotaExceededError' }),
        code: 'quota',
        message: 'stockage',
      },
      {
        error: new TypeError('Failed to fetch'),
        code: 'network',
        message: 'connexion',
      },
      {
        error: new Error('Could not locate file "onnx/model_q4f16.onnx" (404)'),
        code: 'model-unavailable',
        message: 'introuvable',
      },
      {
        error: new Error('WebGPU adapter device error'),
        code: 'backend',
        message: 'WebGPU/WebAssembly',
      },
      {
        error: new Error('erreur inattendue'),
        code: 'load-failed',
        message: 'erreur inattendue',
      },
    ]

    for (const testCase of cases) {
      mocks.pipeline.mockReset()
      mocks.pipeline.mockRejectedValue(testCase.error)
      const events: LocalLLMWorkerEvent[] = []
      const runtime = createLocalLLMRuntime((event) => events.push(event))
      await runtime.handle(loadRequest())
      const failure = lastEvent(events)
      expect(failure?.type, testCase.error.message).toBe('load-error')
      if (failure?.type === 'load-error') {
        expect(failure.code, testCase.error.message).toBe(testCase.code)
        expect(failure.message, testCase.error.message).toContain(testCase.message)
      }
    }
  })

  it('génère avec messages, streamer et critères d’arrêt, puis renvoie le texte', async () => {
    const generator = makeGenerator('Bonjour !', ['Bon', 'jour'])
    mocks.pipeline.mockResolvedValue(generator)
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))
    await runtime.handle(loadRequest())
    events.length = 0

    await runtime.handle({
      type: 'generate',
      id: 7,
      messages: MESSAGES,
      options: {
        maxNewTokens: 32,
        doSample: true,
        temperature: 0.5,
        topP: 0.8,
        repetitionPenalty: 1.2,
      },
    })

    expect(generator).toHaveBeenCalledTimes(1)
    const [messages, config] = generator.mock.calls[0] as [
      LocalLLMChatMessage[],
      Record<string, unknown>,
    ]
    expect(messages).toEqual(MESSAGES)
    expect(config).toMatchObject({
      max_new_tokens: 32,
      do_sample: true,
      temperature: 0.5,
      top_p: 0.8,
      repetition_penalty: 1.2,
      return_full_text: false,
    })
    expect(config.stopping_criteria).toBeInstanceOf(mocks.InterruptableStoppingCriteria)
    expect(config.streamer).toBeInstanceOf(mocks.TextStreamer)
    expect(events.filter((e) => e.type === 'token')).toEqual([
      { type: 'token', id: 7, token: 'Bon' },
      { type: 'token', id: 7, token: 'jour' },
    ])
    expect(lastEvent(events)).toEqual({ type: 'result', id: 7, text: 'Bonjour !' })
  })

  it('omet temperature et top_p quand doSample est faux', async () => {
    const generator = makeGenerator('ok')
    mocks.pipeline.mockResolvedValue(generator)
    const runtime = createLocalLLMRuntime(() => {})
    await runtime.handle(loadRequest())
    await runtime.handle(generateRequest(3))

    const config = generator.mock.calls[0][1] as Record<string, unknown>
    expect(config).toMatchObject({
      max_new_tokens: 16,
      do_sample: false,
      repetition_penalty: 1.1,
      return_full_text: false,
    })
    expect(config.temperature).toBeUndefined()
    expect(config.top_p).toBeUndefined()
  })

  it('extrait le texte d’une sortie à chaîne et tolère une sortie vide', async () => {
    const stringGenerator = vi.fn(async () => ({ generated_text: '  Bonjour  ' }))
    mocks.pipeline.mockResolvedValueOnce(stringGenerator)
    const stringEvents: LocalLLMWorkerEvent[] = []
    const stringRuntime = createLocalLLMRuntime((event) => stringEvents.push(event))
    await stringRuntime.handle(loadRequest())
    await stringRuntime.handle(generateRequest(1))
    expect(lastEvent(stringEvents)).toEqual({ type: 'result', id: 1, text: 'Bonjour' })

    const emptyGenerator = vi.fn(async () => null)
    mocks.pipeline.mockResolvedValueOnce(emptyGenerator)
    const emptyEvents: LocalLLMWorkerEvent[] = []
    const emptyRuntime = createLocalLLMRuntime((event) => emptyEvents.push(event))
    await emptyRuntime.handle(loadRequest())
    await emptyRuntime.handle(generateRequest(2))
    expect(lastEvent(emptyEvents)).toEqual({ type: 'result', id: 2, text: '' })
  })

  it('mappe un échec de génération en generation-error', async () => {
    const generator = vi.fn(async () => {
      throw new Error('contexte dépassé')
    })
    mocks.pipeline.mockResolvedValue(generator)
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))
    await runtime.handle(loadRequest())
    events.length = 0

    await runtime.handle(generateRequest(4))

    const failure = lastEvent(events)
    expect(failure?.type).toBe('generation-error')
    if (failure?.type === 'generation-error') {
      expect(failure.id).toBe(4)
      expect(failure.code).toBe('generation-failed')
      expect(failure.message).toContain('contexte dépassé')
    }
  })

  it('annule une génération en cours via cancel et émet cancelled', async () => {
    let resolveGeneration!: (output: unknown) => void
    let capturedConfig: { stopping_criteria?: { interrupt(): void } } | undefined
    const generator = vi.fn((_messages: unknown, config: { stopping_criteria?: { interrupt(): void } }) => {
      capturedConfig = config
      return new Promise((resolve) => {
        resolveGeneration = resolve
      })
    })
    mocks.pipeline.mockResolvedValue(generator)
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))
    await runtime.handle(loadRequest())
    events.length = 0

    const pending = runtime.handle(generateRequest(9))
    await runtime.handle({ type: 'cancel', id: 9 })
    resolveGeneration([
      { generated_text: [...MESSAGES, { role: 'assistant', content: 'partiel' }] },
    ])
    await pending

    expect(capturedConfig?.stopping_criteria).toBeDefined()
    expect(events.some((e) => e.type === 'result')).toBe(false)
    expect(lastEvent(events)).toEqual({ type: 'cancelled', id: 9 })
  })

  it('refuse generate avant ready et signale un second generate simultané', async () => {
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))
    await runtime.handle(generateRequest(1))
    expect(lastEvent(events)).toMatchObject({ type: 'generation-error', id: 1, code: 'not-ready' })

    let release!: (output: unknown) => void
    const generator = vi.fn(
      () =>
        new Promise((resolve) => {
          release = resolve
        }),
    )
    mocks.pipeline.mockResolvedValue(generator)
    await runtime.handle(loadRequest())
    events.length = 0
    const first = runtime.handle(generateRequest(11))
    await runtime.handle(generateRequest(12))
    expect(lastEvent(events)).toMatchObject({ type: 'generation-error', id: 12, code: 'busy' })
    release([{ generated_text: [...MESSAGES, { role: 'assistant', content: 'ok' }] }])
    await first
    expect(lastEvent(events)).toEqual({ type: 'result', id: 11, text: 'ok' })
  })

  it('dispose libère le pipeline, refuse les générations suivantes et permet un rechargement', async () => {
    const generator = makeGenerator('ok')
    const dispose = vi.fn(async () => {})
    ;(generator as unknown as { dispose: typeof dispose }).dispose = dispose
    mocks.pipeline.mockResolvedValueOnce(generator)
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))
    await runtime.handle(loadRequest())
    events.length = 0

    await runtime.handle({ type: 'dispose' })
    expect(dispose).toHaveBeenCalledTimes(1)
    await runtime.handle(generateRequest(5))
    expect(lastEvent(events)).toMatchObject({ type: 'generation-error', id: 5, code: 'not-ready' })

    mocks.pipeline.mockResolvedValueOnce(makeGenerator('encore'))
    await runtime.handle(loadRequest())
    expect(lastEvent(events)).toEqual({ type: 'ready', device: 'wasm', dtype: 'q8' })
  })

  it('dispose interrompt la génération active sans émettre de résultat', async () => {
    let release!: (output: unknown) => void
    const generator = vi.fn(
      () =>
        new Promise((resolve) => {
          release = resolve
        }),
    )
    mocks.pipeline.mockResolvedValue(generator)
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))
    await runtime.handle(loadRequest())
    events.length = 0

    const pending = runtime.handle(generateRequest(6))
    await runtime.handle({ type: 'dispose' })
    release([{ generated_text: [...MESSAGES, { role: 'assistant', content: 'tard' }] }])
    await pending

    expect(events.some((e) => e.type === 'result')).toBe(false)
  })

  it('signale unsupported si WebAssembly est absent', async () => {
    vi.stubGlobal('WebAssembly', undefined)
    const events: LocalLLMWorkerEvent[] = []
    const runtime = createLocalLLMRuntime((event) => events.push(event))
    await runtime.handle(loadRequest())
    expect(lastEvent(events)).toMatchObject({ type: 'unsupported' })
    expect(mocks.pipeline).not.toHaveBeenCalled()
  })

  it('le worker mocké ne déclenche aucun fetch pendant load et generate', async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error('réseau interdit')))
    vi.stubGlobal('fetch', fetchSpy)
    mocks.pipeline.mockResolvedValue(makeGenerator('ok'))
    const runtime = createLocalLLMRuntime(() => {})
    await runtime.handle(loadRequest())
    await runtime.handle(generateRequest(8))
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe('repli chat vers la mini-IA locale (miniChat / botChat)', () => {
  it('un LLM local indisponible laisse le repli statistique répondre, sans réseau ni worker', async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error('réseau interdit')))
    vi.stubGlobal('fetch', fetchSpy)
    const client = new LocalLLMClient()

    await expect(client.generate(MESSAGES)).rejects.toMatchObject({ code: 'not-ready' })
    expect(FakeWorker.instances).toHaveLength(0)

    const reply = botReplyTo('Bonjour', 'agressif', { personality: 'agressif' })
    expect(reply.length).toBeGreaterThan(0)
    expect(reply.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('une sortie de modèle vide ou inexploitable déclenche le repli mini-IA', async () => {
    const { client, worker } = await readyClient()
    const pending = client.generate(MESSAGES)
    const sent = lastGenerate(worker)
    worker.emit({ type: 'result', id: sent.id, text: '' })
    await expect(pending).resolves.toBe('')

    // Un texte vide ou réduit à du markdown n'est jamais affiché : repli.
    expect(cleanLLMReply('', 'Ada')).toBe('')
    expect(cleanLLMReply('  ***  ', 'Ada')).toBe('')
    const fallback = miniChatReply('Bonjour', { personality: 'equilibre' })
    expect(fallback.length).toBeGreaterThan(0)
    expect(fallback.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
  })

  it('le repli reste déterministe et borné quand le LLM local est indisponible', () => {
    vi.stubGlobal('Worker', undefined)
    const ctx = { personality: 'tactique' as const, evalCp: 120, botColor: 'black' as const }
    const first = botReplyTo('Qui a l’avantage ?', 'tactique', ctx)
    const second = botReplyTo('Qui a l’avantage ?', 'tactique', ctx)
    expect(first).toBe(second)
    expect(first.length).toBeGreaterThan(0)
    expect(first.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
  })
})

describe('démarrage de l’application — aucun chargement ni réseau avant un clic', () => {
  it('le hook useLocalLLM ne déclenche ni load, ni generate, ni worker au montage', async () => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const loadSpy = vi.spyOn(localLLM, 'load')
    const generateSpy = vi.spyOn(localLLM, 'generate')
    const disposeSpy = vi.spyOn(localLLM, 'dispose')
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    function Probe() {
      const ai = useLocalLLM()
      return createElement('span', {
        'data-phase': ai.view.phase,
        'data-ready': String(ai.ready),
        'data-model': ai.modelLabel ?? '',
      })
    }

    await act(async () => {
      root.render(createElement(Probe))
      await Promise.resolve()
    })

    const span = host.querySelector('span')
    expect(span?.getAttribute('data-phase')).toBe('idle')
    expect(span?.getAttribute('data-ready')).toBe('false')
    expect(span?.getAttribute('data-model')).toContain('Qwen')
    expect(loadSpy).not.toHaveBeenCalled()
    expect(generateSpy).not.toHaveBeenCalled()
    expect(disposeSpy).not.toHaveBeenCalled()
    expect(FakeWorker.instances).toHaveLength(0)

    await act(async () => {
      root.unmount()
    })
    host.remove()
  })

  it('importer le worker n’évalue pas Transformers.js et ne télécharge rien', async () => {
    vi.resetModules()
    mocks.pipeline.mockClear()
    await import('../../workers/localLLM.worker')
    expect(mocks.pipeline).not.toHaveBeenCalled()
  })

  it('importer localLLM ne crée aucun worker et n’appelle pas fetch avant load()', async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error('réseau interdit')))
    vi.stubGlobal('fetch', fetchSpy)
    vi.resetModules()

    const mod = await import('../localLLM')
    expect(FakeWorker.instances).toHaveLength(0)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(mod.localLLM.status).toBe('idle')
    expect(mod.localLLM.state).toEqual({
      status: 'idle',
      modelId: 'qwen2.5-1.5b-webllm',
      selectedModel: 'qwen2.5-1.5b-webllm',
      progress: null,
      file: null,
      device: null,
      engine: null,
      effectiveModelId: null,
      error: null,
    })

    // Seul un appel explicite à load() démarre le téléchargement/chargement.
    const loading = mod.localLLM.load()
    expect(FakeWorker.instances).toHaveLength(1)
    FakeWorker.instances[0].emit({ type: 'ready', device: 'wasm', dtype: 'q8' })
    await loading
    expect(mod.localLLM.status).toBe('ready')
    expect(fetchSpy).not.toHaveBeenCalled()

    mod.localLLM.dispose()
    expect(mod.localLLM.status).toBe('idle')
    expect(FakeWorker.instances[0].terminated).toBe(true)
  })
})
