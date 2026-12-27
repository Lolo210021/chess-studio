import { describe, expect, it } from 'vitest'
import { forkMotif, parsePgn, validatePosition } from '../chessUtils'
import { parsePgnGame } from '../pgnImport'

describe('validation des entrées chess', () => {
  it('refuse des droits de roque sans le roi et la tour correspondants', () => {
    expect(validatePosition('4k3/8/8/8/8/8/8/4K3 w KQ - 0 1')).toMatch(/roque/i)
    expect(validatePosition('4k3/8/8/8/8/8/8/4K3 w KK - 0 1')).toMatch(/roque/i)
  })

  it('conserve les droits de roque d’une position légale', () => {
    expect(validatePosition('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')).toBeNull()
  })

  it('analyse une pièce promue comme la pièce réellement jouée', () => {
    // a8=Q donne échec au roi h8 et attaque la tour b7 en diagonale.
    // Sans utiliser la promotion, le pion ne verrait aucune de ces cases.
    const motif = forkMotif('7k/Pr6/8/8/8/8/8/4K3 w - - 0 1', 'a7a8q')
    expect(motif.check).toBe(true)
    expect(motif.attacked).toContain('b7')
    expect(motif.ok).toBe(true)
  })

  it('refuse un en-tête PGN malformé', () => {
    expect(parsePgn('[Event "Partie"\n\n1. e4')).toBeNull()
  })

  it('refuse un résultat PGN inconnu dans l’import bibliothèque', () => {
    const imported = parsePgnGame('[Result "inventé"]\n\n1. e4')
    expect(imported.error).toMatch(/résultat/i)
    expect(imported.moves).toEqual([])
  })

  it('exige un FEN lorsque SetUp est à 1', () => {
    expect(parsePgn('[SetUp "1"]\n\n1. e4')).toBeNull()
  })

  it('conserve l’import d’un PGN avec en-têtes valides', () => {
    const parsed = parsePgn('[Event "Test"]\n[Result "*"]\n\n1. e4 e5 *')
    expect(parsed).not.toBeNull()
    expect(parsed?.history).toEqual(['e4', 'e5'])
  })
})
