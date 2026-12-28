import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { CommandPalette } from '../autonomy/CommandPalette'

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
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

describe('CommandPalette', () => {
  it('ouvre la navigation rapide avec les destinations principales', async () => {
    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(CommandPalette, { open: true, onClose: vi.fn() })))
      await sleep(40)
    })
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()
    expect(host.textContent).toContain('Jouer')
    expect(host.textContent).toContain('Entraînement')
    expect(host.querySelector('input[aria-label="Rechercher une commande"]')).not.toBeNull()
  })

  it('ne rend rien quand la palette est fermée', async () => {
    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(CommandPalette, { open: false, onClose: vi.fn() })))
      await sleep(20)
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()
  })
})
