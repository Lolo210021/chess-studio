/**
 * Contrôle d'activation du modèle de synthèse local (petit LLM local) dans
 * les Paramètres. Le modèle ne sert qu'au résumé de fin de partie et à
 * l'explication du dernier coup ; le chat de partie reste assuré par la
 * mini-IA locale.
 *
 * Règles d'interface portées par ce composant :
 *  - aucun téléchargement n'est déclenché sans un clic explicite sur
 *    « Activer le modèle de synthèse » (le parent ne fait qu'appeler `onActivate`) ;
 *  - l'état est toujours visible et annoncé (`role="status"`), avec la
 *    progression du téléchargement quand elle est connue ;
 *  - le poids réel du modèle (lu dans `localLLM.ts`) et le cache unique du
 *    navigateur sont expliqués avant l'activation ; une fois prêt, un bouton
 *    « Désactiver » libère la mémoire ;
 *  - en erreur, le message est borné et la mini-IA locale reste le repli.
 */
import { useId } from 'react'
import { Icon } from '../ui/Icon'
import * as localLLMModel from '../../lib/localLLM'

/** Phase normalisée du modèle de synthèse, indépendante du module `localLLM`. */
export type LLMPhase = 'idle' | 'downloading' | 'loading' | 'ready' | 'error'

/** Vue normalisée de l'état du modèle de synthèse + sa progression (0..1). */
export interface LocalLLMView {
  phase: LLMPhase
  /** Progression du téléchargement entre 0 et 1, ou `null` si inconnue. */
  progress: number | null
  /** Message d'erreur court (borné par l'appelant), sinon `null`. */
  error: string | null
}

/** État initial : rien n'est chargé tant que l'utilisateur n'a pas cliqué. */
export const IDLE_LLM_VIEW: LocalLLMView = { phase: 'idle', progress: null, error: null }

/** Poids annoncé du modèle local (Mo), lu depuis `localLLM.ts` quand il existe. */
function weightMb(bytes: unknown, fallback: number): number {
  return typeof bytes === 'number' && Number.isFinite(bytes) && bytes > 0
    ? Math.round(bytes / 1_000_000)
    : fallback
}

function exportedNumber(key: string): unknown {
  try {
    return (localLLMModel as unknown as Record<string, unknown>)[key]
  } catch {
    return undefined
  }
}

export const LOCAL_LLM_WEIGHT_MB = weightMb(exportedNumber('LOCAL_LLM_MODEL_BYTES'), 273)
// Poids du repli WASM : lu depuis `localLLM.ts` (512 Mo dans le registre
// actuel). Le fallback ne sert que si le module est partiellement simulé.
const LOCAL_LLM_WASM_WEIGHT_MB = weightMb(exportedNumber('LOCAL_LLM_WASM_MODEL_BYTES'), 512)

interface Props {
  view: LocalLLMView
  /** Nom lisible du modèle (facultatif), affiché dans l'explication. */
  modelLabel?: string | null
  /** Nom lisible du modèle réellement chargé (après repli éventuel). */
  effectiveModelLabel?: string | null
  /** Explication d'activation personnalisée (modèle/poids choisis). */
  explanation?: string
  /** Note affichée pendant le téléchargement (poids du modèle choisi). */
  downloadingNote?: string
  onActivate: () => void
  onRetry: () => void
  onDisable: () => void
}

const EXPLANATION =
  `Modèle de synthèse local (environ ${LOCAL_LLM_WEIGHT_MB} Mo ; ${LOCAL_LLM_WASM_WEIGHT_MB} Mo en repli si WebGPU est indisponible), utilisé pour le résumé de fin de partie et l'explication du dernier coup. Téléchargé une seule fois puis conservé dans le cache de votre navigateur. Rien n'est téléchargé avant votre clic et les réponses ne quittent pas cet appareil.`

const DOWNLOADING_NOTE =
  `Téléchargement unique (environ ${LOCAL_LLM_WEIGHT_MB} Mo, ${LOCAL_LLM_WASM_WEIGHT_MB} Mo sans WebGPU) puis mise en cache par le navigateur. Le jeu continue normalement pendant l'opération.`

function percent(progress: number | null): number | null {
  if (progress == null || !Number.isFinite(progress)) return null
  return Math.max(0, Math.min(100, Math.round(progress * 100)))
}

/** Barre de progression accessible (déterminée ou indéterminée). */
function Progress({ value }: { value: number | null }) {
  return (
    <div
      className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full"
      style={{ background: 'var(--surface-3)' }}
      role="progressbar"
      aria-label="Téléchargement du modèle"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value ?? undefined}
      aria-valuetext={value != null ? `${value} %` : 'En cours'}
    >
      <div
        className={value == null ? 'skeleton h-full w-1/3' : 'h-full rounded-full transition-[width] duration-300'}
        style={value == null ? undefined : { width: `${value}%`, background: 'var(--accent)' }}
      />
    </div>
  )
}

export function AdvancedAIControl({ view, modelLabel, effectiveModelLabel, explanation, downloadingNote, onActivate, onRetry, onDisable }: Props) {
  const statusId = useId()
  const { phase, progress, error } = view
  const pct = percent(progress)

  return (
    <div
      className="mb-2 rounded-[10px] px-2.5 py-2 text-[11px]"
      style={{ background: 'var(--surface-2)' }}
      aria-label="Modèle de synthèse"
      role="group"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold">
          <Icon name="sparkles" size={12} />
          Modèle de synthèse
        </span>

        {phase === 'idle' && (
          <button type="button" className="chip chip-accent" onClick={onActivate}>
            <Icon name="download" size={11} /> Activer le modèle de synthèse
          </button>
        )}

        {(phase === 'downloading' || phase === 'loading') && (
          <span className="chip" aria-busy="true">
            <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
            {phase === 'downloading'
              ? (pct != null ? `Téléchargement ${pct} %` : 'Téléchargement…')
              : 'Chargement…'}
          </span>
        )}

        {phase === 'ready' && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: 'var(--ok)' }} aria-hidden />
            <span style={{ color: 'var(--ok)' }}>Prête</span>
            <button type="button" className="text-[10.5px] underline-offset-2 hover:underline" style={{ color: 'var(--text-dim)' }} onClick={onDisable}>
              Désactiver
            </button>
          </span>
        )}

        {phase === 'error' && (
          <button type="button" className="chip" onClick={onRetry}>
            <Icon name="refresh" size={11} /> Réessayer
          </button>
        )}
      </div>

      <div role="status" aria-live="polite" aria-atomic="true" id={statusId}>
        {phase === 'idle' && (
          <p className="mt-1 leading-relaxed text-[var(--text-dim)]">
            {explanation ?? EXPLANATION}
            {modelLabel ? ` Modèle : ${modelLabel}.` : ''}
          </p>
        )}

        {phase === 'downloading' && (
          <>
            <Progress value={pct} />
            <p className="mt-1 leading-relaxed text-[var(--text-dim)]">
              {downloadingNote ?? DOWNLOADING_NOTE}
            </p>
          </>
        )}

        {phase === 'loading' && (
          <>
            <Progress value={null} />
            <p className="mt-1 leading-relaxed text-[var(--text-dim)]">
              Préparation du modèle en mémoire (déjà en cache : aucun nouveau téléchargement).
            </p>
          </>
        )}

        {phase === 'ready' && (
          <>
            {effectiveModelLabel && (
              <p className="mt-1 leading-relaxed text-[var(--text-dim)]">
                Modèle effectif : <span className="font-medium text-[var(--text)]">{effectiveModelLabel}</span>
                {modelLabel && effectiveModelLabel !== modelLabel ? ' (repli automatique du modèle demandé)' : ''}.
              </p>
            )}
            <p className="mt-1 leading-relaxed text-[var(--text-dim)]">
              Le résumé de fin de partie et l’explication du dernier coup sont enrichis sur votre appareil par le modèle local. En cas d'échec, la mini-IA prend le relais automatiquement. Le chat de partie reste assuré par la mini-IA.
            </p>
          </>
        )}

        {phase === 'error' && (
          <p className="mt-1 leading-relaxed" role="alert">
            <span className="font-medium" style={{ color: 'var(--danger)' }}>Échec du chargement{error ? ` : ${error}` : ''}.</span>{' '}
            <span className="text-[var(--text-dim)]">La mini-IA locale répond en attendant ; vous pouvez réessayer sans quitter la partie.</span>
          </p>
        )}
      </div>
    </div>
  )
}
