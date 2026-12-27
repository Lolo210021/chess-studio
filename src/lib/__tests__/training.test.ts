import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { BUILTIN_PUZZLES } from '../../data/puzzles'
import type { GameRecord, LocalStats, Puzzle } from '../../types'
import { applyTrainingMove, buildTrainingPlan } from '../training'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

function puzzle(id: string, theme: string, difficulty: Puzzle['difficulty'] = 'moyen'): Puzzle {
  return { id, title: id, fen: START, turn: 'w', solution: ['e2e4'], theme, difficulty, description: '' }
}

function stats(overrides: Partial<LocalStats['puzzles']> = {}): LocalStats {
  return {
    gamesPlayed: 0, wins: 0, losses: 0, draws: 0, strongestBotBeaten: null,
    rating: 800, ratingHistory: [800],
    puzzles: { attempted: 0, solved: 0, currentStreak: 0, bestStreak: 0, solvedIds: [], solvedByDifficulty: {}, ...overrides },
  }
}

function game(overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    id: 'g1', startedAt: 1, finishedAt: 2, playerColor: 'white', botId: 'bot', botName: 'Bot',
    timeControl: { id: 'none', label: 'Sans horloge', baseSeconds: null, incrementSeconds: 0 },
    pgn: '', finalFen: START, result: 'white', endReason: 'mat', moves: [], playerMoves: 30,
    ...overrides,
  }
}

describe('Entraînement adaptatif — plan', () => {
  it('crée une session courte, variée et déterministe à partir des données locales', () => {
    const input = {
      puzzles: [puzzle('p1', 'mat en 1', 'facile'), puzzle('p2', 'fourchette'), puzzle('p3', 'promotion', 'difficile'), puzzle('p4', 'technique')],
      stats: stats({ attempted: 4, solved: 1, solvedIds: ['p1'] }),
      games: [game({ playerMoves: 12, finalFen: '4k3/8/8/8/8/8/8/Q3K3 w - - 0 1', evalSummary: { brillants: 0, gaffes: 2, erreurs: 1, imprecisions: 1, avgLossCp: 200, analyzedAt: 2 } })],
      count: 3,
    }
    const plan = buildTrainingPlan(input)
    expect(plan).toHaveLength(3)
    expect(new Set(plan.map((entry) => entry.puzzle.id)).size).toBe(3)
    expect(plan.some((entry) => entry.focus === 'tactique')).toBe(true)
    expect(plan.some((entry) => entry.focus === 'finale')).toBe(true)
    expect(plan.some((entry) => entry.reason === 'games')).toBe(true)
    expect(buildTrainingPlan(input)).toEqual(plan)
  })

  it('ne renvoie aucun doublon et respecte le nombre demandé', () => {
    const plan = buildTrainingPlan({ puzzles: [puzzle('a', 'mat en 1'), puzzle('b', 'fourchette')], stats: stats(), games: [], count: 5 })
    expect(plan).toHaveLength(2)
    expect(new Set(plan.map((entry) => entry.puzzle.id)).size).toBe(2)
  })
})

describe('Entraînement adaptatif — coups', () => {
  it('réussit un mat en un coup sans muter l’échiquier d’entrée', () => {
    const current = BUILTIN_PUZZLES.find((p) => p.id === 'p01')!
    const before = new Chess(current.fen)
    const beforeFen = before.fen()
    const result = applyTrainingMove(current, before, 0, 'a1a8')
    expect(result.status).toBe('solved')
    expect(result.solved).toBe(true)
    expect(result.game.isCheckmate()).toBe(true)
    expect(before.fen()).toBe(beforeFen)
  })

  it('distingue un coup légal mais faux d’un coup illégal', () => {
    const current = BUILTIN_PUZZLES.find((p) => p.id === 'p01')!
    const game = new Chess(current.fen)
    const wrong = applyTrainingMove(current, game, 0, 'a1a7')
    expect(wrong.status).toBe('wrong')
    expect(wrong.game.fen()).toBe(game.fen())
    const illegal = applyTrainingMove(current, game, 0, 'e2e4')
    expect(illegal.status).toBe('illegal')
    expect(illegal.game.fen()).toBe(game.fen())
  })

  it('joue la réponse adverse puis valide le dernier coup d’une ligne', () => {
    const current = BUILTIN_PUZZLES.find((p) => p.id === 'p06')!
    const first = applyTrainingMove(current, new Chess(current.fen), 0, 'd1d8')
    expect(first.status).toBe('playing')
    expect(first.step).toBe(2)
    const second = applyTrainingMove(current, first.game, first.step, 'e1e8')
    expect(second.status).toBe('solved')
    expect(second.game.history()).toHaveLength(3)
  })
})
