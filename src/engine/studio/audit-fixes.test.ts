/**
 * Non-régression audit 0.8.1 — contrats de recherche et d'évaluation.
 *
 *  E4 : `runBenchmark` ignorait la personnalité et publiait la profondeur
 *       demandée au lieu de la profondeur atteinte.
 *  E5 : `evaluate()` par défaut notait les positions terminales comme une
 *       position ordinaire (mat ≈ +10, pat ≈ +11 au lieu de ±100000 / 0).
 *  E6 : les variantes MultiPV de mat restaient en centipawns (`mateIn` null).
 *  E7 : `evalForTurn` n'appelait pas `evaluate` avec un rng : le bruit des
 *       personnalités creatif/romantique n'était jamais appliqué.
 *  E8 : une position déjà matée publiait `mateIn = 0`, sans signe ; elle
 *       publie désormais -1 du point de vue du camp au trait, ce qui devient
 *       +1/-1 en perspective blanche selon le trait.
 *  Plus : une itération racine interrompue ne doit jamais publier ses bornes
 *       partielles comme un classement exact.
 */
import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { BENCHMARK_FENS, StudioEngine, runBenchmark } from './engine'
import { searchBestMove } from './search'
import { createContext, evalForTurn } from './searchCore'
import { evaluate } from './evaluation'
import { TranspositionTable } from './transposition'
import { TimeManager } from './time'
import { mateInToWhite, SimpleEngine } from '../workerClient'
import type { SearchOptions } from '../types'
import type { StudioBenchmark } from './types'

const KIWI = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'
const MATE_WHITE_TO_MOVE = '7k/6Q1/6K1/8/8/8/8/8 w - - 0 1'
const MATED_BLACK_TO_MOVE = '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'
const FOOLS_MATE_WHITE_TO_MOVE = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 0 1'

describe('E5 — évaluation terminale par défaut', () => {
  it('une position matée vaut ±100000 selon le camp maté', () => {
    const blackMated = new Chess(MATED_BLACK_TO_MOVE)
    expect(blackMated.isCheckmate()).toBe(true)
    expect(evaluate(blackMated)).toBe(100000) // les noirs sont matés

    const whiteMated = new Chess(FOOLS_MATE_WHITE_TO_MOVE)
    expect(whiteMated.isCheckmate()).toBe(true)
    expect(evaluate(whiteMated)).toBe(-100000) // les blancs sont matés
  })

  it('un pat vaut 0, pas un avantage matériel', () => {
    const stalemate = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    expect(stalemate.isStalemate()).toBe(true)
    expect(evaluate(stalemate)).toBe(0)
  })
})

describe('E8 — contrat mateIn sur position déjà matée', () => {
  it('le camp au trait est maté : mateIn -1 (perspective du trait)', () => {
    const blackMated = searchBestMove(MATED_BLACK_TO_MOVE, { depth: 2, timeMs: 300 })
    expect(blackMated.mateIn).toBe(-1)
    expect(blackMated.scoreCp).toBeLessThan(0)
    expect(mateInToWhite(blackMated.mateIn, MATED_BLACK_TO_MOVE)).toBe(1) // les blancs ont maté

    const whiteMated = searchBestMove(FOOLS_MATE_WHITE_TO_MOVE, { depth: 2, timeMs: 300 })
    expect(whiteMated.mateIn).toBe(-1)
    expect(mateInToWhite(whiteMated.mateIn, FOOLS_MATE_WHITE_TO_MOVE)).toBe(-1) // les noirs ont maté
  })
})

describe('E6 — lignes MultiPV de mat', () => {
  it('chaque variante de mat publie mateIn (#N), pas seulement des centipawns', async () => {
    const engine = new StudioEngine()
    const lines = await engine.analyzePosition(MATE_WHITE_TO_MOVE, { depth: 2, timeMs: 1500 })
    expect(lines.length).toBeGreaterThan(1)
    const secondary = lines.slice(1)
    expect(secondary.length).toBeGreaterThan(0)
    for (const line of secondary) {
      // Toutes les variantes de cette position donnent mat en 1 aux blancs.
      expect(line.mateIn, `variante ${line.bestMoveUci} sans mateIn`).toBe(1)
    }
  })

  it('le repli fil principal du moteur simple publie aussi mateIn sur les variantes', async () => {
    const engine = new SimpleEngine()
    ;(engine as unknown as { workerBroken: boolean }).workerBroken = true
    const lines = await engine.analyzePosition(MATE_WHITE_TO_MOVE, { depth: 2, timeMs: 600 })
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) expect(line.mateIn, `ligne ${line.bestMoveUci}`).toBe(1)
  })
})

describe('E7 — bruit des personnalités actif', () => {
  function contextWithRng(personality: 'creatif' | 'romantique', rng: () => number) {
    const time = new TimeManager()
    time.start(0)
    return createContext(personality, new TranspositionTable(), time, rng)
  }

  it('evalForTurn consomme le rng du contexte et applique le bruit', () => {
    const game = new Chess('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 0 1')
    let calls = 0
    const noisy = evalForTurn(contextWithRng('creatif', () => { calls++; return 0.999 }), game)
    const quiet = evalForTurn(contextWithRng('creatif', () => 0.5), game)
    expect(calls).toBeGreaterThan(0)
    // Écart attendu : bruit 18 cp × (0.999 − 0.5) × 2 ≈ +18.
    expect(noisy).not.toBe(quiet)
    expect(Math.abs(noisy - quiet)).toBeGreaterThanOrEqual(10)
  })

  it('romantique (bruit 8) est aussi sensible au rng', () => {
    const game = new Chess('4k3/8/8/8/8/8/8/4K3 w - - 0 1')
    const noisy = evalForTurn(contextWithRng('romantique', () => 0.999), game)
    const quiet = evalForTurn(contextWithRng('romantique', () => 0.5), game)
    expect(noisy).not.toBe(quiet)
  })
})

describe('E4 — benchmark mesuré', () => {
  it('transmet la personnalité et publie la profondeur atteinte (cible conservée)', async () => {
    const optionsSeen: SearchOptions[] = []
    const engine = {
      async getBestMove(_fen: string, options: SearchOptions = {}) {
        optionsSeen.push(options)
        return {
          bestMoveUci: 'e2e4',
          scoreCp: 12,
          mateIn: null,
          depth: 2, // profondeur réellement atteinte, inférieure à la cible
          pvUci: [],
          pvSan: [],
          nodes: 100,
        }
      },
    } as unknown as StudioEngine

    const out: StudioBenchmark[] = await runBenchmark(engine, 'creatif')
    expect(out).toHaveLength(BENCHMARK_FENS.length)
    expect(optionsSeen.every((o) => o.personality === 'creatif')).toBe(true)
    expect(out.map((row) => row.depth)).toEqual(BENCHMARK_FENS.map(() => 2))
    expect(out.map((row) => row.targetDepth)).toEqual(BENCHMARK_FENS.map((row) => row.depth))
  })
})

describe('Itération racine interrompue', () => {
  it('ne publie jamais les bornes partielles d’une itération inachevée', () => {
    // Le signal se déclenche après quelques lectures, au milieu de la
    // première itération : la moitié des coups racine est déjà mesurée.
    let reads = 0
    const stopSignal = { get stopped() { reads++; return reads > 5 } }
    const res = searchBestMove(KIWI, { depth: 3, timeMs: 5000 }, stopSignal)

    expect(reads).toBeGreaterThan(5)
    // Aucune itération complète : repli statique honnête, pas de classement
    // de scores bornés ni de profondeur 0 avec des rootMoves.
    expect(res.depth).toBe(0)
    expect(res.rootMoves).toBeUndefined()
    expect(res.pvUci).toHaveLength(1)
    expect(res.pvSan).toHaveLength(1)
    expect(res.scoreCp).toBe(evaluate(new Chess(KIWI)))
    expect(res.mateIn).toBeNull()
  })

  it('conserve le dernier instantané complet quand la profondeur suivante est interrompue', () => {
    const rootMoveCount = new Chess(KIWI).moves({ verbose: true }).length
    const reference = searchBestMove(KIWI, { depth: 1, timeMs: 10_000 })
    let reads = 0
    // Deux lectures du signal par coup racine : une avant et une après la
    // recherche. On laisse donc la profondeur 1 se terminer, puis on arrête
    // la profondeur 2 après son premier coup racine.
    const stopAfter = rootMoveCount * 2 + 2
    const stopSignal = {
      get stopped() {
        reads += 1
        return reads > stopAfter
      },
    }
    const interrupted = searchBestMove(KIWI, { depth: 2, timeMs: 10_000 }, stopSignal)

    expect(reads).toBeGreaterThan(stopAfter)
    expect(interrupted.depth).toBe(1)
    expect(interrupted.bestMoveUci).toBe(reference.bestMoveUci)
    expect(interrupted.scoreCp).toBe(reference.scoreCp)
    expect(interrupted.mateIn).toBe(reference.mateIn)
    expect(interrupted.pvUci).toEqual(reference.pvUci)
    expect(interrupted.pvSan).toEqual(reference.pvSan)
    expect(interrupted.rootMoves).toEqual(reference.rootMoves)
  })
})
