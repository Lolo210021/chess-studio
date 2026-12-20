/**
 * Client du LLM local de Chess Studio.
 *
 * Deux moteurs d'exécution, choisis automatiquement selon la machine :
 *  - **WebLLM** (`@mlc-ai/web-llm`, WebGPU) : moteur principal pour les
 *    modèles MLC précompilés (Qwen2.5 1.5B, Gemma 3 1B, SmolLM2 360M). Le
 *    modèle tourne dans un Web Worker dédié (`src/workers/webllm.worker.ts`)
 *    qui reçoit les messages via `WebWorkerMLCEngineHandler` ; ce module
 *    crée le client avec `CreateWebWorkerMLCEngine`, importé dynamiquement
 *    au premier `load()` pour ne pas alourdir l'entrée de l'application.
 *  - **Transformers.js** (`@huggingface/transformers` + onnxruntime-web,
 *    WebGPU/WASM) : repli conservé pour les machines sans WebGPU (ou sans
 *    `shader-f16`), et modèles historiques Qwen2.5 0.5B / 1.5B et SmolLM2
 *    360M au format ONNX. Le worker et le protocole existants sont inchangés.
 *
 * Si WebGPU manque, un modèle WebLLM bascule automatiquement sur son modèle
 * Transformers de repli (`fallback`), et inversement un chargement WebLLM qui
 * échoue pour une raison GPU retombe une fois sur Transformers. La mini-IA
 * statistique (`src/lib/miniChat.ts`) reste le dernier recours côté interface.
 *
 * API stable pour l'interface :
 *   - `LOCAL_LLM_MODEL` : dépôt Hugging Face du modèle par défaut ;
 *   - `localLLM.load(modelId?)` : télécharge (une fois) et charge le modèle
 *     dans un Web Worker dédié, puis passe à l'état `ready` ;
 *   - `localLLM.generate(messages, options)` : génère une réponse de chat
 *     (messages système/utilisateur/assistant) sans bloquer le fil UI ;
 *   - `localLLM.status` / `localLLM.state` / `localLLM.onStatus(listener)` :
 *     observation des états `idle`, `loading`, `ready`, `error`, `unsupported` ;
 *   - `localLLM.dispose()` : annule tout, termine le worker et libère la
 *     mémoire du modèle (le prochain `load()` recrée un worker).
 *
 * 100 % local côté exécution : aucune API distante n'est appelée pour générer.
 * Seul le premier chargement d'un modèle télécharge ses fichiers depuis
 * Hugging Face (catalogue `LOCAL_LLM_MODELS`) ; chaque moteur les met en cache
 * dans le navigateur (Cache Storage / IndexedDB pour WebLLM, Cache Storage
 * `transformers-cache` pour Transformers.js) puis les relit sans réseau. Les
 * binaires WASM d'onnxruntime-web sont servis par l'application elle-même
 * depuis `public/ort/`.
 *
 * Ce module n'importe statiquement aucun module : seule la chaîne worker
 * charge Transformers.js ou WebLLM dynamiquement. Le fil UI ne paie donc ni
 * le parsing des bibliothèques, ni la mémoire du modèle.
 */

export type LocalLLMDevice = 'webgpu' | 'wasm'
export type LocalLLMDataType = 'auto' | 'fp32' | 'fp16' | 'q8' | 'int8' | 'uint8' | 'q4' | 'q4f16'

/** Moteur d'exécution local. */
export type LocalLLMEngine = 'webllm' | 'transformers'

/** Identifiants canoniques du catalogue. */
export type LocalLLMCanonicalModelId =
  | 'qwen2.5-1.5b-webllm'
  | 'gemma3-1b-webllm'
  | 'smollm2-360m-webllm'
  | 'qwen2.5-0.5b-tf'
  | 'smollm2-360m-tf'
  | 'qwen2.5-1.5b-tf'

/**
 * Identifiants historiques (0.8.0 avant l'arrivée de WebLLM). Ils restent
 * acceptés par `load()` / `getLocalLLMModel()` et pointent vers le modèle
 * Transformers correspondant, mais ne figurent plus dans le catalogue : une
 * sélection persistée avec l'un d'eux résout donc vers le modèle par défaut
 * (WebLLM), avec repli automatique sans WebGPU.
 */
export type LocalLLMLegacyModelId = 'qwen2.5-0.5b' | 'smollm2-360m' | 'qwen2.5-1.5b'

/** Identifiants stables des modèles proposés à l'utilisateur. */
export type LocalLLMModelId = LocalLLMCanonicalModelId | LocalLLMLegacyModelId

/**
 * Niveau de qualité attendu, du plus léger au plus capable :
 *  - `light` : ultra-léger, dépannage et machines modestes ;
 *  - `balanced` : fiable par défaut, bon compromis taille/qualité ;
 *  - `quality` : meilleure tenue du français/contexte, plus lourd et plus lent.
 */
export type LocalLLMQuality = 'light' | 'balanced' | 'quality'

/** Prérequis matériels d'un modèle (en plus de Worker + WebAssembly). */
export type LocalLLMRequirement = 'webgpu' | 'shader-f16'

interface LocalLLMModelCommon {
  readonly id: LocalLLMCanonicalModelId
  /** Libellé français affiché dans les Paramètres. */
  readonly label: string
  /** Dépôt Hugging Face (fichiers distants, mis en cache par dépôt). */
  readonly repo: string
  /** Révision figée (SHA de commit) : une mise à jour distante ne change pas les poids. */
  readonly revision: string
  /** Poids du modèle (octets) par backend ; `null` quand le backend n'existe pas. */
  readonly bytes: Readonly<Record<LocalLLMDevice, number | null>>
  /** Description française courte (usage, qualité, compromis). */
  readonly description: string
  /** Niveau de qualité attendu. */
  readonly quality: LocalLLMQuality
  /** Mémoire vive recommandée pour le navigateur et le modèle (Mo). */
  readonly recommendedRamMb: number
  /** Espace disque recommandé pour le cache du modèle (Mo). */
  readonly recommendedDiskMb: number
}

/** Modèle exécuté par WebLLM (WebGPU uniquement, poids MLC précompilés). */
export interface LocalLLMWebLLMModel extends LocalLLMModelCommon {
  readonly engine: 'webllm'
  /** Identifiant attendu par WebLLM (`prebuiltAppConfig.model_list`). */
  readonly webllmModelId: string
  /** Quantification MLC du dépôt précompilé. */
  readonly quantization: string
  /** Taille des poids téléchargés (octets), mesurée sur la révision figée. */
  readonly bytes: Readonly<Record<LocalLLMDevice, number | null>> & { readonly webgpu: number; readonly wasm: null }
  /** VRAM déclarée par WebLLM pour ce modèle (Mo). */
  readonly vramMb: number
  /** Prérequis : WebGPU et `shader-f16` (requis par q4f16_1). */
  readonly requiredFeatures: readonly LocalLLMRequirement[]
  /** Modèle Transformers.js chargé si WebGPU (ou shader-f16) est absent. */
  readonly fallback: LocalLLMCanonicalModelId
  readonly dtypes?: never
}

/** Modèle exécuté par Transformers.js (ONNX WebGPU ou repli WASM q8). */
export interface LocalLLMTransformersModel extends LocalLLMModelCommon {
  readonly engine: 'transformers'
  /** Dtype par backend : q4f16 sur WebGPU, q8 en repli WASM. */
  readonly dtypes: Readonly<Record<LocalLLMDevice, LocalLLMDataType>>
  readonly bytes: Readonly<Record<LocalLLMDevice, number>> & { readonly webgpu: number; readonly wasm: number }
  /** Pas de moteur de repli interne : la mini-IA prend le relais après échec. */
  readonly fallback: null
  readonly webllmModelId?: never
  readonly quantization?: never
  readonly vramMb?: never
  readonly requiredFeatures?: never
}

export type LocalLLMModel = LocalLLMWebLLMModel | LocalLLMTransformersModel

export function isWebLLMModel(model: LocalLLMModel): model is LocalLLMWebLLMModel {
  return model.engine === 'webllm'
}

export function isTransformersModel(model: LocalLLMModel): model is LocalLLMTransformersModel {
  return model.engine === 'transformers'
}

function defineModel<T extends LocalLLMModel>(spec: T): T {
  if (spec.engine === 'transformers') {
    return Object.freeze({
      ...spec,
      dtypes: Object.freeze({ ...spec.dtypes }),
      bytes: Object.freeze({ ...spec.bytes }),
    }) as unknown as T
  }
  return Object.freeze({
    ...spec,
    bytes: Object.freeze({ ...spec.bytes }),
    requiredFeatures: Object.freeze([...spec.requiredFeatures]),
  }) as unknown as T
}

/**
 * Catalogue des modèles locaux sélectionnables, moteur explicite.
 *
 * Ordre : WebLLM (moteur principal, WebGPU) puis Transformers.js (repli sans
 * WebGPU et modèles historiques). Les tailles WebLLM sont mesurées sur les
 * révisions figées des dépôts `mlc-ai/*-MLC` (somme des fichiers du dépôt,
 * poids + tokenizer) et les VRAM sont celles de `prebuiltAppConfig` de
 * `@mlc-ai/web-llm@0.2.89`. Les tailles Transformers.js sont les fichiers
 * réels des révisions figées (API Hugging Face) : `onnx/model_q4f16.onnx`
 * (WebGPU) et `onnx/model_quantized.onnx` (WASM q8).
 */
export const LOCAL_LLM_MODELS: readonly LocalLLMModel[] = Object.freeze([
  defineModel({
    id: 'qwen2.5-1.5b-webllm',
    engine: 'webllm',
    label: 'Qwen2.5 1.5B Instruct — WebLLM (recommandé)',
    repo: 'mlc-ai/Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    webllmModelId: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    revision: '9bd564b064631febf14deadcac492efb761d60c3',
    quantization: 'q4f16_1',
    bytes: { webgpu: 880_289_238, wasm: null },
    vramMb: 1629.75,
    requiredFeatures: ['webgpu', 'shader-f16'],
    description:
      'WebLLM (WebGPU) : ~880 Mo téléchargés pour 1,63 Go de VRAM. Multilingue (29+ langues dont le français), le plus solide du catalogue pour tenir une conversation. Sans WebGPU, bascule sur Qwen2.5 0.5B (Transformers.js).',
    quality: 'quality',
    recommendedRamMb: 2048,
    recommendedDiskMb: 1000,
    fallback: 'qwen2.5-0.5b-tf',
  }),
  defineModel({
    id: 'gemma3-1b-webllm',
    engine: 'webllm',
    label: 'Gemma 3 1B Instruct — WebLLM',
    repo: 'mlc-ai/gemma3-1b-it-q4f16_1-MLC',
    webllmModelId: 'gemma3-1b-it-q4f16_1-MLC',
    revision: '0f6103ed635931ff91a95db543365f0a77cbfb7d',
    quantization: 'q4f16_1',
    bytes: { webgpu: 602_051_899, wasm: null },
    vramMb: 711.07,
    requiredFeatures: ['webgpu', 'shader-f16'],
    description:
      'WebLLM (WebGPU) : modèle multilingue de Google (35+ langues prises en charge), ~602 Mo pour 711 Mo de VRAM. Plus léger que Qwen 1.5B, bonne tenue du français, réponses parfois plus brèves. Repli Transformers.js sans WebGPU.',
    quality: 'balanced',
    recommendedRamMb: 1536,
    recommendedDiskMb: 700,
    fallback: 'qwen2.5-0.5b-tf',
  }),
  defineModel({
    id: 'smollm2-360m-webllm',
    engine: 'webllm',
    label: 'SmolLM2 360M Instruct — WebLLM (ultra-léger)',
    repo: 'mlc-ai/SmolLM2-360M-Instruct-q4f16_1-MLC',
    webllmModelId: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    revision: '3a622fd89e0216e8bb10c410c007c786baa8a033',
    quantization: 'q4f16_1',
    bytes: { webgpu: 207_242_960, wasm: null },
    vramMb: 376.06,
    requiredFeatures: ['webgpu', 'shader-f16'],
    description:
      'WebLLM (WebGPU) : ultra-léger (~207 Mo, 376 Mo de VRAM) pour machines modestes. Anglais d’abord, français limité — le plus faible du catalogue sur ce point. Repli Transformers.js sans WebGPU.',
    quality: 'light',
    recommendedRamMb: 1024,
    recommendedDiskMb: 300,
    fallback: 'smollm2-360m-tf',
  }),
  defineModel({
    id: 'qwen2.5-0.5b-tf',
    engine: 'transformers',
    label: 'Qwen2.5 0.5B Instruct (Transformers.js, repli)',
    repo: 'onnx-community/Qwen2.5-0.5B-Instruct',
    revision: '22942cb7d7ba4cc81bb4673549ca4d4614469b5e',
    dtypes: { webgpu: 'q4f16', wasm: 'q8' },
    bytes: { webgpu: 483_003_582, wasm: 512_096_557 },
    description:
      'Repli Transformers.js (WebGPU ou WASM) : ~483 Mo WebGPU / ~512 Mo WASM. Chargé automatiquement sans WebGPU. Fiable en conversation très courte ; français et contexte limités.',
    quality: 'balanced',
    recommendedRamMb: 2048,
    recommendedDiskMb: 700,
    fallback: null,
  }),
  defineModel({
    id: 'smollm2-360m-tf',
    engine: 'transformers',
    label: 'SmolLM2 360M Instruct (Transformers.js, ultra-léger)',
    repo: 'onnx-community/SmolLM2-360M-Instruct-ONNX',
    revision: 'fe7c7db4c8921c9e3fa1c65cfd296fb3b1b1a8f9',
    dtypes: { webgpu: 'q4f16', wasm: 'q8' },
    bytes: { webgpu: 272_353_302, wasm: 363_115_149 },
    description:
      'Repli Transformers.js ultra-léger : ~272 Mo WebGPU / ~363 Mo WASM. Pour machines très modestes sans WebGPU ; français limité.',
    quality: 'light',
    recommendedRamMb: 1536,
    recommendedDiskMb: 600,
    fallback: null,
  }),
  defineModel({
    id: 'qwen2.5-1.5b-tf',
    engine: 'transformers',
    label: 'Qwen2.5 1.5B Instruct (Transformers.js)',
    repo: 'onnx-community/Qwen2.5-1.5B-Instruct',
    revision: 'd54957e3af1be04546436e874a60fe386041b244',
    dtypes: { webgpu: 'q4f16', wasm: 'q8' },
    bytes: { webgpu: 1_221_878_940, wasm: 1_578_954_293 },
    description:
      'Transformers.js qualité : ~1,22 Go WebGPU / ~1,58 Go WASM. Plus lent que le même modèle en WebLLM et français moins solide ; à réserver aux machines sans WebGPU.',
    quality: 'quality',
    recommendedRamMb: 4096,
    recommendedDiskMb: 1900,
    fallback: null,
  }),
])

/** Modèle par défaut quand WebGPU est disponible : Qwen2.5 1.5B Instruct (WebLLM). */
export const LOCAL_LLM_DEFAULT_MODEL_ID: LocalLLMCanonicalModelId = 'qwen2.5-1.5b-webllm'
/** Modèle par défaut quand WebGPU est absent : Qwen2.5 0.5B Instruct (Transformers.js). */
export const LOCAL_LLM_TRANSFORMERS_DEFAULT_MODEL_ID: LocalLLMCanonicalModelId = 'qwen2.5-0.5b-tf'

const MODELS_BY_ID: Readonly<Record<LocalLLMCanonicalModelId, LocalLLMModel>> = Object.freeze(
  Object.fromEntries(LOCAL_LLM_MODELS.map((model) => [model.id, model])) as Record<
    LocalLLMCanonicalModelId,
    LocalLLMModel
  >,
)

/** Correspondance des identifiants historiques vers le catalogue courant. */
const LEGACY_MODEL_ALIASES: Readonly<Record<string, LocalLLMCanonicalModelId>> = Object.freeze({
  'qwen2.5-0.5b': 'qwen2.5-0.5b-tf',
  'smollm2-360m': 'smollm2-360m-tf',
  'qwen2.5-1.5b': 'qwen2.5-1.5b-tf',
})

for (const model of LOCAL_LLM_MODELS) {
  if (model.engine === 'webllm' && MODELS_BY_ID[model.fallback]?.engine !== 'transformers') {
    throw new Error(`Le repli de ${model.id} doit être un modèle Transformers.js`)
  }
}

function isCanonicalModelId(value: unknown): value is LocalLLMCanonicalModelId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(MODELS_BY_ID, value)
}

export function isLocalLLMModelId(value: unknown): value is LocalLLMModelId {
  return isCanonicalModelId(value) || (typeof value === 'string' && Object.prototype.hasOwnProperty.call(LEGACY_MODEL_ALIASES, value))
}

/** Retourne la fiche d'un modèle ; sans argument, le modèle par défaut. */
export function getLocalLLMModel(modelId?: string | null): LocalLLMModel {
  const id = modelId ?? LOCAL_LLM_DEFAULT_MODEL_ID
  const canonical = isCanonicalModelId(id)
    ? id
    : typeof id === 'string' && Object.prototype.hasOwnProperty.call(LEGACY_MODEL_ALIASES, id)
      ? LEGACY_MODEL_ALIASES[id]
      : null
  if (!canonical) {
    throw new LocalLLMError('invalid-input', `Modèle local inconnu : ${String(modelId)}`)
  }
  return MODELS_BY_ID[canonical]
}

const DEFAULT_MODEL = MODELS_BY_ID[LOCAL_LLM_DEFAULT_MODEL_ID]
const TRANSFORMERS_FALLBACK_MODEL = MODELS_BY_ID[LOCAL_LLM_TRANSFORMERS_DEFAULT_MODEL_ID]
if (!isTransformersModel(TRANSFORMERS_FALLBACK_MODEL)) {
  throw new Error('Le modèle Transformers de repli doit utiliser le moteur Transformers.js')
}

/** Dépôt Hugging Face du modèle par défaut (alias historique). */
export const LOCAL_LLM_MODEL = DEFAULT_MODEL.repo
/** Révision figée du modèle par défaut (alias historique). */
export const LOCAL_LLM_REVISION = DEFAULT_MODEL.revision
/** Poids du modèle par défaut sur WebGPU (880 289 238 B pour Qwen2.5 1.5B WebLLM). */
export const LOCAL_LLM_MODEL_BYTES = DEFAULT_MODEL.bytes.webgpu as number
/**
 * Dtypes du modèle Transformers de repli par défaut (q4f16 WebGPU, q8 WASM) :
 * le modèle WebLLM par défaut est quantifié en q4f16_1 et n'utilise pas ces
 * dtypes. Conservé comme alias historique pour l'interface.
 */
export const LOCAL_LLM_DTYPES: Readonly<Record<LocalLLMDevice, LocalLLMDataType>> =
  TRANSFORMERS_FALLBACK_MODEL.dtypes
/** Poids WASM du modèle Transformers de repli par défaut (512 096 557 B). */
export const LOCAL_LLM_WASM_MODEL_BYTES = TRANSFORMERS_FALLBACK_MODEL.bytes.wasm

/** Noms des binaires onnxruntime-web copiés dans `public/ort/`. */
export const LOCAL_LLM_WASM_ASSETS = Object.freeze({
  wasm: 'ort-wasm-simd-threaded.asyncify.wasm',
  mjs: 'ort-wasm-simd-threaded.asyncify.mjs',
})

/** Clé du Cache Storage utilisée par Transformers.js. */
export const LOCAL_LLM_CACHE_NAME = 'transformers-cache'

/** Capacités WebGPU détectées sur la machine. */
export interface LocalLLMWebGPUCapability {
  /** `navigator.gpu` existe et un adaptateur a été obtenu. */
  readonly webgpu: boolean
  /** L'adaptateur expose `shader-f16` (requis par q4f16_1 / q4f16). */
  readonly shaderF16: boolean
}

const NO_WEBGPU: LocalLLMWebGPUCapability = Object.freeze({ webgpu: false, shaderF16: false })

/**
 * Détecte WebGPU *et* `shader-f16` sans créer de device. Ne lève jamais :
 * toute erreur (API absente, adaptateur refusé, contexte perdu) vaut absence.
 */
export async function detectLocalLLMWebGPU(): Promise<LocalLLMWebGPUCapability> {
  if (typeof navigator === 'undefined') return NO_WEBGPU
  const gpu = (
    navigator as Navigator & {
      gpu?: { requestAdapter(): Promise<{ features?: { has?(name: string): boolean } } | null> }
    }
  ).gpu
  if (!gpu || typeof gpu.requestAdapter !== 'function') return NO_WEBGPU
  try {
    const adapter = await gpu.requestAdapter()
    if (!adapter) return NO_WEBGPU
    const shaderF16 = adapter.features?.has?.('shader-f16') === true
    return { webgpu: true, shaderF16 }
  } catch {
    return NO_WEBGPU
  }
}

/**
 * Résout le modèle réellement exécutable selon la machine :
 *  - modèle Transformers.js demandé ⇒ inchangé (repli WASM géré par le worker) ;
 *  - modèle WebLLM demandé ⇒ lui-même si WebGPU + `shader-f16`, sinon son
 *    `fallback` Transformers.js ;
 *  - aucun modèle demandé ⇒ défaut WebLLM si WebGPU + `shader-f16`, sinon
 *    défaut Transformers.js (`LOCAL_LLM_TRANSFORMERS_DEFAULT_MODEL_ID`).
 */
export function resolveLocalLLMModel(
  modelId?: string | null,
  capability: LocalLLMWebGPUCapability = NO_WEBGPU,
): LocalLLMModel {
  const requested = getLocalLLMModel(modelId)
  if (requested.engine === 'transformers') return requested
  if (capability.webgpu && capability.shaderF16) return requested
  return getLocalLLMModel(requested.fallback)
}

export type LocalLLMStatus = 'idle' | 'loading' | 'ready' | 'error' | 'unsupported'

export type LocalLLMErrorCode =
  | 'unsupported'
  | 'not-ready'
  | 'busy'
  | 'invalid-input'
  | 'aborted'
  | 'disposed'
  | 'worker'
  | 'network'
  | 'quota'
  | 'model-unavailable'
  | 'backend'
  | 'load-failed'
  | 'generation-failed'

export class LocalLLMError extends Error {
  readonly code: LocalLLMErrorCode

  constructor(code: LocalLLMErrorCode, message: string) {
    super(message)
    this.name = code === 'aborted' || code === 'disposed' ? 'AbortError' : 'LocalLLMError'
    this.code = code
  }
}

export interface LocalLLMChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface LocalLLMState {
  readonly status: LocalLLMStatus
  /** Modèle sélectionné (même valeur que `selectedModel`, alias pratique). */
  readonly modelId: LocalLLMModelId
  /** Modèle sélectionné pour le chargement en cours ou le dernier chargé. */
  readonly selectedModel: LocalLLMModelId
  /** Progression globale du téléchargement/chargement, entre 0 et 1. */
  readonly progress: number | null
  /** Fichier en cours de téléchargement, ou étape lisible (WebLLM). */
  readonly file: string | null
  /** Backend retenu une fois le modèle prêt. */
  readonly device: LocalLLMDevice | null
  /** Moteur réellement utilisé (`'webllm'` ou `'transformers'`), sinon `null`. */
  readonly engine: LocalLLMEngine | null
  /**
   * Modèle réellement chargé : identique à `selectedModel`, sauf repli
   * automatique sur un modèle Transformers.js quand WebGPU est absent ou
   * inutilisable. `null` hors chargement/prêt.
   */
  readonly effectiveModelId: LocalLLMModelId | null
  /** Message lisible en français quand `status` vaut `error` ou `unsupported`. */
  readonly error: string | null
}

export interface LocalLLMGenerateOptions {
  /** Nombre maximal de jetons générés (1 à 512, défaut 128). */
  maxNewTokens?: number
  /** Température d'échantillonnage (0 à 2, défaut 0,7). 0 ⇒ génération déterministe. */
  temperature?: number
  /** Noyau top-p (0,05 à 1, défaut 0,9). */
  topP?: number
  /** Pénalité de répétition (1 à 2, défaut 1,1). */
  repetitionPenalty?: number
  /** Interdit la répétition d'un n-gramme (0..5, 0 = désactivé ; défaut 0). */
  noRepeatNgramSize?: number
  /** Force/contourne l'échantillonnage (défaut : `temperature > 0`). */
  doSample?: boolean
  /** Annule la génération en cours (rejette avec `LocalLLMError.code === 'aborted'`). */
  signal?: AbortSignal
  /** Reçoit les fragments de texte au fil de la génération. */
  onToken?: (token: string) => void
}

export type LocalLLMStatusListener = (state: LocalLLMState) => void

/** Options de génération normalisées transmises au worker. */
export interface LocalLLMWorkerGenerateOptions {
  maxNewTokens: number
  doSample: boolean
  temperature?: number
  topP?: number
  repetitionPenalty?: number
  noRepeatNgramSize?: number
}

export interface LocalLLMWasmPaths {
  wasm: string
  mjs: string
}

export type LocalLLMWorkerRequest =
  | {
      type: 'load'
      model: string
      revision: string
      dtypes: Readonly<Record<LocalLLMDevice, LocalLLMDataType>>
      wasmPaths: LocalLLMWasmPaths
      allowWebGPU: boolean
    }
  | {
      type: 'generate'
      id: number
      messages: LocalLLMChatMessage[]
      options: LocalLLMWorkerGenerateOptions
    }
  | { type: 'cancel'; id: number }
  | { type: 'dispose' }

export type LocalLLMWorkerEvent =
  | { type: 'progress'; progress: number; file: string | null }
  | { type: 'ready'; device: LocalLLMDevice; dtype: LocalLLMDataType }
  | { type: 'load-error'; code: LocalLLMErrorCode; message: string }
  | { type: 'unsupported'; message: string }
  | { type: 'token'; id: number; token: string }
  | { type: 'result'; id: number; text: string }
  | { type: 'generation-error'; id: number; code: LocalLLMErrorCode; message: string }
  | { type: 'cancelled'; id: number }

const DEFAULT_MAX_NEW_TOKENS = 128
const MAX_NEW_TOKENS_LIMIT = 512
const DEFAULT_TEMPERATURE = 0.7
const DEFAULT_TOP_P = 0.9
const DEFAULT_REPETITION_PENALTY = 1.1

const UNSUPPORTED_MESSAGE =
  'Ce navigateur ne fournit ni Web Worker ni WebAssembly : le modèle local ne peut pas s’exécuter'
const NOT_READY_MESSAGE = 'Le modèle local n’est pas chargé. Appelez localLLM.load() d’abord'

const INITIAL_STATE: LocalLLMState = Object.freeze({
  status: 'idle',
  modelId: LOCAL_LLM_DEFAULT_MODEL_ID,
  selectedModel: LOCAL_LLM_DEFAULT_MODEL_ID,
  progress: null,
  file: null,
  device: null,
  engine: null,
  effectiveModelId: null,
  error: null,
})

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

function normalizeMessages(messages: readonly LocalLLMChatMessage[]): LocalLLMChatMessage[] {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new LocalLLMError('invalid-input', 'Aucun message fourni au modèle local')
  }
  const normalized: LocalLLMChatMessage[] = []
  for (const message of messages) {
    if (!message || typeof message !== 'object') {
      throw new LocalLLMError('invalid-input', 'Message invalide pour le modèle local')
    }
    const { role, content } = message as { role?: unknown; content?: unknown }
    if (role !== 'system' && role !== 'user' && role !== 'assistant') {
      throw new LocalLLMError('invalid-input', 'Rôle de message invalide pour le modèle local')
    }
    if (typeof content !== 'string' || !content.trim()) {
      throw new LocalLLMError('invalid-input', 'Le contenu d’un message ne peut pas être vide')
    }
    normalized.push({ role, content })
  }
  return normalized
}

function normalizeGenerationOptions(options: LocalLLMGenerateOptions = {}): LocalLLMWorkerGenerateOptions {
  const maxNewTokens = Math.round(clamp(options.maxNewTokens, 1, MAX_NEW_TOKENS_LIMIT, DEFAULT_MAX_NEW_TOKENS))
  const temperature = clamp(options.temperature, 0, 2, DEFAULT_TEMPERATURE)
  const topP = clamp(options.topP, 0.05, 1, DEFAULT_TOP_P)
  const repetitionPenalty = clamp(options.repetitionPenalty, 1, 2, DEFAULT_REPETITION_PENALTY)
  const noRepeatNgramSize = Math.round(clamp(options.noRepeatNgramSize, 0, 5, 0))
  const doSample = typeof options.doSample === 'boolean' ? options.doSample : temperature > 0
  return {
    maxNewTokens,
    doSample,
    ...(doSample ? { temperature, topP } : {}),
    repetitionPenalty,
    ...(noRepeatNgramSize > 0 ? { noRepeatNgramSize } : {}),
  }
}

function baseUrl(): string {
  if (typeof document !== 'undefined' && document.baseURI && document.baseURI !== 'about:blank') {
    return document.baseURI
  }
  if (typeof location !== 'undefined' && location.href && location.href !== 'about:blank') {
    return location.href
  }
  return 'http://localhost/'
}

/**
 * URLs absolues des binaires onnxruntime-web servis localement. Résolues depuis
 * `document.baseURI` pour rester valides avec `base: './'` (sous-répertoire,
 * GitHub Pages, coque Electron…).
 */
export function resolveLocalLLMAssetUrls(base: string = baseUrl()): LocalLLMWasmPaths {
  let anchor = base
  try {
    new URL(anchor)
  } catch {
    anchor = 'http://localhost/'
  }
  return {
    wasm: new URL(`ort/${LOCAL_LLM_WASM_ASSETS.wasm}`, anchor).href,
    mjs: new URL(`ort/${LOCAL_LLM_WASM_ASSETS.mjs}`, anchor).href,
  }
}

function environmentSupportsLocalLLM(): boolean {
  return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined'
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(typeof error === 'string' ? error : String(error))
}

interface PendingLoad {
  resolve: () => void
  reject: (error: Error) => void
}

interface PendingGeneration {
  id: number
  resolve: (text: string) => void
  reject: (error: Error) => void
  cleanup: () => void
  onToken?: (token: string) => void
}

/** Sous-ensemble de `WebWorkerMLCEngine` utilisé par ce module (aucun import de type). */
interface WebLLMChatChunk {
  choices?: Array<{ delta?: { content?: string | null } }>
}

export interface LocalLLMWebLLMEngine {
  chat: {
    completions: {
      create(request: Record<string, unknown> & { stream: true }): Promise<AsyncIterable<WebLLMChatChunk>>
    }
  }
  interruptGenerate(): void
  unload(): Promise<void>
}

interface WebLLMModuleLike {
  CreateWebWorkerMLCEngine(
    worker: Worker,
    modelId: string,
    engineConfig?: Record<string, unknown>,
  ): Promise<LocalLLMWebLLMEngine>
  prebuiltAppConfig: Record<string, unknown> & { model_list?: unknown }
}

let webllmModulePromise: Promise<WebLLMModuleLike> | null = null

/** Import dynamique de WebLLM : le chunk n'est évalué qu'au premier `load()` WebLLM. */
function loadWebLLMModule(): Promise<WebLLMModuleLike> {
  if (!webllmModulePromise) {
    webllmModulePromise = import('@mlc-ai/web-llm')
      .then((mod) => mod as unknown as WebLLMModuleLike)
      .catch((error: unknown) => {
        webllmModulePromise = null
        throw error
      })
  }
  return webllmModulePromise
}

/**
 * Révision figée du dépôt `mlc-ai/binary-mlc-llm-libs` (branche `main` au
 * 2026-12-18) : le `model_lib` wasm de WebLLM (~6,2–6,6 Mo par modèle) ne
 * change plus si `main` bouge. Vérifié par HTTP HEAD sur les trois fichiers
 * `web-llm-models/v0_2_87/base/*-webgpu.wasm` à cette révision.
 */
const WEBLLM_MODEL_LIB_REVISION = 'b8abdcc3cf23f1ad9ad72c865377d246961ffdc4'
const WEBLLM_MODEL_LIB_MAIN = 'https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main/'
const WEBLLM_MODEL_LIB_PINNED = `https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/${WEBLLM_MODEL_LIB_REVISION}/`

/** Réécrit une URL `model_lib` de la branche `main` vers la révision figée. */
function pinWebLLMModelLib(url: unknown): unknown {
  if (typeof url !== 'string' || !url.startsWith(WEBLLM_MODEL_LIB_MAIN)) return url
  return `${WEBLLM_MODEL_LIB_PINNED}${url.slice(WEBLLM_MODEL_LIB_MAIN.length)}`
}

/**
 * Configuration WebLLM dérivée de `prebuiltAppConfig`, avec l'URL du dépôt
 * figée sur la révision du catalogue (`/resolve/<sha>/`) et le `model_lib`
 * wasm figé sur la révision `mlc-ai/binary-mlc-llm-libs` : poids et noyau
 * WASM ne changent plus si les branches `main` bougent. Le paquet
 * `@mlc-ai/web-llm` reste épinglé par `package-lock.json`.
 */
function buildWebLLMAppConfig(webllm: WebLLMModuleLike, model: LocalLLMWebLLMModel): Record<string, unknown> {
  const base = webllm.prebuiltAppConfig ?? {}
  const records = Array.isArray(base.model_list) ? base.model_list : []
  const pinnedUrl = `https://huggingface.co/${model.repo}/resolve/${model.revision}/`
  let found = false
  const modelList = records.map((record) => {
    const candidate = record as { model_id?: unknown } | null
    if (!candidate || candidate.model_id !== model.webllmModelId) return record
    found = true
    const entry = record as Record<string, unknown>
    return {
      ...entry,
      model: pinnedUrl,
      model_lib: pinWebLLMModelLib(entry.model_lib),
      ...(entry.model_lib_url === undefined ? {} : { model_lib_url: pinWebLLMModelLib(entry.model_lib_url) }),
    }
  })
  if (!found) {
    throw new Error(`Modèle WebLLM absent de la configuration précompilée : ${model.webllmModelId}`)
  }
  return { ...base, model_list: modelList }
}

/** Traduit une erreur WebLLM (Error ou chaîne rejetée) vers les codes du client. */
function mapWebLLMError(
  error: unknown,
  phase: 'load' | 'generate',
): { code: LocalLLMErrorCode; message: string } {
  const raw = error instanceof Error ? error : new Error(typeof error === 'string' ? error : String(error))
  const text = `${raw.name}: ${raw.message}`
  if (/quota|exceeded|storage.*full|espace insuffisant/i.test(text)) {
    return {
      code: 'quota',
      message: 'Espace de stockage navigateur insuffisant pour mettre le modèle local en cache',
    }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false && phase === 'load') {
    return {
      code: 'network',
      message: 'Téléchargement du modèle impossible hors connexion. Connectez-vous une première fois pour le mettre en cache',
    }
  }
  if (/failed to fetch|networkerror|load failed|network request failed|offline|econn|enotfound/i.test(text)) {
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
  if (
    phase === 'load' &&
    /webgpu|webgpu device|adapter|shader-f16|device lost|cannot find webgpu|gpu/i.test(text)
  ) {
    return {
      code: 'backend',
      message: 'WebGPU n’a pas pu démarrer sur ce navigateur : le moteur du modèle local est indisponible',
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

/**
 * Client singleton (instance unique `localLLM` en bas de fichier). Chaque
 * instance possède son worker et son état ; les tests peuvent en créer une
 * neuve sans partager d'état.
 */
export class LocalLLMClient {
  private worker: Worker | null = null
  private workerEngine: LocalLLMEngine | null = null
  private webllm: LocalLLMWebLLMEngine | null = null
  private stateValue: LocalLLMState = INITIAL_STATE
  private readonly listeners = new Set<LocalLLMStatusListener>()
  private loadPromise: Promise<void> | null = null
  private loadingModelId: LocalLLMModelId | null = null
  private pendingLoad: PendingLoad | null = null
  private pendingGeneration: PendingGeneration | null = null
  private nextGenerationId = 1
  private loadToken = 0

  /** État courant (instantané immuable). */
  get state(): LocalLLMState {
    return this.stateValue
  }

  /** État courant sous forme de chaîne : `idle` | `loading` | `ready` | `error` | `unsupported`. */
  get status(): LocalLLMStatus {
    return this.stateValue.status
  }

  /** Identifiant du modèle sélectionné (par défaut Qwen2.5 1.5B WebLLM). */
  get selectedModel(): LocalLLMModelId {
    return this.stateValue.selectedModel
  }

  /** Indique si le navigateur fournit Worker et WebAssembly. */
  isSupported(): boolean {
    return environmentSupportsLocalLLM()
  }

  /**
   * S'abonne aux changements d'état. Le listener n'est pas appelé à
   * l'inscription : lire `localLLM.status` / `localLLM.state` pour l'état
   * initial. Renvoie la fonction de désabonnement.
   */
  onStatus(listener: LocalLLMStatusListener): () => void {
    if (typeof listener !== 'function') return () => {}
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private setState(patch: Partial<LocalLLMState>): void {
    const next: LocalLLMState = Object.freeze({ ...this.stateValue, ...patch })
    const changed = (Object.keys(patch) as (keyof LocalLLMState)[]).some(
      (key) => next[key] !== this.stateValue[key],
    )
    if (!changed) return
    this.stateValue = next
    for (const listener of [...this.listeners]) {
      try {
        listener(next)
      } catch {
        // Un auditeur défaillant ne doit pas empêcher les autres d'être notifiés.
      }
    }
  }

  /**
   * Charge le modèle local sélectionné (`modelId` ou, sans argument, le modèle
   * déjà sélectionné ; Qwen2.5 1.5B WebLLM au départ).
   *
   * Le moteur effectif dépend de la machine : un modèle WebLLM s'exécute sur
   * WebGPU + `shader-f16`, sinon son `fallback` Transformers.js est chargé
   * (même promesse, même état `ready`, `state.effectiveModelId` le signale).
   * Idempotent pour un même modèle : un appel pendant un chargement renvoie la
   * même promesse, un appel une fois prêt réussit sans nouveau téléchargement.
   * Changer de modèle libère l'ancien worker (mémoire WASM/WebGPU) puis
   * télécharge/charge le nouveau ; l'ancien cache navigateur est conservé.
   * Après une erreur, un nouvel appel relance un worker neuf. Rejette avec
   * `LocalLLMError` (`invalid-input` pour un identifiant inconnu, `unsupported`,
   * `network`, `quota`, `backend`, `load-failed`, `disposed`…).
   */
  load(modelId?: LocalLLMModelId | string): Promise<void> {
    let model: LocalLLMModel
    try {
      model = getLocalLLMModel(modelId ?? this.stateValue.selectedModel)
    } catch (error) {
      return Promise.reject(error)
    }
    const requestedId = model.id
    const sameSelection =
      this.stateValue.selectedModel === requestedId && this.stateValue.modelId === requestedId
    if (this.stateValue.status === 'ready' && this.worker && sameSelection) return Promise.resolve()
    if (this.loadPromise && this.loadingModelId === requestedId) return this.loadPromise
    if (!this.isSupported()) {
      const error = new LocalLLMError('unsupported', UNSUPPORTED_MESSAGE)
      if (this.stateValue.status !== 'unsupported' || !sameSelection) {
        this.setState({
          status: 'unsupported',
          modelId: requestedId,
          selectedModel: requestedId,
          progress: null,
          file: null,
          device: null,
          engine: null,
          effectiveModelId: null,
          error: UNSUPPORTED_MESSAGE,
        })
      }
      return Promise.reject(error)
    }

    // Changement de modèle (ou chargement précédent encore en cours) : on
    // libère l'ancien worker avant de décharger le nouveau modèle.
    if (this.worker || this.loadPromise || this.pendingGeneration || this.webllm) {
      this.releaseForModelSwitch(
        `Le chargement du modèle local a été remplacé par « ${model.label} »`,
      )
    }

    const gpuAvailable =
      typeof navigator !== 'undefined' ? Boolean((navigator as Navigator & { gpu?: unknown }).gpu) : false
    // Modèle exécutable connu sans attendre : Transformers demandé, ou WebLLM
    // sans API WebGPU (repli synchrone). Sinon la détection est asynchrone.
    const syncEffective = model.engine === 'transformers'
      ? model
      : !gpuAvailable
        ? getLocalLLMModel(model.fallback)
        : null

    this.setState({
      status: 'loading',
      modelId: requestedId,
      selectedModel: requestedId,
      progress: 0,
      file: null,
      device: null,
      engine: syncEffective ? syncEffective.engine : null,
      effectiveModelId: syncEffective ? syncEffective.id : null,
      error: null,
    })

    let resolveLoad!: () => void
    let rejectLoad!: (error: Error) => void
    const promise = new Promise<void>((resolve, reject) => {
      resolveLoad = resolve
      rejectLoad = reject
    })
    this.loadPromise = promise
    this.loadingModelId = requestedId
    this.pendingLoad = { resolve: resolveLoad, reject: rejectLoad }
    const token = ++this.loadToken
    this.beginLoad(model, token)
    return promise
  }

  /** Choisit le moteur réellement utilisé pour ce chargement. */
  private beginLoad(requested: LocalLLMModel, token: number): void {
    if (requested.engine === 'transformers') {
      this.startTransformersLoad(requested, token)
      return
    }
    const gpu = typeof navigator !== 'undefined' ? (navigator as Navigator & { gpu?: unknown }).gpu : undefined
    if (!gpu) {
      // Pas d'API WebGPU du tout : repli synchrone, le worker Transformers
      // choisit lui-même WASM (ou WebGPU s'il est finalement disponible).
      const fallback = getLocalLLMModel(requested.fallback)
      if (fallback.engine === 'transformers') this.startTransformersLoad(fallback, token)
      return
    }
    void (async () => {
      const capability = await detectLocalLLMWebGPU()
      if (!this.isCurrentLoad(token)) return
      const effective = resolveLocalLLMModel(requested.id, capability)
      if (effective.engine === 'transformers') {
        this.startTransformersLoad(effective, token)
        return
      }
      this.startWebLLMLoad(requested, effective, token)
    })()
  }

  private isCurrentLoad(token: number): boolean {
    return token === this.loadToken && this.pendingLoad !== null
  }

  /** Démarre le worker Transformers.js (protocole `LocalLLMWorkerRequest`). */
  private startTransformersLoad(model: LocalLLMTransformersModel, token: number): void {
    if (!this.isCurrentLoad(token)) return
    this.setState({ engine: 'transformers', effectiveModelId: model.id, device: null })

    let worker: Worker
    try {
      worker = new Worker(new URL('../workers/localLLM.worker.ts', import.meta.url), {
        type: 'module',
        name: 'chess-studio-local-llm',
      })
    } catch (error) {
      this.failLoad(
        new LocalLLMError('worker', `Le worker du modèle local n’a pas pu démarrer : ${toError(error).message}`),
      )
      return
    }

    this.worker = worker
    this.workerEngine = 'transformers'
    worker.onmessage = (event: MessageEvent<LocalLLMWorkerEvent>) => this.handleWorkerEvent(event.data)
    worker.onerror = (event: ErrorEvent) => {
      this.handleWorkerFailure(event?.message ? new Error(event.message) : null)
    }
    worker.onmessageerror = () => this.handleWorkerFailure(new Error('Message illisible reçu du worker du modèle local'))

    const request: LocalLLMWorkerRequest = {
      type: 'load',
      model: model.repo,
      revision: model.revision,
      dtypes: model.dtypes,
      wasmPaths: resolveLocalLLMAssetUrls(),
      allowWebGPU: true,
    }
    try {
      worker.postMessage(request)
    } catch (error) {
      this.failLoad(
        new LocalLLMError('worker', `Impossible de contacter le worker du modèle local : ${toError(error).message}`),
      )
    }
  }

  /** Démarre le worker WebLLM et y crée le client `CreateWebWorkerMLCEngine`. */
  private startWebLLMLoad(
    requested: LocalLLMWebLLMModel,
    model: LocalLLMWebLLMModel,
    token: number,
  ): void {
    void (async () => {
      let worker: Worker | null = null
      try {
        const webllm = await loadWebLLMModule()
        if (!this.isCurrentLoad(token)) return
        worker = new Worker(new URL('../workers/webllm.worker.ts', import.meta.url), {
          type: 'module',
          name: 'chess-studio-webllm',
        })
        if (!this.isCurrentLoad(token)) {
          worker.terminate()
          return
        }
        this.worker = worker
        this.workerEngine = 'webllm'
        this.setState({ engine: 'webllm', effectiveModelId: model.id, device: null })
        const engine = await webllm.CreateWebWorkerMLCEngine(worker, model.webllmModelId, {
          appConfig: buildWebLLMAppConfig(webllm, model),
          initProgressCallback: (report: unknown) => this.handleWebLLMProgress(report),
        })
        if (!this.isCurrentLoad(token)) {
          try {
            await engine.unload()
          } catch {
            // Worker déjà libéré.
          }
          this.terminateWorker()
          return
        }
        this.webllm = engine
        this.completeLoad({ device: 'webgpu', engine: 'webllm', effectiveModelId: model.id })
      } catch (error) {
        if (!this.isCurrentLoad(token)) return
        this.terminateWorker()
        const mapped = mapWebLLMError(error, 'load')
        // WebGPU annoncé mais inutilisable (adaptateur perdu, noyau manquant) :
        // un seul repli sur le modèle Transformers prévu par le registre.
        if (mapped.code === 'backend' && requested.fallback !== model.id) {
          this.setState({ progress: 0, file: null, device: null, engine: null, effectiveModelId: null })
          const fallback = getLocalLLMModel(requested.fallback)
          if (fallback.engine === 'transformers') {
            this.startTransformersLoad(fallback, token)
            return
          }
        }
        this.failLoad(new LocalLLMError(mapped.code, mapped.message))
      }
    })()
  }

  /** Progression WebLLM (`InitProgressReport`) → état `loading` borné et monotone. */
  private handleWebLLMProgress(report: unknown): void {
    if (this.stateValue.status !== 'loading' || !report || typeof report !== 'object') return
    const { progress: rawProgress, text } = report as { progress?: unknown; text?: unknown }
    const label = typeof text === 'string' && text.trim() ? text.trim() : null
    if (typeof rawProgress !== 'number' || !Number.isFinite(rawProgress)) {
      if (label && label !== this.stateValue.file) this.setState({ file: label })
      return
    }
    const current = this.stateValue.progress ?? 0
    const progress = Math.max(current, Math.min(1, Math.max(0, rawProgress)))
    const file = label ?? this.stateValue.file
    if (progress === this.stateValue.progress && file === this.stateValue.file) return
    this.setState({ progress, file })
  }

  /** Termine un chargement réussi (Transformers et WebLLM partagent ce chemin). */
  private completeLoad(result: { device: LocalLLMDevice; engine: LocalLLMEngine; effectiveModelId: LocalLLMModelId }): void {
    const pending = this.pendingLoad
    this.pendingLoad = null
    this.loadPromise = null
    this.loadingModelId = null
    this.loadToken++
    this.setState({
      status: 'ready',
      progress: 1,
      file: null,
      device: result.device,
      engine: result.engine,
      effectiveModelId: result.effectiveModelId,
      error: null,
    })
    pending?.resolve()
  }

  /**
   * Libère le worker courant pour changer de modèle : terminaison immédiate
   * (mémoire libérée), rejet du chargement et de la génération en cours avec
   * le code `disposed`. L'état est remis à `idle` par l'appelant.
   */
  private releaseForModelSwitch(reason: string): void {
    this.loadToken++
    this.terminateWorker()
    const pending = this.pendingLoad
    this.pendingLoad = null
    this.loadPromise = null
    this.loadingModelId = null
    pending?.reject(new LocalLLMError('disposed', reason))
    this.finishGeneration(new LocalLLMError('disposed', reason))
  }

  /**
   * Génère une réponse à partir de messages de chat. Le modèle doit être prêt
   * (`load()` résolu). Une seule génération à la fois : un second appel pendant
   * une génération rejette avec le code `busy`. `options.signal` annule la
   * génération (code `aborted`) et `options.onToken` reçoit les fragments.
   */
  async generate(
    messages: readonly LocalLLMChatMessage[],
    options: LocalLLMGenerateOptions = {},
  ): Promise<string> {
    if (!this.isSupported()) {
      const error = new LocalLLMError('unsupported', UNSUPPORTED_MESSAGE)
      if (this.stateValue.status !== 'unsupported') {
        this.setState({
          status: 'unsupported',
          progress: null,
          file: null,
          device: null,
          engine: null,
          effectiveModelId: null,
          error: UNSUPPORTED_MESSAGE,
        })
      }
      throw error
    }
    if (this.stateValue.status !== 'ready' || !this.worker) {
      throw new LocalLLMError('not-ready', NOT_READY_MESSAGE)
    }
    if (this.pendingGeneration) {
      throw new LocalLLMError('busy', 'Une génération locale est déjà en cours')
    }
    const normalizedMessages = normalizeMessages(messages)
    const normalizedOptions = normalizeGenerationOptions(options)
    const signal = options.signal
    if (signal?.aborted) {
      throw new LocalLLMError('aborted', 'Génération annulée')
    }

    const id = this.nextGenerationId++
    if (this.workerEngine === 'webllm' && this.webllm) {
      return this.generateWithWebLLM(this.webllm, id, normalizedMessages, normalizedOptions, options.onToken, signal)
    }

    const worker = this.worker
    return new Promise<string>((resolve, reject) => {
      const onAbort = (): void => {
        if (this.pendingGeneration?.id !== id) return
        const pending = this.pendingGeneration
        try {
          worker.postMessage({ type: 'cancel', id } satisfies LocalLLMWorkerRequest)
        } catch {
          // Worker déjà mort : le rejet ci-dessous reste la source de vérité.
        }
        if (pending) {
          this.pendingGeneration = null
          pending.cleanup()
          pending.reject(new LocalLLMError('aborted', 'Génération annulée'))
        }
      }
      const cleanup = (): void => {
        signal?.removeEventListener('abort', onAbort)
      }
      if (signal) signal.addEventListener('abort', onAbort, { once: true })
      this.pendingGeneration = { id, resolve, reject, cleanup, onToken: options.onToken }
      try {
        worker.postMessage({
          type: 'generate',
          id,
          messages: normalizedMessages,
          options: normalizedOptions,
        } satisfies LocalLLMWorkerRequest)
      } catch (error) {
        this.finishGeneration(
          new LocalLLMError('worker', `Impossible de lancer la génération locale : ${toError(error).message}`),
        )
      }
    })
  }

  /** Génération WebLLM : chat completions en flux, annulation par `interruptGenerate`. */
  private generateWithWebLLM(
    engine: LocalLLMWebLLMEngine,
    id: number,
    messages: LocalLLMChatMessage[],
    options: LocalLLMWorkerGenerateOptions,
    onToken: ((token: string) => void) | undefined,
    signal: AbortSignal | undefined,
  ): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const onAbort = (): void => {
        if (this.pendingGeneration?.id !== id) return
        try {
          engine.interruptGenerate()
        } catch {
          // Worker déjà mort : le rejet ci-dessous reste la source de vérité.
        }
        this.finishGeneration(new LocalLLMError('aborted', 'Génération annulée'))
      }
      const cleanup = (): void => {
        signal?.removeEventListener('abort', onAbort)
      }
      if (signal) signal.addEventListener('abort', onAbort, { once: true })
      this.pendingGeneration = { id, resolve, reject, cleanup, onToken }

      void (async () => {
        let text = ''
        try {
          const request: Record<string, unknown> & { stream: true } = {
            messages,
            stream: true,
            max_tokens: options.maxNewTokens,
            // WebLLM attend une température dans [0, 2] ; 0 = argmax (déterministe).
            temperature: options.doSample ? (options.temperature ?? DEFAULT_TEMPERATURE) : 0,
          }
          if (options.doSample && options.topP !== undefined) request.top_p = options.topP
          if (options.repetitionPenalty !== undefined) request.repetition_penalty = options.repetitionPenalty
          const stream = await engine.chat.completions.create(request)
          for await (const chunk of stream) {
            const pending = this.pendingGeneration
            if (!pending || pending.id !== id) return
            const delta = chunk?.choices?.[0]?.delta?.content
            if (typeof delta === 'string' && delta) {
              text += delta
              try {
                pending.onToken?.(delta)
              } catch {
                // Le callback d'affichage ne doit pas interrompre la génération.
              }
            }
          }
          if (this.pendingGeneration?.id !== id) return
          this.finishGeneration(null, text)
        } catch (error) {
          if (this.pendingGeneration?.id !== id) return
          const mapped = mapWebLLMError(error, 'generate')
          this.finishGeneration(new LocalLLMError(mapped.code, mapped.message))
        }
      })()
    })
  }

  /**
   * Libère le modèle : rejette le chargement et la génération en cours,
   * termine le worker (mémoire WASM/WebGPU libérée) et revient à `idle`. Les
   * auditeurs `onStatus` restent abonnés. Sans effet si déjà à l'arrêt.
   */
  dispose(): void {
    this.loadToken++
    this.terminateWorker()
    this.loadingModelId = null
    if (this.pendingLoad) {
      const pending = this.pendingLoad
      this.pendingLoad = null
      this.loadPromise = null
      pending.reject(new LocalLLMError('disposed', 'Le chargement du modèle local a été interrompu'))
    }
    this.finishGeneration(new LocalLLMError('disposed', 'Le modèle local a été libéré'))
    if (
      this.stateValue.status !== 'idle' ||
      this.stateValue.engine !== null ||
      this.stateValue.effectiveModelId !== null
    ) {
      this.setState({
        status: 'idle',
        progress: null,
        file: null,
        device: null,
        engine: null,
        effectiveModelId: null,
        error: null,
      })
    }
  }

  private terminateWorker(): void {
    const worker = this.worker
    const engine = this.webllm
    this.worker = null
    this.workerEngine = null
    this.webllm = null
    if (engine) {
      try {
        engine.interruptGenerate()
      } catch {
        // Worker déjà terminé.
      }
    }
    if (!worker) return
    worker.onmessage = null
    worker.onerror = null
    worker.onmessageerror = null
    try {
      worker.terminate()
    } catch {
      // Déjà terminé.
    }
  }

  private failLoad(error: LocalLLMError): void {
    this.loadToken++
    const pending = this.pendingLoad
    this.pendingLoad = null
    this.loadPromise = null
    this.loadingModelId = null
    this.terminateWorker()
    this.setState({
      status: error.code === 'unsupported' ? 'unsupported' : 'error',
      progress: null,
      file: null,
      device: null,
      engine: null,
      effectiveModelId: null,
      error: error.message,
    })
    pending?.reject(error)
  }

  private finishGeneration(error: LocalLLMError | null, text = ''): void {
    const pending = this.pendingGeneration
    if (!pending) return
    this.pendingGeneration = null
    pending.cleanup()
    if (error) pending.reject(error)
    else pending.resolve(text)
  }

  private handleWorkerFailure(error: Error | null): void {
    const err = new LocalLLMError(
      'worker',
      error
        ? `Le worker du modèle local a échoué : ${error.message}`
        : 'Le worker du modèle local a échoué ou a été interrompu',
    )
    this.loadToken++
    this.terminateWorker()
    this.loadingModelId = null
    if (this.pendingLoad) {
      const pending = this.pendingLoad
      this.pendingLoad = null
      this.loadPromise = null
      this.loadingModelId = null
      this.setState({
        status: 'error',
        progress: null,
        file: null,
        device: null,
        engine: null,
        effectiveModelId: null,
        error: err.message,
      })
      pending.reject(err)
    }
    this.finishGeneration(err)
    if (this.stateValue.status !== 'error') {
      this.setState({
        status: 'error',
        progress: null,
        file: null,
        device: null,
        engine: null,
        effectiveModelId: null,
        error: err.message,
      })
    }
  }

  private handleWorkerEvent(event: LocalLLMWorkerEvent): void {
    if (!event || typeof event !== 'object') return
    switch (event.type) {
      case 'progress': {
        if (this.stateValue.status !== 'loading') return
        const progress =
          typeof event.progress === 'number' && Number.isFinite(event.progress)
            ? Math.max(0, Math.min(1, event.progress))
            : this.stateValue.progress
        const file = event.file ?? this.stateValue.file
        if (progress === this.stateValue.progress && file === this.stateValue.file) return
        this.setState({ progress, file })
        return
      }
      case 'ready': {
        this.completeLoad({
          device: event.device,
          engine: 'transformers',
          effectiveModelId: this.stateValue.effectiveModelId ?? this.stateValue.selectedModel,
        })
        return
      }
      case 'load-error': {
        this.failLoad(new LocalLLMError(event.code, event.message))
        return
      }
      case 'unsupported': {
        this.failLoad(new LocalLLMError('unsupported', event.message))
        return
      }
      case 'token': {
        const pending = this.pendingGeneration
        if (!pending || pending.id !== event.id || typeof event.token !== 'string' || !event.token) return
        try {
          pending.onToken?.(event.token)
        } catch {
          // Le callback d'affichage ne doit pas interrompre la génération.
        }
        return
      }
      case 'result': {
        const pending = this.pendingGeneration
        if (!pending || pending.id !== event.id) return
        this.finishGeneration(null, typeof event.text === 'string' ? event.text : '')
        return
      }
      case 'cancelled': {
        const pending = this.pendingGeneration
        if (!pending || pending.id !== event.id) return
        this.finishGeneration(new LocalLLMError('aborted', 'Génération annulée'))
        return
      }
      case 'generation-error': {
        const pending = this.pendingGeneration
        if (!pending || pending.id !== event.id) return
        this.finishGeneration(new LocalLLMError(event.code, event.message))
        return
      }
    }
  }
}

/** Instance unique partagée par l'interface. */
export const localLLM = new LocalLLMClient()
