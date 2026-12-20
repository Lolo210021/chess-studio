import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { FAMOUS_GAMES } from './famousGames'

describe('parties célèbres', () => {
  const GAMES_ENDING_IN_MATE = ['opera', 'reti', 'immortal', 'evergreen', 'byrne-fischer']

  it.each(FAMOUS_GAMES)('$id : PGN rejouable intégralement', (g) => {
    const chess = new Chess()
    expect(() => chess.loadPgn(g.pgn, { strict: false })).not.toThrow()
    expect(chess.history().length).toBeGreaterThan(10)
    // Les mats célèbres doivent aboutir au mat (Kasparov–Topalov se termine
    // par un abandon, pas un mat).
    if (GAMES_ENDING_IN_MATE.includes(g.id)) {
      expect(chess.isCheckmate(), `${g.id} doit finir par un mat`).toBe(true)
    }
  })

  it('la collection couvre six parties célèbres', () => {
    expect(FAMOUS_GAMES.length).toBeGreaterThanOrEqual(6)
  })
})
