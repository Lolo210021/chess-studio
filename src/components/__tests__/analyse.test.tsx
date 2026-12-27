import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { Chess } from 'chess.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../ui/Toast'
import AnalysePage from '../../pages/Analyse'
import { DEFAULT_SETTINGS, useStore } from '../../store/useStore'
import type { EngineAnalysis, GameRecord } from '../../types'

// Contrats du salon d’analyse :
//  - la page se rend avec son titre ;
//  - une FEN valide est chargée et confirmée ;
//  - une FEN invalide est rejetée avec un message d’erreur ;
//  - les parties sauvegardées sont listées et cliquer « Analyser » charge
//    startFen + moves dans le plateau ;
//  - (0.9.3B) le bouton « Revue de partie » ouvre la modale de revue et
//    onReview alimente les statistiques de la partie chargée ;
//  - (0.9.3B) l’export PGN annoté produit et télécharge un PGN avec les
//    commentaires de classification ;
//  - (0.9.3B) l’openings trainer affiche les coups du livre local et les
//    joue en direct sur le plateau.
// `analyzeFast` est piloté par le test (résultats moteur déterministes).

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const engineMocks = vi.hoisted(() => ({
  analyzeFast: vi.fn<(fen: string, timeMs?: number) => Promise<EngineAnalysis[]>>(),
}))

vi.mock('../../engine', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../engine')>()
  return { ...actual, analyzeFast: engineMocks.analyzeFast }
})

function neutralAnalysis(fen: string): EngineAnalysis {
  return {
    fen,
    scoreCp: 0,
    mateIn: null,
    depth: 1,
    bestMoveUci: null,
    pvSan: [],
    engineName: 'test',
  }
}

/** Fixe un score cp par FEN (les positions non listées valent 0). */
function mockScores(scores: Map<string, number>): void {
  engineMocks.analyzeFast.mockImplementation(async (fen: string) => [
    { ...neutralAnalysis(fen), scoreCp: scores.get(fen) ?? 0 },
  ])
}

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
  useStore.setState({ settings: { ...DEFAULT_SETTINGS }, games: [] })
  engineMocks.analyzeFast.mockReset()
  engineMocks.analyzeFast.mockImplementation(async (fen: string) => [neutralAnalysis(fen)])
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
})

async function renderPage() {
  await act(async () => {
    root.render(createElement(MemoryRouter, null,
      createElement(ToastProvider, null, createElement(AnalysePage))))
    await sleep(60)
  })
}

function setNativeValue(el: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

function makeGame(overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    id: 'g-test-1',
    startedAt: Date.now(),
    finishedAt: Date.now(),
    playerColor: 'white',
    botId: 'cx',
    botName: 'CX',
    timeControl: { id: 'none', label: 'Sans horloge', baseSeconds: null, incrementSeconds: 0 },
    pgn: '',
    finalFen: '',
    result: 'white',
    endReason: 'mat',
    moves: ['e4', 'e5', 'Nf3'],
    playerMoves: 2,
    ...overrides,
  }
}

function buttonByText(label: string): HTMLButtonElement | undefined {
  return Array.from(host.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === label,
  ) as HTMLButtonElement | undefined
}

async function click(el: Element | null, waitMs = 30) {
  expect(el).toBeTruthy()
  await act(async () => {
    ;(el as HTMLElement).click()
    await sleep(waitMs)
  })
}

/** Charge une partie sauvegardée dans le plateau via son bouton « Analyser ». */
async function loadSavedGame(game: GameRecord) {
  useStore.setState({ games: [game] })
  await renderPage()
  await click(buttonByText('Analyser') ?? null)
}

/** Lit le contenu texte d’un Blob (FileReader, supporté par jsdom). */
function blobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

describe('AnalysePage — salon d’analyse', () => {
  it('affiche le titre de la page', async () => {
    await renderPage()
    expect(host.textContent).toContain('Salon d’analyse')
  })

  it('charge une FEN valide', async () => {
    await renderPage()
    const input = host.querySelector('input[aria-label="Charger une position (FEN)"]') as HTMLInputElement
    await act(async () => {
      setNativeValue(input, '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1')
      await sleep(10)
    })
    await click(buttonByText('Charger') ?? null)
    expect(host.textContent).toContain('Position chargée.')
  })

  it('rejette une FEN invalide', async () => {
    await renderPage()
    const input = host.querySelector('input[aria-label="Charger une position (FEN)"]') as HTMLInputElement
    await act(async () => {
      setNativeValue(input, 'fen-qui-ne-marche-pas')
      await sleep(10)
    })
    await click(buttonByText('Charger') ?? null)
    expect(host.textContent).toContain('FEN invalide.')
  })

  it('liste les parties sauvegardées et « Analyser » charge startFen + moves dans le plateau', async () => {
    // Position initiale explicite : e4 puis e5 y sont légaux.
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const game = makeGame({ startFen, moves: ['e4', 'e5'] })
    useStore.setState({ games: [game] })
    await renderPage()

    // La partie sauvegardée est listée avec son adversaire et son nombre de coups.
    expect(host.textContent).toContain('Parties sauvegardées')
    expect(host.textContent).toContain('CX')
    expect(host.textContent).toContain('2 coups')

    // Cliquer « Analyser » charge la partie dans le plateau.
    await click(buttonByText('Analyser') ?? null)
    // Le toast de confirmation apparaît.
    expect(host.textContent).toContain('Partie contre CX chargée.')
    // L'historique de l'analyse affiche les coups chargés.
    const historyText = host.textContent ?? ''
    expect(historyText).toContain('e4')
    expect(historyText).toContain('e5')
  })

  it('affiche un message vide quand aucune partie n’est sauvegardée', async () => {
    await renderPage()
    expect(host.textContent).toContain('Parties sauvegardées')
    expect(host.textContent).toContain('Aucune partie sauvegardée')
  })

  it('le bouton « Revue de partie » ouvre la modale et onReview alimente les statistiques', async () => {
    await loadSavedGame(makeGame({ moves: ['e4', 'e5', 'Nf3'] }))

    const reviewBtn = buttonByText('Revue de partie')
    expect(reviewBtn).toBeTruthy()
    await click(reviewBtn ?? null, 200)

    // La modale de revue de partie est ouverte.
    expect(host.querySelector('[role="dialog"]')).toBeTruthy()
    expect(host.textContent).toContain('Revue de la partie')
    // onReview a remonté la revue : les statistiques de la partie chargée
    // s'affichent dans la colonne latérale.
    expect(host.textContent).toContain('Statistiques de la partie')
    expect(host.textContent).toContain('Coups joués')
    expect(host.textContent).toContain('Blancs — précision')
    expect(host.textContent).toContain('Noirs — précision')
  })

  it('l’export PGN annoté télécharge un PGN avec commentaires de classification', async () => {
    // Scores moteur contrôlés par position : chaque coup blanc perd 150 cp
    // (classé « erreur »), le coup noir ne perd rien (classé « bon »).
    const replay = new Chess()
    const scores = new Map<string, number>([[replay.fen(), 0]])
    let score = 0
    for (const san of ['a3', 'a6', 'b3']) {
      replay.move(san)
      score -= 150
      scores.set(replay.fen(), score)
    }
    mockScores(scores)
    await loadSavedGame(makeGame({ moves: ['a3', 'a6', 'b3'] }))

    // Interception du téléchargement (URL.createObjectURL + clic sur l'ancre).
    let captured: Blob | null = null
    const originalCreate = URL.createObjectURL
    const originalRevoke = URL.revokeObjectURL
    URL.createObjectURL = ((blob: Blob) => {
      captured = blob
      return 'blob:mock'
    }) as unknown as typeof URL.createObjectURL
    URL.revokeObjectURL = (() => {}) as unknown as typeof URL.revokeObjectURL
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    try {
      await click(buttonByText('Exporter PGN annoté') ?? null, 200)

      // Le téléchargement a bien été déclenché avec un PGN annoté.
      expect(clickSpy).toHaveBeenCalled()
      expect(captured).toBeTruthy()
      const pgn = await blobText(captured as unknown as Blob)
      expect(pgn).toContain('[Event "Chess Studio"]')
      expect(pgn).toContain('[Result "*"]')
      // Numérotation + commentaires symboliques avec perte en cp.
      expect(pgn).toContain('1. a3 {? -150 cp} a6 {✓ 0 cp} 2. b3 {? -150 cp} *')
      // Toast de confirmation.
      expect(host.textContent).toContain('PGN annoté exporté.')
    } finally {
      URL.createObjectURL = originalCreate
      URL.revokeObjectURL = originalRevoke
      clickSpy.mockRestore()
    }
  })

  it('l’openings trainer affiche les coups du livre et les joue en direct', async () => {
    await renderPage()
    expect(host.textContent).toContain('Entraînement aux ouvertures')
    expect(host.textContent).toContain('Coups théoriques du livre local')

    // Position initiale : le livre local propose e4, d4 et c4.
    const trainerButtons = Array.from(host.querySelectorAll('button')).filter(
      (b) => ['e4', 'd4', 'c4'].includes(b.textContent?.trim() ?? ''),
    )
    expect(trainerButtons).toHaveLength(3)

    // Cliquer un coup théorique le joue en direct sur le plateau :
    // il apparaît dans l'historique (premier bouton san-move de la rangée).
    const e4 = trainerButtons.find((b) => b.textContent?.trim() === 'e4')
    await click(e4 ?? null)
    const sanButtons = host.querySelectorAll('button.san-move')
    expect(sanButtons.length).toBeGreaterThanOrEqual(1)
    expect(sanButtons[0].textContent).toContain('e4')
  })
})
