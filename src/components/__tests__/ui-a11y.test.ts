import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { MoveHistory } from '../game/MoveHistory'
import { EvalBar } from '../analysis/EvalBar'
import { Board } from '../board/Board'
import { ToastProvider } from '../ui/Toast'
import PlayPage from '../../pages/Play'
import { useStore } from '../../store/useStore'

// Ces contrats portent sur le comportement modal, la sémantique des listes et
// l'interactivité du plateau, pas sur le rendu visuel : ils doivent rester verts
// si le style change.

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

async function render(element: Parameters<Root['render']>[0]) {
  await act(async () => {
    root.render(element)
    await sleep(30)
  })
}

async function click(el: Element | null) {
  expect(el).toBeTruthy()
  await act(async () => {
    ;(el as HTMLElement).click()
    await sleep(0)
  })
}

describe('ConfirmDialog — modale accessible', () => {
  it('nomme le dialogue par son titre et pose le focus initial sur Annuler', async () => {
    await render(createElement(ConfirmDialog, {
      open: true,
      title: 'Abandonner la partie ?',
      message: 'Défaite immédiate.',
      confirmLabel: 'Abandonner',
      onConfirm: () => {},
      onCancel: () => {},
    }))

    const dialog = host.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog!.getAttribute('aria-modal')).toBe('true')
    const labelledby = dialog!.getAttribute('aria-labelledby')
    expect(labelledby).toBeTruthy()
    const title = document.getElementById(labelledby!)
    expect(title?.textContent).toBe('Abandonner la partie ?')

    const buttons = Array.from(dialog!.querySelectorAll('button'))
    expect(buttons.map((b) => b.textContent)).toEqual(['Annuler', 'Abandonner'])
    expect(document.activeElement).toBe(buttons[0])
  })

  it('ferme sur Échap et restitue le focus à l’élément déclencheur', async () => {
    const opener = document.createElement('button')
    opener.textContent = 'Abandonner la partie'
    document.body.appendChild(opener)
    opener.focus()
    expect(document.activeElement).toBe(opener)

    const onCancel = vi.fn()
    await render(createElement(ConfirmDialog, {
      open: true,
      title: 'Abandonner la partie ?',
      message: 'Défaite immédiate.',
      onConfirm: () => {},
      onCancel,
    }))

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await sleep(0)
    })
    expect(onCancel).toHaveBeenCalledTimes(1)

    await render(createElement(ConfirmDialog, {
      open: false,
      title: 'Abandonner la partie ?',
      message: 'Défaite immédiate.',
      onConfirm: () => {},
      onCancel,
    }))
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })

  it('piège le focus : Tab depuis le dernier bouton revient au premier', async () => {
    await render(createElement(ConfirmDialog, {
      open: true,
      title: 'Nouvelle partie ?',
      message: 'La partie sera remplacée.',
      onConfirm: () => {},
      onCancel: () => {},
    }))
    const buttons = Array.from(host.querySelectorAll('button'))
    const last = buttons[buttons.length - 1]
    last.focus()
    expect(document.activeElement).toBe(last)

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
      await sleep(0)
    })
    expect(document.activeElement).toBe(buttons[0])
  })
})

describe('MoveHistory — sémantique de liste', () => {
  it('met role=listitem sur les rangées, pas sur les boutons', async () => {
    await render(createElement(MoveHistory, {
      moves: ['e4', 'e5', 'Nf3', 'Nc6'],
      currentPly: 3,
      onSelect: () => {},
    }))

    const list = host.querySelector('[role="list"]')
    expect(list).not.toBeNull()
    expect(list!.querySelectorAll('[role="listitem"]')).toHaveLength(2)

    const moves = Array.from(host.querySelectorAll('button.san-move'))
    expect(moves).toHaveLength(4)
    for (const move of moves) expect(move.getAttribute('role')).toBeNull()
    // Le coup affiché porte aria-current, les autres non.
    expect(moves.filter((m) => m.getAttribute('aria-current') === 'true')).toHaveLength(1)
    expect(moves[2].getAttribute('aria-current')).toBe('true')
  })
})

describe('Board — plateau gelé', () => {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

  it('conserve la grille role=grid / role=row et n’émet aucun coup sans camp interactif', async () => {
    const onMove = vi.fn()
    await render(createElement(Board, {
      fen: START,
      orientation: 'white',
      interactiveSides: [],
      onMove,
    }))

    const grid = host.querySelector('[role="grid"]')
    expect(grid).not.toBeNull()
    expect(host.querySelectorAll('[role="row"]')).toHaveLength(8)
    expect(host.querySelectorAll('[role="gridcell"]')).toHaveLength(64)

    await click(host.querySelector('[aria-label^="e2"]'))
    await click(host.querySelector('[aria-label^="e4"]'))
    expect(onMove).not.toHaveBeenCalled()
  })

  it('joue le coup quand le camp au trait est interactif', async () => {
    const onMove = vi.fn()
    await render(createElement(Board, {
      fen: START,
      orientation: 'white',
      interactiveSides: ['w'],
      onMove,
    }))

    await click(host.querySelector('[aria-label^="e2"]'))
    await click(host.querySelector('[aria-label^="e4"]'))
    expect(onMove).toHaveBeenCalledWith('e2e4')
  })
})

describe('EvalBar — libellé hors de la jointure', () => {
  it('ancre le score à une extrémité, jamais au milieu de la barre', async () => {
    await render(createElement(EvalBar, { scoreCp: 0, mateIn: null }))
    const label = host.querySelector('span') as HTMLElement
    expect(label.textContent).toBe('0.0')
    // Équilibre : le libellé va dans la zone ivoire (bas), pas sur la frontière.
    expect(label.className).not.toContain('top-1/2')
    expect(label.style.bottom).toBe('4px')
    expect(label.style.top).toBe('')
    expect(label.style.color).toBe('rgb(27, 26, 23)')
  })

  it('suit le camp majoritaire', async () => {
    await render(createElement(EvalBar, { scoreCp: -80, mateIn: null }))
    const label = host.querySelector('span') as HTMLElement
    expect(label.style.top).toBe('4px')
    expect(label.style.bottom).toBe('')
    expect(label.style.color).toBe('rgb(233, 228, 216)')
  })
})

describe('Play — annulation immédiate du coup', () => {
  const byText = (label: string) =>
    Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined
  const undoBtn = () => host.querySelector('button[aria-label="Annuler le dernier coup"]') as HTMLButtonElement | null
  const moveRows = () => host.querySelectorAll('[role="listitem"]')
  const key = (target: EventTarget, init: KeyboardEventInit) => {
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
  }

  async function openDuoGame() {
    // Le middleware persist a capturé le storage au chargement du module.
    useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
    useStore.setState({ currentGame: null })
    await render(
      createElement(
        MemoryRouter,
        { initialEntries: ['/play'] },
        createElement(ToastProvider, null, createElement(PlayPage)),
      ),
    )
    await click(byText('Duo') ?? null)
    await click(byText('Commencer la partie') ?? null)
  }

  async function playE4() {
    await click(host.querySelector('[aria-label^="e2"]'))
    await click(host.querySelector('[aria-label^="e4"]'))
  }

  it('affiche un bouton libellé « Annuler » désactivé sans coup, puis annule vers le direct', async () => {
    await openDuoGame()
    const btn = undoBtn()
    expect(btn).not.toBeNull()
    expect(btn!.textContent).toContain('Annuler')
    expect(btn!.disabled).toBe(true)

    await playE4()
    expect(moveRows()).toHaveLength(1)
    expect(undoBtn()!.disabled).toBe(false)

    // Consulter l'historique puis annuler : on revient au direct et le coup part.
    await click(host.querySelector('button[aria-label="Premier coup"]'))
    expect(host.textContent).toContain('Historique — coup 0 / 1')
    await click(undoBtn())
    expect(moveRows()).toHaveLength(0)
    expect(host.textContent).not.toContain('Historique — coup')
    expect(undoBtn()!.disabled).toBe(true)
  })

  it('annule aussi au clavier (Ctrl+Z et U) sans toucher aux champs de saisie', async () => {
    await openDuoGame()

    await playE4()
    await act(async () => {
      key(window, { key: 'z', ctrlKey: true })
      await sleep(0)
    })
    expect(moveRows()).toHaveLength(0)

    await playE4()
    await act(async () => {
      key(window, { key: 'u' })
      await sleep(0)
    })
    expect(moveRows()).toHaveLength(0)

    // Ctrl/Cmd+Z sur un champ de saisie reste au champ : le coup n'est pas annulé.
    await playE4()
    const field = host.querySelector('input, textarea')!
    await act(async () => {
      key(field, { key: 'z', ctrlKey: true })
      await sleep(0)
    })
    expect(moveRows()).toHaveLength(1)
  })

  it('garde le bouton « Annuler le coup » dans l’onglet Options', async () => {
    await openDuoGame()
    await click(host.querySelector('button[role="tab"][aria-selected="false"]'))
    expect(byText('Annuler le coup')).toBeTruthy()
  })

  it('garde les noms et les camps alignés sur l’orientation du plateau', async () => {
    await openDuoGame()
    const bars = () => host.querySelectorAll('.player-bar')
    expect(bars()[0].textContent).toContain('Joueur 2')
    expect(bars()[0].textContent).toContain('noirs')
    expect(bars()[1].textContent).toContain('Joueur 1')
    expect(bars()[1].textContent).toContain('blancs')

    await click(host.querySelector('button[data-tip="Retourner (F)"]'))
    expect(bars()[0].textContent).toContain('Joueur 1')
    expect(bars()[0].textContent).toContain('blancs')
    expect(bars()[1].textContent).toContain('Joueur 2')
    expect(bars()[1].textContent).toContain('noirs')
  })

  it('laisse une sortie tactile visible du mode Zen', async () => {
    await openDuoGame()
    const zen = host.querySelector('button[aria-label="Mode zen"]') as HTMLButtonElement
    expect(zen).toBeTruthy()
    expect(zen.classList.contains('hidden')).toBe(false)
    await click(zen)
    expect(document.body.classList.contains('zen-mode')).toBe(true)

    const quit = host.querySelector('button[aria-label="Quitter zen"]') as HTMLButtonElement
    expect(quit).toBeTruthy()
    expect(quit.classList.contains('hidden')).toBe(false)
    await click(quit)
    expect(document.body.classList.contains('zen-mode')).toBe(false)
  })
})
