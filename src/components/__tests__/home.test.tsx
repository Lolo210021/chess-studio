import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import HomePage from '../../pages/Home'
import { DEFAULT_SETTINGS, useStore } from '../../store/useStore'

// Contrat de l'accueil : la bannière promotionnelle « La plus grosse mise à
// jour de Chess Studio depuis sa sortie » a été retirée ; l'accueil reste
// l'atelier produit (héros, carte Coach, nouveautés).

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

describe('Home — bannière de sortie retirée', () => {
  it('n’affiche plus la bannière « La plus grosse mise à jour » mais garde le héros et le Coach', async () => {
    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(HomePage)))
      await sleep(30)
    })

    const text = host.textContent ?? ''
    expect(text).not.toMatch(/la plus grosse mise à jour/i)
    expect(text).not.toMatch(/depuis sa sortie/i)
    expect(text).not.toContain('La plus grosse mise à jour de Chess Studio')
    // Aucune bannière promotionnelle d’IA avancée/WebLLM n’est réintroduite
    // dans l’accueil : ces fonctions restent dans Paramètres → Expérimentale.
    expect(text).not.toMatch(/IA avancée/i)
    expect(text).not.toMatch(/WebLLM/i)
    expect(text).not.toMatch(/Résumé de partie local/i)
    expect(text).not.toMatch(/Expliquer le dernier coup/i)

    // L'accueil produit reste intact.
    expect(text).toContain('L’atelier d’échecs')
    expect(text).toContain('Jouer une partie')
    expect(text).toContain('CX')
    expect(text).toContain('Nouveautés')
    // La pancarte « Le Coach » a été remplacée par la carte du bot humain CX.
    expect(host.querySelector('section[aria-label="Le Coach"]')).toBeNull()
    expect(host.querySelector('section[aria-label="CX"]')).not.toBeNull()
    expect(text).toContain('bot humain')
    expect(host.querySelector('section[aria-label="Nouveautés"]')).not.toBeNull()
    // Le puzzle du jour reste expérimental : absent tant que le réglage est faux.
    expect(host.querySelector('section[aria-label="Puzzle du jour"]')).toBeNull()
  })

  it('affiche le puzzle du jour sur l’accueil seulement quand dailyPuzzle est activé', async () => {
    useStore.setState({ settings: { ...DEFAULT_SETTINGS, dailyPuzzle: true } })
    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(HomePage)))
      await sleep(50)
    })

    const section = host.querySelector('section[aria-label="Puzzle du jour"]')
    expect(section).not.toBeNull()
    expect(section!.textContent).toContain('Expérimental · Puzzle du jour')
  })
})
