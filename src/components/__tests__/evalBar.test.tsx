import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { EvalBar } from '../analysis/EvalBar'
import { winPercentFromCp } from '../../lib/gameReview'

// Contrats de la barre d'évaluation :
//  - la part sombre (noirs) vaut 100 − winPercentFromCp(scoreCp) ;
//  - un mat pour les blancs → 100 % blanc (0 % sombre), un mat pour les noirs → 0 % ;
//  - l'aria-label explicite le pourcentage de victoire des blancs.

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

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

async function renderEvalBar(props: { scoreCp: number | null; mateIn: number | null }) {
  await act(async () => {
    root.render(createElement(EvalBar, props))
  })
}

/** Retrouve la div sombre (encre, en haut) et lit sa hauteur en %. */
function darkShare(): number {
  const dark = host.querySelector('div.bg-\\[\\#1b1a17\\]') as HTMLElement | null
  expect(dark).toBeTruthy()
  const height = dark!.style.height
  expect(height.endsWith('%')).toBe(true)
  return parseFloat(height)
}

describe('EvalBar — barre d’évaluation', () => {
  it('la part sombre suit 100 − winPercentFromCp(scoreCp) pour un score cp connu', async () => {
    await renderEvalBar({ scoreCp: 200, mateIn: null })
    const expectedWhite = winPercentFromCp(200)
    // React arrondit la hauteur inline à 4 décimales : tolérance 0.001.
    expect(darkShare()).toBeCloseTo(100 - expectedWhite, 3)
    // L'aria-label contient le pourcentage arrondi de victoire des blancs.
    const bar = host.querySelector('[role="img"]') as HTMLElement
    expect(bar.getAttribute('aria-label')).toContain(`${Math.round(expectedWhite)}`)
  })

  it('score cp négatif : les noirs dominent, la part sombre dépasse 50 %', async () => {
    await renderEvalBar({ scoreCp: -500, mateIn: null })
    const expectedWhite = winPercentFromCp(-500)
    expect(expectedWhite).toBeLessThan(50)
    expect(darkShare()).toBeCloseTo(100 - expectedWhite, 3)
    expect(darkShare()).toBeGreaterThan(50)
  })

  it('mat pour les blancs : part sombre à 0 %, aria-label à 100 %', async () => {
    await renderEvalBar({ scoreCp: null, mateIn: 3 })
    expect(darkShare()).toBe(0)
    const bar = host.querySelector('[role="img"]') as HTMLElement
    const label = bar.getAttribute('aria-label') ?? ''
    expect(label).toContain('100')
    expect(label).toContain('3')
  })

  it('mat pour les noirs : part sombre à 100 %, aria-label à 0 %', async () => {
    await renderEvalBar({ scoreCp: null, mateIn: -2 })
    expect(darkShare()).toBe(100)
    const bar = host.querySelector('[role="img"]') as HTMLElement
    const label = bar.getAttribute('aria-label') ?? ''
    expect(label).toContain('0')
    expect(label).toContain('2')
  })

  it('score et mat inconnus : part sombre à 50 % et aria-label « indisponible »', async () => {
    await renderEvalBar({ scoreCp: null, mateIn: null })
    expect(darkShare()).toBe(50)
    const bar = host.querySelector('[role="img"]') as HTMLElement
    expect(bar.getAttribute('aria-label')).toBe('Évaluation indisponible')
  })

  it('position neutre (0 cp) : part sombre à 50 %', async () => {
    await renderEvalBar({ scoreCp: 0, mateIn: null })
    expect(winPercentFromCp(0)).toBe(50)
    expect(darkShare()).toBe(50)
  })
})
