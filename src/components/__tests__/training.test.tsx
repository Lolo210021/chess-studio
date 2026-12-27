import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import TrainingPage from '../../pages/Training'
import { ToastProvider } from '../ui/Toast'
import { useStore } from '../../store/useStore'
import { BUILTIN_PUZZLES } from '../../data/puzzles'
import { GENERATED_PUZZLES } from '../../data/generatedPuzzles'
import { EXTRA_PUZZLES } from '../../data/puzzleBank'
import { buildTrainingPlan } from '../../lib/training'
import type { Puzzle } from '../../types'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
let host: HTMLDivElement
let root: Root

beforeEach(() => {
  useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
  const stats = useStore.getState().stats
  useStore.setState({
    games: [],
    customPuzzles: [],
    trainingSessions: [],
    stats: {
      ...stats,
      puzzles: { attempted: 0, solved: 0, currentStreak: 0, bestStreak: 0, solvedIds: [], solvedByDifficulty: {} },
    },
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function click(element: Element | null) {
  expect(element).toBeTruthy()
  await act(async () => {
    ;(element as HTMLElement).click()
    await sleep(30)
  })
}

const byText = (label: string) => Array.from(host.querySelectorAll('button')).find((button) => button.textContent?.trim() === label)

async function playMove(puzzle: Puzzle, uci: string) {
  await click(host.querySelector(`[aria-label^="${uci.slice(0, 2)}"]`))
  await click(host.querySelector(`[aria-label^="${uci.slice(2, 4)}"]`))
  if (uci.length === 5) {
    const labels = { q: 'Dame', r: 'Tour', b: 'Fou', n: 'Cavalier' } as const
    await click(host.querySelector(`button[aria-label="Promouvoir en ${labels[uci[4] as keyof typeof labels]}"]`))
  }
  expect(puzzle.solution).toContain(uci)
}

async function renderPage() {
  await act(async () => {
    root.render(createElement(MemoryRouter, null, createElement(ToastProvider, null, createElement(TrainingPage))))
    await sleep(30)
  })
}

describe('TrainingPage — session adaptative', () => {
  it('ouvre une session jouable sur le plateau puis revient au plan', async () => {
    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(ToastProvider, null, createElement(TrainingPage))))
      await sleep(30)
    })
    expect(host.textContent).toContain('Entraînement adaptatif')
    expect(host.textContent).toContain('Votre plan du jour')

    await click(byText('Commencer la session') ?? null)
    expect(host.querySelector('[role="grid"]')).not.toBeNull()
    expect(host.textContent).toContain('Exercice 1 sur 3')

    await click(byText('Quitter la session') ?? null)
    expect(host.querySelector('[role="grid"]')).toBeNull()
    expect(host.textContent).toContain('Votre plan du jour')
  })

  it('termine une session complète et enregistre son score', async () => {
    await renderPage()
    const items = buildTrainingPlan({
      puzzles: [...BUILTIN_PUZZLES, ...GENERATED_PUZZLES, ...EXTRA_PUZZLES],
      stats: useStore.getState().stats,
      games: [],
      count: 3,
    })
    await click(byText('Commencer la session') ?? null)

    for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
      const puzzle = items[itemIndex].puzzle
      for (let step = 0; step < puzzle.solution.length; step += 2) {
        await playMove(puzzle, puzzle.solution[step])
      }
      if (itemIndex < items.length - 1) await click(byText('Exercice suivant') ?? null)
    }

    expect(host.textContent).toContain('Session terminée')
    expect(useStore.getState().trainingSessions).toHaveLength(1)
    expect(useStore.getState().trainingSessions[0].total).toBe(3)
  })
})
