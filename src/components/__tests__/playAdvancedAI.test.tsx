import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '../ui/Toast'
import { DEFAULT_SETTINGS, useStore } from '../../store/useStore'

// Contrats d'intégration de Play en 0.8.1 :
//  - le chat de partie est 100 % mini-IA locale : aucun appel `generate`, aucun
//    chargement de modèle, quel que soit le mode ou l'état des réglages ;
//  - le modèle de synthèse est réservé au résumé de fin de partie et à
//    l'explication du dernier coup, en mode bot, uniquement si activé et prêt ;
//  - l'activation et le chargement du modèle exigent une fonction de synthèse
//    active, et le mode bot ;
//  - les réglages 0.8.1 (confirmation d'abandon, barre d'évaluation, mode
//    focus) agissent réellement sur la partie.
// Le module `localLLM` est remplacé par un double en mémoire ; le catalogue et
// les helpers restent le vrai code. `analyzeFast` est piloté par le test.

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

const engineMocks = vi.hoisted(() => ({
  analyzeFast: vi.fn<(fen: string, timeMs?: number) => Promise<unknown[]>>(),
}))

vi.mock('../../lib/localLLM', async () => {
  const actual = await vi.importActual<typeof import('../../lib/localLLM')>('../../lib/localLLM')
  return { ...actual, localLLM: mockLLM }
})

vi.mock('../../engine', async (importOriginal) => {
  const actual = (await importOriginal()) as typeof import('../../engine')
  return { ...actual, analyzeFast: engineMocks.analyzeFast }
})

import PlayPage from '../../pages/Play'

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

let host: HTMLDivElement
let root: Root

function setSettings(overrides: Partial<typeof DEFAULT_SETTINGS> = {}): void {
  useStore.setState({ settings: { ...DEFAULT_SETTINGS, ...overrides } })
}

function readyModel(modelId = 'qwen2.5-0.5b-tf'): void {
  mockLLM.emit({
    status: 'ready',
    modelId,
    selectedModel: modelId,
    progress: 1,
    device: modelId.endsWith('-webllm') ? 'webgpu' : 'wasm',
    engine: modelId.endsWith('-webllm') ? 'webllm' : 'transformers',
    effectiveModelId: modelId,
    error: null,
  })
}

beforeEach(() => {
  mockLLM.reset()
  engineMocks.analyzeFast.mockReset()
  engineMocks.analyzeFast.mockResolvedValue([])
  useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
  setSettings()
  useStore.setState({ currentGame: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function renderPlay() {
  await act(async () => {
    root.render(createElement(
      MemoryRouter,
      { initialEntries: ['/play'] },
      createElement(ToastProvider, null, createElement(PlayPage)),
    ))
    await sleep(30)
  })
}

async function click(el: Element | null) {
  expect(el).toBeTruthy()
  await act(async () => {
    ;(el as HTMLElement).click()
    await sleep(0)
  })
}

function byText(label: string) {
  return Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined
}

async function startGame(mode?: 'Bot' | 'Coach' | 'Duo') {
  await renderPlay()
  if (mode) await click(byText(mode) ?? null)
  await click(byText('Commencer la partie') ?? null)
}

async function sendMessage(text: string) {
  const input = host.querySelector('input[aria-label="Message"]') as HTMLInputElement
  expect(input).not.toBeNull()
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    setter.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await sleep(0)
  })
  await click(host.querySelector('button[aria-label="Envoyer"]'))
}

function chatLines(): string[] {
  return Array.from(host.querySelectorAll('.max-h-48 p')).map((p) => p.textContent ?? '')
}

async function openOptions() {
  await click(byText('Options') ?? null)
}

/** Abandonne la partie en cours via Options → Abandonner la partie → confirmer. */
async function abandonGame() {
  await openOptions()
  await click(byText('Abandonner la partie') ?? null)
  await click(byText('Abandonner') ?? null)
  await act(async () => { await sleep(40) })
}

function region(label: string): HTMLElement | null {
  return host.querySelector(`[role="region"][aria-label="${label}"]`) as HTMLElement | null
}

function gridCell(label: string): HTMLElement | null {
  return host.querySelector(`[role="gridcell"][aria-label="${label}"]`) as HTMLElement | null
}

async function playMove(from: string, to: string) {
  await click(gridCell(from) ?? null)
  await click(gridCell(to) ?? null)
  await act(async () => { await sleep(30) })
}

describe('Play — chat 100 % mini-IA locale (0 appel LLM)', () => {
  it('sans activation : aucun chargement, aucun appel LLM, la mini-IA répond', async () => {
    // Même avec un modèle prêt en mémoire, le réglage désactivé fait foi.
    readyModel()
    await startGame()
    await sleep(60)

    expect(mockLLM.load).not.toHaveBeenCalled()
    expect(mockLLM.generate).not.toHaveBeenCalled()
    // L'activation n'est plus proposée dans le chat de partie.
    expect(byText("Activer l'IA avancée")).toBeUndefined()
    expect(host.textContent).not.toContain("Activer l'IA avancée")
    expect(host.textContent).toContain('Chat · mini-IA locale · 0 réseau')

    const before = chatLines().length
    await sendMessage('Bonjour')
    await act(async () => { await sleep(750) })

    expect(mockLLM.generate).not.toHaveBeenCalled()
    expect(mockLLM.load).not.toHaveBeenCalled()
    const lines = chatLines()
    expect(lines.length).toBe(before + 2)
    expect(lines[lines.length - 2]).toContain('Vous')
    expect(lines[lines.length - 1]).toContain('Ada')
  })

  it('même modèle activé et prêt avec résumé actif : le chat n’appelle jamais generate', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    readyModel()
    await startGame()
    await sleep(60)

    expect(host.textContent).toContain('Chat · mini-IA locale · 0 réseau')
    expect(host.textContent).not.toContain('IA avancée')
    // Modèle déjà prêt et sélectionné : aucun nouveau chargement.
    expect(mockLLM.load).not.toHaveBeenCalled()

    const before = chatLines().length
    await sendMessage('Qui a l’avantage ?')
    await act(async () => { await sleep(750) })

    expect(mockLLM.generate).not.toHaveBeenCalled()
    expect(host.textContent).not.toContain('Ada écrit…')
    const lines = chatLines()
    expect(lines.length).toBe(before + 2)
    expect(lines[lines.length - 1]).toContain('Ada')
    // Réponse réellement rédigée par la mini-IA, pas un indicateur vide.
    expect(lines[lines.length - 1].trim().length).toBeGreaterThan('Ada'.length + 5)
    expect(lines[lines.length - 1]).not.toContain('écrit…')
  })

  it('mode Coach : chat mini-IA, aucun chargement ni appel LLM même avec synthèse active', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    readyModel()
    await startGame('Coach')
    await sleep(60)

    expect(host.textContent).toContain('Maestro')
    expect(host.textContent).toContain('Chat · mini-IA locale · 0 réseau')
    expect(mockLLM.load).not.toHaveBeenCalled()

    const before = chatLines().length
    await sendMessage('Un conseil ?')
    await act(async () => { await sleep(600) })

    expect(mockLLM.generate).not.toHaveBeenCalled()
    expect(mockLLM.load).not.toHaveBeenCalled()
    // La suggestion de coup est calculée par le moteur local et citée par la mini-IA.
    expect(engineMocks.analyzeFast).toHaveBeenCalled()
    const lines = chatLines()
    expect(lines.length).toBeGreaterThanOrEqual(before + 1)
    expect(lines[lines.length - 2]).toContain('Vous')
    expect(lines[lines.length - 1]).toContain('Maestro')
    expect(lines[lines.length - 1]).toMatch(/Coup suggéré : [a-h1-8NBRQKO-]+/)
  })

  it('mode Duo : chat mini-IA, aucun chargement ni appel LLM', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    readyModel()
    await startGame('Duo')
    await sleep(60)

    expect(host.textContent).toContain('Chat · mini-IA locale · 0 réseau')
    expect(mockLLM.load).not.toHaveBeenCalled()

    const before = chatLines().length
    await sendMessage('Bonjour')
    await act(async () => { await sleep(600) })

    expect(mockLLM.generate).not.toHaveBeenCalled()
    expect(mockLLM.load).not.toHaveBeenCalled()
    const lines = chatLines()
    expect(lines.length).toBeGreaterThanOrEqual(before + 1)
    expect(lines[lines.length - 2]).toContain('Vous')
    expect(lines[lines.length - 1]).toContain('Maestro')
  })

  it('demande de coup en mode bot : le moteur valide le coup, la mini-IA le cite, aucun LLM', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    readyModel()
    engineMocks.analyzeFast.mockResolvedValue([
      {
        fen: START_FEN,
        scoreCp: 25,
        mateIn: null,
        depth: 2,
        bestMoveUci: 'g1f3',
        pvSan: ['Nf3'],
        engineName: 'test',
      },
    ])
    await startGame()
    await sleep(30)

    const before = chatLines().length
    await sendMessage('Un conseil ?')
    await act(async () => { await sleep(700) })

    expect(engineMocks.analyzeFast).toHaveBeenCalledWith(START_FEN, 300)
    expect(mockLLM.generate).not.toHaveBeenCalled()
    const lines = chatLines()
    expect(lines.length).toBe(before + 2)
    expect(lines[lines.length - 1]).toContain('Ada')
    // La réponse affichée cite toujours le coup réel validé.
    expect(lines[lines.length - 1]).toContain('Nf3')
    expect(lines[lines.length - 1]).toMatch(/moteur|suggestion/i)
  })

  it('demande de coup : un coup moteur illégal n’atteint jamais la réponse, un coup légal est cité', async () => {
    engineMocks.analyzeFast.mockResolvedValue([
      {
        fen: START_FEN,
        scoreCp: 25,
        mateIn: null,
        depth: 2,
        bestMoveUci: 'e2e5',
        pvSan: ['Qh9'],
        engineName: 'test',
      },
    ])
    await startGame()
    await sleep(30)

    await sendMessage('Quel est le meilleur coup ?')
    await act(async () => { await sleep(700) })

    expect(mockLLM.generate).not.toHaveBeenCalled()
    const lines = chatLines()
    const reply = lines[lines.length - 1]
    expect(reply).not.toContain('e2e5')
    expect(reply).not.toContain('Qh9')
    expect(reply).toMatch(/moteur|suggestion/i)
    // Un coup légal (SAN ou UCI) est cité.
    expect(reply).toMatch(/\b(?:O-O(?:-O)?|[KQRBN]?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8][a-h][1-8][qrbn]?)\b/)
  })
})

describe('Play — modèle de synthèse réservé au résumé et à l’explication (mode bot)', () => {
  it('réglage activé sans fonction de synthèse : aucun chargement, aucun résumé', async () => {
    setSettings({ advancedAIEnabled: true, advancedAIModel: 'qwen2.5-0.5b-tf' })
    readyModel()
    await startGame()
    await sleep(60)

    expect(mockLLM.load).not.toHaveBeenCalled()
    expect(mockLLM.generate).not.toHaveBeenCalled()

    await abandonGame()
    expect(region('Résumé de la partie')).toBeNull()
    expect(mockLLM.generate).not.toHaveBeenCalled()
  })

  it('ne charge rien pendant l’écran de configuration, puis charge le modèle choisi au démarrage en mode bot', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'smollm2-360m-tf',
      advancedAIPostGameSummary: true,
    })
    await renderPlay()
    await sleep(60)
    expect(mockLLM.load).not.toHaveBeenCalled()

    await click(byText('Commencer la partie') ?? null)
    await sleep(60)

    expect(mockLLM.load).toHaveBeenCalledTimes(1)
    expect(mockLLM.load).toHaveBeenCalledWith('smollm2-360m-tf')
    expect(mockLLM.generate).not.toHaveBeenCalled()
  })

  it('réserve le chargement du modèle aux bots : en mode Coach, aucun chargement même avec synthèse active', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    await startGame('Coach')
    await sleep(60)

    expect(host.textContent).toContain('Chat · mini-IA locale · 0 réseau')
    expect(mockLLM.load).not.toHaveBeenCalled()
    expect(mockLLM.generate).not.toHaveBeenCalled()
  })

  it('réserve le chargement du modèle aux bots : en mode Duo, aucun chargement même avec synthèse active', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    await startGame('Duo')
    await sleep(60)

    expect(host.textContent).toContain('Chat · mini-IA locale · 0 réseau')
    expect(mockLLM.load).not.toHaveBeenCalled()
    expect(mockLLM.generate).not.toHaveBeenCalled()
  })

  it('résumé activé en mode bot : mini-IA immédiate puis enrichissement par le modèle de synthèse', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    readyModel()
    let resolveGenerate!: (value: string) => void
    mockLLM.generate.mockImplementation(() => new Promise<string>((resolve) => { resolveGenerate = resolve }))
    await startGame()
    await sleep(30)

    await abandonGame()

    // Le résumé de repli est affiché immédiatement, sans attendre le modèle.
    const pending = region('Résumé de la partie')
    expect(pending).not.toBeNull()
    expect(pending!.textContent).toContain('Défaite contre')
    expect(pending!.textContent).toContain('mini-IA · enrichissement')
    expect(host.textContent).toContain('la fin de partie n’est pas bloquée')
    // La fin de partie (modale) n'est pas retardée par la génération en cours.
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()
    expect(mockLLM.generate).toHaveBeenCalledTimes(1)

    const turns = mockLLM.generate.mock.calls[0][0] as { role: string; content: string }[]
    expect(turns[0].role).toBe('system')
    expect(turns[0].content).toMatch(/résumé court de la partie/i)
    expect(turns[0].content).toContain('n’invente aucun coup')
    expect(turns[1].role).toBe('user')
    expect(turns[1].content).toContain('Voici les faits de la partie')
    expect(turns[1].content).toContain('Résultat pour le joueur')
    expect(turns[1].content).toContain('Raison de la fin : abandon')
    expect(turns[1].content).toContain('Derniers coups : aucun coup')
    expect(mockLLM.generate.mock.calls[0][1]).toMatchObject({ signal: expect.any(AbortSignal) })

    await act(async () => {
      resolveGenerate('Vous avez bien résisté, mais l’abandon précipité laisse la partie en suspens.')
      await sleep(80)
    })

    const enriched = region('Résumé de la partie')
    expect(enriched).not.toBeNull()
    expect(enriched!.textContent).toContain('modèle de synthèse')
    expect(enriched!.textContent).toContain('l’abandon précipité laisse la partie en suspens')
    expect(enriched!.textContent).not.toContain('mini-IA · enrichissement')
    expect(enriched!.textContent).not.toContain('LLM local')
  })

  it('résumé : les consignes personnelles sont ajoutées au prompt du modèle de synthèse', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
      advancedAICustomInstructions: 'Tutoie-moi et réponds en deux phrases.',
    })
    readyModel()
    mockLLM.generate.mockResolvedValue('Tu as bien résisté, mais l’abandon a laissé la partie en suspens.')
    await startGame()
    await sleep(30)

    await abandonGame()
    await act(async () => { await sleep(50) })

    expect(mockLLM.generate).toHaveBeenCalledTimes(1)
    const turns = mockLLM.generate.mock.calls[0][0] as { role: string; content: string }[]
    expect(turns[0].content).toContain('Consignes de l’utilisateur : Tutoie-moi et réponds en deux phrases.')
    const summary = region('Résumé de la partie')
    expect(summary?.textContent).toContain('modèle de synthèse')
  })

  it('résumé : sans modèle prêt, la mini-IA seule est affichée', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    await startGame()
    await sleep(30)

    await abandonGame()

    const summary = region('Résumé de la partie')
    expect(summary).not.toBeNull()
    expect(summary!.textContent).toContain('Défaite contre')
    expect(summary!.textContent).toContain('mini-IA locale')
    expect(summary!.textContent).not.toContain('enrichissement')
    expect(summary!.textContent).not.toContain('modèle de synthèse')
    expect(mockLLM.generate).not.toHaveBeenCalled()
  })

  it('résumé : une sortie du modèle inexploitable conserve le résumé mini-IA', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    readyModel()
    mockLLM.generate.mockResolvedValue('ok')
    await startGame()
    await sleep(30)

    await abandonGame()
    await act(async () => { await sleep(50) })

    const summary = region('Résumé de la partie')
    expect(summary).not.toBeNull()
    expect(summary!.textContent).toContain('Défaite contre')
    expect(summary!.textContent).toContain('mini-IA locale')
    expect(summary!.textContent).not.toContain('modèle de synthèse')
  })

  it('résumé : une erreur de génération conserve le résumé mini-IA', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    readyModel()
    mockLLM.generate.mockRejectedValue(new Error('busy'))
    await startGame()
    await sleep(30)

    await abandonGame()
    await act(async () => { await sleep(50) })

    expect(mockLLM.generate).toHaveBeenCalledTimes(1)
    const summary = region('Résumé de la partie')
    expect(summary).not.toBeNull()
    expect(summary!.textContent).toContain('mini-IA locale')
    expect(summary!.textContent).not.toContain('modèle de synthèse')
  })

  it('résumé désactivé ou en Coach : aucun résumé, aucun appel LLM', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: false,
    })
    readyModel()
    await startGame()
    await sleep(30)
    await abandonGame()
    expect(region('Résumé de la partie')).toBeNull()
    expect(mockLLM.generate).not.toHaveBeenCalled()

    // Un nouveau rendu en mode Coach, résumé pourtant activé : jamais coach.
    act(() => root.unmount())
    root = createRoot(host)
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIPostGameSummary: true,
    })
    readyModel()
    await startGame('Coach')
    await sleep(30)
    await abandonGame()
    expect(region('Résumé de la partie')).toBeNull()
    expect(mockLLM.generate).not.toHaveBeenCalled()
    expect(mockLLM.load).not.toHaveBeenCalled()
  })

  it('explication du dernier coup en mode bot : mini-IA puis enrichissement par le modèle de synthèse', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIMoveExplanation: true,
    })
    readyModel()
    let resolveGenerate!: (value: string) => void
    mockLLM.generate.mockImplementation(() => new Promise<string>((resolve) => { resolveGenerate = resolve }))
    await startGame()
    await sleep(30)

    await playMove('e2 blanc p', 'e4')
    await openOptions()
    const button = byText('Expliquer le dernier coup')
    expect(button).toBeTruthy()
    expect(button!.disabled).toBe(false)
    await click(button!)

    const pending = region('Explication du dernier coup')
    expect(pending).not.toBeNull()
    expect(pending!.textContent).toContain('mini-IA · enrichissement')
    expect(pending!.textContent).toContain('Le modèle local affine l’explication')
    expect(pending!.textContent).toContain('Le dernier coup est')
    expect(mockLLM.generate).toHaveBeenCalledTimes(1)

    const turns = mockLLM.generate.mock.calls[0][0] as { role: string; content: string }[]
    expect(turns[0].role).toBe('system')
    expect(turns[0].content).toMatch(/Explique en français le dernier coup/i)
    expect(turns[0].content).toContain('n’invente aucun coup')
    expect(turns[1].role).toBe('user')
    expect(turns[1].content).toContain('Voici les faits du dernier coup')
    expect(turns[1].content).toContain('Personnalité du bot')
    expect(mockLLM.generate.mock.calls[0][1]).toMatchObject({ signal: expect.any(AbortSignal) })

    await act(async () => {
      resolveGenerate('Ce coup de pion ouvre la voie à votre fou et contrôle le centre.')
      await sleep(80)
    })

    const enriched = region('Explication du dernier coup')
    expect(enriched).not.toBeNull()
    expect(enriched!.textContent).toContain('modèle de synthèse')
    expect(enriched!.textContent).toContain('contrôle le centre')
    expect(enriched!.textContent).not.toContain('enrichissement')
    expect(enriched!.textContent).not.toContain('LLM local')
  })

  it('explication du dernier coup : sans modèle prêt ou sortie vide, la mini-IA seule est affichée', async () => {
    // Sans modèle prêt : la mini-IA répond et aucun appel generate n'est fait.
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIMoveExplanation: true,
    })
    await startGame()
    await sleep(30)
    await playMove('e2 blanc p', 'e4')
    await openOptions()
    await click(byText('Expliquer le dernier coup') ?? null)
    await act(async () => { await sleep(50) })
    const notReady = region('Explication du dernier coup')
    expect(notReady).not.toBeNull()
    expect(notReady!.textContent).toContain('mini-IA locale')
    expect(notReady!.textContent).not.toContain('modèle de synthèse')
    expect(mockLLM.generate).not.toHaveBeenCalled()

    // Modèle prêt mais sortie vide : repli sur l'explication mini-IA.
    act(() => root.unmount())
    root = createRoot(host)
    mockLLM.reset()
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIMoveExplanation: true,
    })
    readyModel()
    mockLLM.generate.mockResolvedValue('   ')
    await startGame()
    await sleep(30)
    await playMove('e2 blanc p', 'e4')
    await openOptions()
    await click(byText('Expliquer le dernier coup') ?? null)
    await act(async () => { await sleep(50) })

    const explanation = region('Explication du dernier coup')
    expect(explanation).not.toBeNull()
    expect(explanation!.textContent).toContain('mini-IA locale')
    expect(explanation!.textContent).not.toContain('modèle de synthèse')
  })

  it('explication du dernier coup : absente si le réglage est désactivé ou hors mode bot', async () => {
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIMoveExplanation: false,
    })
    readyModel()
    await startGame()
    await sleep(30)
    await playMove('e2 blanc p', 'e4')
    await openOptions()
    expect(byText('Expliquer le dernier coup')).toBeUndefined()
    expect(region('Explication du dernier coup')).toBeNull()

    act(() => root.unmount())
    root = createRoot(host)
    setSettings({
      advancedAIEnabled: true,
      advancedAIModel: 'qwen2.5-0.5b-tf',
      advancedAIMoveExplanation: true,
    })
    readyModel()
    await startGame('Coach')
    await sleep(30)
    await openOptions()
    expect(byText('Expliquer le dernier coup')).toBeUndefined()
    expect(region('Explication du dernier coup')).toBeNull()
    expect(mockLLM.generate).not.toHaveBeenCalled()
  })
})

describe('Play — réglages 0.8.1', () => {
  it('confirmation d’abandon active par défaut : la modale précède la fin de partie', async () => {
    await startGame()
    await openOptions()
    await click(byText('Abandonner la partie') ?? null)

    expect(host.textContent).toContain('Abandonner la partie ?')
    expect(byText('Annuler')).toBeTruthy()
    expect(region('Résumé de la partie')).toBeNull()

    const dialogCancel = Array.from(host.querySelectorAll('[role="dialog"] button')).find(
      (b) => b.textContent?.trim() === 'Annuler',
    )
    await click(dialogCancel ?? null)
    await act(async () => { await sleep(20) })
    expect(host.textContent).not.toContain('Abandonner la partie ?')
  })

  it('confirmation d’abandon désactivée : abandonner termine immédiatement la partie', async () => {
    setSettings({ confirmResign: false })
    await startGame()
    await openOptions()
    await click(byText('Abandonner la partie') ?? null)
    await act(async () => { await sleep(30) })

    expect(host.textContent).not.toContain('Abandonner la partie ?')
    expect(host.textContent).toContain('Défaite')
    expect(host.textContent).toContain('Raison : abandon')
  })

  it('barre d’évaluation affichée par défaut et masquée quand showEvalBar est désactivé', async () => {
    await startGame()
    expect(host.querySelector('[role="img"][aria-label^="Évaluation"]')).not.toBeNull()

    act(() => { useStore.getState().setSetting('showEvalBar', false) })
    await act(async () => { await sleep(20) })
    expect(host.querySelector('[role="img"][aria-label^="Évaluation"]')).toBeNull()
  })

  it('mode focus : masque la coque pendant la partie seulement, puis se retire à la fin', async () => {
    setSettings({ focusMode: true })
    await renderPlay()
    expect(document.body.classList.contains('focus-mode')).toBe(false)
    expect(host.textContent).not.toContain('Mode focus')

    await click(byText('Commencer la partie') ?? null)
    await sleep(20)
    expect(document.body.classList.contains('focus-mode')).toBe(true)
    expect(host.textContent).toContain('Mode focus')

    await abandonGame()
    expect(document.body.classList.contains('focus-mode')).toBe(false)
  })
})
