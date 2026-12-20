/**
 * Normalisation de l'état exposé par `src/lib/localLLM.ts` (`LocalLLMState`)
 * vers la vue de l'interface (`LocalLLMView`).
 *
 * Le module réel n'expose que `idle`, `loading`, `ready`, `error`,
 * `unsupported` : `loading` porte à la fois le téléchargement (progression
 * < 1) et l'initialisation en mémoire (progression à 1 ou inconnue). On
 * distingue les deux pour que l'utilisateur voie le téléchargement unique
 * (poids, pourcentage) puis le chargement. Toute valeur inconnue retombe sur
 * `idle` : l'interface n'annonce jamais « prête » par erreur et ne déclenche
 * aucun chargement.
 */
import type { LLMPhase, LocalLLMView } from './AdvancedAIControl'
import { IDLE_LLM_VIEW } from './AdvancedAIControl'

const PHASE_WORDS: Array<[LLMPhase, readonly string[]]> = [
  ['ready', ['ready', 'loaded', 'active', 'prête', 'pret', 'complete', 'completed', 'done']],
  ['downloading', ['download', 'downloading', 'fetching', 'fetch', 'progress', 'initiate', 'téléchargement']],
  ['loading', ['loading', 'initializing', 'initialising', 'compiling', 'warming', 'creating', 'chargement']],
  ['error', ['error', 'failed', 'failure', 'unsupported', 'erreur', 'indisponible']],
  ['idle', ['idle', 'unloaded', 'disposed', 'initial', 'none', 'absent', 'not_loaded', 'not-loaded']],
]

function toPhase(word: unknown): LLMPhase | null {
  if (typeof word !== 'string') return null
  const w = word.trim().toLowerCase()
  if (!w) return null
  for (const [phase, words] of PHASE_WORDS) {
    if (words.includes(w)) return phase
  }
  // Formes composées (« downloading-model », « model_ready »…) : le segment le
  // plus spécifique décide, `error` et `download` passent avant `loading`.
  for (const [phase, words] of [PHASE_WORDS[3], PHASE_WORDS[1], PHASE_WORDS[0], PHASE_WORDS[2], PHASE_WORDS[4]] as const) {
    if (words.some((candidate) => w.split(/[-_\s:]/).includes(candidate))) return phase
  }
  return null
}

function toProgress(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value < 0) return 0
    if (value <= 1) return value
    if (value <= 100) return value / 100
    return 1
  }
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>
    if (typeof v.progress === 'number') return toProgress(v.progress)
    if (typeof v.loaded === 'number' && typeof v.total === 'number' && v.total > 0) {
      return Math.max(0, Math.min(1, v.loaded / v.total))
    }
  }
  return null
}

function toError(value: unknown): string | null {
  if (value == null) return null
  const message = value instanceof Error
    ? value.message
    : typeof value === 'string'
      ? value
      : typeof value === 'object' && typeof (value as { message?: unknown }).message === 'string'
        ? (value as { message: string }).message
        : ''
  const clean = message.replace(/\s+/g, ' ').trim()
  if (!clean) return null
  return clean.length > 140 ? `${clean.slice(0, 139)}…` : clean
}

/** Convertit un état brut de `localLLM` en vue d'interface. */
export function normalizeLocalLLMStatus(raw: unknown): LocalLLMView {
  if (raw == null) return IDLE_LLM_VIEW
  if (typeof raw === 'string') {
    const phase = toPhase(raw) ?? 'idle'
    return phase === 'idle' ? IDLE_LLM_VIEW : { phase, progress: null, error: null }
  }
  if (typeof raw !== 'object') return IDLE_LLM_VIEW
  const obj = raw as Record<string, unknown>
  const explicit = toPhase(obj.phase) ?? toPhase(obj.state) ?? toPhase(obj.status) ?? toPhase(obj.stage)
  const error = toError(obj.error) ?? (explicit === 'error' ? toError(obj.message) : null)
  const phase: LLMPhase = explicit ?? (error ? 'error' : 'idle')
  if (phase === 'idle') return IDLE_LLM_VIEW
  if (phase === 'error') return { phase, progress: null, error }
  if (phase === 'ready') return { phase, progress: null, error: null }
  const progress = toProgress(obj.progress) ?? toProgress(obj.percent) ?? toProgress(obj.percentage) ?? toProgress(obj.ratio)
  // `loading` sans progression complète = téléchargement des poids (unique).
  if (phase === 'loading' && progress != null && progress < 1) {
    return { phase: 'downloading', progress, error: null }
  }
  return { phase, progress: null, error: null }
}

/** Message d'erreur court et lisible extrait d'une valeur inconnue. */
export function errorMessage(value: unknown): string | null {
  return toError(value)
}

/** Nom lisible du modèle (facultatif), sans exposer une URL ou un objet. */
export function modelLabelOf(raw: unknown): string | null {
  const fromString = (value: string): string | null => {
    const s = value.trim()
    if (!s) return null
    // Identifiant de dépôt (« onnx-community/Qwen2.5-0.5B-Instruct ») : on
    // n'affiche que le nom du modèle, lisible dans l'interface française.
    const name = s.includes('/') ? s.slice(s.lastIndexOf('/') + 1) : s
    const pretty = name.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
    return pretty && pretty.length <= 60 ? pretty : null
  }
  if (typeof raw === 'string') return fromString(raw)
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    for (const key of ['label', 'name', 'id', 'model']) {
      const v = obj[key]
      if (typeof v === 'string') {
        const label = fromString(v)
        if (label) return label
      }
    }
  }
  return null
}
