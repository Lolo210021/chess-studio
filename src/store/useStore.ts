import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { EvalSummary, GameRecord, LocalStats, Puzzle, Settings, TrainingSessionRecord } from '../types'

const DEFAULT_SETTINGS: Settings = {
  language: 'fr',
  theme: 'auto',
  sounds: false,
  soundTheme: 'bois',
  clockSound: false,
  defaultOrientation: 'white',
  showCoordinates: true,
  showEvalBar: true,
  confirmResign: true,
  boardSkin: 'classic',
  accentColor: 'turquoise',
  animationSpeed: 'normale',
  autoFlip: false,
  boardStyle: 'classique',
  defaultBotLevel: 2,
  analysisDepth: 3,
  showLegalMoves: true,
  advancedAIEnabled: false,
  // Identifiant canonique du modèle local par défaut (aligné sur
  // LOCAL_LLM_DEFAULT_MODEL_ID, WebLLM Qwen2.5 1.5B).
  advancedAIModel: 'qwen2.5-1.5b-webllm',
  // Fonctions expérimentales complémentaires, désactivées par défaut.
  advancedAIPostGameSummary: false,
  advancedAIMoveExplanation: false,
  advancedAICustomInstructions: '',
  focusMode: false,
  dailyPuzzle: false,
  fulguranceTelemetry: false,
  moveTiming: false,
  keyMomentsAlerts: false,
}

const DEFAULT_STATS: LocalStats = {
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  strongestBotBeaten: null,
  rating: 800,
  ratingHistory: [800],
  puzzles: { attempted: 0, solved: 0, currentStreak: 0, bestStreak: 0, solvedIds: [], solvedByDifficulty: {} },
}

/** Moteur UCI externe (open-source) configuré par l'utilisateur. */
export interface ExternalEngineConfig { id: string; name: string; workerPath: string }

/** Profil utilisateur (compte local ou Google). */
export interface AccountInfo { name: string; email: string; provider: 'local' | 'google'; picture?: string }

interface AppState {
  settings: Settings
  games: GameRecord[]
  customPuzzles: Puzzle[]
  stats: LocalStats
  /** Historique local des sessions d’entraînement adaptatif. */
  trainingSessions: TrainingSessionRecord[]
  /** Dernière partie en cours (sauvegarde automatique) */
  currentGame: GameRecord | null
  externalEngines: ExternalEngineConfig[]
  account: AccountInfo | null
  setAccount: (a: AccountInfo | null) => void
  addExternalEngine: (e: ExternalEngineConfig) => void
  removeExternalEngine: (id: string) => void
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  addGame: (game: GameRecord) => void
  deleteGame: (id: string) => void
  attachEvalSummary: (id: string, summary: EvalSummary) => void
  setCurrentGame: (game: GameRecord | null) => void
  addCustomPuzzle: (p: Puzzle) => void
  deleteCustomPuzzle: (id: string) => void
  importCustomPuzzles: (ps: Puzzle[]) => void
  /** Compte une tentative de puzzle (à la résolution ou à l’abandon). */
  recordPuzzleAttempt: (solved: boolean, puzzleId: string, difficulty?: string) => void
  recordTrainingSession: (session: TrainingSessionRecord) => void
  recordGameResult: (result: 'white' | 'black' | 'draw', playerColor: 'white' | 'black', botLevel: number, botElo: number) => void
  resetStats: () => void
  /** Restaure tous les réglages par défaut sans toucher aux parties ni aux puzzles. */
  resetSettings: () => void
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      games: [],
      customPuzzles: [],
      stats: JSON.parse(JSON.stringify(DEFAULT_STATS)) as LocalStats,
      trainingSessions: [],
      currentGame: null,
      externalEngines: [],
      account: null,

      addExternalEngine: (e) => set((s) => ({ externalEngines: [...s.externalEngines.filter((x) => x.id !== e.id), e] })),
      removeExternalEngine: (id) => set((s) => ({ externalEngines: s.externalEngines.filter((x) => x.id !== id) })),
      setAccount: (a) => set({ account: a }),

      setSetting: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: value } })),
      addGame: (game) => set((s) => ({ games: [game, ...s.games].slice(0, 100) })),
      deleteGame: (id) => set((s) => ({ games: s.games.filter((g) => g.id !== id) })),
      attachEvalSummary: (id, summary) =>
        set((s) => ({ games: s.games.map((g) => (g.id === id ? { ...g, evalSummary: summary } : g)) })),
      setCurrentGame: (game) => set({ currentGame: game }),
      addCustomPuzzle: (p) => set((s) => ({ customPuzzles: [...s.customPuzzles, p] })),
      deleteCustomPuzzle: (id) => set((s) => ({ customPuzzles: s.customPuzzles.filter((p) => p.id !== id) })),
      importCustomPuzzles: (ps) => set((s) => ({ customPuzzles: [...s.customPuzzles, ...ps] })),
      recordPuzzleAttempt: (solved, puzzleId, difficulty) =>
        set((s) => {
          const st: LocalStats = JSON.parse(JSON.stringify(s.stats))
          st.puzzles.attempted += 1
          if (solved) {
            const alreadySolved = st.puzzles.solvedIds.includes(puzzleId)
            if (!alreadySolved) {
              st.puzzles.solved += 1
              if (difficulty) st.puzzles.solvedByDifficulty[difficulty] = (st.puzzles.solvedByDifficulty[difficulty] ?? 0) + 1
              st.puzzles.solvedIds.push(puzzleId)
              st.puzzles.currentStreak += 1
              st.puzzles.bestStreak = Math.max(st.puzzles.bestStreak, st.puzzles.currentStreak)
            }
          } else {
            st.puzzles.currentStreak = 0
          }
          return { stats: st }
        }),
      recordTrainingSession: (session) => set((s) => ({ trainingSessions: [session, ...s.trainingSessions].slice(0, 50) })),
      recordGameResult: (result, playerColor, botLevel, botElo) =>
        set((s) => {
          const st: LocalStats = JSON.parse(JSON.stringify(s.stats))
          st.gamesPlayed += 1
          // Système Elo local (formule classique, K = 32).
          const expected = 1 / (1 + Math.pow(10, (botElo - st.rating) / 400))
          const actual = result === 'draw' ? 0.5 : result === playerColor ? 1 : 0
          const delta = Math.round(32 * (actual - expected))
          st.rating = Math.max(100, st.rating + delta)
          st.ratingHistory = [...st.ratingHistory.slice(-59), st.rating]
          if (result === 'draw') st.draws += 1
          else if (result === playerColor) {
            st.wins += 1
            st.strongestBotBeaten = st.strongestBotBeaten == null ? botLevel : Math.max(st.strongestBotBeaten, botLevel)
          } else st.losses += 1
          return { stats: st }
        }),
      resetStats: () => set({ stats: JSON.parse(JSON.stringify(DEFAULT_STATS)) }),
      resetSettings: () => set({ settings: { ...DEFAULT_SETTINGS } }),
    }),
    {
      name: 'chess-studio',
      version: 9,
      // Migration : complète les champs ajoutés dans les versions ultérieures
      // pour éviter tout écran blanc avec un ancien état persisté.
      migrate: migratePersistedState,
    },
  ),
)

/** Migration pure de l'état persisté : comble les champs manquants (testée unitairement). */
export function migratePersistedState(persisted: unknown): Partial<AppState> {
  const p = (persisted ?? {}) as { settings?: Partial<Settings>; stats?: Partial<LocalStats>; games?: GameRecord[]; trainingSessions?: TrainingSessionRecord[] }
  const stats = p.stats ?? {}
  const rawPuzzles = (stats.puzzles ?? {}) as Partial<LocalStats['puzzles']>
  const solvedIds = Array.isArray(rawPuzzles.solvedIds)
    ? rawPuzzles.solvedIds.filter((id): id is string => typeof id === 'string')
    : []
  const solvedByDifficulty = rawPuzzles.solvedByDifficulty
    && typeof rawPuzzles.solvedByDifficulty === 'object'
    && !Array.isArray(rawPuzzles.solvedByDifficulty)
    ? rawPuzzles.solvedByDifficulty
    : {}
  return {
    ...(p as object),
    trainingSessions: Array.isArray(p.trainingSessions) ? p.trainingSessions : [],
    settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
    stats: {
      gamesPlayed: 0, wins: 0, losses: 0, draws: 0, strongestBotBeaten: null,
      ...stats,
      rating: stats.rating ?? 800,
      ratingHistory: Array.isArray(stats.ratingHistory) ? stats.ratingHistory : [stats.rating ?? 800],
      puzzles: {
        attempted: 0, solved: 0, currentStreak: 0, bestStreak: 0,
        ...rawPuzzles,
        solvedIds,
        solvedByDifficulty,
      },
    },
  }
}

export { DEFAULT_SETTINGS }
