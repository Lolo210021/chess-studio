import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, migratePersistedState, useStore } from './useStore'

beforeEach(() => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
    key: () => null,
    length: 0,
  })
  // Le middleware persist a capturé le storage à l'import (environnement Node).
  useStore.persist.setOptions({
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  })
})

describe('migration de la persistance', () => {
  it('persiste en version 9 et complète les réglages du modèle de synthèse sans écraser un choix existant', () => {
    expect(useStore.persist.getOptions().version).toBe(9)
    const legacy = migratePersistedState({ settings: { theme: 'sombre' } })
    expect(legacy.settings?.advancedAIEnabled).toBe(false)
    expect(legacy.settings?.advancedAIModel).toBe('qwen2.5-1.5b-webllm')
    // Les fonctions expérimentales complémentaires sont désactivées par défaut.
    expect(legacy.settings?.advancedAIPostGameSummary).toBe(false)
    expect(legacy.settings?.advancedAIMoveExplanation).toBe(false)
    expect(legacy.settings?.advancedAICustomInstructions).toBe('')
    const kept = migratePersistedState({
      settings: {
        advancedAIEnabled: true,
        advancedAIModel: 'smollm2-360m-tf',
        advancedAIPostGameSummary: true,
        advancedAIMoveExplanation: true,
        advancedAICustomInstructions: 'Réponds court.',
      },
    })
    expect(kept.settings?.advancedAIEnabled).toBe(true)
    expect(kept.settings?.advancedAIModel).toBe('smollm2-360m-tf')
    expect(kept.settings?.advancedAIPostGameSummary).toBe(true)
    expect(kept.settings?.advancedAIMoveExplanation).toBe(true)
    expect(kept.settings?.advancedAICustomInstructions).toBe('Réponds court.')
  })

  it('complète les réglages 0.8.1 (sonorités, évaluation, abandon, focus, puzzle du jour) avec les défauts attendus', () => {
    const legacy = migratePersistedState({ settings: { theme: 'sombre' } })
    expect(legacy.settings?.soundTheme).toBe('bois')
    expect(legacy.settings?.clockSound).toBe(false)
    expect(legacy.settings?.showEvalBar).toBe(true)
    expect(legacy.settings?.confirmResign).toBe(true)
    expect(legacy.settings?.focusMode).toBe(false)
    expect(legacy.settings?.dailyPuzzle).toBe(false)

    const kept = migratePersistedState({
      settings: {
        soundTheme: 'cristal',
        clockSound: true,
        showEvalBar: false,
        confirmResign: false,
        focusMode: true,
        dailyPuzzle: true,
      },
    })
    expect(kept.settings?.soundTheme).toBe('cristal')
    expect(kept.settings?.clockSound).toBe(true)
    expect(kept.settings?.showEvalBar).toBe(false)
    expect(kept.settings?.confirmResign).toBe(false)
    expect(kept.settings?.focusMode).toBe(true)
    expect(kept.settings?.dailyPuzzle).toBe(true)
  })

  it('resetSettings restaure tous les réglages par défaut sans toucher aux parties, puzzles ni statistiques', () => {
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
        focusMode: true,
        dailyPuzzle: true,
        advancedAIEnabled: true,
        advancedAIPostGameSummary: true,
      },
      games: [{
        id: 'g-before-reset', startedAt: 1, finishedAt: 2, playerColor: 'white', botId: 'ada', botName: 'Ada',
        timeControl: { id: 'none', label: 'Sans horloge', baseSeconds: null, incrementSeconds: 0 },
        pgn: '', finalFen: '', result: 'white', endReason: 'abandon', moves: [], playerMoves: 0,
      }],
      customPuzzles: [{
        id: 'p-custom', title: 'Puzzle perso', fen: '8/8/8/8/8/8/8/K6k w - - 0 1', turn: 'w',
        solution: ['a1a2'], theme: 'test', difficulty: 'facile', description: '',
      }],
      stats: {
        gamesPlayed: 2, wins: 1, losses: 1, draws: 0, strongestBotBeaten: 2, rating: 850,
        ratingHistory: [800, 850],
        puzzles: { attempted: 1, solved: 1, currentStreak: 1, bestStreak: 1, solvedIds: ['p01'], solvedByDifficulty: { facile: 1 } },
      },
      currentGame: null,
    })

    useStore.getState().resetSettings()

    const state = useStore.getState()
    expect(state.settings).toEqual(DEFAULT_SETTINGS)
    // Les autres données locales survivent à la restauration des réglages.
    expect(state.games.map((g) => g.id)).toEqual(['g-before-reset'])
    expect(state.customPuzzles.map((p) => p.id)).toEqual(['p-custom'])
    expect(state.stats.gamesPlayed).toBe(2)
    expect(state.stats.rating).toBe(850)
    expect(state.stats.puzzles.solvedIds).toEqual(['p01'])
    // Le reset renvoie une copie : muter les réglages ne corrompt pas les défauts.
    state.settings.soundTheme = 'minimal'
    expect(DEFAULT_SETTINGS.soundTheme).toBe('bois')
    useStore.setState({ settings: { ...DEFAULT_SETTINGS }, games: [], customPuzzles: [] })
    useStore.getState().resetStats()
  })

  it('setSetting met à jour les nouveaux réglages 0.8.1', () => {
    useStore.setState({ settings: { ...DEFAULT_SETTINGS } })
    useStore.getState().setSetting('soundTheme', 'minimal')
    useStore.getState().setSetting('clockSound', true)
    useStore.getState().setSetting('showEvalBar', false)
    useStore.getState().setSetting('confirmResign', false)
    useStore.getState().setSetting('focusMode', true)
    useStore.getState().setSetting('dailyPuzzle', true)
    const settings = useStore.getState().settings
    expect(settings.soundTheme).toBe('minimal')
    expect(settings.clockSound).toBe(true)
    expect(settings.showEvalBar).toBe(false)
    expect(settings.confirmResign).toBe(false)
    expect(settings.focusMode).toBe(true)
    expect(settings.dailyPuzzle).toBe(true)
    useStore.setState({ settings: { ...DEFAULT_SETTINGS } })
  })

  it('setSetting met à jour l’activation, le modèle local et les fonctions expérimentales', () => {
    useStore.setState({ settings: { ...DEFAULT_SETTINGS } })
    useStore.getState().setSetting('advancedAIEnabled', true)
    useStore.getState().setSetting('advancedAIModel', 'qwen2.5-1.5b-tf')
    useStore.getState().setSetting('advancedAIPostGameSummary', true)
    useStore.getState().setSetting('advancedAIMoveExplanation', true)
    expect(useStore.getState().settings.advancedAIEnabled).toBe(true)
    expect(useStore.getState().settings.advancedAIModel).toBe('qwen2.5-1.5b-tf')
    expect(useStore.getState().settings.advancedAIPostGameSummary).toBe(true)
    expect(useStore.getState().settings.advancedAIMoveExplanation).toBe(true)
    useStore.setState({ settings: { ...DEFAULT_SETTINGS } })
  })

  it('un ancien état sans rating/ratingHistory est complété sans crash', () => {
    const migrated = migratePersistedState({
      settings: { theme: 'sombre' },
      stats: { gamesPlayed: 3, wins: 1, losses: 2, draws: 0, strongestBotBeaten: 2, puzzles: { attempted: 4, solved: 3, currentStreak: 1, bestStreak: 2, solvedIds: ['p01'] } },
    })
    expect(migrated.stats?.rating).toBe(800)
    expect(Array.isArray(migrated.stats?.ratingHistory)).toBe(true)
    expect(migrated.stats?.puzzles?.solvedByDifficulty).toEqual({})
    expect(migrated.settings?.theme).toBe('sombre')
    expect(migrated.settings?.accentColor).toBe(DEFAULT_SETTINGS.accentColor)
    expect(migrated.stats?.gamesPlayed).toBe(3)
  })

  it('assainit les champs imbriqués corrompus des anciennes statistiques', () => {
    const migrated = migratePersistedState({
      stats: { puzzles: { solvedIds: null, solvedByDifficulty: null }, ratingHistory: null },
    })
    expect(migrated.stats?.puzzles?.solvedIds).toEqual([])
    expect(migrated.stats?.puzzles?.solvedByDifficulty).toEqual({})
    expect(migrated.stats?.ratingHistory).toEqual([800])
  })

  it('enregistre l’historique des sessions d’entraînement et migre les anciens états', () => {
    useStore.setState({ trainingSessions: [] })
    const session = { id: 's1', startedAt: 1, finishedAt: 2, puzzleIds: ['p01'], solved: 1, total: 1 }
    useStore.getState().recordTrainingSession(session)
    expect(useStore.getState().trainingSessions).toEqual([session])
    expect(migratePersistedState({ trainingSessions: null }).trainingSessions).toEqual([])
    useStore.setState({ trainingSessions: [] })
  })

  it('un état vide / null est géré', () => {
    const m = migratePersistedState(null)
    expect(m.stats?.rating).toBe(800)
    expect(m.settings?.theme).toBe('auto')
  })

  it('résoudre deux fois le même puzzle ne gonfle pas les statistiques', () => {
    useStore.setState({
      stats: {
        gamesPlayed: 0, wins: 0, losses: 0, draws: 0, strongestBotBeaten: null,
        rating: 800, ratingHistory: [800],
        puzzles: { attempted: 0, solved: 0, currentStreak: 0, bestStreak: 0, solvedIds: [], solvedByDifficulty: {} },
      },
    })
    useStore.getState().recordPuzzleAttempt(true, 'p-test', 'facile')
    useStore.getState().recordPuzzleAttempt(true, 'p-test', 'facile')
    const stats = useStore.getState().stats.puzzles
    expect(stats.solved).toBe(1)
    expect(stats.solvedIds).toEqual(['p-test'])
    expect(stats.solvedByDifficulty.facile).toBe(1)
    expect(stats.attempted).toBe(2)
  })
})
