import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SwissPanel } from '../game/SwissPanel'

// Contrats du panneau Tournoi Swiss :
//  - on ajoute des participants nommés ;
//  - la génération produit des appariements avec saisie de résultat ;
//  - le tour n'est enregistrable que si tous les résultats sont renseignés ;
//  - le classement se met à jour avec les points ;
//  - à nombre impair, une exemption est annoncée.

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

async function renderPanel() {
  await act(async () => {
    root.render(createElement(SwissPanel))
    await sleep(30)
  })
}

function setNativeValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

async function addPlayer(name: string) {
  const input = host.querySelector('input[aria-label="Nom du participant"]') as HTMLInputElement
  await act(async () => {
    setNativeValue(input, name)
    await sleep(10)
  })
  const add = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('Ajouter'))
  await act(async () => {
    ;(add as HTMLElement).click()
    await sleep(10)
  })
}

function button(label: string): HTMLButtonElement | undefined {
  return Array.from(host.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === label || b.textContent?.includes(label),
  ) as HTMLButtonElement | undefined
}

describe('SwissPanel — tournoi Swiss local', () => {
  it('ajoute des participants puis génère et enregistre un tour', async () => {
    await renderPanel()
    for (const name of ['Alice', 'Bob', 'Carole', 'David']) await addPlayer(name)
    expect(host.textContent).toContain('4 participants')

    await act(async () => {
      button('Générer les appariements')!.click()
      await sleep(20)
    })
    const selects = Array.from(host.querySelectorAll('select'))
    expect(selects).toHaveLength(2)

    // Le bouton d'enregistrement est bloqué tant qu'un résultat manque.
    expect(button('Enregistrer le tour 1')!.disabled).toBe(true)

    await act(async () => {
      setNativeValue(selects[0], '1-0')
      await sleep(10)
    })
    await act(async () => {
      setNativeValue(selects[1], '1/2-1/2')
      await sleep(10)
    })
    expect(button('Enregistrer le tour 1')!.disabled).toBe(false)

    await act(async () => {
      button('Enregistrer le tour 1')!.click()
      await sleep(20)
    })
    // Classement : un vainqueur à 1 point, deux joueurs à ½ point.
    const text = host.textContent ?? ''
    expect(text).toContain('Classement')
    expect(text).toContain('Buchholz')
    const winnerRow = Array.from(host.querySelectorAll('tbody tr')).find((r) => r.textContent?.includes('Alice'))
    expect(winnerRow?.textContent).toContain('1')
  })

  it('announce une exemption à nombre impair de participants', async () => {
    await renderPanel()
    for (const name of ['Alice', 'Bob', 'Carole']) await addPlayer(name)
    await act(async () => {
      button('Générer les appariements')!.click()
      await sleep(20)
    })
    expect(host.textContent).toContain('Exemption')
    expect(host.querySelectorAll('select')).toHaveLength(1)
  })

  it('ne génère pas avec moins de deux participants', async () => {
    await renderPanel()
    await addPlayer('Alice')
    expect(button('Générer les appariements')!.disabled).toBe(true)
  })
})
