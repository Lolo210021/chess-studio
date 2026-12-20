/**
 * Catalogue des modèles locaux exposé à l'interface.
 *
 * La source de vérité reste `src/lib/localLLM.ts` (`LOCAL_LLM_MODELS`,
 * `localLLM.load(modelId?)`, `localLLM.selectedModel`). Ce module ne fait que
 * normaliser le registre pour l'UI (libellé, qualité, poids WebGPU/WASM) et
 * garde un repli sur l'ancien modèle unique si le registre n'expose pas encore
 * les champs attendus (tests avec un module simulé, version antérieure).
 */
import * as localLLMModule from '../../lib/localLLM'
import { modelLabelOf } from './llmStatus'

/** Moteur d'exécution du modèle local. */
export type LocalModelEngine = 'transformers' | 'webllm'

export interface LocalModelOption {
  /** Identifiant transmis à `localLLM.load(modelId)`. */
  id: string
  /** Nom lisible du modèle. */
  label: string
  /** Description courte du modèle (vide si inconnue). */
  description: string
  /** Niveau de qualité annoncé (code du registre : light, balanced, quality). */
  quality: string
  /** Libellé français du niveau de qualité. */
  qualityLabel: string
  /** Taille des paramètres (« 270M », « 0.5B »…), si connue. */
  params: string | null
  /** Poids WebGPU (octets), si connus. */
  webgpuBytes: number | null
  /** Poids de repli WASM (octets), si connus. */
  wasmBytes: number | null
  /** RAM recommandée (Mo), si connue. */
  recommendedRamMb: number | null
  /** Disque recommandé (Mo), si connu. */
  recommendedDiskMb: number | null
  /** VRAM recommandée (Mo), si connue (surtout WebLLM). */
  recommendedVramMb: number | null
  /** Moteur d'exécution : WebLLM (WebGPU strict) ou Transformers.js. */
  engine: LocalModelEngine
  /** Libellé français du moteur. */
  engineLabel: string
  /** Vrai si WebGPU est obligatoire (WebLLM, sans repli WASM). */
  requiresWebGPU: boolean
  /** Dépôt Hugging Face (informatif). */
  repo: string | null
  /** Modèle conseillé par défaut. */
  recommended: boolean
}

type UnknownRecord = Record<string, unknown>

const moduleRecord = localLLMModule as unknown as UnknownRecord

/** Lecture tolérante d'un export : un module simulé en test peut en omettre. */
function moduleExport(key: string): unknown {
  try {
    return moduleRecord[key]
  } catch {
    return undefined
  }
}

const QUALITY_LABELS: Record<string, string> = {
  light: 'Ultra-léger',
  balanced: 'Équilibré',
  quality: 'Qualité supérieure',
}

/**
 * Identifiants historiques (0.8.0 avant WebLLM) → identifiants canoniques du
 * catalogue. Miroir de `LEGACY_MODEL_ALIASES` dans `src/lib/localLLM.ts` : le
 * catalogue n'expose plus ces ids, mais une sélection persistée avec l'un
 * d'eux doit encore résoudre vers le modèle Transformers correspondant.
 */
const LEGACY_MODEL_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  'qwen2.5-0.5b': 'qwen2.5-0.5b-tf',
  'smollm2-360m': 'smollm2-360m-tf',
  'qwen2.5-1.5b': 'qwen2.5-1.5b-tf',
})

function qualityLabelOf(quality: string): string {
  if (!quality) return ''
  return QUALITY_LABELS[quality.toLowerCase()] ?? quality
}

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as UnknownRecord) : null
}

function firstString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

function firstNumber(...values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value
  }
  return null
}

function prettyModelName(raw: string | null, fallback: string): string {
  const fromStatus = modelLabelOf(raw)
  if (fromStatus) return fromStatus
  return modelLabelOf(fallback) ?? fallback
}

function collectSizes(record: UnknownRecord): { webgpu: number | null; wasm: number | null } {
  const bytes = asRecord(record.bytes)
  const sizes = asRecord(record.sizes)
  const weights = asRecord(record.weights)
  const megabytes = firstNumber(
    record.sizeMb,
    record.downloadMb,
    record.modelMb,
    record.weightsMb,
    bytes?.mb,
    sizes?.mb,
    sizes?.defaultMb,
  )
  const webgpu = firstNumber(
    record.webgpuBytes,
    record.modelBytes,
    record.downloadBytes,
    record.q4f16Bytes,
    record.sizeBytes,
    record.bytes,
    record.size,
    bytes?.webgpu,
    bytes?.q4f16,
    bytes?.default,
    bytes?.webllm,
    sizes?.webgpu,
    sizes?.q4f16,
    sizes?.default,
    sizes?.webllm,
    weights?.webgpu,
    weights?.q4f16,
  ) ?? (megabytes != null ? Math.round(megabytes * 1_000_000) : null)
  const wasm = firstNumber(
    record.wasmBytes,
    record.q8Bytes,
    bytes?.wasm,
    bytes?.q8,
    sizes?.wasm,
    sizes?.q8,
    weights?.wasm,
    weights?.q8,
  )
  return { webgpu, wasm }
}

function engineOf(record: UnknownRecord): LocalModelEngine {
  const raw = firstString(record.engine, record.runtime, record.backend, record.runner, record.library) ?? ''
  const lower = raw.toLowerCase()
  if (record.requiresWebGPU === true) return 'webllm'
  if (record.webllm === true || /webllm|web-llm|mlc/.test(lower)) return 'webllm'
  return 'transformers'
}

function normalizeEntry(raw: unknown, key?: string): LocalModelOption | null {
  if (typeof raw === 'string') {
    const id = raw.trim()
    if (!id) return null
    return {
      id,
      label: prettyModelName(id, id),
      description: '',
      quality: '',
      qualityLabel: '',
      params: null,
      webgpuBytes: null,
      wasmBytes: null,
      recommendedRamMb: null,
      recommendedDiskMb: null,
      recommendedVramMb: null,
      engine: 'transformers',
      engineLabel: 'Transformers.js',
      requiresWebGPU: false,
      repo: id.includes('/') ? id : null,
      recommended: false,
    }
  }
  const record = asRecord(raw)
  if (!record) return null
  const repo = firstString(record.repo, record.model, record.modelId, record.hfId, record.huggingFaceId)
  const id = firstString(record.id, key, repo)
  if (!id) return null
  const label = firstString(record.label, record.name, record.title) ?? prettyModelName(repo ?? id, id)
  const paramsRaw = record.params ?? record.parameters ?? record.paramCount ?? record.sizeLabel
  const params = typeof paramsRaw === 'number' && Number.isFinite(paramsRaw)
    ? `${paramsRaw}`
    : firstString(paramsRaw)
  const { webgpu, wasm } = collectSizes(record)
  const quality = firstString(record.quality, record.qualityLabel, record.tierLabel, record.tier) ?? ''
  const description = firstString(record.description, record.note, record.summary, record.details) ?? ''
  const defaultId = firstString(moduleExport('LOCAL_LLM_DEFAULT_MODEL_ID'))
  const isRecommended = record.recommended === true
    || record.default === true
    || (defaultId != null && id === defaultId)
    || /recommand/i.test(label)
  const engine = engineOf(record)
  return {
    id,
    label,
    description,
    quality,
    qualityLabel: qualityLabelOf(quality),
    params,
    webgpuBytes: webgpu,
    wasmBytes: wasm,
    recommendedRamMb: firstNumber(record.recommendedRamMb, record.ramMb, record.ram),
    recommendedDiskMb: firstNumber(record.recommendedDiskMb, record.diskMb, record.disk),
    recommendedVramMb: firstNumber(
      record.recommendedVramMb,
      record.vramMb,
      record.vram,
      record.requiresVramMb,
      record.gpuMemoryMb,
    ),
    engine,
    engineLabel: engine === 'webllm' ? 'WebLLM · WebGPU obligatoire' : 'Transformers.js',
    requiresWebGPU: engine === 'webllm' || record.requiresWebGPU === true,
    repo: repo ?? (id.includes('/') ? id : null),
    recommended: isRecommended,
  }
}

function buildCatalogue(): LocalModelOption[] {
  const registry = moduleExport('LOCAL_LLM_MODELS')
  const options: LocalModelOption[] = []
  if (Array.isArray(registry)) {
    for (const entry of registry) {
      const option = normalizeEntry(entry)
      if (option && !options.some((o) => o.id === option.id)) options.push(option)
    }
  } else {
    const record = asRecord(registry)
    if (record) {
      for (const [key, entry] of Object.entries(record)) {
        const option = normalizeEntry(entry, key)
        if (option && !options.some((o) => o.id === option.id)) options.push(option)
      }
    }
  }
  if (options.length > 0) return options

  // Repli : modèle unique historique (`LOCAL_LLM_MODEL` + tailles connues).
  const legacyRepo = firstString(moduleExport('LOCAL_LLM_MODEL')) ?? 'onnx-community/Qwen2.5-0.5B-Instruct'
  const webgpuBytes = firstNumber(moduleExport('LOCAL_LLM_MODEL_BYTES'))
  const wasmBytes = firstNumber(moduleExport('LOCAL_LLM_WASM_MODEL_BYTES'))
  return [
    {
      id: legacyRepo,
      label: prettyModelName(legacyRepo, legacyRepo),
      description: '',
      quality: '',
      qualityLabel: '',
      params: null,
      webgpuBytes,
      wasmBytes,
      recommendedRamMb: null,
      recommendedDiskMb: null,
      recommendedVramMb: null,
      engine: 'transformers',
      engineLabel: 'Transformers.js',
      requiresWebGPU: false,
      repo: legacyRepo,
      recommended: true,
    },
  ]
}

/** Catalogue normalisé, dans l'ordre du registre `LOCAL_LLM_MODELS`. */
export const LOCAL_MODEL_OPTIONS: readonly LocalModelOption[] = buildCatalogue()

/** Identifiant du modèle par défaut (défaut explicite du registre, sinon conseillé/premier). */
export const DEFAULT_LOCAL_MODEL_ID: string = (() => {
  const rawDefault = moduleExport('LOCAL_LLM_DEFAULT_MODEL_ID')
  const defaultId = typeof rawDefault === 'string' ? rawDefault.trim() : ''
  if (defaultId && LOCAL_MODEL_OPTIONS.some((option) => option.id === defaultId)) return defaultId
  return LOCAL_MODEL_OPTIONS.find((option) => option.recommended)?.id
    ?? LOCAL_MODEL_OPTIONS[0]?.id
    ?? ''
})()

/** Vrai si le module expose un registre multi-modèles exploitable. */
const HAS_LOCAL_MODEL_REGISTRY: boolean = (() => {
  const registry = moduleExport('LOCAL_LLM_MODELS')
  if (Array.isArray(registry)) return registry.length > 0
  const record = asRecord(registry)
  return Boolean(record && Object.keys(record).length > 0)
})()

/** Résout un identifiant persisté vers un modèle du catalogue (sinon défaut). */
export function resolveLocalModelId(modelId: string | null | undefined): string {
  const id = typeof modelId === 'string' ? modelId.trim() : ''
  if (id && LOCAL_MODEL_OPTIONS.some((option) => option.id === id)) return id
  const alias = id ? LEGACY_MODEL_ALIASES[id] : undefined
  if (alias && LOCAL_MODEL_OPTIONS.some((option) => option.id === alias)) return alias
  // Module simulé sans registre : on transmet l'identifiant tel quel (le
  // double de test décide), sinon on retombe sur le modèle par défaut.
  if (id && !HAS_LOCAL_MODEL_REGISTRY) return id
  return DEFAULT_LOCAL_MODEL_ID
}

/** Modèle du catalogue par identifiant résolu. */
export function findLocalModel(modelId: string | null | undefined): LocalModelOption | null {
  const resolved = resolveLocalModelId(modelId)
  return LOCAL_MODEL_OPTIONS.find((option) => option.id === resolved) ?? null
}

/** Taille en Mo arrondie (base décimale, comme les poids annoncés). */
export function formatModelSize(bytes: number | null | undefined): string | null {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return null
  return `${Math.round(bytes / 1_000_000)} Mo`
}

interface LocalLLMClientLike {
  load: (modelId?: string) => Promise<void>
  selectedModel?: unknown
  state?: { selectedModel?: unknown }
}

function client(): LocalLLMClientLike {
  const raw = moduleExport('localLLM') as LocalLLMClientLike | undefined
  if (!raw || typeof raw.load !== 'function') {
    throw new Error('client localLLM indisponible')
  }
  return raw
}

/** Modèle actuellement sélectionné dans le client local (s'il l'expose). */
export function selectedLocalModelId(): string | null {
  try {
    const instance = client()
    const value = instance.state?.selectedModel ?? instance.selectedModel
    return typeof value === 'string' && value.trim() ? value.trim() : null
  } catch {
    return null
  }
}

/**
 * Charge un modèle (ou le modèle sélectionné par défaut) via l'API stable.
 * `load(modelId)` est idempotent pour un modèle déjà prêt ; le passage à un
 * autre modèle libère l'ancien worker puis charge le nouveau dans `localLLM.ts`.
 */
export function loadLocalModel(modelId?: string | null): Promise<void> {
  const target = typeof modelId === 'string' && modelId.trim() ? modelId.trim() : ''
  try {
    const instance = client()
    return Promise.resolve(target ? instance.load(target) : instance.load())
  } catch (error) {
    return Promise.reject(error)
  }
}

/** Libère la mémoire du modèle (le cache navigateur est conservé). */
export function disposeLocalModel(): void {
  try {
    const raw = moduleExport('localLLM') as { dispose?: () => void } | undefined
    raw?.dispose?.()
  } catch {
    // Rien à libérer.
  }
}
