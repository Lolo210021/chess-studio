import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { reviewGame, accuracyFromAcpl, evalToWhiteCp } from '../gameReview'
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

function analyzeMap(entries: Record<string, { cp: number | null; best: string | null; mate?: number | null }>) {
  return async (fen: string): Promise<EngineAnalysis | null> => {
    const e = entries[fen]
    return e ? analysis(fen, e.cp, e.best, e.mate ?? null) : null
  }
}

function fens(moves: string[]): string[] {
  const g = new Chess()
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
        [f[0]]: { cp: 20, best: 'e2e4' },
        [f[1]]: { cp: 20, best: 'e7e5' },
        [f[2]]: { cp: 20, best: 'g1f3' },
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
        [f[0]]: { cp: 25, best: 'a2a3' },
        [f[1]]: { cp: 25, best: 'a7a6' },
        [f[2]]: { cp: 25, best: 'd2d4' },
        [f[3]]: { cp: -180, best: 'g8f6' },
      }),
    })
    expect(review.moves[0].classification).toBe('meilleur')
    expect(review.moves[1].classification).toBe('meilleur')
    expect(review.moves[2].lossCp).toBeGreaterThan(150)
    expect(['erreur', 'gaffe']).toContain(review.moves[2].classification)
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

  it('la précision décroît avec la perte moyenne', () => {
    expect(accuracyFromAcpl(0)).toBe(100)
    expect(accuracyFromAcpl(50)).toBeLessThan(90)
    expect(accuracyFromAcpl(200)).toBeLessThan(40)
  })
})
