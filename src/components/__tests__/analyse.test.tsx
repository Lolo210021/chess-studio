import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ToastProvider } from '../ui/Toast'
import AnalysePage from '../../pages/Analyse'
import { DEFAULT_SETTINGS, useStore } from '../../store/useStore'

// Contrats du salon d’analyse :
//  - la page se rend avec son titre ;
//  - une FEN valide est chargée et confirmée ;
//  - une FEN invalide est rejetée avec un message d’erreur.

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
    const load = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Charger')
    await act(async () => {
      ;(load as HTMLElement).click()
      await sleep(30)
    })
    expect(host.textContent).toContain('Position chargée.')
  })

  it('rejette une FEN invalide', async () => {
    await renderPage()
    const input = host.querySelector('input[aria-label="Charger une position (FEN)"]') as HTMLInputElement
    await act(async () => {
      setNativeValue(input, 'fen-qui-ne-marche-pas')
      await sleep(10)
    })
    const load = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Charger')
    await act(async () => {
      ;(load as HTMLElement).click()
      await sleep(30)
    })
    expect(host.textContent).toContain('FEN invalide.')
  })
})
