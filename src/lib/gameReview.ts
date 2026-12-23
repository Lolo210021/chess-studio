import { Chess } from 'chess.js'
import type { EngineAnalysis, MoveClassification, MoveEvaluation } from '../types'
import { PIECE_VALUES } from '../engine/simpleEngineAnalysis'
import { isBookMove, openingName } from './openings'

/**
 * Revue de partie, à la manière des sites de référence.
 *
 * Une seule analyse par position (et non deux par coup), ce qui rend la revue
 * à la fois plus rapide et cohérente : les pertes sont calculées entre deux
 * évaluations réellement mesurées. Les coups théoriques sont reconnus par le
 * livre d'ouvertures, jamais inventés.
 *
 * Classification (sémantique voulue, pas de simples bandes de perte) :
 *  - **forçé** : un seul coup légal — il n'y a pas de décision à évaluer ;
 *  - **gaffe (??)** : rend la position du joueur PERDANTE (l'inverse du très
 *    bon coup) ;
 *  - **brillant (!!)** : sacrifice INTELLIGENT (reste le meilleur coup sans
 *    rendre perdant) ET difficile à trouver — sacrifice silencieux (ni échec
 *    ni prise, donc qui ne saute pas aux yeux) offrant au moins une pièce ;
 *    un sacrifice évident ou insignifiant n'est PAS brillant ;
 *  - **excellent (très bon coup)** : rend la position GAGNANTE, ou est le
 *    seul bon coup de la position (2ᵉ ligne bien plus mauvaise) — sans
 *    confondre avec les coups forcés, qui n'offrent aucun choix ;
 *  - **erreur (?)** : mauvais coup qui ne rend pas perdant mais donne un
 *    avantage net à l'adversaire ;
 *  - **bon coup** : neutre — ne fait pas progresser la position mais ne
 *    l'abîme pas ;
 *  - **imprécision (?!)** : croisement bon coup / erreur — ne fait rien
 *    progresser mais donne un léger avantage à l'adversaire.
 *
 * La précision n'est plus une décroissance de la perte moyenne : chaque coup
 * perd des **chances de victoire** (formule Lichess, publiée), et la précision
 * du joueur est la moyenne de ses précisions par coup.
 */

export interface MoveReview extends MoveEvaluation {
  /** Évaluation de la position avant le coup, du point de vue des blancs. */
  whiteBeforeCp: number | null
  /** Évaluation après le coup, du point de vue des blancs. */
  whiteAfterCp: number | null
  /** Meilleur coup du moteur depuis la position avant. */
  bestUci: string | null
  /** Perte estimée pour le joueur au trait, en centipawns. */
  lossCp: number | null
  /** Écart 1re/2ᵉ ligne du moteur pour le joueur au trait (cp), s'il est mesuré. */
  altLossCp: number | null
  /** Coup forcé : un seul coup légal dans la position avant. */
  forced: boolean
  /** Coup présent dans le livre d'ouvertures. */
  book: boolean
}

export interface SideReport {
  accuracy: number
  acpl: number
  counts: Record<MoveClassification, number>
}

export interface GameReview {
  moves: MoveReview[]
  white: SideReport
  black: SideReport
  opening: string | null
  critical: MoveReview[]
  /** true si toutes les positions ont pu être évaluées. */
  complete: boolean
}

export interface ReviewOptions {
  startFen?: string | null
  moves: string[]
  /**
   * Analyse une position ; doit renvoyer les lignes du moteur triées par
   * préférence (1re = principale), score du point de vue des blancs.
   * La 2ᵉ ligne sert à détecter le « seul bon coup de la position ».
   */
  analyze: (fen: string) => Promise<EngineAnalysis[] | null>
  onProgress?: (done: number, total: number) => void
  shouldStop?: () => boolean
  /** Limite les positions analysées (utile pour de très longues parties). */
  maxPositions?: number
}

const MATE_CP = 100_000

/** Seuils de la classification (point de vue du joueur qui joue le coup). */
const WINNING_CP = 150 // position gagnante
const LOSING_CP = -200 // position perdante
const ONLY_GOOD_GAP_CP = 200 // écart 1re/2ᵉ ligne au-delà duquel la 1re est « le seul bon coup »

/** Score « façon centipawns » du point de vue des blancs, mats inclus. */
export function evalToWhiteCp(a: EngineAnalysis | null, fen: string): number | null {
  if (!a) return null
  void fen
  // Depuis la normalisation des adaptateurs, mateIn est déjà du point de vue
  // des blancs (> 0 = les blancs matent). Ne pas inverser une seconde fois.
  if (a.mateIn != null) {
    const mate = a.mateIn
    return mate > 0 ? MATE_CP - mate * 100 : -MATE_CP + Math.abs(mate) * 100
  }
  if (a.scoreCp != null) return a.scoreCp
  return 0
}

function mateForMover(a: EngineAnalysis | null, fen: string, mover: 'white' | 'black'): boolean {
  if (!a || a.mateIn == null) return false
  void fen
  return mover === 'white' ? a.mateIn > 0 : a.mateIn < 0
}

function emptyCounts(): Record<MoveClassification, number> {
  return {
    brillant: 0, excellent: 0, meilleur: 0, bon: 0, theorie: 0,
    imprecision: 0, erreur: 0, gaffe: 0, coupManque: 0, force: 0, inconnu: 0,
  }
}

/**
 * Précision historique (décroissance de la perte moyenne). Conservée pour
 * comparaison ; la revue utilise désormais les chances de victoire par coup.
 */
export function accuracyFromAcpl(acpl: number): number {
  if (!Number.isFinite(acpl)) return 0
  const raw = 100 * Math.exp(-Math.max(0, acpl) / 200)
  return Math.max(0, Math.min(100, Math.round(raw * 10) / 10))
}

/**
 * Chances de victoire (%) depuis un score en cp — formule Lichess publiée
 * (https://lichess.org/page/accuracy) : 0 cp → 50 %, +200 cp → ≈76 %, ±10 000 → ≈100/0 %.
 */
export function winPercentFromCp(cp: number): number {
  if (!Number.isFinite(cp)) return 50
  const c = Math.max(-MATE_CP, Math.min(MATE_CP, cp))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1)
}

/**
 * Précision d'un coup (%) depuis la perte de chances de victoire — formule
 * Lichess : 103.1668 · e^(−0.04354 · Δ) − 3.1669, bornée à [0, 100].
 */
export function moveAccuracyPercent(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter)
  const raw = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669
  return Math.max(0, Math.min(100, raw))
}

/** Détecte un sacrifice plausible : pièce ≥ 3 points laissée prenable. */
export function isSacrifice(afterFen: string, toSquare: string, movedValue: number, capturedValue: number): boolean {
  if (movedValue < 300) return false
  if (movedValue - capturedValue < 100) return false
  try {
    const after = new Chess(afterFen)
    return after.moves({ verbose: true }).some((m) => m.to === toSquare && Boolean(m.captured))
  } catch {
    return false
  }
}

/**
 * Sacrifice difficile à trouver : SILENCIEUX (ni échec ni mat — un coup qui
 * donne échec saute aux yeux), sans prise (on offre, on ne capture pas) et
 * offrant au moins une pièce entière (≥ cavalier). Approximation honnête de
 * la « difficulté » : ces proxys sont volontairement stricts, pour ne réserver
 * le brillant qu'aux coups qu'un joueur humain ne voit pas du premier coup
 * d'œil — un sacrifice évident reste excellent/meilleur, pas brillant.
 */
function isHardToFindSacrifice(san: string, movedValue: number, capturedValue: number): boolean {
  if (san.includes('+') || san.includes('#')) return false
  if (capturedValue > 0) return false
  return movedValue >= 300
}

export interface ClassifyMoveInput {
  book?: boolean
  /** Un seul coup légal : pas de décision à évaluer. */
  forced?: boolean
  mateBefore?: boolean
  mateAfter?: boolean
  /** Perte du coup pour le joueur au trait (cp, ≥ 0) — null si inconnue. */
  loss: number | null
  /** Écart 1re/2ᵉ ligne du moteur pour le joueur au trait (cp) — null si non mesuré. */
  altLoss?: number | null
  /** Le coup laisse une pièce (≥ cavalier) en prise. */
  sacrifice?: boolean
  /** Le sacrifice est silencieux et offre au moins une pièce (difficile à voir). */
  hardToFind?: boolean
  /** Le coup est le meilleur du moteur. */
  best?: boolean
  /** Évaluations du point de vue du joueur au trait (cp) — null si inconnues. */
  evalBeforeMover?: number | null
  evalAfterMover?: number | null
}

/** Classification d'un coup, sémantique décrite en tête de fichier. */
export function classifyMove(input: ClassifyMoveInput): MoveClassification {
  const {
    book, forced, mateBefore, mateAfter, loss, altLoss,
    sacrifice, hardToFind, best, evalBeforeMover, evalAfterMover,
  } = input
  if (book) return 'theorie'
  if (forced) return 'force' // un seul coup jouable : ni mérite ni faute
  if (mateBefore && !mateAfter && (loss == null || loss >= 150)) return 'coupManque'
  if (loss == null) return 'inconnu'

  const wasWinning = (evalBeforeMover ?? -9999) >= WINNING_CP
  const nowWinning = (evalAfterMover ?? -9999) >= WINNING_CP
  const wasLosing = (evalBeforeMover ?? 9999) <= LOSING_CP
  const nowLosing = (evalAfterMover ?? 9999) <= LOSING_CP

  // Gaffe : l'inverse du très bon coup — la position devient perdante.
  if (!wasLosing && nowLosing) return 'gaffe'

  // Brillant : sacrifice intelligent ET difficile à trouver.
  if (sacrifice && hardToFind && best && loss <= 30 && !nowLosing) return 'brillant'

  // Un mat trouvé et joué est le meilleur coup par définition.
  if (mateAfter && best) return 'meilleur'

  // Très bon coup : rend la position gagnante…
  if (loss <= 30 && nowWinning && !wasWinning) return 'excellent'
  // …ou est le seul bon coup de la position (la 2ᵉ ligne est bien plus mauvaise).
  if (best && loss <= 30 && altLoss != null && altLoss >= ONLY_GOOD_GAP_CP) return 'excellent'

  // Meilleur coup du moteur sans être « très bon » pour autant.
  if (best && loss <= 25) return 'meilleur'

  // Erreur : donne un avantage net à l'adversaire, sans perdre la position.
  if (loss >= 100) return 'erreur'

  // Bon coup : neutre — ne fait pas progresser, n'abîme rien.
  if (loss < 50) return 'bon'

  // Imprécision : le croisement bon coup / erreur — léger avantage à l'adversaire.
  return 'imprecision'
}

/** Lance la revue complète d'une partie. */
export async function reviewGame(options: ReviewOptions): Promise<GameReview> {
  const { startFen, moves, analyze, onProgress, shouldStop } = options
  const start = startFen ? new Chess(startFen) : new Chess()
  const fens: string[] = [start.fen()]
  const ucis: string[] = []
  const sans: string[] = []
  const positions: { piece: string; movedValue: number; capturedValue: number; to: string }[] = []

  const replay = startFen ? new Chess(startFen) : new Chess()
  for (const san of moves) {
    const mv = replay.move(san)
    if (!mv) break
    ucis.push(mv.lan)
    sans.push(mv.san)
    fens.push(replay.fen())
    positions.push({
      piece: mv.piece,
      movedValue: PIECE_VALUES[mv.piece] ?? 0,
      capturedValue: mv.captured ? PIECE_VALUES[mv.captured] ?? 0 : 0,
      to: mv.to,
    })
  }

  const total = fens.length
  const analyses: (EngineAnalysis[] | null)[] = []
  let complete = true
  for (let i = 0; i < total; i++) {
    if (shouldStop?.()) { complete = false; break }
    let result: EngineAnalysis[] | null = null
    // Position terminale : aucun coup à chercher, mais l’évaluation est connue.
    const probe = new Chess(fens[i])
    if (probe.isGameOver()) {
      result = [{
        fen: fens[i],
        scoreCp: probe.isDraw() ? 0 : null,
        mateIn: probe.isCheckmate() ? (probe.turn() === 'w' ? -1 : 1) : null,
        depth: 0,
        bestMoveUci: null,
        pvSan: [],
        engineName: 'position finale',
      }]
      analyses.push(result)
      onProgress?.(i + 1, total)
      continue
    }
    try {
      result = await analyze(fens[i])
    } catch {
      result = null
    }
    if (!result || !result.length) complete = false
    analyses.push(result)
    onProgress?.(i + 1, total)
  }

  const whiteCounts = emptyCounts()
  const blackCounts = emptyCounts()
  const whiteLosses: number[] = []
  const blackLosses: number[] = []
  const whiteAccuracies: number[] = []
  const blackAccuracies: number[] = []
  const results: MoveReview[] = []
  let opening: string | null = null

  for (let i = 0; i < sans.length; i++) {
    const fenBefore = fens[i]
    const fenAfter = fens[i + 1]
    const mover: 'white' | 'black' = fenBefore.split(' ')[1] === 'w' ? 'white' : 'black'
    const mainBefore = analyses[i]?.[0] ?? null
    const mainAfter = analyses[i + 1]?.[0] ?? null
    const secondBefore = analyses[i]?.[1] ?? null
    const whiteBefore = evalToWhiteCp(mainBefore, fenBefore)
    const whiteAfter = evalToWhiteCp(mainAfter, fenAfter)
    const whiteSecond = evalToWhiteCp(secondBefore, fenBefore)
    const name = openingName(fenBefore)
    if (name) opening = name

    const rawLoss = whiteBefore != null && whiteAfter != null
      ? (mover === 'white' ? whiteBefore - whiteAfter : whiteAfter - whiteBefore)
      : null
    const loss = rawLoss == null ? null : Math.max(0, Math.min(2000, rawLoss))
    // Écart vers la 2ᵉ ligne du moteur (même formule, depuis la position avant).
    const rawAltLoss = whiteBefore != null && whiteSecond != null
      ? (mover === 'white' ? whiteBefore - whiteSecond : whiteSecond - whiteBefore)
      : null
    const altLoss = rawAltLoss == null ? null : Math.max(0, Math.min(2000, rawAltLoss))
    const book = isBookMove(fenBefore, ucis[i])
    const best = mainBefore?.bestMoveUci === ucis[i]
    const sacrifice = isSacrifice(fenAfter, positions[i].to, positions[i].movedValue, positions[i].capturedValue)
    const hardToFind = isHardToFindSacrifice(sans[i], positions[i].movedValue, positions[i].capturedValue)
    const mateBefore = mateForMover(mainBefore, fenBefore, mover)
    const mateAfter = mateForMover(mainAfter, fenAfter, mover)
    // Évaluations converties du point de vue du joueur qui joue le coup.
    const evalBeforeMover = whiteBefore == null ? null : (mover === 'white' ? whiteBefore : -whiteBefore)
    const evalAfterMover = whiteAfter == null ? null : (mover === 'white' ? whiteAfter : -whiteAfter)
    // Coup forcé : un seul coup légal dans la position avant.
    let forced = false
    try {
      forced = new Chess(fenBefore).moves().length === 1
    } catch {
      forced = false
    }

    const classification = classifyMove({
      loss,
      book,
      forced,
      best,
      sacrifice,
      hardToFind,
      mateBefore,
      mateAfter,
      altLoss,
      evalBeforeMover,
      evalAfterMover,
    })

    const review: MoveReview = {
      ply: i + 1,
      san: sans[i],
      color: mover,
      evalBeforeCp: whiteBefore,
      evalAfterCp: whiteAfter,
      whiteBeforeCp: whiteBefore,
      whiteAfterCp: whiteAfter,
      bestUci: mainBefore?.bestMoveUci ?? null,
      lossCp: loss,
      altLossCp: altLoss,
      forced,
      book,
      classification,
    }
    results.push(review)

    // Précision : ni théorie, ni coups forcés, ni coups inconnus — un coup
    // forcé n'est pas une décision, il ne dit rien sur la qualité du joueur.
    const counted = !book && !forced && classification !== 'inconnu' && loss != null
      && evalBeforeMover != null && evalAfterMover != null
    if (mover === 'white') {
      whiteCounts[classification]++
      if (counted) {
        whiteLosses.push(loss)
        whiteAccuracies.push(moveAccuracyPercent(winPercentFromCp(evalBeforeMover), winPercentFromCp(evalAfterMover)))
      }
    } else {
      blackCounts[classification]++
      if (counted) {
        blackLosses.push(loss)
        blackAccuracies.push(moveAccuracyPercent(winPercentFromCp(evalBeforeMover), winPercentFromCp(evalAfterMover)))
      }
    }
  }

  const mean = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0)
  const whiteAcpl = mean(whiteLosses)
  const blackAcpl = mean(blackLosses)

  const critical = [...results]
    .filter((m) => !m.book && !m.forced && m.lossCp != null)
    .sort((a, b) => (b.lossCp ?? 0) - (a.lossCp ?? 0))
    .slice(0, 3)

  const round1 = (n: number) => Math.round(n * 10) / 10
  return {
    moves: results,
    white: {
      accuracy: whiteAccuracies.length ? round1(mean(whiteAccuracies)) : accuracyFromAcpl(whiteAcpl),
      acpl: Math.round(whiteAcpl),
      counts: whiteCounts,
    },
    black: {
      accuracy: blackAccuracies.length ? round1(mean(blackAccuracies)) : accuracyFromAcpl(blackAcpl),
      acpl: Math.round(blackAcpl),
      counts: blackCounts,
    },
    opening,
    critical,
    complete,
  }
}
