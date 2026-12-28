/**
 * Non-régression Studio Engine — défauts d'audit 4.1 corrigés :
 *
 *  1. **Finitude** : `negamax3` initialisait `best = -Infinity` et pouvait le
 *     retourner si LMP et futilité écartaient tous les coups. La borne infinie
 *     entrait dans la TT (relue ensuite comme un score exact) puis remontait
 *     jusqu'à la racine (`mateIn = -Infinity`, `scoreCp = ±Infinity`).
 *  2. **PV réelle** : la racine publiait `bestLine.slice(0, 4)`, c'est-à-dire
 *     4 coups racine concurrents — seule la moitié de la PV affichée était
 *     légale en séquence. La PV vient maintenant du meilleur enfant, prolongée
 *     par la TT, et n'est publiée qu'après rejeu légal.
 *  3. **Quiescence en échec** : à `depth <= 0`, quand il ne restait que des
 *     parades calmes, `quiesce3` rendait le stand-pat — un « droit de passer »
 *     en échec, qui devenait un fail-high (229 cp pour une position en échec
 *     qui perd une tour). Elle rend désormais une borne fail-soft finie.
 *  4. **Aucune itération terminée** : le score publié était `cp = 0` fabriqué,
 *     avec 4 coups racine en PV. On publie un coup légal, `depth = 0` et
 *     l'évaluation statique réelle.
 *  5. **Distances de mat** : 1, 2 et 3 coups — la conversion score → distance
 *     est testée pour les trois, et les mats en 1 et 2 sont vérifiés de bout
 *     en bout (coup joué + PV qui se termine réellement par un mat).
 *
 * Les positions sont choisies pour être déterministes et rapides.
 */
import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { createContext, evalForTurn, finiteScore, negamax3, quiesce3, MATE_SCORE } from './searchCore'
import { TranspositionTable, MATE_THRESHOLD } from './transposition'
import { TimeManager } from './time'
import { mateInFromScore, searchBestMove } from './search'
import { evaluate } from './evaluation'
import type { Personality } from './types'

/** Contexte de test : horloge démarrée sans limite dure. */
function freshContext(personality: Personality = 'equilibre') {
  const tt = new TranspositionTable()
  const time = new TimeManager()
  time.start(undefined)
  return { tt, time, ctx: createContext(personality, tt, time) }
}

/** Rejoue une PV ; retourne null si un demi-coup est illégal. */
function replay(fen: string, pvSan: string[]): Chess | null {
  const g = new Chess(fen)
  for (const san of pvSan) {
    try {
      g.move(san)
    } catch {
      return null
    }
  }
  return g
}

// Position verrouillée : aucun coup n'est une capture, une promotion ni un échec.
// À profondeur 1, futilité (`stand + 120 <= alpha`) et LMP écartent TOUS les
// coups → `best` restait à -Infinity.
const FEN_LOCKED = '8/8/8/8/8/1p6/8/K6k w - - 0 1'
// Roi noir en échec (Ta8+), aucun coup de roi, aucune capture : les deux seules
// parades sont des blocages calmes de fou (Fd8/Ff8), hors du sous-ensemble
// « roi + captures » de la quiescence à l'horizon.
const FEN_CHECK_QUIET_BLOCKS = 'R5k1/4bppp/8/8/8/8/8/7K b - - 0 1'

describe('Studio Engine — finitude des scores', () => {
  it('un nœud dont tous les coups sont élagués rend une borne finie, jamais -Infinity', () => {
    const { ctx } = freshContext()
    const game = new Chess(FEN_LOCKED)
    const moves = game.moves({ verbose: true })
    // Le cas ne se produit que si réellement aucun coup n'est tactique.
    expect(moves.length).toBeGreaterThan(0)
    expect(moves.every((m) => !m.captured && !m.promotion && !m.san.includes('+'))).toBe(true)

    const score = negamax3(ctx, game, 1, 900, 901, 3, [])
    expect(Number.isFinite(score), `score non fini : ${score}`).toBe(true)
    // Borne fail-soft : le nœud affirme « pas mieux que alpha ».
    expect(score).toBeLessThanOrEqual(900)
  })

  it('une borne infinie n’entre jamais dans la table de transposition', () => {
    const { tt, ctx } = freshContext()
    const game = new Chess(FEN_LOCKED)
    negamax3(ctx, game, 1, 900, 901, 3, [])

    const key = game.fen().split(' ').slice(0, 4).join(' ')
    const entry = tt.probe(key)
    if (entry) expect(Number.isFinite(entry.score), `TT empoisonnée : ${entry.score}`).toBe(true)

    // Garde centrale : même un appel direct est refusé.
    const tt2 = new TranspositionTable()
    tt2.store('8/8/8/8/8/1p6/8/K6k w', 4, -Infinity, 'exact', 'a1b2')
    expect(tt2.probe('8/8/8/8/8/1p6/8/K6k w')).toBeUndefined()
    tt2.store('8/8/8/8/8/1p6/8/K6k w', 4, Number.NaN, 'exact', 'a1b2')
    expect(tt2.probe('8/8/8/8/8/1p6/8/K6k w')).toBeUndefined()
  })

  it('finiteScore ne laisse passer ni -Infinity, ni NaN', () => {
    expect(finiteScore(-Infinity, 42)).toBe(42)
    expect(finiteScore(Number.NaN, -7)).toBe(-7)
    expect(finiteScore(Infinity, 0)).toBe(0)
    expect(finiteScore(12, 42)).toBe(12)
    // Sans repli fini : 0 (jamais d'infini en sortie).
    expect(finiteScore(-Infinity, -Infinity)).toBe(0)
  })

  it('toutes les recherches publiées rendent des scores finis et une profondeur entière', () => {
    const fens = [
      FEN_LOCKED,
      'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    ]
    const personalities: Personality[] = ['equilibre', 'tactique']
    for (const fen of fens) {
      for (const personality of personalities) {
        for (const timeMs of [1, 80, 300]) {
          const res = searchBestMove(fen, { depth: 3, timeMs, personality })
          expect(Number.isFinite(res.scoreCp), `${fen} / ${personality} / ${timeMs}ms`).toBe(true)
          expect(Number.isInteger(res.depth)).toBe(true)
          expect(res.depth).toBeGreaterThanOrEqual(0)
          if (res.mateIn != null) {
            expect(Number.isFinite(res.mateIn)).toBe(true)
            expect(Math.abs(res.mateIn)).toBeGreaterThanOrEqual(1)
          }
        }
      }
    }
  })
})

describe('Studio Engine — PV réelle et légale', () => {
  const FENS = [
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK1NR w KQkq - 0 1',
  ]

  it('la PV est une séquence légale de bout en bout, cohérente avec bestMoveUci', () => {
    for (const fen of FENS) {
      const res = searchBestMove(fen, { depth: 3, timeMs: 1500 })
      const legalRoot = new Set(new Chess(fen).moves({ verbose: true }).map((m) => m.lan))
      expect(legalRoot.has(res.bestMoveUci ?? ''), `coup racine illégal depuis ${fen}`).toBe(true)

      // PV UCI et SAN alignées : plus de 4 coups racine sans suite légale.
      expect(res.pvUci.length).toBe(res.pvSan.length)
      expect(res.pvUci.length).toBeGreaterThanOrEqual(1)
      expect(res.pvUci.length).toBeLessThanOrEqual(8)
      expect(res.pvUci[0]).toBe(res.bestMoveUci)

      // Rejeu : chaque demi-coup est légal dans la position issue du précédent.
      const end = replay(fen, res.pvSan)
      expect(end, `PV illégale depuis ${fen} : ${res.pvSan.join(' ')}`).not.toBeNull()

      // Le 2e demi-coup est la réponse de l'adversaire : ce ne peut pas être un
      // autre coup racine du même camp (c'est exactement le défaut corrigé).
      if (res.pvUci.length > 1) {
        expect(legalRoot.has(res.pvUci[1]), `2e demi-coup = coup racine : ${res.pvUci[1]}`).toBe(false)
        const g = new Chess(fen)
        g.move(res.pvSan[0])
        expect(g.moves({ verbose: true }).map((m) => m.lan)).toContain(res.pvUci[1])
      }
    }
  })

  it('une PV de mat se termine réellement par un mat', () => {
    const fen = '7k/8/8/8/8/8/R7/1R5K w - - 0 1'
    const res = searchBestMove(fen, { depth: 3, timeMs: 3000 })
    expect(res.mateIn).toBe(2)
    const end = replay(fen, res.pvSan)
    expect(end).not.toBeNull()
    expect(end!.isCheckmate()).toBe(true)
    expect(res.pvSan[res.pvSan.length - 1]).toContain('#')
  })

  it('la prolongation TT de la PV utilise la clé à 5 champs (halfmove inclus)', () => {
    // même mat en 2, mais halfmove clock NON nul dans le FEN racine :
    // la clé TT stockée par negamax3 inclut le halfmove (champ 5), la PV doit
    // donc être prolongée avec la MÊME clé — une sonde à 4 champs ne trouve
    // aucune entrée et tronque la PV au coup racine.
    const fen = '7k/8/8/8/8/8/R7/1R5K w - - 37 20'
    const res = searchBestMove(fen, { depth: 4, timeMs: 4000 })
    expect(res.mateIn).toBe(2)
    expect(res.pvSan).toHaveLength(3)
    const end = replay(fen, res.pvSan)
    expect(end).not.toBeNull()
    expect(end!.isCheckmate()).toBe(true)
  })
})

describe('Studio Engine — quiescence en échec', () => {
  it('aucune parade cherchable à depth <= 0 : borne finie (alpha), pas de stand-pat', () => {
    const { ctx } = freshContext()
    const game = new Chess(FEN_CHECK_QUIET_BLOCKS)
    expect(game.isCheck()).toBe(true)
    const legal = game.moves({ verbose: true })
    // Uniquement des blocages calmes (fou en d8/f8) : ni roi ni capture.
    expect(legal.length).toBe(2)
    expect(legal.every((m) => !m.captured && m.piece !== 'k')).toBe(true)

    const stand = evalForTurn(ctx, game)
    const alpha = -500
    const score = quiesce3(ctx, game, alpha, alpha + 1, 0, 3, 5)

    expect(Number.isFinite(score), `score non fini : ${score}`).toBe(true)
    // Preuve du défaut : le stand-pat (229 cp ici) offrait un droit de passer
    // en échec et déclenchait un fail-high.
    expect(score).not.toBe(stand)
    expect(score).toBeLessThanOrEqual(alpha)
  })

  it('budget d’échecs épuisé : borne finie, jamais l’évaluation statique seule', () => {
    const { ctx } = freshContext()
    const game = new Chess(FEN_CHECK_QUIET_BLOCKS)
    const stand = evalForTurn(ctx, game)
    const score = quiesce3(ctx, game, -300, -299, 2, 0, 5)
    expect(Number.isFinite(score)).toBe(true)
    expect(score).toBeLessThanOrEqual(-300)
    expect(score).not.toBe(stand)
  })

  it('la recherche réelle reste finie et légale sur cette position d’échec', () => {
    const res = searchBestMove(FEN_CHECK_QUIET_BLOCKS, { depth: 2, timeMs: 1200 })
    expect(Number.isFinite(res.scoreCp)).toBe(true)
    const legal = new Chess(FEN_CHECK_QUIET_BLOCKS).moves({ verbose: true }).map((m) => m.lan)
    expect(legal).toContain(res.bestMoveUci)
    expect(replay(FEN_CHECK_QUIET_BLOCKS, res.pvSan)).not.toBeNull()
  })
})

describe('Studio Engine — aucune itération terminée', () => {
  it('budget refusé d’emblée : depth 0, coup légal, score statique réel, PV d’un coup', () => {
    const fen = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'
    const res = searchBestMove(fen, { depth: 6, timeMs: 1 })
    expect(res.depth).toBe(0)
    // Aucun score fabriqué : c'est l'évaluation statique, pas un cp = 0 de façade.
    expect(res.scoreCp).toBe(evaluate(new Chess(fen)))
    expect(res.mateIn).toBeNull()
    const legal = new Chess(fen).moves({ verbose: true })
    expect(legal.map((m) => m.lan)).toContain(res.bestMoveUci)
    expect(res.pvUci).toEqual([res.bestMoveUci])
    expect(res.pvSan).toHaveLength(1)
  })

  it('une recherche arrêtée immédiatement reste utilisable (stop avant tout)', () => {
    const stopSignal = { stopped: true }
    const res = searchBestMove('8/8/8/8/8/1p6/8/K6k w - - 0 1', { depth: 3, timeMs: 2000 }, stopSignal)
    expect(res.depth).toBe(0)
    expect(Number.isFinite(res.scoreCp)).toBe(true)
    expect(res.bestMoveUci).not.toBeNull()
    expect(res.pvUci).toEqual([res.bestMoveUci])
  })
})

describe('Studio Engine — distances de mat (1, 2, 3)', () => {
  it('conversion score → distance : 1, 2 et 3 coups, signe et bornes', () => {
    expect(mateInFromScore(MATE_SCORE - 1)).toBe(1)
    expect(mateInFromScore(MATE_SCORE - 3)).toBe(2)
    expect(mateInFromScore(MATE_SCORE - 5)).toBe(3)
    expect(mateInFromScore(-(MATE_SCORE - 1))).toBe(-1)
    expect(mateInFromScore(-(MATE_SCORE - 3))).toBe(-2)
    expect(mateInFromScore(-(MATE_SCORE - 5))).toBe(-3)
    // Aucune valeur non finie ni sous le seuil ne devient une distance.
    expect(mateInFromScore(0)).toBeNull()
    expect(mateInFromScore(500)).toBeNull()
    expect(mateInFromScore(MATE_THRESHOLD)).toBeNull()
    expect(mateInFromScore(-Infinity)).toBeNull()
    expect(mateInFromScore(Infinity)).toBeNull()
    expect(mateInFromScore(Number.NaN)).toBeNull()
  })

  it('mat en 1 : coup joué réellement mat, distance 1', () => {
    const fen = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
    const res = searchBestMove(fen, { depth: 3, timeMs: 2000 })
    expect(res.mateIn).toBe(1)
    expect(res.scoreCp ?? 0).toBeGreaterThan(MATE_THRESHOLD)
    const g = new Chess(fen)
    g.move({ from: res.bestMoveUci!.slice(0, 2), to: res.bestMoveUci!.slice(2, 4) })
    expect(g.isCheckmate()).toBe(true)
    expect(res.pvSan).toHaveLength(1)
  })

  it('mat en 2 : distance 2, PV complète qui mate', () => {
    const fen = '7k/8/8/8/8/8/R7/1R5K w - - 0 1'
    const res = searchBestMove(fen, { depth: 4, timeMs: 4000 })
    expect(res.mateIn).toBe(2)
    expect(res.bestMoveUci).toBe('a2a7')
    expect(res.pvSan).toHaveLength(3) // 2 coups blancs, 1 noir
    const end = replay(fen, res.pvSan)
    expect(end!.isCheckmate()).toBe(true)
  })

  it('le signe du mat suit le camp au trait (noirs matent → distance positive du point de vue du trait)', () => {
    // Les noirs matent en 1 (Te1#) : le trait est aux noirs, mateIn = +1.
    const fen = '4r1k1/8/8/8/8/8/5PPP/6K1 b - - 0 1'
    const res = searchBestMove(fen, { depth: 2, timeMs: 1500 })
    expect(res.mateIn).toBe(1)
    expect(res.scoreCp ?? 0).toBeGreaterThan(MATE_THRESHOLD)
    expect(res.bestMoveUci).toBe('e8e1')
  })
})
