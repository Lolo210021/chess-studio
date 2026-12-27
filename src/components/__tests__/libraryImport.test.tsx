import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ToastProvider } from '../ui/Toast'
import LibraryPage from '../../pages/Library'
import { DEFAULT_SETTINGS, useStore } from '../../store/useStore'
import { importedGameRecord, parsePgnGame } from '../../lib/pgnImport'
import { I18nProvider } from '../../lib/i18n'
import type { GameRecord } from '../../types'

// Contrats de la correspondance par échange de PGN :
//  - les parties importées ou de correspondance sont étiquetées « Correspondance » ;
//  - une partie non terminée propose « Rejouer », qui charge la partie dans le store
//    pour la rouvrir dans Play (le PGN est rechargé par le flux de restauration) ;
//  - une partie terminée n'offre pas « Rejouer » (elle se relance en double) ;
//  - une partie duo locale n'est pas étiquetée « Correspondance ».

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const PGN_EN_COURS = `[Event "Corr"]
[Result "*"]

1. e4 e5 *`

const PGN_TERMINE = `[Event "Finie"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 1-0`

function record(pgn: string, id: string): GameRecord {
  return importedGameRecord(parsePgnGame(pgn), id, 1000)
}

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
  useStore.setState({
    settings: { ...DEFAULT_SETTINGS },
    games: [],
    currentGame: null,
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function renderLibrary(games: GameRecord[]) {
  useStore.setState({ games })
  await act(async () => {
    root.render(createElement(MemoryRouter, null,
      createElement(ToastProvider, null, createElement(LibraryPage))))
    await sleep(40)
  })
}

function button(label: string): HTMLButtonElement | undefined {
  return Array.from(host.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === label,
  ) as HTMLButtonElement | undefined
}

describe('Library — correspondance par échange de PGN', () => {
  it('étiquette les parties importées « Correspondance » et propose Rejouer si non terminée', async () => {
    await renderLibrary([record(PGN_EN_COURS, 'g1')])
    expect(host.textContent).toContain('Correspondance')
    const replay = button('Rejouer')
    expect(replay).toBeTruthy()
    await act(async () => {
      replay!.click()
      await sleep(20)
    })
    expect(useStore.getState().currentGame?.id).toBe('g1')
  })

  it('ne propose pas Rejouer pour une partie terminée', async () => {
    await renderLibrary([record(PGN_TERMINE, 'g2')])
    expect(host.textContent).toContain('Correspondance')
    expect(button('Rejouer')).toBeUndefined()
    expect(button('Analyser')).toBeTruthy()
  })

  it('ne étiquette pas une partie duo locale comme correspondance', async () => {
    const duo = { ...record(PGN_EN_COURS, 'g3'), botId: 'duo', botName: 'Joueur 2' }
    await renderLibrary([duo])
    expect(host.textContent).not.toContain('Correspondance')
  })

  it('affiche l’anglais lorsque le provider est en langue anglaise', async () => {
    useStore.setState({ games: [record(PGN_EN_COURS, 'g1')] })
    await act(async () => {
      root.render(createElement(I18nProvider, { lang: 'en' },
        createElement(MemoryRouter, null,
          createElement(ToastProvider, null, createElement(LibraryPage)))))
      await sleep(40)
    })
    const text = host.textContent ?? ''
    expect(text).toContain('Library')
    expect(text).toContain('Correspondence')
    expect(button('Replay')).toBeTruthy()
    expect(text).not.toContain('Bibliothèque')
  })
})
