/**
 * Worker dédié au LLM local de Chess Studio.
 *
 * Tout le calcul lourd (Téléchargement et mise en cache du modèle ONNX via
 * Transformers.js, sessions onnxruntime-web WebGPU ou WASM, tokenisation et
 * génération) vit dans ce worker : le fil de l'interface ne reçoit que des
 * événements de progression, des jetons de texte et un résultat final.
 *
 * Le module `@huggingface/transformers` est importé dynamiquement au premier
 * `load` : le bundle du worker reste léger tant que le modèle n'est pas demandé
 * et le code de la bibliothèque n'est jamais évalué dans la fenêtre.
 *
 * Ce fichier ne fait aucun appel réseau direct : Transformers.js télécharge les
 * fichiers du dépôt Hugging Face demandé (catalogue `LOCAL_LLM_MODELS`, révision
 * figée) une seule fois puis les sert depuis le Cache Storage du navigateur
 * (`transformers-cache`). Les poids externes (`onnx/model_*.onnx_data`) sont
 * déclarés par `transformers.js_config.use_external_data_format` dans le
 * `config.json` du dépôt : Transformers.js les récupère et les recense comme
 * fichiers de poids, sans traitement particulier ici. Les binaires WASM
 * d'onnxruntime-web sont, eux, servis localement depuis `public/ort/` par
 * l'URL fournie dans le message `load`.
 */
import type {
  LocalLLMChatMessage,
  LocalLLMDataType,
  LocalLLMDevice,
  LocalLLMErrorCode,
  LocalLLMWorkerEvent,
  LocalLLMWorkerRequest,
} from '../lib/localLLM'
import type { PreTrainedTokenizer, ProgressInfo } from '@huggingface/transformers'

type TransformersModule = typeof import('@huggingface/transformers')

type TextGenerator = (messages: LocalLLMChatMessage[], options: Record<string, unknown>) => Promise<unknown>

interface LoadedRuntime {
  generator: TextGenerator
  tokenizer: PreTrainedTokenizer
  device: LocalLLMDevice
  dtype: LocalLLMDataType
}

interface GenerationJob {
  id: number
  criteria: { interrupt(): void }
  cancelled: boolean
}

type LoadRequest = Extract<LocalLLMWorkerRequest, { type: 'load' }>
type GenerateRequest = Extract<LocalLLMWorkerRequest, { type: 'generate' }>

export interface LocalLLMRuntime {
  handle(request: LocalLLMWorkerRequest): Promise<void>
}

const UNSUPPORTED_MESSAGE =
  'Ce navigateur ne fournit ni Web Worker ni WebAssembly : le modèle local ne peut pas s’exécuter'

const ALLOWED_DTYPES: ReadonlySet<string> = new Set([
  'auto',
  'fp32',
  'fp16',
  'q8',
  'int8',
  'uint8',
  'q4',
  'q4f16',
])

/** Dépôt Hugging Face au format `organisation/nom`, sans chemin ni schéma. */
const MODEL_REPO_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._-]*$/
/** Révision figée : SHA de commit complet (40 hexadécimaux), jamais une branche. */
const REVISION_PATTERN = /^[0-9a-f]{40}$/

type LoadValidation =
  | { ok: true; model: string; revision: string; dtypes: Record<LocalLLMDevice, LocalLLMDataType> }
  | { ok: false; message: string }

/**
 * Valide le message `load` avant de toucher à Transformers.js : dépôt bien
 * formé, révision figée (SHA complet) et dtypes connus pour chaque backend.
 * Un message forgé ou corrompu ne doit pas pouvoir charger une URL arbitraire
 * ni un dtype non pris en charge.
 */
function validateLoadRequest(request: LoadRequest): LoadValidation {
  const { model, revision, dtypes } = request as {
    model?: unknown
    revision?: unknown
    dtypes?: { webgpu?: unknown; wasm?: unknown } | null
  }
  if (typeof model !== 'string' || !MODEL_REPO_PATTERN.test(model)) {
    return { ok: false, message: 'Identifiant de dépôt du modèle local invalide' }
  }
  if (typeof revision !== 'string' || !REVISION_PATTERN.test(revision)) {
    return { ok: false, message: 'Révision figée du modèle local invalide (SHA de commit attendu)' }
  }
  if (!dtypes || typeof dtypes !== 'object') {
    return { ok: false, message: 'Dtypes du modèle local manquants' }
  }
  const webgpu = dtypes.webgpu
  const wasm = dtypes.wasm
  if (
    typeof webgpu !== 'string' ||
    typeof wasm !== 'string' ||
    !ALLOWED_DTYPES.has(webgpu) ||
    !ALLOWED_DTYPES.has(wasm)
  ) {
    return { ok: false, message: 'Dtypes du modèle local invalides' }
  }
  return {
    ok: true,
    model,
    revision,
    dtypes: { webgpu: webgpu as LocalLLMDataType, wasm: wasm as LocalLLMDataType },
  }
}

/** Clé d'identité d'un chargement : changer de modèle, révision ou dtype recharge. */
function loadKey(model: string, revision: string, dtypes: Record<LocalLLMDevice, LocalLLMDataType>): string {
  return `${model}@${revision}|webgpu:${dtypes.webgpu}|wasm:${dtypes.wasm}`
}

/** Détecte WebGPU *et* le support fp16 (shader-f16), requis par le dtype q4f16. */
async function chooseDevice(allowWebGPU: boolean): Promise<LocalLLMDevice> {
  if (!allowWebGPU) return 'wasm'
  try {
    const nav = typeof navigator !== 'undefined'
      ? (navigator as Navigator & {
          gpu?: { requestAdapter(): Promise<{ features?: { has(name: string): boolean } } | null> }
        })
      : null
    const adapter = await nav?.gpu?.requestAdapter()
    if (!adapter) return 'wasm'
    return adapter.features?.has('shader-f16') ? 'webgpu' : 'wasm'
  } catch {
    return 'wasm'
  }
}

function configureEnvironment(mod: TransformersModule, request: LoadRequest): void {
  const { env } = mod
  env.allowLocalModels = false
  env.allowRemoteModels = true
  // Le Cache Storage est la seule copie locale du modèle : sans lui (navigateur
  // ancien ou mode restreint), le téléchargement reste possible mais non mis en
  // cache, plutôt que de faire échouer le chargement.
  env.useBrowserCache = typeof caches !== 'undefined'
  env.useFS = false
  env.logLevel = mod.LogLevel.ERROR
  const wasm = env.backends.onnx.wasm
  if (wasm) {
    // Le worker est déjà hors du fil UI : pas de proxy ORT supplémentaire.
    wasm.proxy = false
    // Le binaire asyncify copié dans public/ort est mono-thread : une seule
    // instance de calcul évite tout besoin de COOP/COEP (crossOriginIsolated).
    wasm.numThreads = 1
    wasm.wasmPaths = { wasm: request.wasmPaths.wasm, mjs: request.wasmPaths.mjs }
  }
}

function dominantFile(files: Record<string, { loaded: number; total: number }>): string | null {
  let best: string | null = null
  let bestTotal = -1
  for (const [name, progress] of Object.entries(files)) {
    if (progress && progress.total > bestTotal) {
      best = name
      bestTotal = progress.total
    }
  }
  return best
}

/** Fichiers de poids (les petits fichiers config/tokenizer ne pilotent pas la barre). */
function isWeightFile(name: string | null): boolean {
  return typeof name === 'string' && /\.(onnx|onnx_data|bin|safetensors)$/i.test(name)
}

/**
 * Traduit les événements de Transformers.js en une progression globale
 * (0..1) monotone, limitée en fréquence pour ne pas saturer le fil UI. Seuls
 * les fichiers de poids font avancer la barre : un tokenizer terminé ne doit
 * pas afficher 100 % avant le téléchargement des ~273 Mo du modèle.
 */
function createProgressTracker(post: (event: LocalLLMWorkerEvent) => void): (info: ProgressInfo) => void {
  let overall = 0
  let lastSent = -1
  let lastSentAt = 0
  let currentFile: string | null = null
  let lastFileSent: string | null = null

  const send = (force = false): void => {
    const now = Date.now()
    const fileChanged = currentFile !== null && currentFile !== lastFileSent
    if (!force && !fileChanged && overall - lastSent < 0.005 && now - lastSentAt < 250) return
    if (!force && !fileChanged && overall === lastSent) return
    lastSent = overall
    lastFileSent = currentFile
    lastSentAt = now
    post({ type: 'progress', progress: overall, file: currentFile })
  }

  const advance = (fraction: number): void => {
    if (!Number.isFinite(fraction)) return
    overall = Math.max(overall, Math.max(0, Math.min(1, fraction)))
  }

  return (info: ProgressInfo): void => {
    switch (info.status) {
      case 'initiate':
      case 'download':
        currentFile = info.file ?? currentFile
        send(true)
        break
      case 'progress': {
        const weight = isWeightFile(info.file)
        if (weight || currentFile === null) currentFile = info.file ?? currentFile
        if (weight && typeof info.loaded === 'number' && typeof info.total === 'number' && info.total > 0) {
          advance(info.loaded / info.total)
        }
        send()
        break
      }
      case 'progress_total': {
        const dominant = dominantFile(info.files)
        if (dominant && (isWeightFile(dominant) || currentFile === null)) currentFile = dominant
        if (isWeightFile(dominant) && typeof info.total === 'number' && info.total > 0) {
          advance(info.loaded / info.total)
        }
        send()
        break
      }
      case 'done': {
        if (isWeightFile(info.file)) advance(1)
        send()
        break
      }
      case 'ready':
        overall = 1
        currentFile = null
        send(true)
        break
    }
  }
}

/**
 * Remet les messages dans la forme attendue par un gabarit de chat strict :
 * un seul message système en tête, puis des tours qui alternent en commençant
 * par `user`. Certains gabarits (Gemma 3 essayé puis écarté, SmolLM2) lèvent
 * une exception dès que deux rôles se suivent ou qu'un `assistant` ouvre la
 * conversation — ce que produit un fil de chat qui commence par le salut du
 * bot ou par deux messages du joueur. On fusionne donc les messages
 * consécutifs de même rôle (`\n`) et on retire les `assistant` qui précèdent
 * le premier `user`.
 */
export function normalizeChatMessages(messages: readonly LocalLLMChatMessage[]): LocalLLMChatMessage[] {
  const systemParts: string[] = []
  const turns: LocalLLMChatMessage[] = []
  for (const message of messages) {
    if (message.role === 'system') {
      systemParts.push(message.content)
      continue
    }
    if (turns.length === 0 && message.role === 'assistant') continue
    const previous = turns[turns.length - 1]
    if (previous && previous.role === message.role) {
      previous.content = `${previous.content}\n${message.content}`
      continue
    }
    turns.push({ role: message.role, content: message.content })
  }
  return systemParts.length > 0 ? [{ role: 'system', content: systemParts.join('\n\n') }, ...turns] : turns
}

function extractGeneratedText(output: unknown): string {
  const first = Array.isArray(output) ? output[0] : output
  if (!first || typeof first !== 'object') return ''
  const generated = (first as { generated_text?: unknown }).generated_text
  if (typeof generated === 'string') return generated.trim()
  if (Array.isArray(generated)) {
    for (let i = generated.length - 1; i >= 0; i--) {
      const message = generated[i]
      if (message && typeof message === 'object' && typeof (message as { content?: unknown }).content === 'string') {
        return (message as { content: string }).content.trim()
      }
    }
  }
  return ''
}

function mapWorkerError(
  error: unknown,
  phase: 'load' | 'generate',
): { code: LocalLLMErrorCode; message: string } {
  const raw = error instanceof Error ? error : new Error(String(error))
  const text = `${raw.name}: ${raw.message}`
  if (/quota|exceeded|storage.*full|espace insuffisant/i.test(text)) {
    return {
      code: 'quota',
      message: 'Espace de stockage navigateur insuffisant pour mettre le modèle local en cache',
    }
  }
  if (
    typeof navigator !== 'undefined' &&
    navigator.onLine === false &&
    phase === 'load'
  ) {
    return {
      code: 'network',
      message: 'Téléchargement du modèle impossible hors connexion. Connectez-vous une première fois pour le mettre en cache',
    }
  }
  if (/failed to fetch|networkerror|load failed|network request failed|offline|econn|enotfound|fetch/i.test(text)) {
    return {
      code: 'network',
      message: 'Téléchargement du modèle local impossible. Vérifiez la connexion Internet puis réessayez',
    }
  }
  if (/could not locate|404|not found|unauthorized|forbidden|401|403/i.test(text)) {
    return {
      code: 'model-unavailable',
      message: 'Le modèle local est introuvable ou inaccessible sur le serveur distant',
    }
  }
  if (phase === 'load' && /webassembly|wasm|shader-f16|webgpu|adapter|device/i.test(text)) {
    return {
      code: 'backend',
      message: 'Le moteur d’exécution local (WebGPU/WebAssembly) n’a pas pu démarrer sur ce navigateur',
    }
  }
  if (phase === 'load') {
    return {
      code: 'load-failed',
      message: `Le modèle local n’a pas pu être chargé : ${raw.message}`,
    }
  }
  return {
    code: 'generation-failed',
    message: `La génération locale a échoué : ${raw.message}`,
  }
}

async function disposePipeline(pipe: unknown): Promise<void> {
  const disposable = pipe as { dispose?: () => Promise<void> | void }
  if (typeof disposable.dispose !== 'function') return
  try {
    await disposable.dispose()
  } catch {
    // Libération best effort : le worker est de toute façon terminé par le client.
  }
}

/**
 * Crée l'état isolé d'un worker. Exporté pour les tests : le vrai worker
 * l'instancie avec `self.postMessage` au bas de ce fichier.
 */
export function createLocalLLMRuntime(post: (event: LocalLLMWorkerEvent) => void): LocalLLMRuntime {
  let runtime: LoadedRuntime | null = null
  let runtimeKey: string | null = null
  let transformers: TransformersModule | null = null
  let loading: Promise<void> | null = null
  let active: GenerationJob | null = null
  let disposed = false

  async function loadTransformers(): Promise<TransformersModule> {
    if (!transformers) transformers = await import('@huggingface/transformers')
    return transformers
  }

  function toRuntime(pipe: unknown, device: LocalLLMDevice, dtype: LocalLLMDataType): LoadedRuntime {
    const candidate = pipe as { tokenizer?: PreTrainedTokenizer }
    return {
      generator: pipe as unknown as TextGenerator,
      tokenizer: candidate.tokenizer as PreTrainedTokenizer,
      device,
      dtype,
    }
  }

  async function loadPipeline(request: LoadRequest): Promise<void> {
    const validation = validateLoadRequest(request)
    if (!validation.ok) {
      post({ type: 'load-error', code: 'invalid-input', message: validation.message })
      return
    }
    const { model, revision, dtypes } = validation
    const key = loadKey(model, revision, dtypes)
    if (runtime && runtimeKey === key) {
      post({ type: 'ready', device: runtime.device, dtype: runtime.dtype })
      return
    }
    if (loading) {
      // Un chargement est déjà en cours : on attend qu'il se termine avant de
      // décider s'il correspond à la demande ou s'il faut libérer et recharger.
      try {
        await loading
      } catch {
        // L'échec a déjà été signalé par la tâche en cours.
      }
      if (runtime && runtimeKey === key) {
        post({ type: 'ready', device: runtime.device, dtype: runtime.dtype })
        return
      }
    }
    if (runtime) {
      // Changement de modèle/révision/dtype : libère l'ancien pipeline.
      await dispose()
    }
    disposed = false
    if (loading) return loading
    const task = (async () => {
      try {
        if (typeof WebAssembly === 'undefined') {
          post({ type: 'unsupported', message: UNSUPPORTED_MESSAGE })
          return
        }
        const mod = await loadTransformers()
        if (disposed) return
        configureEnvironment(mod, request)
        const device = await chooseDevice(request.allowWebGPU)
        if (disposed) return
        let loaded: LoadedRuntime | null = null
        try {
          const progress = createProgressTracker(post)
          const pipe = await mod.pipeline('text-generation', model, {
            revision,
            dtype: dtypes[device],
            device,
            progress_callback: progress,
          })
          loaded = toRuntime(pipe, device, dtypes[device])
        } catch (error) {
          if (device !== 'webgpu' || disposed) throw error
          // WebGPU annoncé mais inutilisable en pratique (mémoire, opérateur,
          // contexte perdu) : on retombe sur WASM, toujours disponible.
          const fallbackProgress = createProgressTracker(post)
          const dtype = dtypes.wasm
          const pipe = await mod.pipeline('text-generation', model, {
            revision,
            dtype,
            device: 'wasm',
            progress_callback: fallbackProgress,
          })
          loaded = toRuntime(pipe, 'wasm', dtype)
        }
        if (disposed) {
          await disposePipeline(loaded.generator)
          return
        }
        runtime = loaded
        runtimeKey = key
        post({ type: 'ready', device: loaded.device, dtype: loaded.dtype })
      } catch (error) {
        if (disposed) return
        const mapped = mapWorkerError(error, 'load')
        post({ type: 'load-error', code: mapped.code, message: mapped.message })
      } finally {
        loading = null
      }
    })()
    loading = task
    await task
  }

  async function generate(request: GenerateRequest): Promise<void> {
    if (!runtime || !transformers) {
      post({
        type: 'generation-error',
        id: request.id,
        code: 'not-ready',
        message: 'Le modèle local n’est pas encore chargé',
      })
      return
    }
    if (active) {
      post({
        type: 'generation-error',
        id: request.id,
        code: 'busy',
        message: 'Une génération locale est déjà en cours',
      })
      return
    }
    const mod = transformers
    const criteria = new mod.InterruptableStoppingCriteria()
    const job: GenerationJob = { id: request.id, criteria, cancelled: false }
    active = job
    const streamer = new mod.TextStreamer(runtime.tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (token: string) => {
        if (active !== job || job.cancelled || !token) return
        post({ type: 'token', id: job.id, token })
      },
    })
    try {
      const options: Record<string, unknown> = {
        max_new_tokens: request.options.maxNewTokens,
        do_sample: request.options.doSample,
        return_full_text: false,
        streamer,
        stopping_criteria: criteria,
      }
      if (request.options.doSample) {
        if (request.options.temperature !== undefined) options.temperature = request.options.temperature
        if (request.options.topP !== undefined) options.top_p = request.options.topP
      }
      if (request.options.repetitionPenalty !== undefined) {
        options.repetition_penalty = request.options.repetitionPenalty
      }
      if (request.options.noRepeatNgramSize !== undefined) {
        options.no_repeat_ngram_size = request.options.noRepeatNgramSize
      }
      const output = await runtime.generator(normalizeChatMessages(request.messages), options)
      if (active !== job) return
      if (job.cancelled) {
        post({ type: 'cancelled', id: job.id })
        return
      }
      post({ type: 'result', id: job.id, text: extractGeneratedText(output) })
    } catch (error) {
      if (active === job && job.cancelled) {
        post({ type: 'cancelled', id: job.id })
        return
      }
      const mapped = mapWorkerError(error, 'generate')
      post({ type: 'generation-error', id: job.id, code: mapped.code, message: mapped.message })
    } finally {
      if (active === job) active = null
    }
  }

  async function dispose(): Promise<void> {
    disposed = true
    if (active) {
      active.cancelled = true
      active.criteria.interrupt()
      active = null
    }
    const current = runtime
    runtime = null
    runtimeKey = null
    if (current) await disposePipeline(current.generator)
  }

  return {
    async handle(request: LocalLLMWorkerRequest): Promise<void> {
      if (!request || typeof request !== 'object') return
      switch (request.type) {
        case 'load':
          return loadPipeline(request)
        case 'generate':
          return generate(request)
        case 'cancel':
          if (active && active.id === request.id) {
            active.cancelled = true
            active.criteria.interrupt()
          }
          return
        case 'dispose':
          await dispose()
          return
      }
    },
  }
}

interface WorkerScopeLike {
  postMessage(message: LocalLLMWorkerEvent): void
  addEventListener(type: 'message', listener: (event: MessageEvent<LocalLLMWorkerRequest>) => void): void
  constructor?: { name?: string }
}

function registerWorker(): void {
  if (typeof self === 'undefined') return
  const scope = self as unknown as WorkerScopeLike
  // En fenêtre (tests jsdom, import accidentel), `self` est un Window : seul un
  // DedicatedWorkerGlobalScope doit brancher le protocole.
  if (typeof scope.postMessage !== 'function' || scope.constructor?.name !== 'DedicatedWorkerGlobalScope') {
    return
  }
  const runtime = createLocalLLMRuntime((event) => scope.postMessage(event))
  scope.addEventListener('message', (event) => {
    void runtime.handle(event.data).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error)
      scope.postMessage({
        type: 'load-error',
        code: 'worker',
        message: `Erreur interne du worker du modèle local : ${message}`,
      })
    })
  })
}

registerWorker()
