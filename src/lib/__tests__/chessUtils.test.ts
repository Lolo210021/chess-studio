import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { classifyMove, parsePgn, replaySan, tryMove, uciToMove, validateFen, gameStatus, fenToBoard } from '../chessUtils'

describe('pgn/fen', () => {
  it('parse un PGN simple', () => {
    const res = parsePgn('1. e4 e5 2. Nf3 Nc6 3. Bb5')
    expect(res).not.toBeNull()
    expect(res!.history).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'])
  })

  it('rejette un PGN invalide', () => {
    expect(parsePgn('')).toBeNull()
    expect(parsePgn('1. Qq9 zzz')).toBeNull()
  })

  it('valide / rejette un FEN', () => {
    expect(validateFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toBeNull()
    expect(validateFen('xyz')).not.toBeNull()
    expect(validateFen('8/8/8 w - - 0 1')).not.toBeNull()
  })

  it('convertit l’UCI', () => {
    expect(uciToMove('e2e4')).toEqual({ from: 'e2', to: 'e4', promotion: undefined })
    expect(uciToMove('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' })
  })

  it('refuse les suffixes UCI invalides sans modifier la position', () => {
    const game = new Chess()
    const before = game.fen()
    expect(() => uciToMove('e2e4xyz')).toThrow()
    expect(tryMove(game, 'e2e4xyz')).toBeNull()
    expect(tryMove(game, 'e2e4+')).toBeNull()
    expect(tryMove(game, 'e2e4q')).toBeNull()
    expect(game.fen()).toBe(before)
    expect(tryMove(game, 'e2e4')?.san).toBe('e4')
  })

  it('rejoue une séquence SAN', () => {
    const { ok, game } = replaySan(null, ['e4', 'e5', 'Nf3'])
    expect(ok).toBe(true)
    expect(game.moves().length).toBeGreaterThan(20)
  })

  it('échoue proprement sur un coup illégal', () => {
    const { ok } = replaySan(null, ['e4', 'Ke2'])
    expect(ok).toBe(false)
  })
})

describe('classification et état', () => {
  it('classe les coups selon les seuils', () => {
    expect(classifyMove(10)).toBe('bon')
    expect(classifyMove(70)).toBe('imprecision')
    expect(classifyMove(150)).toBe('erreur')
    expect(classifyMove(400)).toBe('gaffe')
    expect(classifyMove(null)).toBe('inconnu')
    expect(classifyMove(Number.NaN)).toBe('inconnu')
    expect(classifyMove(Number.POSITIVE_INFINITY)).toBe('inconnu')
  })

  it('détecte le mat de la dernière rangée', () => {
    const g = new Chess('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')
    g.move('a1a8')
    const st = gameStatus(g)
    expect(st.over).toBe(true)
    expect(st.result).toBe('white')
    expect(st.reason).toBe('mat')
  })

  it('détecte le pat', () => {
    const g = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    const st = gameStatus(g)
    expect(st.over).toBe(true)
    expect(st.result).toBe('draw')
    expect(st.reason).toBe('pat')
  })

  it('parse un plateau FEN brut', () => {
    const b = fenToBoard('8/1P6/8/8/8/8/7k/1K6 w - - 0 1')
    expect(b[1][1]).toEqual({ color: 'w', type: 'p' })
    expect(b[7][1]).toEqual({ color: 'w', type: 'k' })
  })
})
