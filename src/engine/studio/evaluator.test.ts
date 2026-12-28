/**
 * Étape 3 de la fusion Studio Engine ↔ Stockfish — évaluateur remplaçable.
 *
 * La recherche ne dépend plus de `evaluation.ts` : elle appelle uniquement
 * `ctx.evaluator.evaluate(game)` (contrat `Evaluator`, score blancs, position
 * jouable). Ces tests vérifient :
 *  - l'évaluateur maison reproduit exactement `evaluate()` (poids + bruit rng) ;
 *  - un évaluateur injecté pilote réellement le choix du coup ;
 *  - injecter l'équivalent maison redonne exactement la recherche par défaut ;
 *  - `evalForTurn` reste du point de vue du camp au trait et neutralise les
 *    scores non finis d'un évaluateur externe.
 */
import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { evaluate } from './evaluation'
import { StudioEvaluator, studioEvaluatorFor, type Evaluator } from './evaluator'
import { createContext, createRng, evalForTurn } from './searchCore'
import { Searcher, searchBestMove } from './search'
import { TranspositionTable } from './transposition'
import { TimeManager } from './time'
import { PERSONALITY_WEIGHTS } from './types'
import type { Personality } from './types'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const START_BLACK = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1'
const FEN_PRESSURE = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 0 1'

function freshContext(evaluator?: Evaluator) {
  const time = new TimeManager()
  time.start(0)
  return createContext('equilibre', new TranspositionTable(), time, undefined, evaluator)
}

describe('Evaluator — évaluateur maison', () => {
  it('StudioEvaluator reproduit exactement evaluate() selon les poids (bruit déterministe)', () => {
    const personalities: Personality[] = ['equilibre', 'agressif', 'positionnel', 'creatif', 'romantique', 'contre']
    for (const p of personalities) {
      const fen = p.length % 2 === 0 ? START : FEN_PRESSURE
      // withMobility=true : conforme au défaut et à StudioEvaluator.
      const attendu = evaluate(new Chess(fen), PERSONALITY_WEIGHTS[p], () => 0.75, true, { assumePlayable: true })
      const obtenu = new StudioEvaluator(PERSONALITY_WEIGHTS[p], () => 0.75).evaluate(new Chess(fen))
      expect(obtenu, p).toBe(attendu)
    }
  })

  it('studioEvaluatorFor(personnalité) transmet le rng (bruit créatif réel)', () => {
    const g = new Chess(START)
    const noisy = studioEvaluatorFor('creatif', () => 0.999).evaluate(g)
    const quiet = studioEvaluatorFor('creatif', () => 0.5).evaluate(g)
    expect(noisy).not.toBe(quiet)
  })

  it('createContext sans évaluateur utilise l’évaluateur maison de la personnalité', () => {
    const g = new Chess(FEN_PRESSURE)
    const time = new TimeManager()
    time.start(0)
    const ctx = createContext('positionnel', new TranspositionTable(), time)
    const attendu = evaluate(new Chess(FEN_PRESSURE), PERSONALITY_WEIGHTS.positionnel, undefined, true, { assumePlayable: true })
    expect(evalForTurn(ctx, g)).toBe(attendu)
  })
})

describe('Evaluator — découplage de la recherche', () => {
  it('un évaluateur injecté pilote le choix du coup sans passer par evaluation.ts', () => {
    // Valeur arbitraire : +500 si un cavalier blanc occupe c3, 0 sinon.
    const prefersNc3: Evaluator = {
      evaluate(game) {
        for (const row of game.board()) {
          for (const sq of row) {
            if (sq && sq.type === 'n' && sq.color === 'w' && sq.square === 'c3') return 500
          }
        }
        return 0
      },
    }
    const res = new Searcher(prefersNc3).search(START, { depth: 1, timeMs: 1000 })
    expect(res.bestMoveUci).toBe('b1c3')
    expect(res.scoreCp).toBe(500)
    // Le Searcher par défaut reste sur l'évaluateur maison (score initial ≈ 41 cp).
    const parDefaut = new Searcher().search(START, { depth: 1, timeMs: 1000 })
    expect(parDefaut.scoreCp).not.toBe(500)
  })

  it('injecter l’équivalent maison redonne exactement la recherche par défaut', () => {
    const personnalite: Personality = 'agressif'
    const injecte = new Searcher(new StudioEvaluator(PERSONALITY_WEIGHTS[personnalite], createRng()))
      .search(FEN_PRESSURE, { depth: 2, timeMs: 10000, personality: personnalite })
    const defaut = searchBestMove(FEN_PRESSURE, { depth: 2, timeMs: 10000, personality: personnalite })
    expect(injecte).toEqual(defaut)
  })

  it('evalForTurn reste du point de vue du camp au trait et neutralise les scores non finis', () => {
    const blanc100: Evaluator = { evaluate: () => 100 }
    expect(evalForTurn(freshContext(blanc100), new Chess(START))).toBe(100)
    expect(evalForTurn(freshContext(blanc100), new Chess(START_BLACK))).toBe(-100)

    const nonFinis: Evaluator = { evaluate: () => Number.NaN }
    expect(Math.abs(evalForTurn(freshContext(nonFinis), new Chess(START)))).toBe(0)
    expect(Math.abs(evalForTurn(freshContext({ evaluate: () => Number.POSITIVE_INFINITY }), new Chess(START_BLACK)))).toBe(0)
    expect(Math.abs(evalForTurn(freshContext({ evaluate: () => Number.NEGATIVE_INFINITY }), new Chess(START)))).toBe(0)
  })

  it('un évaluateur défaillant (NaN) ne contamine pas le résultat publié', () => {
    const res = new Searcher({ evaluate: () => Number.NaN }).search(START, { depth: 2, timeMs: 1500 })
    expect(res.scoreCp).toBe(0)
    expect(res.mateIn).toBeNull()
    expect(res.bestMoveUci).not.toBeNull()
    const legal = new Chess(START).moves({ verbose: true }).map((m) => m.lan)
    expect(legal).toContain(res.bestMoveUci)
  })
})
