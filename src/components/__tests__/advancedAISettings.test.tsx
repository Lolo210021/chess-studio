import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, useStore } from '../../store/useStore'

// Contrats du réglage « Paramètres > Expérimentale » :
//  - le catalogue local est proposé (WebLLM + Transformers.js, engine-aware) ;
//  - l'activation charge le modèle sélectionné, le changer recharge le nouveau
//    dépôt et la désactivation libère la mémoire ;
//  - les avertissements WebGPU/shader-f16/VRAM et le périmètre bots uniquement
//    sont affichés ;
//  - les fonctions expérimentales complémentaires (résumé de fin de partie et
//    explication du dernier coup) ont leurs propres interrupteurs.
// Le client `localLLM` est remplacé par un double en mémoire ; le reste du
// module (catalogue, constantes, helpers) est le vrai code.

interface MockState {
  status: 'idle' | 'loading' | 'ready' | 'error' | 'unsupported'
  modelId: string
  selectedModel: string
  progress: number | null
  file: string | null
  device: string | null
  engine: string | null
  effectiveModelId: string | null
  error: string | null
}

type Listener = (state: MockState) => void

const DEFAULT_MODEL = 'qwen2.5-1.5b-webllm'

const mockLLM = vi.hoisted(() => {
  const listeners = new Set<Listener>()
  const state: MockState = {
    status: 'idle',
    modelId: 'qwen2.5-1.5b-webllm',
    selectedModel: 'qwen2.5-1.5b-webllm',
    progress: null,
    file: null,
    device: null,
    engine: null,
    effectiveModelId: null,
    error: null,
  }
  const api = {
    get state() {
      return { ...state }
    },
    get status() {
      return state.status
    },
    get selectedModel() {
      return state.selectedModel
    },
    load: vi.fn<(modelId?: string) => Promise<void>>(),
    generate: vi.fn<(messages: unknown[], options?: unknown) => Promise<string>>(),
    dispose: vi.fn<() => void>(),
    onStatus: vi.fn<(listener: Listener) => () => void>(),
    emit(patch: Partial<MockState>) {
      Object.assign(state, patch)
      for (const listener of [...listeners]) listener({ ...state })
    },
    reset() {
      Object.assign(state, {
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
      listeners.clear()
      api.load.mockReset()
      api.generate.mockReset()
      api.dispose.mockReset()
      api.onStatus.mockReset()
      api.onStatus.mockImplementation((listener: Listener) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      })
    },
  }
  return api
})

vi.mock('../../lib/localLLM', async () => {
  const actual = await vi.importActual<typeof import('../../lib/localLLM')>('../../lib/localLLM')
  return { ...actual, localLLM: mockLLM }
})

import { AdvancedAISettings } from '../chat/AdvancedAISettings'

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

let host: HTMLDivElement
let root: Root

function stubWebGPU(options: { adapter?: boolean; shaderF16?: boolean } = {}): void {
  const adapter = options.adapter === false
    ? null
    : { features: { has: (feature: string) => options.shaderF16 === true && feature === 'shader-f16' } }
  Object.defineProperty(navigator, 'gpu', {
    configurable: true,
    writable: true,
    value: { requestAdapter: vi.fn(async () => adapter) },
  })
}

beforeEach(() => {
  mockLLM.reset()
  useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
  useStore.setState({ settings: { ...DEFAULT_SETTINGS } })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  delete (navigator as unknown as { gpu?: unknown }).gpu
})

async function render() {
  await act(async () => {
    root.render(createElement(AdvancedAISettings))
    await sleep(20)
  })
}

async function click(el: Element | null) {
  expect(el).toBeTruthy()
  await act(async () => {
    ;(el as HTMLElement).click()
    await sleep(20)
  })
}

function byText(label: string) {
  return Array.from(host.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === label,
  ) as HTMLButtonElement | undefined
}

function switches(): HTMLElement[] {
  return Array.from(host.querySelectorAll('[role="switch"]')) as HTMLElement[]
}

function switchByLabel(label: string): HTMLElement {
  const el = switches().find((s) => s.getAttribute('aria-label') === label) ?? null
  expect(el, `interrupteur « ${label} »`).not.toBeNull()
  return el!
}

function mainSwitch(): HTMLElement {
  return switchByLabel('Activer le modèle de synthèse local')
}

function radios(): HTMLButtonElement[] {
  return Array.from(host.querySelectorAll('[role="radio"]')) as HTMLButtonElement[]
}

function radio(label: string): HTMLButtonElement | undefined {
  return radios().find((b) => b.getAttribute('aria-label') === label)
}

// Libellés exacts des six modèles du catalogue (WebLLM d'abord, puis Transformers.js).
const QWEN15_WEBLLM = 'Qwen2.5 1.5B Instruct — WebLLM (recommandé)'
const GEMMA_WEBLLM = 'Gemma 3 1B Instruct — WebLLM'
const SMOLLM_WEBLLM = 'SmolLM2 360M Instruct — WebLLM (ultra-léger)'
const QWEN_TF = 'Qwen2.5 0.5B Instruct (Transformers.js, repli)'
const SMOLLM_TF = 'SmolLM2 360M Instruct (Transformers.js, ultra-léger)'
const QWEN15_TF = 'Qwen2.5 1.5B Instruct (Transformers.js)'

function readyLoad(): void {
  mockLLM.load.mockImplementation(async (modelId?: string) => {
    const id = modelId ?? DEFAULT_MODEL
    const webllm = id.endsWith('-webllm')
    mockLLM.emit({
      status: 'ready',
      progress: 1,
      device: webllm ? 'webgpu' : 'wasm',
      engine: webllm ? 'webllm' : 'transformers',
      effectiveModelId: id,
      modelId: id,
      selectedModel: id,
    })
  })
}

describe('AdvancedAISettings — catalogue engine-aware et activation dans Paramètres', () => {
  it('désactivée par défaut : catalogue complet visible (WebLLM + Transformers), rien chargé avant l’activation', async () => {
    await render()

    const toggle = mainSwitch()
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    expect(host.textContent).toContain('Expérimental — à lire avant d’activer')
    expect(host.textContent).toContain('jamais en mode Coach ni Duo')
    expect(host.textContent).toContain('jamais') // périmètre bots uniquement
    expect(host.textContent).toMatch(/chat de partie/i)
    expect(host.textContent).toMatch(/cache du navigateur/i)
    expect(host.textContent).toContain('Activer le modèle de synthèse local')
    expect(host.textContent).toContain('Modèle de synthèse local')

    expect(radios().map((b) => b.getAttribute('aria-label'))).toEqual([
      QWEN15_WEBLLM,
      GEMMA_WEBLLM,
      SMOLLM_WEBLLM,
      QWEN_TF,
      SMOLLM_TF,
      QWEN15_TF,
    ])
    // Le défaut persisté historique résout vers le modèle WebLLM recommandé.
    expect(radio(QWEN15_WEBLLM)?.getAttribute('aria-checked')).toBe('true')
    expect(radio(GEMMA_WEBLLM)?.getAttribute('aria-checked')).toBe('false')
    expect(radio(SMOLLM_WEBLLM)?.getAttribute('aria-checked')).toBe('false')
    expect(radio(QWEN_TF)?.getAttribute('aria-checked')).toBe('false')

    for (const label of [QWEN15_WEBLLM, GEMMA_WEBLLM, SMOLLM_WEBLLM, QWEN_TF, SMOLLM_TF, QWEN15_TF]) {
      expect(host.textContent).toContain(label)
    }
    // Moteurs annoncés et poids réels du catalogue (Mo).
    expect(host.textContent).toContain('WebLLM')
    expect(host.textContent).toContain('Transformers.js')
    expect(host.textContent).toContain('880 Mo')
    expect(host.textContent).toContain('602 Mo')
    expect(host.textContent).toContain('207 Mo')
    expect(host.textContent).toContain('483 Mo')
    expect(host.textContent).toContain('272 Mo')
    expect(host.textContent).toContain('1222 Mo')

    expect(mockLLM.load).not.toHaveBeenCalled()
    expect(mockLLM.generate).not.toHaveBeenCalled()
    expect(useStore.getState().settings.advancedAIEnabled).toBe(false)
    expect(useStore.getState().settings.advancedAIPostGameSummary).toBe(false)
    expect(useStore.getState().settings.advancedAIMoveExplanation).toBe(false)
  })

  it('affiche les avertissements WebGPU/shader-f16 et VRAM quand WebGPU est absent', async () => {
    await render()

    const note = host.querySelector('[role="note"][aria-label="Avertissement modèle de synthèse"]')
    expect(note).not.toBeNull()
    const noteText = note?.textContent ?? ''
    expect(noteText).toContain('WebGPU indisponible dans ce navigateur')
    expect(noteText).toContain('les modèles WebLLM ne peuvent pas se charger')
    expect(noteText).toMatch(/seuls les modèles Transformers\.js en repli WASM fonctionnent/i)
    expect(noteText).toContain('VRAM et mémoire')
    expect(noteText).toContain('1,6 Go de VRAM')
    // Chaque carte WebLLM signale qu'elle ne pourra pas se charger ici.
    const blocked = radios().filter((b) => (b.textContent ?? '').includes('ne pourra pas se charger ici'))
    expect(blocked).toHaveLength(3)
    for (const card of blocked) {
      expect(card.getAttribute('aria-label')).toMatch(/WebLLM/)
    }
    expect(host.textContent).not.toContain('WebGPU détecté avec shader-f16')
  })

  it('signale WebGPU sans shader-f16 : WebLLM bloqué, Transformers.js toujours disponible', async () => {
    stubWebGPU({ shaderF16: false })
    await render()
    await act(async () => { await sleep(20) })

    expect(host.textContent).toContain('WebGPU détecté sans shader-f16')
    expect(host.textContent).toContain('les modèles WebLLM ne peuvent pas se charger')
    expect(host.textContent).toContain('les modèles Transformers.js restent disponibles')
    expect(host.textContent).toContain('1,6 Go de VRAM')
    expect(radio(GEMMA_WEBLLM)?.textContent).toContain('711 Mo')
    const webllmCards = radios().filter((b) => (b.getAttribute('aria-label') ?? '').includes('WebLLM'))
    expect(webllmCards).toHaveLength(3)
    for (const card of webllmCards) {
      expect(card.textContent).toContain('WebGPU + shader-f16 indisponibles : ce modèle ne pourra pas se charger ici.')
    }
  })

  it('signale WebGPU avec shader-f16 : les cartes WebLLM exigent WebGPU sans être bloquées', async () => {
    stubWebGPU({ shaderF16: true })
    await render()
    await act(async () => { await sleep(20) })

    expect(host.textContent).toContain('WebGPU détecté avec shader-f16')
    expect(host.textContent).not.toContain('ne pourra pas se charger ici')
    expect(host.textContent).not.toContain('WebGPU indisponible dans ce navigateur')
    const webllmCards = radios().filter((b) => (b.getAttribute('aria-label') ?? '').includes('WebLLM'))
    expect(webllmCards).toHaveLength(3)
    for (const card of webllmCards) {
      expect(card.textContent).toContain('Exige WebGPU et shader-f16 (aucun repli WASM).')
    }
    // Les modèles WebLLM annoncent leur VRAM, pas les modèles Transformers.
    expect(radio(QWEN15_WEBLLM)?.textContent).toContain('VRAM ≈ 1,6 Go')
    expect(radio(GEMMA_WEBLLM)?.textContent).toContain('VRAM ≈ 711 Mo')
    expect(radio(SMOLLM_WEBLLM)?.textContent).toContain('VRAM ≈ 376 Mo')
  })

  it('les fonctions expérimentales de synthèse ont leurs interrupteurs, désactivés par défaut', async () => {
    await render()

    expect(host.textContent).toContain('Fonctions expérimentales de synthèse')
    expect(host.textContent).toContain('Réservées aux parties contre un bot, jamais au Coach ni au Duo')
    const summary = switchByLabel('Résumé de fin de partie')
    const explanation = switchByLabel('Explication du dernier coup à la demande')
    expect(summary.getAttribute('aria-checked')).toBe('false')
    expect(explanation.getAttribute('aria-checked')).toBe('false')
    expect(host.textContent).toContain('sans retarder la fin de partie')
    expect(host.textContent).toContain('Expliquer le dernier coup')

    await click(summary)
    expect(useStore.getState().settings.advancedAIPostGameSummary).toBe(true)
    expect(summary.getAttribute('aria-checked')).toBe('true')
    expect(useStore.getState().settings.advancedAIMoveExplanation).toBe(false)
    // Activer une fonction complémentaire n'active pas l'IA avancée elle-même.
    expect(useStore.getState().settings.advancedAIEnabled).toBe(false)
    expect(mockLLM.load).not.toHaveBeenCalled()

    await click(explanation)
    expect(useStore.getState().settings.advancedAIMoveExplanation).toBe(true)
    expect(explanation.getAttribute('aria-checked')).toBe('true')

    await click(summary)
    expect(useStore.getState().settings.advancedAIPostGameSummary).toBe(false)
    expect(summary.getAttribute('aria-checked')).toBe('false')
  })

  it('basculer l’interrupteur active le réglage, active le résumé par défaut et charge le modèle sélectionné', async () => {
    readyLoad()
    await render()

    await click(mainSwitch())
    await act(async () => { await sleep(20) })

    expect(useStore.getState().settings.advancedAIEnabled).toBe(true)
    // Aucune fonction de synthèse active : le résumé est activé automatiquement.
    expect(useStore.getState().settings.advancedAIPostGameSummary).toBe(true)
    expect(useStore.getState().settings.advancedAIMoveExplanation).toBe(false)
    expect(mainSwitch().getAttribute('aria-checked')).toBe('true')
    expect(mockLLM.load).toHaveBeenCalledTimes(1)
    expect(mockLLM.load).toHaveBeenCalledWith('qwen2.5-1.5b-webllm')
    expect(mockLLM.generate).not.toHaveBeenCalled()
    expect(host.textContent).toContain('Prête')
  })

  it('le bouton d’activation de la carte charge aussi le modèle quand le réglage est désactivé', async () => {
    useStore.setState({
      settings: { ...DEFAULT_SETTINGS, advancedAIPostGameSummary: true, advancedAIEnabled: false },
    })
    readyLoad()
    await render()

    const button = byText('Activer le modèle de synthèse')
    expect(button).toBeTruthy()
    await click(button ?? null)
    await act(async () => { await sleep(20) })

    expect(useStore.getState().settings.advancedAIEnabled).toBe(true)
    expect(mockLLM.load).toHaveBeenCalledTimes(1)
    expect(mockLLM.load).toHaveBeenCalledWith('qwen2.5-1.5b-webllm')
    expect(host.textContent).toContain('Prête')
  })

  it('sélectionner un autre modèle met à jour le réglage et recharge le nouveau dépôt', async () => {
    useStore.setState({
      settings: {
        ...DEFAULT_SETTINGS,
        advancedAIEnabled: true,
        advancedAIPostGameSummary: true,
        advancedAIModel: 'qwen2.5-0.5b-tf',
      },
    })
    readyLoad()
    await render()
    await act(async () => { await sleep(20) })
    expect(mockLLM.load).toHaveBeenCalledWith('qwen2.5-0.5b-tf')
    expect(radio(QWEN_TF)?.getAttribute('aria-checked')).toBe('true')

    mockLLM.load.mockClear()
    await click(radio(SMOLLM_TF) ?? null)
    await act(async () => { await sleep(20) })

    expect(useStore.getState().settings.advancedAIModel).toBe('smollm2-360m-tf')
    expect(radio(SMOLLM_TF)?.getAttribute('aria-checked')).toBe('true')
    expect(radio(QWEN_TF)?.getAttribute('aria-checked')).toBe('false')
    expect(mockLLM.load).toHaveBeenCalledTimes(1)
    expect(mockLLM.load).toHaveBeenCalledWith('smollm2-360m-tf')
    expect(host.textContent).toContain('Prête')
  })

  it('sélectionner un modèle WebLLM transmet l’identifiant canonique au client', async () => {
    useStore.setState({
      settings: {
        ...DEFAULT_SETTINGS,
        advancedAIEnabled: true,
        advancedAIPostGameSummary: true,
        advancedAIModel: 'qwen2.5-0.5b-tf',
      },
    })
    readyLoad()
    await render()
    await act(async () => { await sleep(20) })
    mockLLM.load.mockClear()

    await click(radio(GEMMA_WEBLLM) ?? null)
    await act(async () => { await sleep(20) })

    expect(useStore.getState().settings.advancedAIModel).toBe('gemma3-1b-webllm')
    expect(radio(GEMMA_WEBLLM)?.getAttribute('aria-checked')).toBe('true')
    expect(mockLLM.load).toHaveBeenCalledTimes(1)
    expect(mockLLM.load).toHaveBeenCalledWith('gemma3-1b-webllm')
    expect(host.textContent).toContain('Prête')
  })

  it('un modèle déjà choisi dans la persistance est le seul chargé à l’ouverture', async () => {
    useStore.setState({
      settings: {
        ...DEFAULT_SETTINGS,
        advancedAIEnabled: true,
        advancedAIPostGameSummary: true,
        advancedAIModel: 'qwen2.5-1.5b-tf',
      },
    })
    readyLoad()
    await render()
    await act(async () => { await sleep(20) })

    expect(mockLLM.load).toHaveBeenCalledTimes(1)
    expect(mockLLM.load).toHaveBeenCalledWith('qwen2.5-1.5b-tf')
    expect(radio(QWEN15_TF)?.getAttribute('aria-checked')).toBe('true')
    expect(radio(QWEN15_WEBLLM)?.getAttribute('aria-checked')).toBe('false')
    expect(host.textContent).toContain('1222 Mo')
  })

  it('désactiver libère la mémoire et remet le réglage à faux', async () => {
    useStore.setState({
      settings: {
        ...DEFAULT_SETTINGS,
        advancedAIEnabled: true,
        advancedAIPostGameSummary: true,
        advancedAIModel: 'qwen2.5-0.5b-tf',
      },
    })
    readyLoad()
    mockLLM.dispose.mockImplementation(() => {
      mockLLM.emit({ status: 'idle', progress: null, device: null, error: null })
    })
    await render()
    await act(async () => { await sleep(20) })
    expect(host.textContent).toContain('Prête')

    await click(mainSwitch())
    await act(async () => { await sleep(20) })

    expect(useStore.getState().settings.advancedAIEnabled).toBe(false)
    expect(mainSwitch().getAttribute('aria-checked')).toBe('false')
    expect(mockLLM.dispose).toHaveBeenCalledTimes(1)
    expect(host.textContent).not.toContain('Prête')
    expect(byText('Activer le modèle de synthèse')).toBeTruthy()
    // La sélection de modèle est conservée pour la prochaine activation.
    expect(useStore.getState().settings.advancedAIModel).toBe('qwen2.5-0.5b-tf')
  })

  it('aucun chargement tant qu’aucune fonction de synthèse n’est active, même si le modèle est activé', async () => {
    useStore.setState({
      settings: {
        ...DEFAULT_SETTINGS,
        advancedAIEnabled: true,
        advancedAIPostGameSummary: false,
        advancedAIMoveExplanation: false,
        advancedAIModel: 'qwen2.5-0.5b-tf',
      },
    })
    readyLoad()
    await render()
    await act(async () => { await sleep(20) })

    expect(mockLLM.load).not.toHaveBeenCalled()
    expect(mockLLM.generate).not.toHaveBeenCalled()
    expect(host.textContent).toContain('Le modèle local ne se charge que lorsque le « Résumé de fin de partie »')
    expect(host.textContent).not.toContain('Prête')
    expect(byText('Activer le modèle de synthèse')).toBeUndefined()
  })

  it('n’active pas le résumé si l’explication du dernier coup est déjà active', async () => {
    useStore.setState({
      settings: { ...DEFAULT_SETTINGS, advancedAIMoveExplanation: true },
    })
    readyLoad()
    await render()

    await click(mainSwitch())
    await act(async () => { await sleep(20) })

    expect(useStore.getState().settings.advancedAIEnabled).toBe(true)
    expect(useStore.getState().settings.advancedAIPostGameSummary).toBe(false)
    expect(useStore.getState().settings.advancedAIMoveExplanation).toBe(true)
    expect(mockLLM.load).toHaveBeenCalledTimes(1)
  })

  it('décocher la dernière fonction de synthèse libère le modèle sans désactiver le réglage', async () => {
    useStore.setState({
      settings: { ...DEFAULT_SETTINGS, advancedAIEnabled: true, advancedAIPostGameSummary: true },
    })
    readyLoad()
    mockLLM.dispose.mockImplementation(() => {
      mockLLM.emit({ status: 'idle', progress: null, device: null, error: null })
    })
    await render()
    await act(async () => { await sleep(20) })
    expect(host.textContent).toContain('Prête')
    expect(mockLLM.load).toHaveBeenCalledTimes(1)

    await click(switchByLabel('Résumé de fin de partie'))
    await act(async () => { await sleep(20) })

    expect(useStore.getState().settings.advancedAIPostGameSummary).toBe(false)
    expect(useStore.getState().settings.advancedAIEnabled).toBe(true)
    expect(mockLLM.dispose).toHaveBeenCalled()
    expect(host.textContent).not.toContain('Prête')
    expect(host.textContent).toContain('Le modèle local ne se charge que lorsque')
  })

  it('persiste les consignes personnelles et borne leur compteur à 240 caractères', async () => {
    await render()
    const textarea = host.querySelector('#ai-custom-instructions') as HTMLTextAreaElement
    expect(textarea).not.toBeNull()
    expect(textarea.value).toBe('')
    expect(textarea.getAttribute('maxlength')).toBe('240')
    expect(host.textContent).toContain('0/240')

    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    await act(async () => {
      setter.call(textarea, 'Tutoie-moi et réponds en deux phrases.')
      textarea.dispatchEvent(new Event('input', { bubbles: true }))
      await sleep(10)
    })

    expect(useStore.getState().settings.advancedAICustomInstructions).toBe('Tutoie-moi et réponds en deux phrases.')
    expect(host.textContent).toContain('38/240')
  })
})
