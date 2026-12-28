/**
 * Studio Engine 4.1 — racine de recherche.
 *
 * Architecture (docs/engine-design.md) :
 *  - approfondissement itératif avec **limite souple** : une itération
 *    n'est entamée que si son coût projeté (×3 l'itération précédente) tient
 *    dans le budget ;
 *  - **PV réelle** reconstruite depuis le meilleur enfant à la racine, puis
 *    rejouée sur l'échiquier : elle est légale de bout en bout, ou tronquée ;
 *  - une itération avortée n'apporte que les coups réellement recherchés :
 *    aucun score fabriqué n'entre dans le classement publié ;
 *  - table de transposition plafonnée (`transposition.ts`), scores de mat
 *    ajustés par ply, scores non finis refusés ;
 *  - annulation : `stop()`, `stopSignal.stopped`, limite dure — vérifiées
 *    au cœur de la recherche (`searchCore.ts`).
 */
import { Chess } from 'chess.js'
import type { Personality, StudioResult, StudioSearchOptions } from './types'
import type { Evaluator } from './evaluator'
import { createContext, evalForTurn, finiteScore, negamax3, orderMoves, MATE_SCORE } from './searchCore'
import { TranspositionTable, MATE_THRESHOLD } from './transposition'
import { TimeManager } from './time'

/** Longueur maximale publiée d'une PV (demi-coups), bornée pour l'affichage. */
const MAX_PV_PLIES = 8

interface MoveScore {
  uci: string
  san: string
  score: number
  /** PV réelle issue de cet enfant à la racine (coups légaux en séquence). */
  pv: string[]
}

export class Searcher {
  private tt = new TranspositionTable()
  private time = new TimeManager()

  /**
   * Évaluateur injecté (étape 3 de la fusion, docs/engine-fusion.md) ;
   * absent → évaluateur maison de la personnalité demandée.
   */
  constructor(private readonly evaluator?: Evaluator) {}

  stop(): void {
    this.time.requestStop()
  }

  configure(_personality: Personality): void {
    /* les personnalités sont appliquées à chaque recherche via createContext */
  }

  search(fen: string, options: StudioSearchOptions, stopSignal?: { stopped: boolean }): StudioResult {
    const steps = this.searchSteps(fen, options, stopSignal)
    let step = steps.next()
    while (!step.done) step = steps.next()
    return step.value as StudioResult
  }

  /**
   * Variante coopérative du repli fil principal (file://) : la recherche rend
   * la main entre les coups racine et les itérations, l'UI reste réactive et
   * `stop()` est observé pendant le calcul. Mêmes invariants que `search()`.
   */
  async searchAsync(fen: string, options: StudioSearchOptions, stopSignal?: { stopped: boolean }): Promise<StudioResult> {
    const steps = this.searchSteps(fen, options, stopSignal)
    let step = steps.next()
    while (!step.done) {
      if (stopSignal?.stopped) this.time.requestStop()
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      if (stopSignal?.stopped) this.time.requestStop()
      step = steps.next()
    }
    return step.value as StudioResult
  }

  private *searchSteps(fen: string, options: StudioSearchOptions, stopSignal?: { stopped: boolean }): Generator<void, StudioResult, void> {
    const personality = options.personality ?? 'equilibre'
    const game = new Chess(fen)
    this.time.start(options.timeMs)
    this.tt.clear()
    this.lastRootBest = null
    const ctx = createContext(personality, this.tt, this.time, undefined, this.evaluator)
    const maxDepth = options.depth ?? 3
    const staticRoot = finiteScore(evalForTurn(ctx, game), 0)

    const verbose = game.moves({ verbose: true })
    if (verbose.length === 0) {
      return {
        bestMoveUci: null,
        scoreCp: game.isCheckmate() ? -MATE_SCORE : 0,
        // Position déjà matée : le trait est au camp perdant, donc distance
        // négative du point de vue du trait (le signe survit à la conversion
        // perspective blanche : -1 si les blancs sont matés, +1 s'ils matent).
        mateIn: game.isCheckmate() ? -1 : null,
        depth: 0,
        pvUci: [],
        pvSan: [],
        nodes: 0,
        personality,
      }
    }

    const initialOrder = orderMoves(ctx, game, verbose)
    /** Scores réellement mesurés par coup racine : jamais de valeur par défaut. */
    const measured = new Map<string, MoveScore>()
    let bestLine: MoveScore[] = []
    let reachedDepth = 0
    let lastIterationMs = 0

    yield

    for (let depth = 1; depth <= maxDepth; depth++) {
      // Limite souple : on n'entame pas une itération non finissable.
      if (!this.time.mayStartIteration(lastIterationMs)) break
      yield
      const iterationStart = Date.now()
      const iteration: MoveScore[] = []
      const aspiration = depth >= 3 ? 50 : Infinity
      const prevBest = bestLine[0]?.score
      const window = prevBest !== undefined && Number.isFinite(prevBest) && Number.isFinite(aspiration)
        ? [prevBest - aspiration, prevBest + aspiration] as const
        : [-Infinity, Infinity] as const
      let alpha = window[0]
      let iterationComplete = true

      for (const m of this.orderRoot(game, verbose, ctx)) {
        yield
        if (this.time.isAborted || stopSignal?.stopped) { iterationComplete = false; break }
        game.move(m)
        const linePv: string[] = []
        let score = -negamax3(ctx, game, depth - 1, -Infinity, -alpha, 1, linePv)
        // Recherche pleine si la fenêtre d'aspiration a été ratée.
        if (!this.time.isAborted && (score <= alpha || score >= window[1])) {
          linePv.length = 0
          score = -negamax3(ctx, game, depth - 1, -Infinity, Infinity, 1, linePv)
        }
        game.undo()
        if (this.time.isAborted || stopSignal?.stopped) { iterationComplete = false; break }
        // Aucun score infini n'entre dans le classement (cf. searchCore).
        iteration.push({ uci: m.lan, san: m.san, score: finiteScore(score, staticRoot), pv: [m.lan, ...linePv] })
        if (score > alpha) alpha = score
      }

      lastIterationMs = Math.max(1, Date.now() - iterationStart)
      // Rien de mesuré du tout (abort immédiat) : on garde l'itération précédente.
      if (iteration.length === 0) break
      // Seuls les coups racine dont le sous-arbre a été entièrement recherché
      // sont dans `iteration` (le coup interrompu n'est jamais ajouté).
      // Une itération INACHEVÉE ne doit jamais écraser le dernier niveau
      // COMPLET : on ne met à jour `measured`/`bestLine` que si l'itération
      // est terminée. Sinon on conserve le classement de l'itération
      // précédente, dont tous les scores sont complets.
      if (iterationComplete) {
        for (const line of iteration) measured.set(line.uci, line)
        bestLine = [...measured.values()].sort((a, b) => b.score - a.score)
        this.lastRootBest = bestLine[0].uci
        reachedDepth = depth
        if (Math.abs(bestLine[0].score) > MATE_THRESHOLD) break
      } else {
        // Itération interrompue : on publie le dernier niveau complet.
        reachedDepth = Math.max(reachedDepth, depth - 1)
        break
      }
    }

    // Aucune itération n'a abouti. Une itération de profondeur 1 interrompue
    // ne publie pas de classement à depth 0 : coup légal + évaluation STATIQUE.
    if (bestLine.length === 0 || reachedDepth === 0) {
      return {
        bestMoveUci: initialOrder[0].lan,
        scoreCp: staticRoot,
        mateIn: null,
        depth: 0,
        pvUci: [initialOrder[0].lan],
        pvSan: [initialOrder[0].san],
        nodes: ctx.nodes,
        personality,
      }
    }

    const best = bestLine[0]
    const bestScore = finiteScore(best.score, staticRoot)
    const mateIn = mateInFromScore(bestScore)
    const { pvUci, pvSan } = this.buildPv(fen, best)
    // Multi-variantes : le nombre de lignes racine publiées respecte
    // `options.multipv` (défaut 5, plafond raisonnable pour l'UI).
    const multipv = Math.max(1, Math.min(8, options.multipv ?? 5))

    return {
      bestMoveUci: best.uci,
      scoreCp: bestScore,
      mateIn,
      depth: reachedDepth,
      pvUci,
      pvSan,
      nodes: ctx.nodes,
      rootMoves: bestLine.slice(0, multipv).map((l) => ({ uci: l.uci, san: l.san, score: l.score })),
      personality,
    }
  }

  /** Ordonnancement racine : le meilleur coup de l'itération précédente d'abord. */
  private orderRoot(game: Chess, verbose: ReturnType<Chess['moves']>, ctx: ReturnType<typeof createContext>): ReturnType<Chess['moves']> {
    const prevBest = this.lastRootBest
    const ordered = prevBest
      ? [...orderMoves(ctx, game, verbose), ]
      : orderMoves(ctx, game, verbose)
    if (prevBest) {
      const idx = ordered.findIndex((m) => m.lan === prevBest)
      if (idx > 0) {
        const [m] = ordered.splice(idx, 1)
        ordered.unshift(m)
      }
    }
    return ordered
  }

  private lastRootBest: string | null = null

  /**
   * PV publiée : la ligne réellement remontée par le meilleur enfant à la
   * racine, puis prolongée par la chaîne des meilleurs coups mémorisés dans la
   * TT quand la recherche s'est arrêtée sur une coupure (sinon la ligne serait
   * réduite au seul coup racine). Chaque demi-coup est rejoué sur l'échiquier :
   * seuls des coups légaux sortent d'ici, et une ligne tronquée est préférable
   * à une ligne inventée. La PV est purement descriptive — elle ne choisit
   * jamais le coup joué.
   */
  private buildPv(fen: string, best: MoveScore): { pvUci: string[]; pvSan: string[] } {
    const pvUci: string[] = []
    const pvSan: string[] = []
    const g = new Chess(fen)
    const play = (uci: string): boolean => {
      try {
        const mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined })
        pvUci.push(mv.lan)
        pvSan.push(mv.san)
        return true
      } catch {
        return false
      }
    }
    for (const uci of (best.pv.length > 0 ? best.pv : [best.uci]).slice(0, MAX_PV_PLIES)) {
      if (!play(uci) || g.isGameOver()) break
    }
    if (pvUci.length === 0) {
      // Le premier coup vient de la génération légale de chess.js.
      pvUci.push(best.uci)
      pvSan.push(best.san)
      return { pvUci, pvSan }
    }
    while (pvUci.length < MAX_PV_PLIES && !g.isGameOver()) {
      // Clé TT IDENTIQUE à celle de negamax3 (5 champs FEN, halfmove clock
      // inclus depuis le correctif « clé TT halfmove ») : une sonde à 4 champs
      // ne trouve jamais l'entrée et tronque la PV au seul coup racine.
      const next = this.tt.probe(g.fen().split(' ').slice(0, 5).join(' '))?.best
      if (!next || !play(next)) break
    }
    return { pvUci, pvSan }
  }
}

export function searchBestMove(fen: string, options: StudioSearchOptions = {}, stopSignal?: { stopped: boolean }): StudioResult {
  const searcher = new Searcher()
  return searcher.search(fen, options, stopSignal)
}

/** Recherche coopérative (repli fil principal) : rend la main à l'UI et à stop(). */
export async function searchBestMoveAsync(fen: string, options: StudioSearchOptions = {}, stopSignal?: { stopped: boolean }): Promise<StudioResult> {
  const searcher = new Searcher()
  return searcher.searchAsync(fen, options, stopSignal)
}

/**
 * Distance de mat annoncée (en coups, positive = le camp au trait mate) à
 * partir du score racine signé. Un mat détecté au ply p vaut `MATE_SCORE - p`,
 * donc la distance est `(MATE_SCORE - score) / 2` plis arrondis au coup.
 * Toute valeur non finie ou sous le seuil de mat donne `null` : jamais de
 * « mat en Infinity ».
 */
export function mateInFromScore(score: number): number | null {
  if (!Number.isFinite(score) || Math.abs(score) <= MATE_THRESHOLD) return null
  return Math.sign(score) * Math.max(1, Math.ceil((MATE_SCORE - Math.abs(score)) / 2))
}
