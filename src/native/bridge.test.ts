import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { findBestMove } from '../engine/simpleEngine'
import { mateInToWhite, perspectiveToWhite } from '../engine/workerClient'
import './bridge'

/**
 * Parité pont natif / moteur web : l'app Swift consomme CSAnalyze,
 * CSAnalyzeWholeGame et CSClassify. Les conventions doivent être identiques à
 * SimpleEngine.analyzePosition (score et mat du point de vue des blancs) et à
 * la revue web (perte mesurée entre la position avant et après le coup).
 */

interface BridgeLine {
  fen: string
  scoreCp: number | null
  mateIn: number | null
  depth: number
  bestMoveUci: string | null
  pvSan: string[]
  engineName: string
}

interface BridgeMove {
  ply: number
  san: string
  classification: string
  lossCp: number | null
  whiteScore: number | null
  label: string
}

interface BridgeSingleMove {
  fenBefore: string
  fenAfter: string
  san: string
  turnWhite: boolean
  classification: string
  lossCp: number | null
  whiteScore: number | null
  label: string
  ok: boolean
}

interface BridgeSurface {
  CSAnalyze: (fen: string, depth?: number, timeMs?: number, multipv?: number) => BridgeLine[]
  CSAnalyzeWholeGame: (pgn: string, depth?: number, timeMs?: number, maxPlies?: number) => BridgeMove[] | null
  CSClassify: (
    startFen: string | null, sans: string[], prevWhiteScore: number, depth?: number, timeMs?: number
  ) => BridgeSingleMove
}

const bridge = globalThis as unknown as BridgeSurface

const DEPTH = 2
const BUDGET = 1500

/** Ligne principale telle que la construit SimpleEngine.analyzePosition. */
function engineMain(fen: string) {
  const res = findBestMove(fen, { depth: DEPTH, timeMs: BUDGET, multipv: 3 })
  return {
    scoreCp: res.mateIn != null ? null : perspectiveToWhite(res.scoreCp, fen),
    mateIn: mateInToWhite(res.mateIn, fen),
    bestMoveUci: res.bestMoveUci,
  }
}

const MATE_BLANC = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'       // Ra8#
const MATE_NOIR = '4k3/r7/8/8/8/8/5PPP/6K1 b - - 0 1'        // Ra1#

describe('CSAnalyze — conventions de signe', () => {
  it('mat blanc : mateIn positif, identique à SimpleEngine', () => {
    const [main] = bridge.CSAnalyze(MATE_BLANC, DEPTH, BUDGET)
    expect(main.mateIn).toBeGreaterThan(0)
    expect(main.scoreCp).toBeNull()
    expect(main).toMatchObject(engineMain(MATE_BLANC))
  })

  it('mat noir : mateIn négatif (le moteur brut renvoie +1 du point de vue du trait)', () => {
    const brut = findBestMove(MATE_NOIR, { depth: DEPTH, timeMs: BUDGET })
    expect(brut.mateIn).toBeGreaterThan(0) // brut : les noirs matent
    const [main] = bridge.CSAnalyze(MATE_NOIR, DEPTH, BUDGET)
    expect(main.mateIn).toBe(-brut.mateIn!)
    expect(main).toMatchObject(engineMain(MATE_NOIR))
  })

  it('les variantes secondaires n’inventent pas de mat', () => {
    const lines = bridge.CSAnalyze('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', DEPTH, BUDGET)
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines.slice(1)) expect(line.mateIn).toBeNull()
  })
})

describe('CSAnalyzeWholeGame — classification réelle', () => {
  it('détecte une gaffe noire (mat du berger)', () => {
    const rows = bridge.CSAnalyzeWholeGame('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#', DEPTH, BUDGET)!
    expect(rows).not.toBeNull()
    expect(rows.map((r) => r.san)).toEqual(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'])
    const gaffe = rows.find((r) => r.san === 'Nf6')!
    expect(gaffe.classification).toBe('gaffe')
    expect(gaffe.lossCp).toBeGreaterThan(250)
    const mat = rows.find((r) => r.san === 'Qxf7#')!
    expect(mat.classification).toBe('bon')
    expect(mat.lossCp).toBe(0)
  })

  it('un mat noir est un gain pour les noirs, pas une perte', () => {
    const rows = bridge.CSAnalyzeWholeGame('1. f3 e5 2. g4 Qh4#', DEPTH, BUDGET)!
    expect(rows.map((r) => r.san)).toEqual(['f3', 'e5', 'g4', 'Qh4#'])
    // g4?? offre un mat en 1 : c'est la gaffe blanche.
    expect(rows.find((r) => r.san === 'g4')!.classification).toBe('gaffe')
    // Qh4# mate : aucun matériel perdu pour les noirs.
    expect(rows.find((r) => r.san === 'Qh4#')!.classification).toBe('bon')
  })

  it('le premier coup est évalué depuis la position initiale, pas contre 0', () => {
    const rows = bridge.CSAnalyzeWholeGame('1. e4 e5', DEPTH, BUDGET)!
    // Aucune perte réelle sur le premier coup : l'écart vient seulement du
    // bruit d'évaluation entre deux positions, pas d'une comparaison à zéro.
    expect(rows[0].lossCp).toBeLessThan(50)
    expect(rows[0].classification).toBe('bon')
    expect(Math.abs(rows[0].whiteScore ?? 0)).toBeLessThan(200)
  })
})

describe('CSClassify — position avant le coup', () => {
  const sans = ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6']

  it('analyse la position AVANT le coup courant (parité avec la partie entière)', () => {
    const before = new Chess()
    for (const san of sans.slice(0, -1)) before.move(san)
    const after = new Chess(before.fen())
    after.move('Nf6')
    const result = bridge.CSClassify(null, sans, 0, DEPTH, BUDGET)
    expect(result.ok).toBe(true)
    expect(result.fenBefore).toBe(before.fen())
    expect(result.fenAfter).toBe(after.fen())
    expect(result.turnWhite).toBe(false)
  })

  it('classe la gaffe noire comme la revue de partie', () => {
    const result = bridge.CSClassify(null, sans, 0, DEPTH, BUDGET)
    const rows = bridge.CSAnalyzeWholeGame('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#', DEPTH, BUDGET)!
    const revue = rows.find((r) => r.san === 'Nf6')!
    expect(result.classification).toBe(revue.classification)
    expect(result.classification).toBe('gaffe')
    expect(result.lossCp).toBe(revue.lossCp)
  })

  it('refuse proprement un coup illégal', () => {
    const result = bridge.CSClassify(null, ['e4', 'e5', 'Kf5'], 0, DEPTH, BUDGET)
    expect(result.ok).toBe(false)
    expect(result.classification).toBe('inconnu')
  })
})
