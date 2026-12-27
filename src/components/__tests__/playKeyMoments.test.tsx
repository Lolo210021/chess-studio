import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { Chess } from 'chess.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../ui/Toast'
import { DEFAULT_SETTINGS, useStore } from '../../store/useStore'
import type { EngineAnalysis } from '../../types'

// Contrats 0.9.3B — alertes de moments clés en direct dans Play :
//  - avec le réglage `keyMomentsAlerts` activé, un coup classé moment clé
//    (ici une gaffe : chute brutale des chances de victoire) déclenche un
//    toast « Moment clé : <san> — <type> » ;
//  - avec le réglage désactivé (défaut), aucun toast de moment clé.
// `analyzeFast` est piloté par le test pour produire des évaluations
// déterministes ; la partie est jouée en mode Duo (deux camps humains,
// aucun bot ni modèle local impliqué).

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const engineMocks = vi.hoisted(() => ({
  analyzeFast: vi.fn<(fen: string, timeMs?: number) => Promise<EngineAnalysis[]>>(),
}))

vi.mock('../../engine', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../engine')>()
  return { ...actual, analyzeFast: engineMocks.analyzeFast }
})

import PlayPage from '../../pages/Play'

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/** FEN après 1. a3 (coup hors livre, donc pas court-circuité « théorie »). */
const AFTER_A3_FEN = (() => {
  const g = new Chess(START_FEN)
  g.move('a3')
  return g.fen()
})()

function analysis(fen: string, scoreCp: number): EngineAnalysis {
  return { fen, scoreCp, mateIn: null, depth: 1, bestMoveUci: null, pvSan: [], engineName: 'test' }
}

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
  useStore.setState({ settings: { ...DEFAULT_SETTINGS }, games: [], currentGame: null })
  engineMocks.analyzeFast.mockReset()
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

async function click(el: Element | null, waitMs = 30) {
  expect(el).toBeTruthy()
  await act(async () => {
    ;(el as HTMLElement).click()
    await sleep(waitMs)
  })
}

function byText(label: string): HTMLButtonElement | undefined {
  return Array.from(host.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === label,
  ) as HTMLButtonElement | undefined
}

/** Démarre une partie Duo et joue 1. a3 au plateau (clic case de départ puis d'arrivée). */
async function startDuoAndPlayA3() {
  await renderPlay()
  await click(byText('Duo') ?? null)
  await click(byText('Commencer la partie') ?? null)
  // Cases du plateau : « a2 blanc p » (pièce) puis « a3 » (case vide).
  const from = host.querySelector('[aria-label^="a2 "]')
  const to = host.querySelector('[aria-label="a3"]')
  await click(from)
  await click(to, 150)
}

describe('Play — alertes de moments clés en direct (0.9.3B)', () => {
  it('avec keyMomentsAlerts activé, une gaffe déclenche le toast « Moment clé »', async () => {
    useStore.setState({ settings: { ...DEFAULT_SETTINGS, keyMomentsAlerts: true } })
    // Le moteur évalue +400 cp avant 1. a3 et -400 cp après : la position
    // devient perdante pour les blancs → classification « gaffe ».
    engineMocks.analyzeFast.mockImplementation(async (fen: string) => [
      analysis(fen, fen === AFTER_A3_FEN ? -400 : 400),
    ])

    await startDuoAndPlayA3()

    // Le coup a bien été joué.
    expect(host.textContent).toContain('a3')
    // Le toast d'alerte de moment clé apparaît avec le SAN et le type.
    expect(host.textContent).toContain('Moment clé : a3 — gaffe')
  })

  it('avec keyMomentsAlerts désactivé (défaut), aucune alerte de moment clé', async () => {
    // Mêmes évaluations catastrophiques, mais le réglage est désactivé.
    engineMocks.analyzeFast.mockImplementation(async (fen: string) => [
      analysis(fen, fen === AFTER_A3_FEN ? -400 : 400),
    ])

    await startDuoAndPlayA3()

    expect(host.textContent).toContain('a3')
    expect(host.textContent).not.toContain('Moment clé')
  })
})
