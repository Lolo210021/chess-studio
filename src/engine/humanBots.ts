/**
 * Bots « humains » (catégorie Humain, famille CX) : le but n'est pas la force
 * mais la vraisemblance. Un joueur humain :
 *  - réfléchit un temps variable et réagit avec un délai ;
 *  - joue parfois un coup médiocre sans s'en rendre compte (erreur franche) ;
 *  - joue souvent le 2e ou 3e meilleur coup (imperfection douce) ;
 *  - rate de temps en temps un mat en 1 évident.
 *
 * Implémentation : Studio Engine renvoie les meilleures lignes racine
 * (multi-variantes), CX tire son coup dans cette distribution selon ses
 * traits. Aucune triche : tous les coups sont légaux, le moteur reste honnête.
 */

import { Chess } from 'chess.js'
import { SimpleEngine } from './workerClient'
import type { EngineResult } from './types'
import type { BotProfile } from '../types'

/**
 * Instance moteur partagée : la recherche part dans un Web Worker quand il
 * est disponible (FULGURANCE : le fil principal n'est jamais bloqué) et sur
 * le fil principal de façon coopérative sinon (file://).
 */
const engine = new SimpleEngine()

/** Délai total simulé (réflexion + réaction), tiré dans l'intervalle du bot. */
export function humanThinkDelayMs(bot: BotProfile): number {
  const [min, max] = bot.human?.reactionMs ?? [600, 1800]
  return Math.round(min + Math.random() * Math.max(0, max - min))
}

/** Tirage pondéré d'un coup « plausible » : les captures et les échecs attirent l'œil. */
function plausibleMove(game: Chess): { lan: string; san: string } | null {
  const moves = game.moves({ verbose: true })
  if (moves.length === 0) return null
  const weights = moves.map((m) => {
    let w = 1
    if (m.captured) w += 3
    if (m.san.includes('+')) w += 2
    return w
  })
  const total = weights.reduce((a, b) => a + b, 0)
  let roll = Math.random() * total
  for (let i = 0; i < moves.length; i++) {
    roll -= weights[i]
    if (roll <= 0) return { lan: moves[i].lan, san: moves[i].san }
  }
  const last = moves[moves.length - 1]
  return { lan: last.lan, san: last.san }
}

/**
 * Choix du coup pour un bot humain. Asynchrone : le délai de réflexion
 * (intervalle `reactionMs`) est inclus, comme un vrai temps de pensée.
 * `options.skipReactionDelay` court-circuite ce délai (tests, batch).
 */
export async function pickHumanMove(fen: string, bot: BotProfile, options?: { skipReactionDelay?: boolean }): Promise<EngineResult> {
  const traits = bot.human ?? { mistakeChance: 0.12, softErrorChance: 0.2, mateAwareness: 0.7, reactionMs: [600, 1800] as [number, number] }
  const game = new Chess(fen)
  const moves = game.moves({ verbose: true })
  if (moves.length === 0) throw new Error('Aucun coup légal')

  const finish = (lan: string, san: string, base?: Partial<EngineResult>): EngineResult => ({
    bestMoveUci: lan,
    scoreCp: base?.scoreCp ?? null,
    mateIn: base?.mateIn ?? null,
    depth: base?.depth ?? 0,
    pvUci: [lan],
    pvSan: [san],
    nodes: base?.nodes ?? 0,
  })

  // Le temps de réaction arrive AVANT le calcul : un humain « ressent » puis
  // calcule — et l'interface reste réactive pendant tout le processus.
  if (!options?.skipReactionDelay) {
    await new Promise((resolve) => setTimeout(resolve, humanThinkDelayMs(bot)))
  }

  // Les humains voient le mat en 1… la plupart du temps. Quand ils ne le
  // voient pas, ils ne le trouveront pas « par moteur » : le coup matant est
  // écarté du choix final (c'est ça, rater un mat).
  const mate = moves.find((m) => m.san.includes('#'))
  const spotted = mate != null && Math.random() < traits.mateAwareness
  if (mate && spotted) {
    return finish(mate.lan, mate.san, { mateIn: 1, depth: 1 })
  }

  const res = await engine.getBestMove(fen, { depth: bot.depth, timeMs: bot.thinkTimeMs, multipv: 3 })
  const root = (res.rootMoves ?? []).filter((line) => !mate || line.uci !== mate.lan || spotted).slice(0, 3)
  const roll = Math.random()

  if (roll < traits.mistakeChance) {
    // Erreur franche : un coup plausible au hasard (souvent médiocre).
    const mistake = plausibleMove(game)
    if (mistake) return finish(mistake.lan, mistake.san, { depth: res.depth, scoreCp: null })
  }

  if (root.length > 1) {
    const softRoll = Math.random()
    // Imperfection douce : 2e meilleur coup (~2/3), 3e (~1/3).
    const pickIndex = softRoll < 0.66 ? 1 : 2
    const line = root[pickIndex] ?? root[1]
    if (roll - traits.mistakeChance < traits.softErrorChance && line) {
      return finish(line.uci, line.san, { depth: res.depth, scoreCp: line.score })
    }
  }

  if (res.bestMoveUci && (!mate || res.bestMoveUci !== mate.lan || spotted)) {
    const san = res.pvSan[0] ?? res.bestMoveUci
    return finish(res.bestMoveUci, san, { depth: res.depth, scoreCp: res.scoreCp, mateIn: res.mateIn, nodes: res.nodes })
  }

  // Mat non repéré : coup « humain » parmi les alternatives ou un coup plausible.
  if (root.length > 0) {
    const line = root[0]
    return finish(line.uci, line.san, { depth: res.depth, scoreCp: line.score })
  }
  const fallback = plausibleMove(game)
  if (!fallback) throw new Error('Aucun coup légal')
  return finish(fallback.lan, fallback.san)
}
