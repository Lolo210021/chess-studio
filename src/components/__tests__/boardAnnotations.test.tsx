import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Board } from '../board/Board'
import { useStore } from '../../store/useStore'

// Contrats des annotations du plateau :
//  - outil flèche : deux clics produisent une flèche (de → vers), sans jouer de coup ;
//  - outil cercle : un clic produit/annule un cercle sur la case ;
//  - les flèches et cercles fournis en props sont dessinés en SVG ;
//  - hors mode annotation, le comportement de jeu est inchangé.

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function renderBoard(props: Record<string, unknown> = {}) {
  await act(async () => {
    root.render(createElement(Board, {
      fen: START_FEN,
      orientation: 'white',
      ...props,
    }))
    await sleep(30)
  })
}

async function clickSquare(square: string) {
  const cell = Array.from(host.querySelectorAll('[role="gridcell"]')).find((c) => {
    const label = c.getAttribute('aria-label') ?? ''
    return label === square || label.startsWith(square + ' ')
  })
  expect(cell, `case ${square}`).toBeTruthy()
  await act(async () => {
    ;(cell as HTMLElement).click()
    await sleep(20)
  })
}

describe('Board — annotations (flèches et cercles)', () => {
  it('l’outil flèche produit une flèche de → vers sans jouer de coup', async () => {
    const onAnnotateArrow = vi.fn()
    const onMove = vi.fn()
    await renderBoard({ annotateTool: 'fleche', onAnnotateArrow, onMove })
    await clickSquare('e2')
    await clickSquare('e4')
    expect(onAnnotateArrow).toHaveBeenCalledWith('e2', 'e4')
    expect(onMove).not.toHaveBeenCalled()
  })

  it('l’outil cercle produit un cercle sur la case cliquée', async () => {
    const onAnnotateMark = vi.fn()
    const onMove = vi.fn()
    await renderBoard({ annotateTool: 'cercle', onAnnotateMark, onMove })
    await clickSquare('d4')
    expect(onAnnotateMark).toHaveBeenCalledWith('d4')
    expect(onMove).not.toHaveBeenCalled()
  })

  it('dessine les flèches et cercles fournis en props', async () => {
    await renderBoard({
      arrows: [{ from: 'e2', to: 'e4', color: '#e05252' }],
      marks: [{ square: 'd4', color: '#e6bd3c' }],
    })
    expect(host.querySelector('svg line')).toBeTruthy()
    expect(host.querySelector('svg circle')).toBeTruthy()
  })

  it('ne dessine rien sans annotations', async () => {
    await renderBoard()
    expect(host.querySelector('svg line')).toBeNull()
  })

  it('hors annotation, cliquer deux cases joue toujours le coup', async () => {
    const onMove = vi.fn()
    const onAnnotateArrow = vi.fn()
    await renderBoard({ onMove, onAnnotateArrow })
    await clickSquare('e2')
    await clickSquare('e4')
    expect(onMove).toHaveBeenCalledWith('e2e4')
    expect(onAnnotateArrow).not.toHaveBeenCalled()
  })
})

describe('Board — indicateurs de coups légaux (showLegalMoves)', () => {
  // Les points de coups légaux et les anneaux de capture sont des div
  // `.rounded-full` dans les cases ; la surbrillance de sélection, elle, est
  // un simple overlay `absolute inset-0` sans arrondi.
  const legalIndicators = () => host.querySelectorAll('[role="gridcell"] .rounded-full')

  it('affiche les points de coups légaux par défaut après sélection', async () => {
    await renderBoard()
    await clickSquare('e2')
    // Pion e2 : e3 et e4 sont des coups non capturants → deux points.
    expect(legalIndicators()).toHaveLength(2)
  })

  it('masque les points et anneaux quand showLegalMoves est false (en ligne)', async () => {
    const onMove = vi.fn()
    await renderBoard({ showLegalMoves: false, onMove })
    await clickSquare('e2')
    expect(legalIndicators()).toHaveLength(0)
    // Le coup reste jouable : la prop ne bloque que l’affichage.
    await clickSquare('e4')
    expect(onMove).toHaveBeenCalledWith('e2e4')
  })
})
