import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { OPENING_LINES, bookAt, isBookMove, openingName } from '../openings'

describe('livre d’ouvertures', () => {
  it('toutes les lignes sont légales et complètes', () => {
    for (const line of OPENING_LINES) {
      const g = new Chess()
      const played: string[] = []
      for (const san of line.moves) {
        const mv = g.move(san)
        expect(mv.san, `${line.name} : ${san}`).toBeTruthy()
        played.push(mv.san)
      }
      expect(played.length, line.name).toBe(line.moves.length)
    }
  })

  it('reconnaît les premiers coups et nomme l’ouverture après deux demi-coups', () => {
    const start = new Chess()
    expect(isBookMove(start.fen(), 'e2e4')).toBe(true)
    expect(isBookMove(start.fen(), 'a2a3')).toBe(false)
    expect(openingName(start.fen())).toBeNull()

    const g = new Chess()
    g.move('e4'); g.move('e5'); g.move('Nf3'); g.move('Nc6')
    expect(openingName(g.fen())).toBeTruthy()
    expect(bookAt(g.fen()).moves.some((m) => m.san === 'Bc4' || m.san === 'Bb5')).toBe(true)
  })

  it('propose des coups théoriques cohérents avec la position', () => {
    const g = new Chess()
    g.move('d4'); g.move('d5'); g.move('c4')
    const book = bookAt(g.fen())
    expect(book.moves.length).toBeGreaterThan(0)
    for (const m of book.moves) {
      const probe = new Chess(g.fen())
      expect(() => probe.move(m.uci)).not.toThrow()
    }
  })
})
