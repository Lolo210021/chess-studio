/**
 * Accès React à l'IA avancée locale (`src/lib/localLLM.ts`).
 *
 * Garanties côté interface :
 *  - avec `enabled` (settings.advancedAIEnabled), le modèle sélectionné est
 *    chargé une seule fois (idempotent côté `localLLM.load(modelId)`, cache
 *    navigateur) ; sans `enabled`, rien n'est chargé ;
 *  - `activate(modelId?)` permet un chargement explicite (Paramètres) ;
 *  - l'état (`localLLM.state`) est normalisé par `llmStatus.ts` et republié à
 *    chaque notification de `localLLM.onStatus` ;
 *  - `generate()` n'est utile que lorsque l'état est `ready`, sérialise les
 *    appels (le module n'accepte qu'une génération à la fois et rejette
 *    `busy`), borne la longueur et la température pour des répliques courtes,
 *    et rejette si le modèle ne renvoie pas de texte ;
 *  - `disable()` libère la mémoire (`localLLM.dispose()`) ; le cache du
 *    navigateur est conservé et rien n'est rechargé automatiquement ensuite.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  LOCAL_LLM_MODEL,
  localLLM,
  type LocalLLMGenerateOptions,
  type LocalLLMState,
} from '../../lib/localLLM'
import { IDLE_LLM_VIEW, type LocalLLMView } from './AdvancedAIControl'
import type { LLMMessage } from './llmPersona'
import { errorMessage, modelLabelOf, normalizeLocalLLMStatus } from './llmStatus'
import {
  findLocalModel,
  loadLocalModel,
  resolveLocalModelId,
  selectedLocalModelId,
} from './localModels'

/** Options de génération : courtes répliques de chat, variation maîtrisée. */
const REPLY_OPTIONS: LocalLLMGenerateOptions = {
  maxNewTokens: 96,
  temperature: 0.6,
  topP: 0.85,
  repetitionPenalty: 1.15,
  noRepeatNgramSize: 3,
}

export interface AdvancedAI {
  /** État normalisé (idle / downloading / loading / ready / error). */
  view: LocalLLMView
  /** Vrai seulement quand le modèle est chargé et peut générer. */
  ready: boolean
  /** Nom lisible du modèle, si le module en expose un. */
  modelLabel: string | null
  /** Identifiant résolu du modèle sélectionné. */
  modelId: string
  /** Modèle réellement chargé (peut différer du sélectionné après repli). */
  effectiveModelId: string | null
  /** Nom lisible du modèle réellement chargé. */
  effectiveModelLabel: string | null
  /** Déclenche téléchargement/chargement d'un modèle (explicite ou auto). */
  activate: (modelId?: string) => void
  /** Relance après une erreur. */
  retry: () => void
  /** Libère le modèle en mémoire ; le cache navigateur est conservé. */
  disable: () => void
  /** Génère une réponse ; rejette si le modèle n'est pas prêt ou échoue. */
  generate: (messages: LLMMessage[], options?: { signal?: AbortSignal }) => Promise<string>
}

export interface UseLocalLLMOptions {
  /** Modèle choisi dans les paramètres (`settings.advancedAIModel`). */
  modelId?: string | null
  /** Charge automatiquement ce modèle quand vrai (option activée). */
  enabled?: boolean
  /** Désactive l'auto-chargement tout en gardant `enabled` informatif. */
  autoLoad?: boolean
}

function readStatus(): LocalLLMView {
  try {
    return normalizeLocalLLMStatus(localLLM.state)
  } catch {
    return { phase: 'error', progress: null, error: 'état du modèle illisible' }
  }
}

function readEffectiveModelId(): string | null {
  try {
    const state = localLLM.state as { effectiveModelId?: unknown } | null | undefined
    const id = state?.effectiveModelId
    return typeof id === 'string' && id.trim() ? id.trim() : null
  } catch {
    return null
  }
}

/** Erreurs attendues d'un chargement annulé/remplacé/libéré : pas un échec UI. */
function isCancelledLoad(err: unknown): boolean {
  if (!err) return false
  const e = err as { name?: unknown; code?: unknown; message?: unknown }
  const name = typeof e.name === 'string' ? e.name : ''
  const code = typeof e.code === 'string' ? e.code : ''
  const message = typeof e.message === 'string' ? e.message : typeof err === 'string' ? err : ''
  return name === 'AbortError'
    || code === 'aborted'
    || code === 'disposed'
    || /interrompu|remplac[eé]|disposed|aborted/i.test(message)
}

export function useLocalLLM(options: UseLocalLLMOptions = {}): AdvancedAI {
  const { enabled = false, autoLoad = true } = options
  const [view, setView] = useState<LocalLLMView>(() => readStatus())
  const [effectiveModelId, setEffectiveModelId] = useState<string | null>(() => readEffectiveModelId())
  const resolvedId = resolveLocalModelId(options.modelId ?? selectedLocalModelId())
  const modelLabel = useMemo(() => {
    const option = findLocalModel(resolvedId)
    return option?.label ?? modelLabelOf(LOCAL_LLM_MODEL)
  }, [resolvedId])
  const effectiveModelLabel = useMemo(() => {
    if (!effectiveModelId) return null
    const option = findLocalModel(effectiveModelId)
    if (option) return option.label
    return modelLabelOf(effectiveModelId) ?? effectiveModelId
  }, [effectiveModelId])
  const syncStatus = useCallback(() => {
    setView(readStatus())
    setEffectiveModelId(readEffectiveModelId())
  }, [])
  // Le module n'accepte qu'une génération à la fois : on enchaîne les demandes
  // plutôt que de laisser les suivantes échouer en `busy`.
  const queueRef = useRef<Promise<unknown>>(Promise.resolve())
  const autoLoadedRef = useRef<string | null>(null)
  const loadTokenRef = useRef(0)

  useEffect(() => {
    setView(readStatus())
    setEffectiveModelId(readEffectiveModelId())
    let unsubscribe: (() => void) | null = null
    try {
      unsubscribe = localLLM.onStatus((state: LocalLLMState) => {
        setView(normalizeLocalLLMStatus(state))
        setEffectiveModelId(readEffectiveModelId())
      })
    } catch {
      // Un abonnement indisponible n'empêche pas de lire l'état ponctuellement.
    }
    return () => {
      try { unsubscribe?.() } catch { /* déjà désabonné */ }
    }
  }, [])

  const markError = useCallback((err: unknown) => {
    if (isCancelledLoad(err)) return
    setView((current) => {
      if (current.phase === 'error') return current
      return { phase: 'error', progress: null, error: errorMessage(err) ?? 'chargement impossible' }
    })
  }, [])

  const activate = useCallback(
    (modelId?: string) => {
      const target = resolveLocalModelId(modelId ?? options.modelId ?? selectedLocalModelId())
      const token = ++loadTokenRef.current
      const fail = (err: unknown) => {
        if (token !== loadTokenRef.current) return
        markError(err)
      }
      try {
        void loadLocalModel(target).then(
          () => { if (token === loadTokenRef.current) syncStatus() },
          fail,
        )
      } catch (err) {
        fail(err)
      }
    },
    [markError, options.modelId, syncStatus],
  )

  // Auto-chargement unique du modèle sélectionné quand l'IA avancée est activée
  // dans les paramètres. Le client local est idempotent (cache navigateur).
  useEffect(() => {
    if (!enabled) {
      autoLoadedRef.current = null
      return
    }
    if (!autoLoad || !resolvedId) return
    if (autoLoadedRef.current === resolvedId) return
    const status = localLLM.status
    const current = selectedLocalModelId()
    if (status === 'ready' && (!current || current === resolvedId)) {
      autoLoadedRef.current = resolvedId
      syncStatus()
      return
    }
    // Un chargement en cours ne bloque que s'il porte déjà sur ce modèle :
    // changer de modèle pendant le téléchargement lance le nouveau modèle.
    if (status === 'loading' && current === resolvedId) {
      autoLoadedRef.current = resolvedId
      return
    }
    autoLoadedRef.current = resolvedId
    const token = ++loadTokenRef.current
    const fail = (err: unknown) => {
      if (token !== loadTokenRef.current) return
      markError(err)
    }
    try {
      void loadLocalModel(resolvedId).then(
        () => { if (token === loadTokenRef.current) syncStatus() },
        fail,
      )
    } catch (err) {
      fail(err)
    }
  }, [autoLoad, enabled, markError, resolvedId, syncStatus])

  const disable = useCallback(() => {
    loadTokenRef.current += 1
    try {
      localLLM.dispose()
    } catch {
      // Rien à libérer.
    }
    autoLoadedRef.current = null
    setView(IDLE_LLM_VIEW)
    setEffectiveModelId(null)
  }, [])

  const generate = useCallback(
    (messages: LLMMessage[], generateOptions?: { signal?: AbortSignal }): Promise<string> => {
      const run = async (): Promise<string> => {
        const out = await localLLM.generate(messages, { ...REPLY_OPTIONS, signal: generateOptions?.signal })
        if (typeof out !== 'string' || !out.trim()) throw new Error('réponse vide du modèle')
        return out
      }
      const next = queueRef.current.then(run, run)
      queueRef.current = next.then(() => undefined, () => undefined)
      return next
    },
    [],
  )

  return {
    view,
    ready: view.phase === 'ready',
    modelLabel,
    modelId: resolvedId,
    effectiveModelId,
    effectiveModelLabel,
    activate,
    retry: () => activate(),
    disable,
    generate,
  }
}
