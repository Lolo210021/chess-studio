import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { classifyMove, parsePgn, replaySan, uciToMove, validateFen, validatePosition, gameStatus, fenToBoard } from '../chessUtils'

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

describe('validatePosition (audit de légalité)', () => {
  it('accepte une position légale et une prise en passant cohérente', () => {
    expect(validatePosition('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')).toBeNull()
    // Les noirs viennent de jouer d7d5 : la case d6 est une cible e.p. valide.
    expect(validatePosition('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3')).toBeNull()
  })

  it('rejette une case e.p. incompatible avec le trait', () => {
    // Trait aux noirs mais cible e.p. en 6e rangée (réservée aux blancs).
    const res = validatePosition('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR b KQkq d6 0 3')
    expect(res).toMatch(/prise en passant incohérente/i)
  })

  it('rejette une case e.p. sans pion adverse derrière', () => {
    const res = validatePosition('k7/8/8/8/3p4/8/8/K7 w - d6 0 1')
    expect(res).toMatch(/prise en passant incohérente/i)
  })

  it('rejette une case e.p. sans pion capable de capturer', () => {
    // Pion noir en d5 présent, mais aucun pion blanc en c5/e5.
    const res = validatePosition('k7/8/8/3p4/8/8/8/K7 w - d6 0 1')
    expect(res).toMatch(/prise en passant incohérente/i)
  })

  it('rejette les positions avec un nombre de rois incorrect', () => {
    expect(validatePosition('8/8/8/8/8/8/8/K6K w - - 0 1')).toMatch(/roi blanc/)
    expect(validatePosition('8/8/8/8/8/8/8/7k w - - 0 1')).toMatch(/roi blanc/)
    expect(validatePosition('K7/8/8/8/8/8/8/8 w - - 0 1')).toMatch(/roi noir/)
  })

  it('rejette les pions sur la première ou la dernière rangée', () => {
    expect(validatePosition('P7/8/8/8/8/8/8/K6k w - - 0 1')).toMatch(/première ou la dernière rangée/)
    expect(validatePosition('k6K/8/8/8/8/8/8/p7 w - - 0 1')).toMatch(/première ou la dernière rangée/)
  })

  it('rejette une position où le camp qui ne doit pas jouer est en échec', () => {
    // La tour blanche en e2 donne déjà échec au roi noir en e8 alors que
    // ce sont les blancs qui doivent jouer : position impossible.
    const res = validatePosition('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1')
    expect(res).toMatch(/camp qui ne doit pas jouer est en échec/)
  })

  it('rejette un FEN tronqué', () => {
    expect(validatePosition('8/8/8 w')).toMatch(/4 champs/)
    expect(validatePosition('8/8/8 w - -')).toMatch(/FEN invalide/)
  })
})
