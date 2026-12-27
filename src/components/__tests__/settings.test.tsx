import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../ui/Toast'
import { DEFAULT_SETTINGS, useStore } from '../../store/useStore'

// Contrats des réglages 0.8.1 dans la page Paramètres :
//  - trois sonorités (`soundTheme`) et les nouveaux interrupteurs ;
//  - la restauration des paramètres par défaut conserve les données locales.
// Contrats 0.9.3B :
//  - l'interrupteur expérimental « Alertes de moments clés en direct »
//    (keyMomentsAlerts, désactivé par défaut) est persisté et compté dans le
//    nombre de réglages expérimentaux actifs.

vi.mock('../../hooks/useEngineStatus', () => ({
  useEngineStatus: () => ({
    stockfishAvailable: false,
    checking: false,
    displayName: 'Moteur simple intégré',
  }),
}))

import SettingsPage from '../../pages/Settings'

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
  useStore.setState({
    settings: { ...DEFAULT_SETTINGS },
    games: [],
    customPuzzles: [],
    currentGame: null,
  })
  useStore.getState().resetStats()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function render() {
  await act(async () => {
    root.render(createElement(ToastProvider, null, createElement(SettingsPage)))
    await sleep(30)
  })
}

async function click(el: Element | null) {
  expect(el).toBeTruthy()
  await act(async () => {
    ;(el as HTMLElement).click()
    await sleep(20)
  })
}

function byText(label: string) {
  return Array.from(host.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === label,
  ) as HTMLButtonElement | undefined
}

function switchByLabel(label: string): HTMLElement {
  const el = Array.from(host.querySelectorAll('[role="switch"]')).find(
    (s) => s.getAttribute('aria-label') === label,
  ) as HTMLElement | undefined
  expect(el, `interrupteur « ${label} »`).not.toBeUndefined()
  return el!
}

describe('Paramètres — réglages 0.8.1', () => {
  it('expose les nouveaux réglages avec leurs valeurs par défaut et les persiste', async () => {
    await render()

    expect(switchByLabel('Afficher la barre d’évaluation').getAttribute('aria-checked')).toBe('true')
    expect(switchByLabel('Demander confirmation avant d’abandonner').getAttribute('aria-checked')).toBe('true')
    expect(switchByLabel('Tic-tac de l’horloge dans les dix dernières secondes').getAttribute('aria-checked')).toBe('false')
    expect(switchByLabel('Sons').getAttribute('aria-checked')).toBe('false')
    expect(switchByLabel('Mode focus pendant les parties').getAttribute('aria-checked')).toBe('false')
    expect(switchByLabel('Puzzle du jour sur l’accueil').getAttribute('aria-checked')).toBe('false')

    // Trois sonorités proposées, « Bois » active par défaut.
    const themes = Array.from(host.querySelectorAll('[role="group"][aria-label="Sonorité"] button')) as HTMLButtonElement[]
    expect(themes.map((b) => b.textContent?.trim())).toEqual(['Bois', 'Cristal', 'Minimal'])
    expect(themes[0].getAttribute('aria-pressed')).toBe('true')
    expect(host.textContent).toContain('Impact mat et chaleureux')

    await click(themes[1])
    expect(useStore.getState().settings.soundTheme).toBe('cristal')
    expect(
      host.querySelector('[role="group"][aria-label="Sonorité"] button[aria-pressed="true"]')?.textContent?.trim(),
    ).toBe('Cristal')
    expect(host.textContent).toContain('Hauteurs claires')

    await click(themes[2])
    expect(useStore.getState().settings.soundTheme).toBe('minimal')
    expect(host.textContent).toContain('Clics secs')

    await click(switchByLabel('Sons'))
    await click(switchByLabel('Tic-tac de l’horloge dans les dix dernières secondes'))
    await click(switchByLabel('Afficher la barre d’évaluation'))
    await click(switchByLabel('Demander confirmation avant d’abandonner'))
    await click(switchByLabel('Mode focus pendant les parties'))
    await click(switchByLabel('Puzzle du jour sur l’accueil'))

    const settings = useStore.getState().settings
    expect(settings.sounds).toBe(true)
    expect(settings.clockSound).toBe(true)
    expect(settings.showEvalBar).toBe(false)
    expect(settings.confirmResign).toBe(false)
    expect(settings.focusMode).toBe(true)
    expect(settings.dailyPuzzle).toBe(true)
  })

  it('présente les onze skins d’échiquier, dont Émeraude, Palissandre et Givre', async () => {
    await render()
    expect(host.textContent).toContain('Classic')
    expect(host.textContent).toContain('Émeraude')
    expect(host.textContent).toContain('Palissandre')
    expect(host.textContent).toContain('Givre')
    // Chaque skin est un bouton de sélection (aria-pressed) avec sa pièce signature.
    for (const name of ['Classic', 'Wood', 'Minimal', 'Luxe', 'Midnight', 'Modern', 'Paper', 'Aurora', 'Émeraude', 'Palissandre', 'Givre']) {
      const button = Array.from(host.querySelectorAll('button[aria-pressed]')).find(
        (b) => b.textContent?.includes(name) && b.textContent.includes('Pièce signature'),
      )
      expect(button, name).toBeTruthy()
    }
  })

  it('0.9.3B : l’interrupteur « Alertes de moments clés en direct » est persisté et compté parmi les réglages actifs', async () => {
    await render()

    const chipText = () => {
      const chip = Array.from(host.querySelectorAll('span.chip')).find(
        (c) => /^\d+ active/.test(c.textContent?.trim() ?? ''),
      )
      expect(chip, 'puce du compteur de réglages actifs').toBeTruthy()
      return chip!.textContent!.trim()
    }

    // Désactivé par défaut, et le compteur expérimental vaut 0.
    expect(switchByLabel('Alertes de moments clés en direct').getAttribute('aria-checked')).toBe('false')
    expect(useStore.getState().settings.keyMomentsAlerts).toBe(false)
    expect(chipText()).toBe('0 active')

    await click(switchByLabel('Alertes de moments clés en direct'))

    expect(useStore.getState().settings.keyMomentsAlerts).toBe(true)
    expect(switchByLabel('Alertes de moments clés en direct').getAttribute('aria-checked')).toBe('true')
    expect(chipText()).toBe('1 active')

    // Le descritif du réglage est affiché.
    expect(host.textContent).toContain('Affiche un toast dès qu’un coup joué pendant la partie est un moment clé')
  })

  it('restaurer les paramètres par défaut remet tous les réglages sans toucher aux données locales', async () => {
    useStore.setState({
      settings: {
        ...DEFAULT_SETTINGS,
        theme: 'sombre',
        sounds: true,
        soundTheme: 'cristal',
        clockSound: true,
        showEvalBar: false,
        confirmResign: false,
        boardSkin: 'givre',
        accentColor: 'rubis',
        focusMode: true,
        dailyPuzzle: true,
        advancedAIEnabled: true,
      },
      games: [{
        id: 'g-keep', startedAt: 1, finishedAt: 2, playerColor: 'white', botId: 'ada', botName: 'Ada',
        timeControl: { id: 'none', label: 'Sans horloge', baseSeconds: null, incrementSeconds: 0 },
        pgn: '', finalFen: '', result: 'white', endReason: 'abandon', moves: [], playerMoves: 0,
      }],
      customPuzzles: [{
        id: 'p-keep', title: 'Puzzle conservé', fen: '8/8/8/8/8/8/8/K6k w - - 0 1', turn: 'w',
        solution: ['a1a2'], theme: 'test', difficulty: 'facile', description: '',
      }],
      stats: {
        gamesPlayed: 3, wins: 2, losses: 1, draws: 0, strongestBotBeaten: 2, rating: 900,
        ratingHistory: [800, 850, 900],
        puzzles: { attempted: 2, solved: 2, currentStreak: 2, bestStreak: 2, solvedIds: ['p01', 'p02'], solvedByDifficulty: { facile: 2 } },
      },
      currentGame: {
        id: 'g-current', startedAt: 10, finishedAt: null, playerColor: 'white', botId: 'ada', botName: 'Ada',
        timeControl: { id: 'none', label: 'Sans horloge', baseSeconds: null, incrementSeconds: 0 },
        pgn: '', finalFen: '', result: 'unfinished', endReason: '', moves: [], playerMoves: 0,
      },
    })
    await render()

    await click(byText('Restaurer les paramètres par défaut') ?? null)
    expect(host.textContent).toContain('Restaurer les paramètres par défaut ?')

    await click(byText('Restaurer') ?? null)

    const state = useStore.getState()
    expect(state.settings).toEqual(DEFAULT_SETTINGS)
    expect(state.settings.advancedAIEnabled).toBe(false)
    expect(state.games.map((g) => g.id)).toEqual(['g-keep'])
    expect(state.customPuzzles.map((p) => p.id)).toEqual(['p-keep'])
    expect(state.stats.gamesPlayed).toBe(3)
    expect(state.stats.rating).toBe(900)
    expect(state.stats.puzzles.solved).toBe(2)
    expect(state.currentGame?.id).toBe('g-current')
    expect(host.textContent).toContain('Paramètres restaurés.')

    useStore.setState({ games: [], customPuzzles: [], currentGame: null })
    useStore.getState().resetStats()
  })
})
