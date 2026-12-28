/**
 * Studio Engine 4.1 — cœur de recherche (negamax + quiescence).
 *
 * Séparé de la racine (`search.ts`) pour une responsabilité claire :
 * ce module ne connaît ni l'approfondissement itératif, ni l'interface
 * publique — il recherche, avec annulation propre, dans une TT plafonnée.
 *
 * Invariants (non négociables, testés) :
 *  - tous les coups appliqués sont légaux (chess.js est la seule source) ;
 *  - aucune écriture TT après abort (résultat incomplet interdit) ;
 *  - en échec à l'entrée de quiescence : stand-pat interdit, toutes les
 *    parades sont générées, aucune parade = mat.
 */
import { Chess } from 'chess.js'
import type { Evaluator } from './evaluator'
import { studioEvaluatorFor } from './evaluator'
import type { EvalWeights, SearchTuning, Personality } from './types'
import { PERSONALITY_SEARCH, PERSONALITY_WEIGHTS, PIECE_VALUES } from './types'
import { TranspositionTable, TTFlag, MATE_THRESHOLD, adjustMateScore, normalizeMateScore } from './transposition'
import { TimeManager } from './time'

export const MATE_SCORE = 100000

/**
 * Garantit un score fini : `-Infinity` et `NaN` ne franchissent jamais la
 * frontière d'un nœud. Une borne infinie relue comme valeur exacte annonçait
 * un mat adverse (`mateIn = -Infinity`) et faussait toute la remontée.
 */
export function finiteScore(score: number, fallback: number): number {
  if (Number.isFinite(score)) return score
  return Number.isFinite(fallback) ? fallback : 0
}

interface CoreConfig {
  weights: EvalWeights
  tuning: SearchTuning
}

/** Contexte partagé par tous les nœuds d'une même recherche. */
export interface SearchContext {
  tt: TranspositionTable
  time: TimeManager
  history: Map<string, number>
  killers: string[][]
  config: CoreConfig
  /** Évaluation statique de la position (contrat remplaçable, étape 3). */
  evaluator: Evaluator
  nodes: number
  /** Source de bruit des personnalités (déterministe par recherche). */
  rng: () => number
}

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function createRng(seed = 0x51ed270b): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

export function createContext(
  personality: Personality,
  tt: TranspositionTable,
  time: TimeManager,
  rng: () => number = createRng(),
  evaluator?: Evaluator,
): SearchContext {
  return {
    tt,
    time,
    history: new Map(),
    killers: [],
    config: { weights: PERSONALITY_WEIGHTS[personality], tuning: PERSONALITY_SEARCH[personality] },
    // Sans évaluateur injecté : évaluateur maison de la personnalité (poids + bruit).
    evaluator: evaluator ?? studioEvaluatorFor(personality, rng),
    nodes: 0,
    rng,
  }
}

type VerboseMove = ReturnType<Chess['moves']>[number]

/** Ordonnancement 4.1 : TT > mat > MVV-LVA > promotion > tueurs > historique. */
export function orderMoves(
  ctx: SearchContext,
  game: Chess,
  moves: VerboseMove[],
  ply = 0,
  ttBest: string | null = null,
): VerboseMove[] {
  const { weights, tuning } = ctx.config
  const killers = ctx.killers[ply] ?? []
  const scored = moves.map((m) => {
    let s = 0
    if (ttBest && m.lan === ttBest) s += 1_000_000
    if (m.san.includes('#')) s += 500_000
    if (m.captured) s += 100_000 + 10 * PIECE_VALUES[m.captured] * weights.material - PIECE_VALUES[m.piece]
    if (m.promotion) s += 90_000
    if (killers.includes(m.lan)) s += 80_000
    s += Math.min(40_000, ctx.history.get(`${m.color}:${m.lan}`) ?? 0)
    if (m.san.includes('+')) s += tuning.checkBonus
    if (m.piece === 'p') {
      const toRank = Number(m.to[1])
      if (m.color === 'w' ? toRank >= 6 : toRank <= 3) s += tuning.advanceBonus
    }
    return { m, s }
  })
  scored.sort((a, b) => b.s - a.s)
  return scored.map((x) => x.m)
}

/**
 * Évaluation signée du point de vue du camp au trait.
 * Seule porte d'entrée de la recherche vers l'évaluation (`Evaluator`) :
 * mat/pat sont déjà écartés par l'appelant ; un score non fini rendu par un
 * évaluateur externe est ramené à 0 avant de franchir la frontière du nœud.
 */
export function evalForTurn(ctx: SearchContext, game: Chess): number {
  const value = finiteScore(ctx.evaluator.evaluate(game), 0)
  return game.turn() === 'w' ? value : -value
}

/** Futilité : à la frontière, un coup calme ne peut pas rattraper la marge. */
function futilityPrunable(ctx: SearchContext, depth: number, alpha: number, stand: number): boolean {
  if (depth > 1) return false
  const margin = 120 * depth
  return stand + margin <= alpha
}

/** Null-move : si on passe son tour et qu'on reste au-dessus de beta, coupe. */
function nullMovePrunable(ctx: SearchContext, game: Chess, depth: number, beta: number): boolean {
  if (depth < 3 || beta >= MATE_THRESHOLD) return false
  if (game.isCheck()) return false
  // Il faut du matériel non-pion pour que le passage ait un sens.
  const board = game.board()
  let majors = 0
  const us = game.turn()
  for (const row of board) {
    for (const sq of row) {
      if (sq && sq.color === us && sq.type !== 'p' && sq.type !== 'k') majors++
    }
  }
  return majors >= 2
}

/** Terrain de repli fail-soft : `alpha` s'il est fini, sinon l'évaluation statique. */
function failLowBound(ctx: SearchContext, game: Chess, alpha: number, stand?: number): number {
  const staticEval = stand ?? finiteScore(evalForTurn(ctx, game), 0)
  return Number.isFinite(alpha) ? alpha : staticEval
}

export function negamax3(
  ctx: SearchContext,
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
  pvLine: string[],
): number {
  ctx.nodes++
  // Nulle AVANT toute évaluation : l'évaluateur ne doit jamais être appelé
  // sur une position terminale (contrat `Evaluator`).
  if (game.isDraw()) return 0
  if (ctx.time.isAborted || ctx.time.hardExceeded()) {
    ctx.time.markAborted()
    return finiteScore(evalForTurn(ctx, game), 0)
  }

  if (depth <= 0) return quiesce3(ctx, game, alpha, beta, ctx.config.tuning.quiescenceDepth, 4, ply)

  // Clé TT : position + trait + roque + prise en passant + HALFMOVE CLOCK.
  // Le halfmove clock (champ 5 du FEN) doit figurer dans la clé : deux
  // positions identiques en plateau mais à des compteurs de nulle différents
  // (règle des 50 coups) ne doivent pas partager la même entrée TT.
  const key = game.fen().split(' ').slice(0, 5).join(' ')
  const ttEntry = ctx.tt.probe(key)
  if (ttEntry && ttEntry.depth >= depth) {
    const score = adjustMateScore(ttEntry.score, ply)
    if (ttEntry.flag === 'exact') return score
    if (ttEntry.flag === 'lower' && score >= beta) return score
    if (ttEntry.flag === 'upper' && score <= alpha) return score
  }

  const inCheck = game.isCheck()

  if (!ctx.killers[ply]) ctx.killers[ply] = []
  const moves = orderMoves(ctx, game, game.moves({ verbose: true }), ply, ttEntry?.best ?? null)
  // Détection terminale sans double génération : isCheckmate() générait tous
  // les coups une seconde fois à chaque nœud.
  if (moves.length === 0) return inCheck ? -MATE_SCORE + ply : 0
  const origAlpha = alpha
  let best = -Infinity
  let bestUci: string | null = null

  // Null-move pruning (une seule fois par nœud, pas en échec, matériel suffisant).
  if (nullMovePrunable(ctx, game, depth, beta)) {
    const parts = game.fen().split(' ')
    parts[1] = parts[1] === 'w' ? 'b' : 'w'
    parts[3] = '-' // un passage nul ne peut pas conserver une prise en passant
    parts[4] = '0'
    parts[5] = '1'
    try {
      const nullGame = new Chess(parts.join(' '))
      const nullScore = -negamax3(ctx, nullGame, depth - 3, -beta, -beta + 1, ply + 1, [])
      if (nullScore >= beta) return beta
    } catch { /* position nulle impossible : on ignore */ }
  }

  // Futilité : à la frontière, un coup calme ne peut pas rattraper alpha.
  // On ne l'applique qu'à profondeur 1, hors échec, et jamais aux captures.
  const staticEval = depth === 1 && !inCheck ? evalForTurn(ctx, game) : 0

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i]
    if (ctx.time.isAborted || ctx.time.hardExceeded()) { ctx.time.markAborted(); break }
    const quiet = !m.captured && !m.promotion && !m.san.includes('+')
    // Late Move Pruning : les coups calmes très tardifs à faible profondeur
    // ne sont pas assez prometteurs pour payer une recherche complète.
    if (depth <= 2 && i >= 14 && quiet && !inCheck) continue
    // Futilité : marge volontairement large pour ne pas rater une tactique.
    if (depth === 1 && quiet && !inCheck && staticEval + 120 <= alpha) continue

    game.move(m)
    // LMR : les coups calmes tardifs sont sondés moins profondément, puis
    // re-recherchés en pleine profondeur s'ils s'avèrent bons.
    let d = depth - 1
    if (game.isCheck() && ply < 40 && d >= 1) d += 1
    const reduce = depth >= 3 && i >= 4 && quiet && !inCheck && d >= 1
    const linePv: string[] = []
    let score: number
    if (i === 0) {
      score = -negamax3(ctx, game, d, -beta, -alpha, ply + 1, linePv)
    } else {
      // PVS : fenêtre nulle pour les coups suivants, re-recherche si le coup
      // dépasse alpha. C'est le gain de nœuds le plus important.
      const probeDepth = reduce ? d - 1 : d
      score = -negamax3(ctx, game, probeDepth, -alpha - 1, -alpha, ply + 1, linePv)
      if (score > alpha && reduce) {
        linePv.length = 0
        score = -negamax3(ctx, game, d, -alpha - 1, -alpha, ply + 1, linePv)
      }
      if (score > alpha && score < beta) {
        linePv.length = 0
        score = -negamax3(ctx, game, d, -beta, -alpha, ply + 1, linePv)
      }
    }
    game.undo()
    if (score > best) {
      best = score
      bestUci = m.lan
      pvLine.length = 0
      pvLine.push(m.lan, ...linePv)
    }
    if (best > alpha) alpha = best
    if (alpha >= beta) {
      if (!m.captured) {
        const hkey = `${m.color}:${m.lan}`
        ctx.history.set(hkey, (ctx.history.get(hkey) ?? 0) + depth * depth)
        const k = ctx.killers[ply]
        if (k[0] !== m.lan) { k[1] = k[0]; k[0] = m.lan }
      }
      break
    }
  }

  // Finitude : si LMP et futilité ont écarté tous les coups, `best` vaut
  // encore -Infinity. On publie une borne fail-soft FINIE (alpha, sinon
  // l'évaluation statique) — jamais un infini, jamais un mat inventé.
  if (!Number.isFinite(best)) best = failLowBound(ctx, game, alpha)

  // Ne JAMAIS écrire dans la TT après la deadline dure ou un abort : une
  // entrée issue d'une recherche incomplète contamine toute la suite.
  if (!ctx.time.isAborted && !ctx.time.hardExceeded()) {
    // Refus d'écrire un score non fini : une borne infinie relue dans la TT
    // est traitée comme un score exact et contamine la recherche entière.
    const stored = normalizeMateScore(best, ply)
    if (Number.isFinite(stored)) {
      const flag: TTFlag = best <= origAlpha ? 'upper' : best >= beta ? 'lower' : 'exact'
      ctx.tt.store(key, depth, stored, flag, bestUci)
    }
  }
  return best
}

/**
 * Quiescence 4.1 : captures/promotions hors échec ; parades complètes en
 * échec (correctif 2.5.1, conservé et durci). Delta-pruning : on abandonne
 * les captures qui ne peuvent pas rattraper alpha.
 */
export function quiesce3(
  ctx: SearchContext,
  game: Chess,
  alpha: number,
  beta: number,
  depth: number,
  checkBudget: number,
  ply: number,
): number {
  ctx.nodes++
  // Nulle (répétition, 50 coups, matériel insuffisant) : 0, AVANT toute
  // évaluation — l'évaluateur ne doit jamais être appelé sur une position
  // terminale (contrat `Evaluator`).
  if (game.isDraw()) return 0
  const inCheck = game.isCheck()

  if (inCheck) {
    // Générer les parades AVANT de tester le budget : une position matée
    // sans budget d'échecs restant doit quand même rendre le score de mat,
    // pas une borne fail-soft fabriquée.
    const all = game.moves({ verbose: true })
    if (all.length === 0) return -MATE_SCORE + ply // mat : aucune parade
    // Budget épuisé / abort / limite dure : borne fail-soft finie, pas l'éval.
    if (checkBudget <= 0 || ctx.time.isAborted || ctx.time.hardExceeded()) {
      return failLowBound(ctx, game, alpha)
    }
    const stand = finiteScore(evalForTurn(ctx, game), 0)
    // Borne d'explosion : les parades complètes (blocages calmes inclus) ne
    // sont générées qu'aux premiers échecs rencontrés dans la quiescence
    // (budget 3+) ; ensuite, ou sous l'horizon, roi + captures seulement —
    // les blocs calmes récursifs provoquent une explosion combinatoire
    // (parades × captures × échecs en chaîne). Assez de budget pour trouver
    // un mat forcé court, assez peu pour ne pas exploser.
    const restricted = depth <= 0 || checkBudget <= 2
    const moves = restricted
      ? orderMoves(ctx, game, all.filter((m) => m.piece === 'k' || m.captured))
      : orderMoves(ctx, game, all)
    // Aucune parade cherchable (il ne reste que des blocages calmes, hors du
    // sous-ensemble roi/captures) : pas de stand-pat en échec — on rend une
    // borne fail-soft finie au lieu de s'offrir le droit de passer.
    if (moves.length === 0) return failLowBound(ctx, game, alpha, stand)
    const childBudget = restricted ? Math.min(checkBudget - 1, 1) : checkBudget - 1
    let best = -Infinity
    for (const m of moves) {
      if (ctx.time.isAborted || ctx.time.hardExceeded()) break
      game.move(m)
      const score = -quiesce3(ctx, game, -beta, -alpha, depth - 1, childBudget, ply + 1)
      game.undo()
      if (score >= beta) return score // fail-soft : ne pas écraser un score de mat
      if (score > best) best = score
      if (score > alpha) alpha = score
    }
    // Abort en cours de boucle ou budget vidé : borne finie, jamais -Infinity.
    return Number.isFinite(best) ? best : failLowBound(ctx, game, alpha, stand)
  }

  // Hors échec : pat détecté avant l'évaluation (position terminale).
  const allMoves = game.moves({ verbose: true })
  if (allMoves.length === 0) return 0 // pat
  if (depth <= 0 || ctx.time.isAborted || ctx.time.hardExceeded()) {
    return finiteScore(evalForTurn(ctx, game), 0)
  }
  const stand = finiteScore(evalForTurn(ctx, game), 0)
  if (stand >= beta) return stand // fail-soft
  if (futilityPrunable(ctx, depth, alpha, stand)) return stand
  if (stand > alpha) alpha = stand
  let best = stand

  const queenValue = PIECE_VALUES['q']
  const caps = orderMoves(
    ctx,
    game,
    allMoves.filter((m) => {
      if (!(m.captured || m.promotion)) return false
      // Une capture qui donne échec ou mat force une réponse : sa valeur
      // réelle peut dépasser de loin le gain matériel — jamais delta-prunée.
      if (m.san.includes('+') || m.san.includes('#')) return true
      // Delta-pruning : la capture doit pouvoir rattraper alpha.
      const gain = (m.captured ? PIECE_VALUES[m.captured] : 0) + (m.promotion ? queenValue - PIECE_VALUES['p'] : 0)
      return stand + gain + 200 > alpha
    }),
  )
  for (const m of caps) {
    if (ctx.time.isAborted || ctx.time.hardExceeded()) break
    game.move(m)
    const score = -quiesce3(ctx, game, -beta, -alpha, depth - 1, checkBudget, ply + 1)
    game.undo()
    if (score >= beta) return score // fail-soft
    if (score > best) best = score
    if (score > alpha) alpha = score
  }
  return best
}

export { MATE_THRESHOLD }
