/**
 * Non-régression — normalisation `mateIn` de l'adaptateur UCI générique.
 *
 * Le protocole UCI exprime `score mate N` du point de vue du **camp au trait**.
 * Le contrat `EngineAnalysis` (src/types) exprime `mateIn` du point de vue des
 * **blancs** (> 0 = les blancs matent). `UciEngine` publiant `res.mateIn` brut,
 * un mat noir s'affichait comme un mat blanc dans la page Analyse ; Stockfish et
 * le moteur simple appliquaient déjà `mateInToWhite`.
 *
 * Aucun binaire WASM n'est chargé : on injecte un worker factice qui rejoue de
 * vraies lignes `info` / `bestmove` UCI dans le parseur de l'adaptateur.
 */
import { describe, expect, it } from 'vitest'
import { UciEngine } from '../externalEngines'

interface UciInternals {
  available: boolean
  worker: Worker | null
  handleLine: (line: string) => void
}

/** Monte un UciEngine sur un worker factice qui répond `lines` à `go`. */
function engineWithLines(lines: string[]): UciEngine {
  const engine = new UciEngine('fake/engine.js', 'Moteur UCI de test')
  const internals = engine as unknown as UciInternals
  internals.available = true
  internals.worker = {
    postMessage: (message: string) => {
      if (!message.startsWith('go')) return
      for (const line of lines) internals.handleLine(line)
    },
    terminate: () => undefined,
  } as unknown as Worker
  return engine
}

const BLACK_TO_MOVE = '4r1k1/8/8/8/8/8/5PPP/6K1 b - - 0 1'
const WHITE_TO_MOVE = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'

describe('UciEngine — mateIn en perspective blanche', () => {
  it('mat annoncé par les noirs au trait → mateIn négatif', async () => {
    const engine = engineWithLines([
      'info depth 5 score mate 3 pv e8e1 g1f2',
      'bestmove e8e1',
    ])
    const [line] = await engine.analyzePosition(BLACK_TO_MOVE, { timeMs: 100 })
    expect(line.mateIn).toBe(-3)
    expect(line.scoreCp).toBeNull()
    expect(line.depth).toBe(5)
    expect(line.bestMoveUci).toBe('e8e1')
  })

  it('mat annoncé par les blancs au trait → mateIn positif', async () => {
    const engine = engineWithLines([
      'info depth 4 score mate 1 pv a1a8',
      'bestmove a1a8',
    ])
    const [line] = await engine.analyzePosition(WHITE_TO_MOVE, { timeMs: 100 })
    expect(line.mateIn).toBe(1)
  })

  it('mat subi (score mate négatif) : le signe est inversé aussi', async () => {
    const engine = engineWithLines([
      'info depth 6 score mate -2 pv a1a2',
      'bestmove a1a2',
    ])
    const [line] = await engine.analyzePosition(WHITE_TO_MOVE, { timeMs: 100 })
    // Les blancs au trait sont matés en 2 → -2 du point de vue blancs.
    expect(line.mateIn).toBe(-2)
  })

  it('un score cp reste en perspective blanche et mateIn reste null', async () => {
    const engine = engineWithLines([
      'info depth 3 score cp 42 pv a1a8 g8h7',
      'bestmove a1a8',
    ])
    const [line] = await engine.analyzePosition(BLACK_TO_MOVE, { timeMs: 100 })
    expect(line.mateIn).toBeNull()
    // Noirs au trait, +42 pour le camp au trait → -42 pour les blancs.
    expect(line.scoreCp).toBe(-42)
  })

  it('EngineResult (getBestMove) reste en perspective du camp au trait', async () => {
    const engine = engineWithLines([
      'info depth 5 score mate 3 pv e8e1 g1f2',
      'bestmove e8e1',
    ])
    const res = await engine.getBestMove(BLACK_TO_MOVE, { timeMs: 100 })
    // Contrat brut du protocole UCI : +3 = le camp au trait mate en 3.
    expect(res.mateIn).toBe(3)
    expect(res.scoreCp).toBeNull()
  })
})
