/**
 * Réglage « Expérimentale » du modèle de synthèse local dans Paramètres.
 *
 * Le modèle de synthèse ne sert QU'AU résumé de fin de partie et à
 * l'explication du dernier coup (parties contre les bots uniquement) : le chat
 * de partie passe toujours par la mini-IA locale. L'activation, le
 * téléchargement et la libération mémoire vivent ici :
 *  - le modèle n'est chargé que si le résumé ou l'explication est activé ;
 *  - mini-IA locale en repli si le modèle n'est pas prêt ou échoue ;
 *  - modèles Transformers.js (WebGPU recommandé, repli WASM) et WebLLM
 *    (WebGPU + shader-f16 obligatoires, sans repli WASM).
 */
import { useEffect, useState } from 'react'
import { useStore } from '../../store/useStore'
import { Icon } from '../ui/Icon'
import { AdvancedAIControl } from './AdvancedAIControl'
import { useLocalLLM } from './useLocalLLM'
import {
  LOCAL_MODEL_OPTIONS,
  formatModelSize,
  resolveLocalModelId,
} from './localModels'

type WebGPUStatus = 'checking' | 'available' | 'no-f16' | 'unavailable'

interface GPUAdapterLike {
  features?: { has?: (feature: string) => boolean }
}

interface NavigatorGPU {
  requestAdapter?: () => Promise<GPUAdapterLike | null>
}

function readNavigatorGPU(): NavigatorGPU | null {
  if (typeof navigator === 'undefined') return null
  const gpu = (navigator as unknown as { gpu?: NavigatorGPU }).gpu
  return gpu && typeof gpu.requestAdapter === 'function' ? gpu : null
}

/** Détecte WebGPU et l'extension shader-f16 requise par WebLLM. */
function useWebGPUCapability(): WebGPUStatus {
  const [status, setStatus] = useState<WebGPUStatus>(() => (
    readNavigatorGPU() ? 'checking' : 'unavailable'
  ))
  useEffect(() => {
    const gpu = readNavigatorGPU()
    if (!gpu) {
      setStatus('unavailable')
      return
    }
    let cancelled = false
    setStatus('checking')
    let request: Promise<GPUAdapterLike | null>
    try {
      request = gpu.requestAdapter!()
    } catch {
      setStatus('unavailable')
      return
    }
    void request
      .then((adapter) => {
        if (cancelled) return
        if (!adapter) {
          setStatus('unavailable')
          return
        }
        const hasF16 = adapter.features?.has?.('shader-f16') ?? false
        setStatus(hasF16 ? 'available' : 'no-f16')
      })
      .catch(() => {
        if (!cancelled) setStatus('unavailable')
      })
    return () => { cancelled = true }
  }, [])
  return status
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[13px] font-medium">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors"
        style={{ background: checked ? 'var(--accent)' : 'var(--surface-3)' }}
      >
        <span
          className="absolute top-[3px] h-4 w-4 rounded-full transition-all"
          style={{
            left: checked ? 19 : 3,
            background: checked ? 'var(--accent-contrast)' : 'var(--text-dim)',
          }}
          aria-hidden
        />
      </button>
    </div>
  )
}

function formatMemory(mb: number | null): string | null {
  if (typeof mb !== 'number' || !Number.isFinite(mb) || mb <= 0) return null
  if (mb < 1024) return `${Math.round(mb)} Mo`
  const go = mb / 1024
  const rounded = Math.round(go * 10) / 10
  return `${rounded.toFixed(Number.isInteger(rounded) ? 0 : 1).replace('.', ',')} Go`
}

export function AdvancedAISettings() {
  const settings = useStore((s) => s.settings)
  const setSetting = useStore((s) => s.setSetting)
  const synthesisEnabled = settings.advancedAIPostGameSummary || settings.advancedAIMoveExplanation
  const ai = useLocalLLM({
    modelId: settings.advancedAIModel,
    // Le modèle local ne se charge que si le résumé ou l'explication est activé.
    enabled: settings.advancedAIEnabled && synthesisEnabled,
  })
  const disableAI = ai.disable
  useEffect(() => {
    if (!synthesisEnabled) disableAI()
  }, [synthesisEnabled, disableAI])
  const webgpu = useWebGPUCapability()
  const selectedId = resolveLocalModelId(settings.advancedAIModel)
  const selected = LOCAL_MODEL_OPTIONS.find((option) => option.id === selectedId) ?? null
  const webgpuSize = formatModelSize(selected?.webgpuBytes)
  const wasmSize = formatModelSize(selected?.wasmBytes)
  const vramRecommended = formatMemory(selected?.recommendedVramMb ?? null)
  const isWebLLM = selected?.engine === 'webllm' || selected?.requiresWebGPU === true
  const smaller = [webgpuSize, wasmSize].filter((v): v is string => Boolean(v))
  const weightLabel = smaller.length > 0 ? smaller[0] : null
  const diskText = webgpuSize && wasmSize
    ? `environ ${webgpuSize} avec WebGPU (${wasmSize} en repli WASM)`
    : weightLabel
      ? `environ ${weightLabel}`
      : 'plusieurs centaines de Mo'
  const ramRecommended = formatMemory(selected?.recommendedRamMb ?? null)
  const diskRecommended = formatMemory(selected?.recommendedDiskMb ?? null)
  const ramText = ramRecommended ? `environ ${ramRecommended} de RAM libre` : 'au moins 1 Go de RAM libre'
  const diskSummary = diskRecommended ? `environ ${diskRecommended} d’espace disque` : `${diskText} d’espace disque`
  const vramText = vramRecommended
    ? `environ ${vramRecommended} de VRAM`
    : isWebLLM
      ? 'au moins 2 Go de VRAM dédiée'
      : '1 à 2 Go de VRAM si WebGPU est utilisé'

  const webgpuStatusText = webgpu === 'checking'
    ? 'Vérification de WebGPU en cours…'
    : webgpu === 'available'
      ? 'WebGPU détecté avec shader-f16 : les modèles WebLLM et Transformers.js (WebGPU) sont utilisables.'
      : webgpu === 'no-f16'
        ? 'WebGPU détecté sans shader-f16 : les modèles WebLLM ne peuvent pas se charger ; les modèles Transformers.js restent disponibles (WebGPU ou repli WASM).'
        : 'WebGPU indisponible dans ce navigateur : les modèles WebLLM ne peuvent pas se charger ; seuls les modèles Transformers.js en repli WASM fonctionnent (plus lents).'
  const webgpuOkColor = webgpu === 'available' ? 'var(--ok)' : webgpu === 'checking' ? 'var(--text-dim)' : 'var(--warn)'

  const explanation = isWebLLM
    ? `Modèle WebLLM ${selected?.label ?? ''}${webgpuSize ? ` (environ ${webgpuSize})` : ''}, exécuté avec WebGPU (shader-f16 obligatoire, aucun repli WASM), téléchargé une seule fois puis conservé dans le cache de votre navigateur. Rien n'est téléchargé avant votre clic et les réponses ne quittent pas cet appareil.`
    : webgpuSize
      ? `Modèle de langage local ${selected?.label ?? ''} (environ ${webgpuSize}${wasmSize ? ` avec WebGPU, ${wasmSize} en repli WASM` : ''}), téléchargé une seule fois puis conservé dans le cache de votre navigateur. Rien n'est téléchargé avant votre clic et les réponses ne quittent pas cet appareil.`
      : undefined
  const downloadingNote = isWebLLM
    ? `Téléchargement unique${webgpuSize ? ` (environ ${webgpuSize})` : ''} puis mise en cache par le navigateur (WebGPU obligatoire). Le jeu continue normalement pendant l'opération.`
    : webgpuSize
      ? `Téléchargement unique (environ ${webgpuSize}${wasmSize ? `, ${wasmSize} sans WebGPU` : ''}) puis mise en cache par le navigateur. Le jeu continue normalement pendant l'opération.`
      : undefined

  const handleToggle = (next: boolean) => {
    setSetting('advancedAIEnabled', next)
    // Le modèle ne se charge que lorsqu'une fonction de synthèse est active :
    // activer le modèle sans fonction laisserait un interrupteur sans effet.
    // On propose donc le résumé, que l'utilisateur peut décocher ensuite.
    if (next && !settings.advancedAIPostGameSummary && !settings.advancedAIMoveExplanation) {
      setSetting('advancedAIPostGameSummary', true)
    }
    if (!next) ai.disable()
  }

  return (
    <div className="space-y-3">
      <div
        className="rounded-xl p-3 text-[12px] leading-relaxed"
        style={{ background: 'var(--surface-2)', boxShadow: 'inset 0 0 0 1px var(--border)' }}
        role="note"
        aria-label="Avertissement modèle de synthèse"
      >
        <p className="experimental-badge text-[12.5px] font-semibold">
          <Icon name="sparkles" size={13} /> Expérimental — à lire avant d’activer
        </p>
        <ul className="mt-2 space-y-1.5 text-[var(--text-soft)]">
          <li>
            <strong>Prérequis :</strong> navigateur récent avec Web Worker et WebAssembly. Les modèles
            Transformers.js fonctionnent avec WebGPU (recommandé) ou sur un repli WASM plus lent et plus
            gourmand en mémoire. Les modèles WebLLM exigent WebGPU et l’extension <code>shader-f16</code>,
            sans repli WASM : sans WebGPU, ils ne peuvent pas se charger.
          </li>
          <li>
            <strong>VRAM et mémoire :</strong> prévoir {vramText} pour WebGPU, {ramText} et {diskSummary}{' '}
            pour les poids et leur cache navigateur.
          </li>
          <li>
            <strong>Téléchargement et cache :</strong> les poids sont téléchargés depuis Hugging Face au
            premier chargement, une seule fois, puis relus depuis le cache du navigateur sans réseau.
          </li>
          <li>
            <strong>Qualité variable :</strong> ce petit modèle local peut se tromper, inventer ou répondre hors sujet.
            La mini-IA locale continue de rédiger le résumé et l’explication de repli s’il n’est pas prêt ou échoue.
          </li>
          <li>
            <strong>Périmètre :</strong> le modèle de synthèse sert uniquement au résumé de fin de partie et à
            l’explication du dernier coup, dans les parties contre les bots — jamais en mode Coach ni Duo, et jamais
            pour le chat de partie, qui reste toujours assuré par la mini-IA locale. Les réponses sont générées sur
            cet appareil, sans réseau.
          </li>
        </ul>
        <p
          className="mt-2 flex items-start gap-1.5 text-[11px]"
          style={{ color: webgpuOkColor }}
          role="status"
        >
          <span
            className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: webgpuOkColor }}
            aria-hidden
          />
          {webgpuStatusText}
        </p>
      </div>

      <Toggle
        checked={settings.advancedAIEnabled}
        onChange={handleToggle}
        label="Activer le modèle de synthèse local"
      />
      <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">
        Le modèle local n’est chargé que si le résumé de fin de partie ou l’explication du dernier coup est activé.
        Il ne participe jamais au chat des parties.
      </p>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="label">Modèle de synthèse local</p>
          <span className="text-[10.5px] text-[var(--text-dim)]">
            WebLLM : WebGPU + shader-f16 obligatoires · Transformers.js : WebGPU ou repli WASM
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Choix du modèle local">
          {LOCAL_MODEL_OPTIONS.map((option) => {
            const active = selectedId === option.id
            const vram = formatMemory(option.recommendedVramMb)
            const sizes = [
              formatModelSize(option.webgpuBytes) ? `≈ ${formatModelSize(option.webgpuBytes)} WebGPU` : null,
              formatModelSize(option.wasmBytes) ? `${formatModelSize(option.wasmBytes)} WASM` : null,
            ].filter((v): v is string => Boolean(v))
            const engineBlocked = option.requiresWebGPU && webgpu !== 'available' && webgpu !== 'checking'
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-pressed={active}
                aria-label={option.label}
                onClick={() => setSetting('advancedAIModel', option.id)}
                className="rounded-xl p-2.5 text-left transition-colors"
                style={{
                  background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                  boxShadow: active ? 'inset 0 0 0 1px var(--accent-line)' : 'inset 0 0 0 1px transparent',
                }}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block text-[12.5px] font-semibold leading-tight">{option.label}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--text-dim)]">
                      <span
                        className={`chip !px-1.5 !py-0.5 ${option.engine === 'webllm' ? 'chip-accent' : ''}`}
                        title={option.engineLabel}
                      >
                        {option.engine === 'webllm' ? 'WebLLM' : 'Transformers.js'}
                      </span>
                      {option.params && <span className="chip !px-1.5 !py-0.5">{option.params}</span>}
                      {option.qualityLabel && <span className="chip chip-accent !px-1.5 !py-0.5">{option.qualityLabel}</span>}
                      {option.recommended && !/recommand/i.test(option.label) && (
                        <span className="chip !px-1.5 !py-0.5">Conseillé</span>
                      )}
                    </span>
                  </span>
                  {active && (
                    <span className="text-[var(--accent)]" aria-hidden>
                      <Icon name="check" size={13} />
                    </span>
                  )}
                </span>
                {option.description && (
                  <span className="mt-1.5 block text-[11px] leading-snug text-[var(--text-soft)]">
                    {option.description}
                  </span>
                )}
                <span className="mt-1.5 block font-mono text-[10.5px] text-[var(--text-dim)]">
                  {sizes.length > 0 ? `Poids : ${sizes.join(' · ')}` : 'Poids annoncés au téléchargement'}
                  {vram ? ` · VRAM ≈ ${vram}` : option.requiresWebGPU ? ' · VRAM requise' : ''}
                </span>
                {option.requiresWebGPU && (
                  <span className="mt-1 block text-[10.5px]" style={{ color: engineBlocked ? 'var(--warn)' : 'var(--text-dim)' }}>
                    {engineBlocked
                      ? 'WebGPU + shader-f16 indisponibles : ce modèle ne pourra pas se charger ici.'
                      : 'Exige WebGPU et shader-f16 (aucun repli WASM).'}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        {LOCAL_MODEL_OPTIONS.length <= 1 && (
          <p className="mt-1.5 text-[11px] text-[var(--text-dim)]">
            Un seul modèle est fourni par cette version ; les autres modèles apparaîtront ici dès qu’ils seront disponibles.
          </p>
        )}
      </div>

      {synthesisEnabled ? (
        <AdvancedAIControl
          view={ai.view}
          modelLabel={selected?.label ?? ai.modelLabel}
          effectiveModelLabel={ai.effectiveModelLabel}
          explanation={explanation}
          downloadingNote={downloadingNote}
          onActivate={() => {
            if (settings.advancedAIEnabled) ai.activate(selectedId)
            else setSetting('advancedAIEnabled', true)
          }}
          onRetry={() => {
            if (settings.advancedAIEnabled) ai.retry()
            else setSetting('advancedAIEnabled', true)
          }}
          onDisable={() => {
            setSetting('advancedAIEnabled', false)
            ai.disable()
          }}
        />
      ) : (
        <p
          className="rounded-xl px-3 py-2 text-[11.5px] leading-relaxed text-[var(--text-dim)]"
          style={{ background: 'var(--surface-2)' }}
          role="status"
        >
          Le modèle local ne se charge que lorsque le « Résumé de fin de partie » ou l’« Explication du dernier coup »
          est activé ci-dessous. En attendant, la mini-IA locale suffit et rien n’est téléchargé.
        </p>
      )}

      <div
        className="space-y-2.5 rounded-xl p-3"
        style={{ background: 'var(--surface-2)', boxShadow: 'inset 0 0 0 1px var(--border)' }}
      >
        <div>
          <p className="label">Fonctions expérimentales de synthèse</p>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-dim)]">
            Réservées aux parties contre un bot, jamais au Coach ni au Duo, et sans lien avec le chat de partie.
            Le modèle de synthèse local enrichit le texte lorsqu’il est prêt ; sinon la mini-IA locale prend le
            relais sans bloquer la partie.
          </p>
        </div>
        <Toggle
          checked={settings.advancedAIPostGameSummary}
          onChange={(v) => setSetting('advancedAIPostGameSummary', v)}
          label="Résumé de fin de partie"
        />
        <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">
          À la fin d’une partie contre un bot, rédige un court résumé (modèle de synthèse s’il est activé et prêt,
          sinon mini-IA) affiché dans le panneau de discussion, sans retarder la fin de partie ni l’enregistrement.
        </p>
        <Toggle
          checked={settings.advancedAIMoveExplanation}
          onChange={(v) => setSetting('advancedAIMoveExplanation', v)}
          label="Explication du dernier coup à la demande"
        />
        <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">
          Ajoute un bouton « Expliquer le dernier coup » dans le panneau de jeu (parties contre les bots).
          Un seul modèle est chargé à la fois (Qwen2.5 1.5B par défaut, le plus adapté à ces textes courts) :
          moins de VRAM, de RAM et de téléchargement. Le modèle de synthèse répond s’il est prêt, sinon la mini-IA.
        </p>
        <div className="border-t border-[var(--border)] pt-2.5">
          <label htmlFor="ai-custom-instructions" className="label block">
            Consignes personnelles
          </label>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-dim)]">
            Ajoutées au prompt du modèle de synthèse (résumé et explication) : ton, niveau de détail, formule de
            politesse. Elles ne remplacent jamais les faits de la position ni la règle « ne pas inventer de coup ».
          </p>
          <textarea
            id="ai-custom-instructions"
            value={settings.advancedAICustomInstructions}
            maxLength={240}
            rows={2}
            onChange={(e) => setSetting('advancedAICustomInstructions', e.target.value)}
            placeholder="Ex. : tutoie-moi, réponds en deux phrases maximum, encourage-moi après une erreur."
            className="mt-2 w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-2.5 py-2 text-[12px] leading-relaxed text-[var(--text)] outline-none focus:border-[var(--accent)]"
            aria-describedby="ai-custom-instructions-help"
          />
          <p id="ai-custom-instructions-help" className="mt-1 text-right font-mono text-[10px] text-[var(--text-dim)]">
            {settings.advancedAICustomInstructions.length}/240
          </p>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">
        Le modèle de synthèse local est réservé au résumé de fin de partie et à l’explication du dernier coup, dans
        les parties contre les bots. Le chat de partie, le Coach et le mode Duo ne l’utilisent jamais : la mini-IA
        locale répond toujours.
      </p>
    </div>
  )
}
