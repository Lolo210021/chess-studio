/**
 * Tests déterministes de la quiescence de Studio Engine — échec à l'entrée
 * de quiesce(). Chaque FEN est vérifié à la main :
 *
 * FEN « mat »  : blancs Kg1 Rh1 Qd5 Ne4 ; noirs Kg8 Rd7 Rb8 Qa5.
 *   Le coup racine e4f6 (Cf6+) donne échec ; les noirs n'ont AUCUNE capture
 *   pour parer et une seule parade calme (Rf8 : h8/h7 sont couverts par Th1/Cf6).
 *   Après Rf8, Cxd7 est mat (e8 couvert par le cavalier, f7/g8 par la dame d5).
 *   → le mat doit être trouvé PAR la quiescence (score ≥ 90000).
 *
 * FEN « parades » : même position avec la dame noire en a4 (la dame blanche
 *   d5 ne peut pas la capturer ; en a5, Qxa5 gagnait la dame et le test ne
 *   mesurait plus les parades d'échec). Deux parades calmes : Rf8 (perd la
 *   tour d7 par Cxd7+, qui est même mat) et Kh8 (perd la tour d7 mais évite
 *   le mat). → la quiescence doit examiner LES DEUX parades et choisir la
 *   meilleure : le coup Cf6+ gagne la tour mais n'est PAS un mat.
 *
 * Avant correction, quiesce() en échec fait stand-pat sans générer les
 * parades calmes : Cf6+ est sous-évalué (les noirs « ignorent » l'échec) et
 * le mat est invisible. Ces tests échouent avant le correctif.
 */
import { describe, expect, it, vi } from 'vitest'
import { Chess } from 'chess.js'
import { searchBestMove } from './search'

const FEN_MATE = '1r4k1/3r2n1/8/q2Q4/4N3/8/8/4R1KR w - - 0 1'
const FEN_PARADES = '1r4k1/3r2n1/8/3Q4/q3N3/8/8/4R1K1 w - - 0 1'

function search(fen: string) {
  return searchBestMove(fen, { depth: 1, timeMs: 5000 })
}

describe('quiescence : échec à l\'entrée de quiesce()', () => {
  it('FEN de test : position légale, noir en échec après Cf6+, aucune capture noire', () => {
    const g = new Chess(FEN_MATE)
    expect(g.moves({ verbose: true }).some((m) => m.lan === 'e4f6')).toBe(true)
    g.move('e4f6')
    expect(g.isCheck()).toBe(true)
    const moves = g.moves({ verbose: true })
    // aucune capture noire pour parer l'échec du cavalier
    expect(moves.every((m) => !m.captured)).toBe(true)
    expect(moves.map((m) => m.lan)).toEqual(['g8f8'])
  })

  it('FEN parades : deux parades calmes (Rf8 et Kh8), aucune capture', () => {
    const g = new Chess(FEN_PARADES)
    g.move('e4f6')
    expect(g.isCheck()).toBe(true)
    const moves = g.moves({ verbose: true })
    expect(moves.every((m) => !m.captured)).toBe(true)
    expect(new Set(moves.map((m) => m.lan))).toEqual(new Set(['g8f8', 'g8h8']))
  })

  it('échec et mat à l\'entrée de quiescence : le mat est trouvé (score ≥ 90000)', () => {
    const res = search(FEN_MATE)
    expect(res.bestMoveUci).toBe('e4f6')
    expect(res.scoreCp ?? 0).toBeGreaterThanOrEqual(90000)
  })

  it('échec avec parades calmes : la meilleure parade est trouvée, pas de faux mat', () => {
    const res = search(FEN_PARADES)
    expect(res.bestMoveUci).toBe('e4f6')
    const score = res.scoreCp ?? 0
    // La tour d7 est bien gagnée, mais la position reste matériellement
    // déséquilibrée au départ (deux tours noires) : un score négatif n'est
    // pas un échec, seul un faux mat le serait.
    expect(score).toBeGreaterThan(-300)
    expect(score).toBeLessThan(90000) // mais Kh8 évite le mat : pas de mat annoncé
  })

  it('timeout : une recherche avortée se termine proprement (pas d\'écriture TT incomplète)', () => {
    // Date.now : le 1er appel fixe la deadline, les suivants la dépassent
    // déjà → abort immédiat au milieu de la recherche. Le résultat doit
    // rester utilisable et la recherche suivante (TT réinitialisée) inchangée.
    let calls = 0
    vi.spyOn(Date, 'now').mockImplementation(() => (calls++ === 0 ? 1_000_000 : 9_000_000))
    const res = searchBestMove(FEN_PARADES, { depth: 5, timeMs: 10 })
    vi.restoreAllMocks()
    expect(res.bestMoveUci).toBeTruthy()
    const again = search(FEN_PARADES)
    expect(again.bestMoveUci).toBe('e4f6')
  })
})
