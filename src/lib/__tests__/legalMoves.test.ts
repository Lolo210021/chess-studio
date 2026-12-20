import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { materialBalance, materialScore, tryMove, validateFen, validatePosition } from '../chessUtils'

const legal = (fen: string, uci: string) => {
  const g = new Chess(fen)
  try {
    g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    return true
  } catch {
    return false
  }
}

describe('Audit des coups légaux — règles spéciales', () => {
  it('la position initiale propose exactement 20 coups', () => {
    expect(new Chess().moves()).toHaveLength(20)
  })

  it('autorise le roque quand les droits et les cases sont libres', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
    expect(legal(fen, 'e1g1')).toBe(true)
    expect(legal(fen, 'e1c1')).toBe(true)
  })

  it('interdit le roque à travers une case attaquée', () => {
    // La tour noire en f8 attaque f1 : le roi ne peut pas traverser f1.
    const fen = 'r3kr2/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
    expect(legal(fen, 'e1g1')).toBe(false)
    expect(legal(fen, 'e1c1')).toBe(true)
  })

  it('interdit le roque en échec', () => {
    // La tour noire en e2 donne échec au roi blanc en e1.
    const fen = '4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1'
    expect(legal(fen, 'e1g1')).toBe(false)
    expect(legal(fen, 'e1c1')).toBe(false)
  })

  it('interdit le roque sans droit de roque', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w - - 0 1'
    expect(legal(fen, 'e1g1')).toBe(false)
    expect(legal(fen, 'e1c1')).toBe(false)
  })

  it('autorise la prise en passant immédiate et retire le pion capturé', () => {
    const fen = '8/8/8/3pP3/8/8/8/4K2k w - d6 0 1'
    const g = new Chess(fen)
    const mv = g.move({ from: 'e5', to: 'd6' })
    expect(mv.flags).toContain('e')
    expect(g.get('d5')).toBeUndefined()
  })

  it('interdit la prise en passant quand le roi serait exposé (pion cloué)', () => {
    const fen = '8/8/8/K2pP2r/8/8/8/7k w - d6 0 1'
    expect(legal(fen, 'e5d6')).toBe(false)
  })

  it('interdit la prise en passant si la cible est absente ou décalée', () => {
    // Pions présents (e5 blanc, d5 noir) mais case e.p. « c6 » : aucun double
    // pas ne l’a créée, donc e5d6 est un déplacement diagonal vers le vide.
    expect(legal('8/8/8/3pP3/8/8/8/4K2k w - c6 0 1', 'e5d6')).toBe(false)
    // Sans case e.p., d6 est vide : le coup reste illégal.
    expect(legal('8/8/8/3pP3/8/8/8/4K2k w - - 0 1', 'e5d6')).toBe(false)
    // La case e.p. seule ne crée pas un pion : rien à déplacer depuis e5.
    expect(legal('8/8/8/3p4/8/8/8/4K2k w - d6 0 1', 'e5d6')).toBe(false)
  })

  it('accepte les quatre promotions et crée la bonne pièce', () => {
    const fen = '8/P7/8/8/8/8/8/4K2k w - - 0 1'
    for (const piece of ['q', 'r', 'b', 'n'] as const) {
      const g = new Chess(fen)
      g.move({ from: 'a7', to: 'a8', promotion: piece })
      expect(g.get('a8')?.type).toBe(piece)
    }
  })

  it('interdit de déplacer une pièce clouée qui exposerait le roi', () => {
    const fen = 'k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1'
    expect(legal(fen, 'e2d2')).toBe(false)
    // Capturer la tour sur l’axe reste légal.
    expect(legal(fen, 'e2e8')).toBe(true)
  })

  it('en échec, seules les réponses qui sortent de l’échec sont légales', () => {
    const g = new Chess('k3r3/8/8/8/8/8/8/4K3 w - - 0 1')
    const moves = g.moves({ verbose: true })
    expect(moves.length).toBeGreaterThan(0)
    for (const m of moves) {
      const after = new Chess(g.fen())
      after.move(m)
      expect(after.inCheck()).toBe(false)
    }
  })

  it('refuse un coup illégal sans modifier la position', () => {
    const g = new Chess()
    const before = g.fen()
    expect(tryMove(g, 'e2e5')).toBeNull()
    expect(g.fen()).toBe(before)
  })
})

describe('Matériel capturé', () => {
  it('calcule les captures par camp et l’avantage de la position', () => {
    const g = new Chess()
    g.move('e4'); g.move('d5'); g.move('exd5')
    const summary = materialBalance(g.history({ verbose: true }) as never)
    expect(summary.byWhite).toEqual(['p'])
    expect(summary.byBlack).toEqual([])
    expect(materialScore(g.fen())).toBe(1)
  })

  it('vaut zéro au départ', () => {
    expect(materialScore(new Chess().fen())).toBe(0)
  })
})

describe('Audit des positions — validatePosition', () => {
  it('accepte la position initiale', () => {
    expect(validatePosition(new Chess().fen())).toBeNull()
  })

  it('refuse un roi manquant', () => {
    expect(validatePosition('8/8/8/8/8/8/8/4K3 w - - 0 1')).toMatch(/roi noir/)
  })

  it('refuse deux rois du même camp', () => {
    expect(validatePosition('4k3/8/8/8/8/8/8/4K2K w - - 0 1')).toMatch(/exactement un roi blanc/)
  })

  it('refuse un pion sur la dernière rangée', () => {
    expect(validatePosition('P6k/8/8/8/8/8/8/4K3 w - - 0 1')).toMatch(/pion/)
  })

  it('refuse une position où le camp qui ne joue pas est en échec', () => {
    expect(validatePosition('4k3/8/8/8/8/8/8/4R1K1 w - - 0 1')).toMatch(/ne doit pas jouer/)
  })

  it('accepte le camp au trait en échec (il doit répondre)', () => {
    expect(validatePosition('4k3/8/8/8/8/8/8/4R1K1 b - - 0 1')).toBeNull()
  })

  it('refuse un FEN syntaxiquement invalide', () => {
    expect(validateFen('pas un fen')).toMatch(/FEN/)
  })

  it('refuse les rois adjacents', () => {
    expect(validatePosition('8/8/8/8/8/8/4k3/4K3 w - - 0 1')).toMatch(/ne doit pas jouer/)
  })

  it('accepte un FEN légal avec prise en passant disponible', () => {
    // Le pion blanc f4 vient de jouer f2-f4 : les noirs peuvent prendre e.p.
    expect(validatePosition('4k3/8/8/8/4pP2/8/8/4K3 b - f3 0 1')).toBeNull()
    // Symétrique : le pion noir d5 vient de jouer d7-d5.
    expect(validatePosition('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1')).toBeNull()
  })

  it('refuse une case e.p. sans pion adverse derrière', () => {
    expect(validatePosition('4k3/8/8/8/4p3/8/8/4K3 b - f3 0 1')).toMatch(/passant/)
  })

  it('refuse une case e.p. sans pion capable de capturer', () => {
    expect(validatePosition('4k3/8/8/8/5P2/8/8/4K3 b - f3 0 1')).toMatch(/passant/)
  })

  it('refuse une case e.p. sur la mauvaise rangée pour le trait', () => {
    expect(validatePosition('4k3/8/8/8/4pP2/8/8/4K3 b - f6 0 1')).toMatch(/passant/)
    expect(validatePosition('4k3/8/8/8/4pP2/8/8/4K3 w - f3 0 1')).toMatch(/passant/)
  })
})
