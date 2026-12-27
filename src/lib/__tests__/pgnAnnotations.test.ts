import { describe, expect, it } from 'vitest'
import { annotatedPgn } from '../pgnAnnotations'
import type { GameReview, MoveReview } from '../gameReview'
import type { MoveClassification } from '../../types'

// Contrats de l'export PGN annoté (0.9.3B) :
//  - PGN linéaire valide : en-têtes minimaux, numérotation blancs/noirs au trait ;
//  - en-têtes FEN/SetUp quand une position de départ personnalisée est fournie ;
//  - symboles universels de classification et perte en cp dans les commentaires ;
//  - coups invalides emis sans planter ;
//  - aucun commentaire inventé quand la revue est incomplète (moins de coups
//    analysés que de coups joués).

function makeMoveReview(overrides: Partial<MoveReview> & { ply: number; san: string }): MoveReview {
  return {
    color: overrides.ply % 2 === 1 ? 'white' : 'black',
    evalBeforeCp: 0,
    evalAfterCp: 0,
    // « theorie » n'a pas de symbole : les coups sont emis sans commentaire
    // sauf si un test demande explicitement une classification annotée.
    classification: 'theorie',
    whiteBeforeCp: 0,
    whiteAfterCp: 0,
    bestUci: null,
    lossCp: null,
    altLossCp: null,
    forced: false,
    book: false,
    ...overrides,
  }
}

function emptyCounts(): Record<MoveClassification, number> {
  return {
    brillant: 0, excellent: 0, meilleur: 0, bon: 0, theorie: 0,
    imprecision: 0, erreur: 0, gaffe: 0, coupManque: 0, force: 0, inconnu: 0,
  }
}

function makeReview(moves: MoveReview[]): GameReview {
  return {
    moves,
    white: { accuracy: 100, acpl: 0, counts: emptyCounts() },
    black: { accuracy: 100, acpl: 0, counts: emptyCounts() },
    opening: null,
    critical: [],
    complete: true,
  }
}

/** Extrait le corps du PGN (après les en-têtes et la ligne vide). */
function body(pgn: string): string {
  const parts = pgn.split('\n')
  const sep = parts.indexOf('')
  return sep === -1 ? '' : parts.slice(sep + 1).join('\n')
}

describe('annotatedPgn — export PGN annoté', () => {
  it('produit un PGN linéaire valide avec en-têtes minimaux et numérotation', () => {
    const pgn = annotatedPgn({
      moves: ['e4', 'e5', 'Nf3', 'Nc6'],
      review: makeReview([
        makeMoveReview({ ply: 1, san: 'e4' }),
        makeMoveReview({ ply: 2, san: 'e5' }),
        makeMoveReview({ ply: 3, san: 'Nf3' }),
        makeMoveReview({ ply: 4, san: 'Nc6' }),
      ]),
    })

    // En-têtes minimaux.
    expect(pgn).toContain('[Event "Chess Studio"]')
    expect(pgn).toContain('[Site "Local"]')
    expect(pgn).toMatch(/\[Date "\d{4}\.\d{2}\.\d{2}"\]/)
    expect(pgn).toContain('[White "White"]')
    expect(pgn).toContain('[Black "Black"]')
    expect(pgn).toContain('[Result "*"]')
    // Pas de FEN/SetUp sans position de départ personnalisée.
    expect(pgn).not.toContain('[FEN')
    expect(pgn).not.toContain('[SetUp')

    // Corps : numérotation des blancs, les noirs au trait sans numéro,
    // résultat non terminé en fin de partie.
    expect(body(pgn)).toBe('1. e4 e5 2. Nf3 Nc6 *')
  })

  it('numérote les coups des blancs et laisse les coups des noirs au trait sans numéro', () => {
    const pgn = annotatedPgn({
      moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
      review: makeReview([
        makeMoveReview({ ply: 1, san: 'e4' }),
        makeMoveReview({ ply: 2, san: 'e5' }),
        makeMoveReview({ ply: 3, san: 'Nf3' }),
        makeMoveReview({ ply: 4, san: 'Nc6' }),
        makeMoveReview({ ply: 5, san: 'Bb5' }),
      ]),
    })
    // 1. e4 e5 2. Nf3 Nc6 3. Bb5 * — un numéro par coup des blancs uniquement.
    expect(body(pgn)).toBe('1. e4 e5 2. Nf3 Nc6 3. Bb5 *')
  })

  it('ajoute les en-têtes FEN/SetUp quand startFen est fourni', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const pgn = annotatedPgn({
      startFen,
      moves: ['e4', 'e5'],
      review: makeReview([
        makeMoveReview({ ply: 1, san: 'e4' }),
        makeMoveReview({ ply: 2, san: 'e5' }),
      ]),
    })
    expect(pgn).toContain(`[FEN "${startFen}"]`)
    expect(pgn).toContain('[SetUp "1"]')
    // Numérotation repartie de la position de départ (blancs au trait).
    expect(body(pgn)).toBe('1. e4 e5 *')
  })

  it('gère une position de départ avec les noirs au trait', () => {
    // Position après 1. e4 : les noirs jouent en premier.
    const startFen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    const pgn = annotatedPgn({
      startFen,
      moves: ['e5', 'Nf3'],
      review: makeReview([
        makeMoveReview({ ply: 1, san: 'e5', color: 'black' }),
        makeMoveReview({ ply: 2, san: 'Nf3', color: 'white' }),
      ]),
    })
    expect(pgn).toContain('[SetUp "1"]')
    // Numérotation PGN correcte : le premier coup des noirs au trait porte le
    // préfixe « 1... », puis les blancs reprennent avec « 2. ».
    expect(body(pgn)).toBe('1... e5 2. Nf3 *')
  })

  it('émet les symboles de classification et la perte en cp dans les commentaires', () => {
    const pgn = annotatedPgn({
      moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'],
      review: makeReview([
        makeMoveReview({ ply: 1, san: 'e4', classification: 'brillant', lossCp: 20 }),
        makeMoveReview({ ply: 2, san: 'e5', classification: 'gaffe', lossCp: 320 }),
        makeMoveReview({ ply: 3, san: 'Nf3', classification: 'erreur', lossCp: 150 }),
        makeMoveReview({ ply: 4, san: 'Nc6', classification: 'coupManque', lossCp: 900 }),
        makeMoveReview({ ply: 5, san: 'Bb5', classification: 'bon', lossCp: 0 }),
        makeMoveReview({ ply: 6, san: 'a6', classification: 'imprecision', lossCp: 60 }),
      ]),
    })
    expect(body(pgn)).toBe(
      '1. e4 {!! -20 cp} e5 {?? -320 cp} '
      + '2. Nf3 {? -150 cp} Nc6 {✗ -900 cp} '
      + '3. Bb5 {✓ 0 cp} a6 {?! -60 cp} *',
    )
  })

  it('couvre les autres symboles de classification', () => {
    const cases: Array<[MoveClassification, string]> = [
      ['excellent', '!'],
      ['meilleur', '★'],
      ['force', '⇒'],
    ]
    for (const [classification, symbol] of cases) {
      const pgn = annotatedPgn({
        moves: ['e4'],
        review: makeReview([makeMoveReview({ ply: 1, san: 'e4', classification, lossCp: 10 })]),
      })
      expect(body(pgn)).toBe(`1. e4 {${symbol} -10 cp} *`)
    }
  })

  it('n’émet pas de commentaire pour la théorie ou l’inconnu sans perte connue', () => {
    const pgn = annotatedPgn({
      moves: ['e4', 'e5'],
      review: makeReview([
        makeMoveReview({ ply: 1, san: 'e4', classification: 'theorie', lossCp: null }),
        makeMoveReview({ ply: 2, san: 'e5', classification: 'inconnu', lossCp: null }),
      ]),
    })
    // Aucun symbole (théorie/inconnu) et aucune perte : pas de commentaire.
    expect(body(pgn)).toBe('1. e4 e5 *')
    expect(pgn).not.toContain('{')
  })

  it('omet le symbole mais garde la perte cp quand la classification n’en a pas', () => {
    const pgn = annotatedPgn({
      moves: ['e4'],
      review: makeReview([makeMoveReview({ ply: 1, san: 'e4', classification: 'theorie', lossCp: 45 })]),
    })
    expect(body(pgn)).toBe('1. e4 {-45 cp} *')
  })

  it('émit les coups invalides sans planter', () => {
    // annotatedPgn ne rejoue pas la partie : des SAN invalides sont emis tels
    // quels, sans exception.
    expect(() => annotatedPgn({
      moves: ['e4', 'CoupInvalide', 'O-O'],
      review: makeReview([makeMoveReview({ ply: 1, san: 'e4' })]),
    })).not.toThrow()
    const pgn = annotatedPgn({
      moves: ['e4', 'CoupInvalide', 'O-O'],
      review: makeReview([makeMoveReview({ ply: 1, san: 'e4' })]),
    })
    expect(body(pgn)).toBe('1. e4 CoupInvalide 2. O-O *')
  })

  it('n’invente aucun commentaire si la revue est incomplète (moins de coups analysés)', () => {
    // 4 coups joués, seulement 2 analysés : les coups 3 et 4 sont emis sans
    // commentaire, sans symbole ni perte inventée.
    const pgn = annotatedPgn({
      moves: ['e4', 'e5', 'Nf3', 'Nc6'],
      review: makeReview([
        makeMoveReview({ ply: 1, san: 'e4', classification: 'erreur', lossCp: 150 }),
        makeMoveReview({ ply: 2, san: 'e5', classification: 'bon', lossCp: 10 }),
      ]),
    })
    expect(body(pgn)).toBe('1. e4 {? -150 cp} e5 {✓ -10 cp} 2. Nf3 Nc6 *')
    // Exactement deux commentaires, aucun de plus.
    expect(pgn.match(/\{/g)).toHaveLength(2)
  })

  it('gère une revue totalement vide (aucune analyse)', () => {
    const pgn = annotatedPgn({ moves: ['e4', 'e5'], review: makeReview([]) })
    expect(body(pgn)).toBe('1. e4 e5 *')
    expect(pgn).not.toContain('{')
  })
})
