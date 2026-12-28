/**
 * Bots « humains » (catégorie Humain, famille CX 1.1) : le but n'est pas la
 * force mais la vraisemblance. Un joueur humain :
 *  - réfléchit un temps variable et réagit avec un délai ;
 *  - joue parfois un coup médiocre sans s'en rendre compte (erreur franche) ;
 *  - joue souvent le 2e ou 3e meilleur coup (imperfection douce) ;
 *  - rate de temps en temps un mat en 1 évident.
 *
 * CX 1.1 (peaufinage) :
 *  - ouverture : comme un joueur qui connaît plusieurs coups de théorie, le
 *    tirage « imperfection douce » est élargi dans les huit premiers
 *    demi-coups (variété d'ouverture) ;
 *  - finale : quand le plateau est simplifié (≤ 10 pièces hors rois), les
 *    erreurs franches sont deux fois plus rares et la conscience de mat
 *    augmente — une position épurée se calcule plus facilement.
 *
 * Implémentation : Studio Engine renvoie les meilleures lignes racine
 * (multi-variantes), CX tire son coup dans cette distribution selon ses
 * traits. Aucune triche : tous les coups sont légaux, le moteur reste honnête.
 */

import { Chess } from 'chess.js'
import { SimpleEngine } from './workerClient'
import type { EngineResult } from './types'
import type { BotProfile } from '../types'

/** Version de la famille CX (bots humains). Peaufinage 1.1 : voir ci-dessus. */
export const CX_VERSION = '1.1'

/**
 * Instance moteur partagée : la recherche part dans un Web Worker quand il
 * est disponible (FULGURANCE : le fil principal n'est jamais bloqué) et sur
 * le fil principal de façon coopérative sinon (file://).
 */
const engine = new SimpleEngine()

/** Contexte de position utilisé pour moduler le temps de réflexion. */
export interface ThinkContext {
  /** Nombre de coups légaux dans la position. */
  legalMoves: number
  /** true si la position est en ouverture (≤ 8 demi-coups joués). */
  isOpening: boolean
  /** true si la position est en finale (≤ 10 pièces hors rois). */
  isEndgame: boolean
  /** true si des échecs sont disponibles. */
  hasChecks: boolean
  /** true si des captures sont disponibles. */
  hasCaptures: boolean
  /** true si un mat en 1 est disponible. */
  hasMateIn1: boolean
}

/**
 * Délai total simulé (réflexion + réaction), tiré dans l'intervalle du bot.
 * `context` (optionnel) module le délai selon la position :
 *  - position forcée (≤ 5 coups légaux) ou mat en 1 : décision rapide ;
 *  - présence d'échecs/prises : réflexion un peu plus longue (on calcule) ;
 *  - ouverture : réflexion longue (on connaît la théorie) ;
 *  - finale épurée : décision plus rapide (position claire).
 * Sans contexte, comportement inchangé (tirage uniforme dans l'intervalle).
 */
export function humanThinkDelayMs(bot: BotProfile, context?: ThinkContext): number {
  const [min, max] = bot.human?.reactionMs ?? [600, 1800]
  const span = Math.max(0, max - min)
  if (!context) return Math.round(min + Math.random() * span)

  // Facteur multiplicateur selon la position (1 = délai normal).
  let factor = 1
  if (context.hasMateIn1 || context.legalMoves <= 5) {
    // Position quasi forcée : un humain décide vite.
    factor = 0.4
  } else if (context.isEndgame && !context.hasChecks && !context.hasCaptures) {
    // Finale épurée sans tactique : position claire, décision rapide.
    factor = 0.6
  } else if (context.hasChecks || context.hasCaptures) {
    // Tactique présente : on calcule un peu plus longtemps.
    factor = 1.3
  } else if (context.isOpening) {
    // Ouverture : on réfléchit (théorie, développement).
    factor = 1.2
  }

  // Tirer dans [min, max] puis appliquer le facteur, borné au intervalle du bot.
  const base = min + Math.random() * span
  return Math.round(Math.max(min, Math.min(max, base * factor)))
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
 * Choisit une « erreur franche » crédible à partir des lignes racine du
 * moteur (multi-variantes). Au lieu de tirer au hasard parmi tous les coups
 * légaux (ce qui ignore le moteur et produit des coups absurdes), on prend
 * un coup parmi les meilleures variantes du moteur — mais pas la meilleure —
 * en favorisant les coups tactiques (captures, échecs, menaces) : c'est une
 * erreur humaine plausible, pas une aberration.
 *
 * Stratégie :
 *  - Si le moteur a fourni des rootMoves, on exclut le meilleur coup et on
 *    tire pondéré parmi les autres, avec un bonus pour captures/échecs.
 *  - Si pas de rootMoves, repli sur plausibleMove (comportement legacy).
 */
function engineBasedMistake(
  game: Chess,
  rootMoves: Array<{ uci: string; san: string; score: number }>,
  bestMoveUci: string | null,
): { lan: string; san: string } | null {
  // Filtrer pour exclure le meilleur coup (celui que le moteur préfère).
  const candidates = rootMoves.filter((line) => line.uci !== bestMoveUci)
  if (candidates.length === 0) return plausibleMove(game)

  // Pondération : les coups tactiques (capture, échec) attirent l'œil humain.
  const verboseMoves = game.moves({ verbose: true })
  const moveInfo = new Map(verboseMoves.map((m) => [m.lan, m]))
  const weights = candidates.map((line) => {
    const m = moveInfo.get(line.uci)
    let w = 1
    if (m?.captured) w += 3
    if (m?.san.includes('+') || m?.san.includes('#')) w += 2
    return w
  })
  const total = weights.reduce((a, b) => a + b, 0)
  let roll = Math.random() * total
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i]
    if (roll <= 0) return { lan: candidates[i].uci, san: candidates[i].san }
  }
  const last = candidates[candidates.length - 1]
  return { lan: last.uci, san: last.san }
}

// ----- Tempéraments (style) — biais humains, jamais de triche -----

const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

const moveToObj = (u: string) => ({
  from: u.slice(0, 2),
  to: u.slice(2, 4),
  promotion: u[4] || undefined,
})

/**
 * Sacrifice candidat : la pièce qui bouge (≥ cavalier) peut être capturée par
 * l'adversaire après le coup. Valeur = taille de l'offrande.
 */
function sacrificeCandidates(game: Chess): Array<{ lan: string; san: string; value: number }> {
  const fen = game.fen()
  const out: Array<{ lan: string; san: string; value: number }> = []
  for (const m of game.moves({ verbose: true })) {
    if (m.piece === 'k' || (PIECE_VALUE[m.piece] ?? 0) < 3) continue
    const probe = new Chess(fen)
    try {
      probe.move(moveToObj(m.lan))
    } catch {
      continue
    }
    const offered = probe.moves({ verbose: true }).some((c) => c.to === m.to && c.captured)
    if (offered) out.push({ lan: m.lan, san: m.san, value: PIECE_VALUE[m.piece] })
  }
  return out
}

/** Coups qui donnent échec (le SAN de chess.js marque '+' ou '#'). */
function checkingMoves(game: Chess): Array<{ lan: string; san: string }> {
  return game
    .moves({ verbose: true })
    .filter((m) => m.san.includes('+') || m.san.includes('#'))
    .map((m) => ({ lan: m.lan, san: m.san }))
}

/**
 * Le coup laisse-t-il une pièce (≥ cavalier) en prise gratuite ou gagnante ?
 * « Gagnante » : la capture rapporte plus que ce qu'elle coûte même en cas
 * de recapture. Mesure honnête, calculée coup par coup avec chess.js.
 * Exportée : utilisée par les tests pour vérifier le tempérament « rempart ».
 */
export function leavesLoosePiece(fen: string, uci: string): boolean {
  const probe = new Chess(fen)
  try {
    probe.move(moveToObj(uci))
  } catch {
    return false
  }
  for (const c of probe.moves({ verbose: true })) {
    if (!c.captured) continue
    const captured = PIECE_VALUE[c.captured] ?? 0
    if (captured < 3) continue
    const after = new Chess(probe.fen())
    try {
      after.move({ from: c.from, to: c.to, promotion: c.promotion })
    } catch {
      continue
    }
    const recapture = after.moves({ verbose: true }).some((r) => r.to === c.to && r.captured)
    const capturer = PIECE_VALUE[c.piece] ?? 0
    if (!recapture || capturer < captured) return true
  }
  return false
}

/**
 * Applique le tempérament du bot au choix final.
 * Retourne le coup « de style » s'il prend la main, sinon null (le choix
 * normal du moteur s'applique).
 */
function applyStyle(
  game: Chess,
  style: NonNullable<NonNullable<BotProfile['human']>['style']>,
): { lan: string; san: string } | null {
  if (style === 'sacrificeur') {
    // Un romantique offre du matériel pour l'initiative, environ un coup sur trois.
    if (Math.random() >= 0.35) return null
    const candidates = sacrificeCandidates(game)
    if (candidates.length === 0) return null
    const total = candidates.reduce((a, c) => a + c.value, 0)
    let roll = Math.random() * total
    for (const c of candidates) {
      roll -= c.value
      if (roll <= 0) return c
    }
    return candidates[candidates.length - 1]
  }
  if (style === 'attaquant') {
    // Un attaquant saute sur l'échec disponible une fois sur deux, même imparfait.
    if (Math.random() >= 0.5) return null
    const checks = checkingMoves(game)
    if (checks.length === 0) return null
    return checks[Math.floor(Math.random() * checks.length)]
  }
  return null
}

/**
 * Choisit le coup pour un bot humain. Asynchrone : le délai de réflexion
 * (intervalle `reactionMs`) est inclus, comme un vrai temps de pensée.
 * `options.skipReactionDelay` court-circuite ce délai (tests, batch).
 */
export async function pickHumanMove(fen: string, bot: BotProfile, options?: { skipReactionDelay?: boolean }): Promise<EngineResult> {
  const traits = bot.human ?? { mistakeChance: 0.12, softErrorChance: 0.2, mateAwareness: 0.7, reactionMs: [600, 1800] as [number, number] }
  const game = new Chess(fen)
  const moves = game.moves({ verbose: true })
  if (moves.length === 0) throw new Error('Aucun coup légal')

  // CX 1.1 — phase de jeu : ouverture (variété de théorie) et finale
  // (plateau simplifié, plus facile à calculer pour un humain).
  // Le nombre de demi-coups NE VIENT PAS de game.history() : une position
  // chargée depuis un FEN a un historique vide, ce qui faisait penser que
  // TOUTE position FEN était « en ouverture ». On estime le ply depuis le
  // champ fullmove du FEN.
  const fenFields = fen.split(' ')
  const fullmove = Number.parseInt(fenFields[5] ?? '1', 10) || 1
  const playedPlies = (fullmove - 1) * 2 + (fenFields[1] === 'b' ? 1 : 0)
  const nonKingPieces = game.board().flat().filter((p) => p && p.type !== 'k').length
  const isEndgame = nonKingPieces <= 10
  const isOpening = playedPlies < 8
  const mistakeChance = isEndgame ? traits.mistakeChance / 2 : traits.mistakeChance
  const softErrorChance = Math.min(1, isOpening ? traits.softErrorChance * 1.5 : traits.softErrorChance)
  // La conscience de mat ne remonte que si elle existe déjà : un bot
  // explicitement « distrait » (mateAwareness 0) le reste, même en finale.
  const mateAwareness = traits.mateAwareness > 0 && isEndgame ? Math.min(1, traits.mateAwareness + 0.15) : traits.mateAwareness

  const finish = (lan: string, san: string, base?: Partial<EngineResult>): EngineResult => ({
    bestMoveUci: lan,
    scoreCp: base?.scoreCp ?? null,
    mateIn: base?.mateIn ?? null,
    depth: base?.depth ?? 0,
    pvUci: [lan],
    pvSan: [san],
    nodes: base?.nodes ?? 0,
  })

  // Analyser la position pour le temps de réflexion variable.
  const hasChecks = moves.some((m) => m.san.includes('+') || m.san.includes('#'))
  const hasCaptures = moves.some((m) => m.captured)
  const mate = moves.find((m) => m.san.includes('#'))
  const hasMateIn1 = mate != null

  const thinkContext: ThinkContext = {
    legalMoves: moves.length,
    isOpening,
    isEndgame,
    hasChecks,
    hasCaptures,
    hasMateIn1,
  }

  // Le temps de réaction arrive AVANT le calcul : un humain « ressent » puis
  // calcule — et l'interface reste réactive pendant tout le processus.
  if (!options?.skipReactionDelay) {
    const delay = humanThinkDelayMs(bot, thinkContext)
    await new Promise((resolve) => setTimeout(resolve, delay))
  }

  // Les humains voient le mat en 1… la plupart du temps. Quand ils ne le
  // voient pas, ils ne le trouveront pas « par moteur » : le coup matant est
  // écarté du choix final (c'est ça, rater un mat).
  const spotted = mate != null && Math.random() < mateAwareness
  if (mate && spotted) {
    return finish(mate.lan, mate.san, { mateIn: 1, depth: 1 })
  }

  let res: EngineResult
  try {
    res = await engine.getBestMove(fen, {
      depth: bot.depth,
      timeMs: bot.thinkTimeMs,
      multipv: 3,
      // La personnalité du bot DOIT être transmise au moteur : sans elle, le
      // moteur utilise 'equilibre' par défaut et tous les bots CX jouent de
      // la même façon, quelle que soit leur personnalité configurée.
      personality: bot.personality,
    })
  } catch {
    // Moteur en panne : le tempérament CX reste actif, puis repli sur un coup
    // « plausible » LEGAL. Sans ce style avant le repli, une exception moteur
    // désactivait les sacrifices/attaques et rendait les bots indistincts.
    const styleFallback = applyStyle(game, traits.style ?? 'equilibre')
    if (styleFallback) return finish(styleFallback.lan, styleFallback.san)
    const fallback = plausibleMove(game)
    if (!fallback) throw new Error('Aucun coup légal')
    return finish(fallback.lan, fallback.san)
  }
  const root = (res.rootMoves ?? []).filter((line) => !mate || line.uci !== mate.lan || spotted).slice(0, 3)
  const roll = Math.random()

  if (roll < mistakeChance) {
    // Erreur franche : un coup tactique plausible mais sous-optimal, choisi
    // parmi les variantes racine du moteur (pas au hasard absolu).
    const mistake = engineBasedMistake(game, root, res.bestMoveUci)
    if (mistake) return finish(mistake.lan, mistake.san, { depth: res.depth, scoreCp: null })
  }

  // Tempérament : sacrificeur / attaquant peuvent prendre la main sur le
  // moteur (toujours des coups légaux et plausibles — c'est un choix humain,
  // pas une faute de calcul).
  const styleMove = applyStyle(game, traits.style ?? 'equilibre')
  if (styleMove) return finish(styleMove.lan, styleMove.san, { depth: res.depth, scoreCp: null })

  // Candidat « normal » : erreur douce (2ᵉ/3ᵉ ligne) sinon meilleur coup.
  let chosen: { uci: string; san: string; score: number | null } | null = null
  if (root.length > 1 && roll - mistakeChance < softErrorChance) {
    const pickIndex = Math.random() < 0.66 ? 1 : 2
    const line = root[pickIndex] ?? root[1]
    if (line) chosen = { uci: line.uci, san: line.san, score: line.score }
  }
  if (!chosen && res.bestMoveUci && (!mate || res.bestMoveUci !== mate.lan || spotted)) {
    chosen = { uci: res.bestMoveUci, san: res.pvSan[0] ?? res.bestMoveUci, score: res.scoreCp }
  }
  if (!chosen && root.length > 0) {
    chosen = { uci: root[0].uci, san: root[0].san, score: root[0].score }
  }

  if (chosen) {
    // Rempart : un défensif ne joue pas un coup qui laisse une pièce (≥
    // cavalier) en prise gratuite ou gagnante quand une alternative sûre existe.
    if (traits.style === 'rempart' && leavesLoosePiece(fen, chosen.uci)) {
      const safeLine = root.find((line) => !leavesLoosePiece(fen, line.uci))
      if (safeLine) return finish(safeLine.uci, safeLine.san, { depth: res.depth, scoreCp: safeLine.score })
      // Toutes les lignes racine sont douteuses : chercher un coup sûr
      // parmi tous les coups légaux (défensif = patient).
      for (const m of game.moves({ verbose: true })) {
        if (!leavesLoosePiece(fen, m.lan)) return finish(m.lan, m.san, { depth: res.depth, scoreCp: null })
      }
    }
    return finish(chosen.uci, chosen.san, { depth: res.depth, scoreCp: chosen.score })
  }
  const fallback = plausibleMove(game)
  if (!fallback) throw new Error('Aucun coup légal')
  return finish(fallback.lan, fallback.san)
}
