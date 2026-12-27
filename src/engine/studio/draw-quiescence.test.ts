import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { TimeManager } from './time'
import { TranspositionTable } from './transposition'
import { createContext, quiesce3 } from './searchCore'

function contextWithNonZeroEvaluator() {
  const time = new TimeManager()
  time.start(1000)
  return createContext(
    'equilibre',
    new TranspositionTable(),
    time,
    () => 0,
    // Ce stub rend le test sensible : sans détection explicite du draw,
    // quiesce3 publierait cette évaluation au lieu de zéro.
    { evaluate: () => 500 },
  )
}

describe('quiescence — positions nulles', () => {
  it.each([
    ['pat', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'],
    ['matériel insuffisant', '8/8/8/8/8/4k3/8/4K3 w - - 0 1'],
  ])('renvoie zéro pour %s, même avec un évaluateur non nul', (_label, fen) => {
    const game = new Chess(fen)
    expect(game.isDraw()).toBe(true)
    expect(quiesce3(contextWithNonZeroEvaluator(), game, -Infinity, Infinity, 2, 4, 0)).toBe(0)
  })

  it('renvoie zéro après une répétition triple', () => {
    const game = new Chess()
    const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
    for (let repetition = 0; repetition < 2; repetition++) {
      for (const move of cycle) game.move(move)
    }
    expect(game.isThreefoldRepetition()).toBe(true)
    expect(quiesce3(contextWithNonZeroEvaluator(), game, -Infinity, Infinity, 2, 4, 0)).toBe(0)
  })
})
