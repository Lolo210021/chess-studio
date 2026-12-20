import { describe, expect, it } from 'vitest'
import { findBestMove, evaluate } from '../simpleEngine'
import { Chess } from 'chess.js'

describe('moteur simple', () => {
  it('trouve le mat de la dernière rangée', () => {
    const res = findBestMove('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 2 })
    expect(res.bestMoveUci).toBe('a1a8')
  })

  it('renvoie un coup légal en position normale', () => {
    const res = findBestMove(new Chess().fen(), { depth: 2, timeMs: 1500 })
    const g = new Chess()
    expect(() => g.move({ from: res.bestMoveUci!.slice(0, 2), to: res.bestMoveUci!.slice(2, 4) })).not.toThrow()
    expect(res.depth).toBeGreaterThanOrEqual(1)
  })

  it('évalue un avantage de matériel', () => {
    const start = evaluate(new Chess('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'))
    expect(Math.abs(start)).toBeLessThan(80) // symétrie approximative + mobilité du trait
    const queenUp = evaluate(new Chess('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'))
    expect(queenUp - start).toBeGreaterThan(800)
  })

  it('respecte le budget de temps', () => {
    const start = Date.now()
    findBestMove(new Chess().fen(), { depth: 5, timeMs: 400 })
    expect(Date.now() - start).toBeLessThan(3000)
  })
})
