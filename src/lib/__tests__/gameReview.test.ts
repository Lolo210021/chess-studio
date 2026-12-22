import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import {
  reviewGame,
  accuracyFromAcpl,
  evalToWhiteCp,
  classifyMove,
  winPercentFromCp,
  moveAccuracyPercent,
} from '../gameReview'
import type { EngineAnalysis } from '../../types'

const analysis = (fen: string, scoreCp: number | null, best: string | null, mateIn: number | null = null): EngineAnalysis => ({
  fen,
  scoreCp,
  mateIn,
  depth: 12,
  bestMoveUci: best,
  pvSan: [],
  engineName: 'Stockfish 10 (test)',
})

interface FakeLine { cp: number | null; best: string | null; mate?: number | null }
function analyzeMap(entries: Record<string, FakeLine[]>) {
  return async (fen: string): Promise<EngineAnalysis[] | null> => {
    const lines = entries[fen]
    if (!lines) return null
    return lines.map((l) => analysis(fen, l.cp, l.best, l.mate ?? null))
  }
}

function fens(moves: string[], startFen?: string): string[] {
  const g = startFen ? new Chess(startFen) : new Chess()
  const out = [g.fen()]
  for (const m of moves) { g.move(m); out.push(g.fen()) }
  return out
}

describe('revue de partie', () => {
  it('classe les coups théoriques sans les compter dans la précision', async () => {
    const moves = ['e4', 'e5']
    const f = fens(moves)
    const review = await reviewGame({
      moves,
      analyze: analyzeMap({
        [f[0]]: [{ cp: 20, best: 'e2e4' }],
        [f[1]]: [{ cp: 20, best: 'e7e5' }],
        [f[2]]: [{ cp: 20, best: 'g1f3' }],
      }),
    })
    expect(review.moves.every((m) => m.classification === 'theorie')).toBe(true)
    expect(review.moves.every((m) => m.book)).toBe(true)
    expect(review.white.counts.theorie).toBe(1)
    expect(review.black.counts.theorie).toBe(1)
  })

  it('détecte une erreur par perte d’évaluation et calcule la précision', async () => {
    const moves = ['a3', 'a6', 'h4']
    const f = fens(moves)
    const review = await reviewGame({
      moves,
      analyze: analyzeMap({
        [f[0]]: [{ cp: 25, best: 'a2a3' }],
        [f[1]]: [{ cp: 25, best: 'a7a6' }],
        [f[2]]: [{ cp: 25, best: 'd2d4' }],
        [f[3]]: [{ cp: -180, best: 'g8f6' }],
      }),
    })
    expect(review.moves[0].classification).toBe('meilleur')
    expect(review.moves[1].classification).toBe('meilleur')
    expect(review.moves[2].lossCp).toBeGreaterThan(150)
    // -180 pour les blancs : perdant de l'avantage mais pas perdant (< -200).
    expect(review.moves[2].classification).toBe('erreur')
    expect(review.white.accuracy).toBeLessThan(90)
  })

  it('n’invente pas de score quand le moteur manque', async () => {
    const moves = ['a3']
    const review = await reviewGame({ moves, analyze: async () => null })
    expect(review.complete).toBe(false)
    expect(review.moves[0].classification).toBe('inconnu')
  })

  it('convertit les mats du point de vue des blancs', () => {
    const start = new Chess().fen()
    const blackToMove = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    expect(evalToWhiteCp(analysis(start, null, null, 3), start)).toBeGreaterThan(90000)
    // mateIn est déjà normalisé « blancs » : -3 = les noirs matent.
    expect(evalToWhiteCp(analysis(blackToMove, null, null, -3), blackToMove)).toBeLessThan(-90000)
  })

  it('la précision décroît avec la perte moyenne (formule historique conservée)', () => {
    expect(accuracyFromAcpl(0)).toBe(100)
    expect(accuracyFromAcpl(50)).toBeLessThan(90)
    expect(accuracyFromAcpl(200)).toBeLessThan(40)
  })

  it('classe un coup forcé sans le compter dans la précision', async () => {
    // Position à un seul coup légal pour les blancs : le roi est en échec par
    // Ta1, g1 est couvert par le pion h2, h2 par le pion g3 — seul Kg2 reste.
    const startFen = '7k/8/8/8/8/6p1/7p/r6K w - - 0 1'
    const probe = new Chess(startFen)
    const legalMoves = probe.moves()
    expect(legalMoves).toEqual(['Kg2']) // vérifié : le seul coup légal
    const f = fens(['Kg2', 'Kg7'], startFen)
    const review = await reviewGame({
      startFen,
      moves: ['Kg2', 'Kg7'],
      analyze: analyzeMap({
        [f[0]]: [{ cp: -800, best: null }],
        [f[1]]: [{ cp: -800, best: null }],
        [f[2]]: [{ cp: -800, best: null }],
      }),
    })
    expect(review.moves[0].classification).toBe('force')
    expect(review.moves[0].forced).toBe(true)
    expect(review.moves[0].lossCp).toBe(0)
    // Un coup forcé n'est pas une décision : il ne compte pas dans la précision.
    expect(review.white.accuracy).toBe(100)
  })

  it('la précision repose sur les chances de victoire (formule Lichess)', () => {
    expect(winPercentFromCp(0)).toBe(50)
    expect(winPercentFromCp(200)).toBeGreaterThan(60)
    expect(moveAccuracyPercent(50, 50)).toBeGreaterThan(99) // aucun drop
    expect(moveAccuracyPercent(100, 0)).toBeLessThan(20) // tout l'avantage perdu
  })
})

describe('classification — sémantique voulue', () => {
  it('un sacrifice évident n’est PAS brillant', () => {
    const cls = classifyMove({
      loss: 0, best: true, sacrifice: true, hardToFind: false,
      evalBeforeMover: 40, evalAfterMover: 60,
    })
    expect(cls).toBe('meilleur') // sacrifice intelligent mais facile à voir
  })

  it('un sacrifice silencieux et difficile à trouver qui reste gagnant est brillant', () => {
    const cls = classifyMove({
      loss: 0, best: true, sacrifice: true, hardToFind: true,
      evalBeforeMover: 40, evalAfterMover: 60,
    })
    expect(cls).toBe('brillant')
  })

  it('un sacrifice qui rend perdant est une gaffe, pas un brillant', () => {
    const cls = classifyMove({
      loss: 500, best: true, sacrifice: true, hardToFind: true,
      evalBeforeMover: 40, evalAfterMover: -400,
    })
    expect(cls).toBe('gaffe')
  })

  it('la gaffe est le coup qui rend la position perdante', () => {
    expect(classifyMove({ loss: 320, evalBeforeMover: 30, evalAfterMover: -290 })).toBe('gaffe')
    // Déjà perdant avant : on ne re-gaffe pas, la perte reste une erreur.
    expect(classifyMove({ loss: 320, evalBeforeMover: -300, evalAfterMover: -620 })).not.toBe('gaffe')
  })

  it('l’erreur donne un avantage net à l’adversaire sans rendre perdant', () => {
    expect(classifyMove({ loss: 150, evalBeforeMover: 0, evalAfterMover: -150 })).toBe('erreur')
    expect(classifyMove({ loss: 100, evalBeforeMover: 20, evalAfterMover: -80 })).toBe('erreur')
  })

  it('le très bon coup rend la position gagnante', () => {
    const cls = classifyMove({ loss: 0, best: true, evalBeforeMover: 80, evalAfterMover: 300 })
    expect(cls).toBe('excellent')
  })

  it('le très bon coup est aussi le seul bon coup (2ᵉ ligne bien plus mauvaise)', () => {
    const cls = classifyMove({ loss: 0, best: true, altLoss: 250, evalBeforeMover: 10, evalAfterMover: 10 })
    expect(cls).toBe('excellent')
    // Un meilleur coup avec une 2ᵉ ligne correcte reste « meilleur ».
    const plain = classifyMove({ loss: 0, best: true, altLoss: 40, evalBeforeMover: 10, evalAfterMover: 10 })
    expect(plain).toBe('meilleur')
  })

  it('le coup forcé n’est ni excellent ni gaffe : il n’y a pas de choix', () => {
    expect(classifyMove({ forced: true, loss: 400, evalBeforeMover: 0, evalAfterMover: -400 })).toBe('force')
    expect(classifyMove({ book: true, forced: true, loss: 0 })).toBe('theorie')
  })

  it('le bon coup est neutre : il ne fait pas progresser mais n’abîme rien', () => {
    expect(classifyMove({ loss: 30, evalBeforeMover: 20, evalAfterMover: 15 })).toBe('bon')
    expect(classifyMove({ loss: 0, best: false, evalBeforeMover: 20, evalAfterMover: 20 })).toBe('bon')
  })

  it('l’imprécision est le croisement bon coup / erreur : léger avantage à l’adversaire', () => {
    expect(classifyMove({ loss: 70, evalBeforeMover: 30, evalAfterMover: -40 })).toBe('imprecision')
    expect(classifyMove({ loss: 99, evalBeforeMover: 30, evalAfterMover: -69 })).toBe('imprecision')
  })

  it('un mat trouvé et joué reste le meilleur coup ; un mat raté est un coup manqué', () => {
    expect(classifyMove({ loss: 0, best: true, mateAfter: true, evalBeforeMover: 0, evalAfterMover: 99900 })).toBe('meilleur')
    expect(classifyMove({ loss: 200, mateBefore: true, evalBeforeMover: 99900, evalAfterMover: 0 })).toBe('coupManque')
  })
})
