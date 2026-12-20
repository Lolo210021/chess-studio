import { describe, expect, it } from 'vitest'
import { BUILTIN_PUZZLES } from '../../../src/data/puzzles'
import { createGameFromFen, playMove } from './chessState'

describe('puzzles du site', () => {
  it.each(BUILTIN_PUZZLES.map((p) => [p.id, p] as const))('%s se résout jusqu’au bout', (_id, puzzle) => {
    let state = createGameFromFen(puzzle.fen)
    expect(state.fen.split(' ')[1]).toBe(puzzle.turn)
    puzzle.solution.forEach((uci, i) => {
      const res = playMove(state, uci.slice(0, 2) as never, uci.slice(2, 4) as never)
      expect(res, `${puzzle.id} coup ${i + 1} (${uci}) doit être légal`).not.toBeNull()
      state = res!.state
    })
    // Une fois la solution jouée, la partie n'a pas à continuer par un coup illégal.
    expect(state.sans.length).toBe(puzzle.solution.length)
  })

  it('createGameFromFen accepte une position arbitraire', () => {
    const g = createGameFromFen('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')
    expect(g.pieces.filter((p) => !p.captured)).toHaveLength(6)
    expect(g.sans).toEqual([])
  })
})
