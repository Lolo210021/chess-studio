import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import HomePage from '../../pages/Home'
import { DEFAULT_SETTINGS, useStore } from '../../store/useStore'

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
  useStore.setState({ settings: { ...DEFAULT_SETTINGS } })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('Home — dashboard AUTONOMY//OS', () => {
  it('affiche le nouveau cockpit, les actions et la signature autonome', async () => {
    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(HomePage)))
      await sleep(40)
    })

    const text = host.textContent ?? ''
    expect(text).toContain('AUTONOMY//OS')
    expect(text).toContain('JOUE.')
    expect(text).toContain('TRANSFORME.')
    expect(text).toContain('Jouer une partie')
    expect(text).toContain('Entraînement adaptatif')
    expect(text).toContain('Laboratoire d’analyse')
    expect(text).toContain('Mistral Vibe')
    expect(text).toContain('EXPERIMENTAL LAB')
    expect(text).not.toContain('L’atelier d’échecs')
    expect(host.querySelector('section[aria-label="Puzzle du jour"]')).toBeNull()
  })

  it('conserve le puzzle du jour quand le réglage experimental est activé', async () => {
    useStore.setState({ settings: { ...DEFAULT_SETTINGS, dailyPuzzle: true } })
    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(HomePage)))
      await sleep(60)
    })

    const section = host.querySelector('section[aria-label="Puzzle du jour"]')
    expect(section).not.toBeNull()
    expect(section!.textContent).toContain('Expérimental · Puzzle du jour')
  })
})
