import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EngineAnalysis } from '../../types'
import type { GameReview } from '../../lib/gameReview'
import { GameReviewModal } from '../game/GameReviewModal'

// Contrats de la revue de partie post-partie :
//  - l'analyse moteur est lancée à l'ouverture, avec progression ;
//  - précision et ACPL sont affichées pour les deux camps ;
//  - les moments clés et l'historique annoté sont cliquables (saut au coup) ;
//  - la légende des badges (BadgeLegend) est rendue une fois la revue disponible ;
//  - onReview remonte la revue complète une fois l'analyse terminée (0.9.3B) ;
//  - fermer la fenêtre arrête le calcul et appelle onClose.

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function fakeAnalysis(fen: string): EngineAnalysis {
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

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function renderModal(overrides: { open?: boolean; onReview?: (review: GameReview) => void } = {}) {
  const props = {
    open: true,
    moves: ['a3', 'a6', 'b4', 'b5'],
    analyze: async (fen: string) => [fakeAnalysis(fen)],
    onSelectMove: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  }
  await act(async () => {
    root.render(createElement(GameReviewModal, props))
    await sleep(60)
  })
  return props
}

describe('GameReviewModal — revue de partie', () => {
  it('affiche la précision et l’ACPL des deux camps après analyse', async () => {
    await renderModal()
    const text = host.textContent ?? ''
    expect(text).toContain('Revue de la partie')
    expect(text).toContain('Blancs')
    expect(text).toContain('Noirs')
    // Évaluations neutres partout : perte 0, précision 100 %, ACPL 0.
    expect(text).toContain('100.0 %')
    expect(text).toContain('ACPL 0 cp')
  })

  it('rend la légende des badges (BadgeLegend) une fois la revue disponible', async () => {
    await renderModal()
    const text = host.textContent ?? ''
    // Le titre de section « Légende des badges » est présent.
    expect(text).toContain('Légende des badges')
    // BadgeLegend liste les classifications avec leurs pastilles.
    const legend = host.querySelector('[aria-label="Légende des badges"]')
    expect(legend).toBeTruthy()
    // Les pastilles de badges sont présentes dans la légende.
    const badges = legend!.querySelectorAll('.badge')
    expect(badges.length).toBeGreaterThanOrEqual(10)
  })

  it('les moments clés sont cliquables et sautent au coup demandé', async () => {
    const props = await renderModal()
    const critical = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('a3') && b.textContent?.includes('blancs'),
    )
    expect(critical).toBeTruthy()
    await act(async () => {
      ;(critical as HTMLElement).click()
      await sleep(20)
    })
    expect(props.onSelectMove).toHaveBeenCalledWith(1)
  })

  it('l’historique annoté permet aussi de rejouer une position', async () => {
    const props = await renderModal()
    const sanButton = host.querySelector('button.san-move')
    expect(sanButton).toBeTruthy()
    await act(async () => {
      ;(sanButton as HTMLElement).click()
      await sleep(20)
    })
    expect(props.onSelectMove).toHaveBeenCalledWith(1)
  })

  it('fermer appelle onClose', async () => {
    const props = await renderModal()
    const close = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Fermer',
    )
    expect(close).toBeTruthy()
    await act(async () => {
      ;(close as HTMLElement).click()
      await sleep(20)
    })
    expect(props.onClose).toHaveBeenCalled()
  })

  it('onReview remonte la revue complète une fois l’analyse terminée', async () => {
    const onReview = vi.fn()
    await renderModal({ onReview })
    expect(onReview).toHaveBeenCalledTimes(1)
    const review = onReview.mock.calls[0][0] as GameReview
    expect(review.moves).toHaveLength(4)
    expect(review.complete).toBe(true)
    // Évaluations neutres : tous les coups sont classés « bon ».
    expect(review.white.counts.bon).toBe(2)
    expect(review.black.counts.bon).toBe(2)
  })

  it('n’affiche rien lorsque la fenêtre est fermée', async () => {
    await renderModal({ open: false })
    expect(host.textContent ?? '').not.toContain('Revue de la partie')
  })
})
