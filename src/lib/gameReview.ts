import { Chess } from 'chess.js'
import type { EngineAnalysis, MoveClassification, MoveEvaluation } from '../types'
import { PIECE_VALUES } from '../engine/simpleEngineAnalysis'
import { isBookMove, openingName } from './openings'

/**
 * Revue de partie façon chess.com.
 *
 * Une seule analyse par position (et non deux par coup), ce qui rend la revue
 * à la fois plus rapide et cohérente : les pertes sont calculées entre deux
 * évaluations réellement mesurées. Les coups théoriques sont reconnus par le
 * livre d'ouvertures, jamais inventés.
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
  /** Analyse une position ; doit renvoyer un score du point de vue des blancs. */
  analyze: (fen: string) => Promise<EngineAnalysis | null>
  onProgress?: (done: number, total: number) => void
  shouldStop?: () => boolean
  /** Limite les positions analysées (utile pour de très longues parties). */
  maxPositions?: number
}

const MATE_CP = 100_000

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
    imprecision: 0, erreur: 0, gaffe: 0, coupManque: 0, inconnu: 0,
  }
}

/**
 * Précision estimée à partir de la perte moyenne (en centipawns).
 * Approximation lisible : 0 cp → 100 %, 50 cp → ≈78 %, 200 cp → ≈37 %.
 */
export function accuracyFromAcpl(acpl: number): number {
  if (!Number.isFinite(acpl)) return 0
  const raw = 100 * Math.exp(-Math.max(0, acpl) / 200)
  return Math.max(0, Math.min(100, Math.round(raw * 10) / 10))
}

/** Détecte un sacrifice plausible : pièce ≥ 3 points laissée prenable. */
function isSacrifice(afterFen: string, toSquare: string, movedValue: number, capturedValue: number): boolean {
  if (movedValue < 300) return false
  if (movedValue - capturedValue < 100) return false
  try {
    const after = new Chess(afterFen)
    return after.moves({ verbose: true }).some((m) => m.to === toSquare && Boolean(m.captured))
  } catch {
    return false
  }
}

function classify(input: {
  loss: number | null
  book: boolean
  best: boolean
  sacrifice: boolean
  mateBefore: boolean
  mateAfter: boolean
  winningForMover: boolean
}): MoveClassification {
  const { loss, book, best, sacrifice, mateBefore, mateAfter, winningForMover } = input
  if (book) return 'theorie'
  if (mateBefore && !mateAfter && (loss == null || loss >= 150)) return 'coupManque'
  if (loss == null) return 'inconnu'
  if (sacrifice && loss <= 30 && winningForMover) return 'brillant'
  if (best && loss <= 25) return 'meilleur'
  if (loss <= 20) return 'excellent'
  if (loss < 50) return 'bon'
  if (loss < 100) return 'imprecision'
  if (loss < 250) return 'erreur'
  return 'gaffe'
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
    const before = replay.fen()
    const mv = replay.move(san)
    if (!mv) break
    void before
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
  const analyses: (EngineAnalysis | null)[] = []
  let complete = true
  for (let i = 0; i < total; i++) {
    if (shouldStop?.()) { complete = false; break }
    let result: EngineAnalysis | null = null
    // Position terminale : aucun coup à chercher, mais l’évaluation est connue.
    const probe = new Chess(fens[i])
    if (probe.isGameOver()) {
      result = {
        fen: fens[i],
        scoreCp: probe.isDraw() ? 0 : null,
        mateIn: probe.isCheckmate() ? (probe.turn() === 'w' ? -1 : 1) : null,
        depth: 0,
        bestMoveUci: null,
        pvSan: [],
        engineName: 'position finale',
      }
      analyses.push(result)
      onProgress?.(i + 1, total)
      continue
    }
    try {
      result = await analyze(fens[i])
    } catch {
      result = null
    }
    if (!result) complete = false
    analyses.push(result)
    onProgress?.(i + 1, total)
  }

  const whiteCounts = emptyCounts()
  const blackCounts = emptyCounts()
  const whiteLosses: number[] = []
  const blackLosses: number[] = []
  const results: MoveReview[] = []
  let opening: string | null = null

  for (let i = 0; i < sans.length; i++) {
    const fenBefore = fens[i]
    const fenAfter = fens[i + 1]
    const mover: 'white' | 'black' = fenBefore.split(' ')[1] === 'w' ? 'white' : 'black'
    const whiteBefore = evalToWhiteCp(analyses[i], fenBefore)
    const whiteAfter = evalToWhiteCp(analyses[i + 1], fenAfter)
    const name = openingName(fenBefore)
    if (name) opening = name

    const rawLoss = whiteBefore != null && whiteAfter != null
      ? (mover === 'white' ? whiteBefore - whiteAfter : whiteAfter - whiteBefore)
      : null
    const loss = rawLoss == null ? null : Math.max(0, Math.min(2000, rawLoss))
    const book = isBookMove(fenBefore, ucis[i])
    const best = analyses[i]?.bestMoveUci === ucis[i]
    const sacrifice = isSacrifice(fenAfter, positions[i].to, positions[i].movedValue, positions[i].capturedValue)
    const mateBefore = mateForMover(analyses[i], fenBefore, mover)
    const mateAfter = mateForMover(analyses[i + 1], fenAfter, mover)
    const evalAfterForMover = mover === 'white' ? whiteAfter : whiteAfter == null ? null : -whiteAfter

    const classification = classify({
      loss,
      book,
      best,
      sacrifice,
      mateBefore,
      mateAfter,
      winningForMover: (evalAfterForMover ?? -999) >= -50,
    })

    const review: MoveReview = {
      ply: i + 1,
      san: sans[i],
      color: mover,
      evalBeforeCp: whiteBefore,
      evalAfterCp: whiteAfter,
      whiteBeforeCp: whiteBefore,
      whiteAfterCp: whiteAfter,
      bestUci: analyses[i]?.bestMoveUci ?? null,
      lossCp: loss,
      book,
      classification,
    }
    results.push(review)
    if (mover === 'white') {
      whiteCounts[classification]++
      if (!book && loss != null) whiteLosses.push(loss)
    } else {
      blackCounts[classification]++
      if (!book && loss != null) blackLosses.push(loss)
    }
  }

  const acpl = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0)
  const whiteAcpl = acpl(whiteLosses)
  const blackAcpl = acpl(blackLosses)

  const critical = [...results]
    .filter((m) => !m.book && m.lossCp != null)
    .sort((a, b) => (b.lossCp ?? 0) - (a.lossCp ?? 0))
    .slice(0, 3)

  return {
    moves: results,
    white: { accuracy: accuracyFromAcpl(whiteAcpl), acpl: Math.round(whiteAcpl), counts: whiteCounts },
    black: { accuracy: accuracyFromAcpl(blackAcpl), acpl: Math.round(blackAcpl), counts: blackCounts },
    opening,
    critical,
    complete,
  }
}
