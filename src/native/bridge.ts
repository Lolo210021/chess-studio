// Pont natif Chess Studio — expose les fichiers web réutilisés tels quels
// (Studio Engine 4.1, bots, classification Maestro) à l'application native
// Swift via JavaScriptCore. Bundle IIFE généré par esbuild.

import { BOTS, difficultyForLevel, DIFFICULTY_LABELS, DIFFICULTY_DESCRIPTIONS, DIFFICULTY_ORDER } from '../engine'
import { findBestMove } from '../engine/simpleEngine'
import { mateInToWhite, perspectiveToWhite } from '../engine/workerClient'
import { classifyMove, CLASSIFICATION_LABELS, parsePgn, validateFen, replaySan, describeEval } from '../lib/chessUtils'
import { PIECE_VALUES } from '../engine/simpleEngineAnalysis'
import { Chess } from 'chess.js'
import type { EngineResult } from '../engine/types'

// Méthodes globales consommées par le bridge Swift.
declare const globalThis: Record<string, unknown>
const g = globalThis as Record<string, unknown>

/** Score « mat » en centipawns, du point de vue des blancs (cf. gameReview). */
const MATE_CP = 10000

/**
 * Score blanc (cp) d'un résultat moteur : les mats sont convertis dans la
 * perspective blanche (positif = les blancs matent) avant d'être encodés.
 * `mateIn` du moteur est brut, du point de vue du camp au trait : ne jamais
 * l'exposer tel quel à l'app native.
 */
function whiteScoreOf(res: EngineResult, fen: string, fallback = 0): number {
  const mate = mateInToWhite(res.mateIn, fen)
  if (mate != null) return mate > 0 ? MATE_CP : -MATE_CP
  return perspectiveToWhite(res.scoreCp, fen) ?? fallback
}

/** Évaluation blanche d'une position, y compris terminale (mat/pat). */
function whiteScoreAt(fen: string, depth: number, timeMs: number, fallback = 0): number {
  try {
    const probe = new Chess(fen)
    if (probe.isGameOver()) {
      if (!probe.isCheckmate()) return 0
      // Le camp au trait est mat : blanc maté = score blanc négatif.
      return probe.turn() === 'w' ? -MATE_CP : MATE_CP
    }
    return whiteScoreOf(findBestMove(fen, { depth, timeMs }), fen, fallback)
  } catch {
    return fallback
  }
}

/**
 * Sacrifice plausible : pièce ≥ 3 points laissée prenable sur sa case
 * d'arrivée. Une dame qui croque un pion n'est pas un sacrifice.
 */
function isSacrifice(fenAfter: string, to: string, movedValue: number, capturedValue: number): boolean {
  if (movedValue < 300 || movedValue - capturedValue < 100) return false
  try {
    return new Chess(fenAfter).moves({ verbose: true }).some((m) => m.to === to && Boolean(m.captured))
  } catch {
    return false
  }
}

/** Classification Maestro d'un coup à partir de sa perte (cp) et du sacrifice. */
function classifyLoss(loss: number, sacrifice: boolean, moverScore: number): string {
  if (loss <= 0 && sacrifice && moverScore >= -50) return 'brillant'
  if (loss <= 0 && sacrifice) return 'excellent'
  return classifyMove(loss)
}

/** Liste complète des profils de bots (mêmes données que le web). */
g.CSBots = () => BOTS
g.CSDifficulties = () => ({
  order: DIFFICULTY_ORDER,
  labels: DIFFICULTY_LABELS,
  descriptions: DIFFICULTY_DESCRIPTIONS,
  levelToDifficulty: (level: number) => difficultyForLevel(level),
})

/** Recherche d'un coup : le cœur de Studio Engine 4.1, inchangé. */
g.CSBestMove = (
  fen: string, depth?: number, timeMs?: number
): EngineResult => findBestMove(fen, {
  depth: depth ?? 3,
  timeMs: timeMs ?? 800,
})

/**
 * Analyse MultiPV d'une position, même mapping que SimpleEngine.analyzePosition
 * (perspective blanche, ligne principale d'abord, jusqu'à 3 variantes).
 */
g.CSAnalyze = (
  fen: string, depth?: number, timeMs?: number, multipv?: number
) => {
  const res = findBestMove(fen, {
    depth: depth ?? 3,
    timeMs: timeMs ?? 1500,
    multipv: multipv ?? 3,
  })
  if (!res.bestMoveUci) return []
  const turnWhite = fen.split(' ')[1] !== 'b'
  const main = {
    fen,
    scoreCp: res.mateIn != null ? null : perspectiveToWhite(res.scoreCp, fen),
    // Convention partagée avec SimpleEngine.analyzePosition : positif = mat blanc.
    mateIn: mateInToWhite(res.mateIn, fen),
    depth: res.depth,
    bestMoveUci: res.bestMoveUci,
    pvSan: res.pvSan,
    engineName: 'Studio Engine 4.1 (Maestro)',
  }
  const lines = [main]
  for (const line of (res.rootMoves ?? []).slice(1, 4)) {
    lines.push({
      fen,
      scoreCp: turnWhite ? line.score : -line.score,
      mateIn: null as number | null,
      depth: res.depth,
      bestMoveUci: line.uci,
      pvSan: [line.san],
      engineName: 'Studio Engine 4.1 (Maestro)',
    })
  }
  return lines
}

/** Classification Maestro d'une partie entière (boucle de la page web Analyse). */
g.CSAnalyzeWholeGame = (
  pgn: string, depth?: number, timeMs?: number, maxPlies?: number
) => {
  const parsed = parsePgn(pgn)
  if (!parsed) return null
  const moves = parsed.history
  const n = Math.min(moves.length, maxPlies ?? moves.length)
  if (n === 0) return []
  const d = Math.max(2, depth ?? 3)
  const budget = timeMs ?? 500

  // Une évaluation par position P0…Pn (perspective blanche, mats encodés) :
  // la perte d'un coup se mesure entre la position avant et la position après,
  // comme la revue web. Comparer à une valeur initiale arbitraire (0) faisait
  // classer le premier coup au hasard et décalait toutes les pertes d'un demi-coup.
  const positions: Chess[] = []
  const whiteScores: number[] = []
  for (let ply = 0; ply <= n; ply++) {
    const game = replaySan(null, moves.slice(0, ply)).game
    positions.push(game)
    whiteScores.push(whiteScoreAt(game.fen(), d, budget))
  }

  const out: Array<{
    ply: number; san: string; classification: string; lossCp: number | null;
    whiteScore: number | null; label: string
  }> = []
  for (let ply = 0; ply < n; ply++) {
    const before = positions[ply]
    const whiteBefore = whiteScores[ply]
    const whiteAfter = whiteScores[ply + 1]
    const moverIsWhite = before.turn() === 'w'
    // Perte du joueur au trait, bornée comme dans la revue web.
    const rawLoss = moverIsWhite ? whiteBefore - whiteAfter : whiteAfter - whiteBefore
    const loss = Math.max(0, Math.min(2000, rawLoss))

    // Détection de sacrifice : pièce laissée prenable après le coup.
    let sacrifice = false
    try {
      const after = new Chess(before.fen())
      const mv = after.move(moves[ply])
      if (mv) {
        sacrifice = isSacrifice(
          after.fen(), mv.to,
          PIECE_VALUES[mv.piece] ?? 0,
          mv.captured ? PIECE_VALUES[mv.captured] ?? 0 : 0,
        )
      }
    } catch { sacrifice = false }

    const classification = classifyLoss(loss, sacrifice, moverIsWhite ? whiteBefore : -whiteBefore)
    out.push({
      ply: ply + 1,
      san: moves[ply],
      classification,
      lossCp: loss,
      whiteScore: whiteBefore,
      label: CLASSIFICATION_LABELS[classification as keyof typeof CLASSIFICATION_LABELS] ?? '—',
    })
  }
  return out
}

/** Rejoue une liste de coups SAN et renvoie le FEN résultat (pour la lecture PV). */
g.CSReplay = (startFen: string | null, sans: string[]) => {
  try {
    const g = replaySan(startFen, sans).game
    return { fen: g.fen(), ok: true }
  } catch {
    return { fen: startFen ?? '', ok: false }
  }
}

/**
 * Classification Maestro d'un seul coup (boucle unitaire de la page Analyse,
 * utilisée par l'app native pour une analyse progressive annulable).
 * `sans` contient les coups jusqu'au coup à classer inclus : la position
 * analysée est celle AVANT ce coup. `prevWhiteScore` (score blancs fourni par
 * l'appel précédent) ne sert que de repli si cette position n'est pas
 * évaluable ; la perte est mesurée entre l'évaluation avant et après le coup,
 * exactement comme CSAnalyzeWholeGame et la revue web.
 */
g.CSClassify = (
  startFen: string | null, sans: string[], prevWhiteScore: number, depth?: number, timeMs?: number
) => {
  try {
    const san = sans[sans.length - 1]
    if (!san) throw new Error('aucun coup à classer')
    const before = replaySan(startFen, sans.slice(0, -1))
    if (!before.ok) throw new Error('coups précédents illégaux')
    const game = before.game
    const fenBefore = game.fen()
    const after = new Chess(fenBefore)
    const mv = after.move(san)
    if (!mv) throw new Error('coup illégal')
    const fenAfter = after.fen()
    const d = Math.max(2, depth ?? 3)
    const budget = timeMs ?? 500
    const whiteBefore = whiteScoreAt(fenBefore, d, budget, prevWhiteScore)
    const whiteAfter = whiteScoreAt(fenAfter, d, budget)
    const turnWhite = game.turn() === 'w'
    const rawLoss = turnWhite ? whiteBefore - whiteAfter : whiteAfter - whiteBefore
    const loss = Math.max(0, Math.min(2000, rawLoss))

    const sacrifice = isSacrifice(
      fenAfter, mv.to,
      PIECE_VALUES[mv.piece] ?? 0,
      mv.captured ? PIECE_VALUES[mv.captured] ?? 0 : 0,
    )

    const classification = classifyLoss(loss, sacrifice, turnWhite ? whiteBefore : -whiteBefore)
    return {
      fenBefore,
      fenAfter,
      san,
      turnWhite,
      classification,
      lossCp: loss,
      whiteScore: whiteBefore,
      label: CLASSIFICATION_LABELS[classification as keyof typeof CLASSIFICATION_LABELS] ?? '—',
      ok: true,
    }
  } catch {
    return { fenBefore: '', fenAfter: '', san: '', turnWhite: false, classification: 'inconnu', lossCp: null, whiteScore: null, label: '—', ok: false }
  }
}

g.CSParsePgn = (pgn: string) => parsePgn(pgn)
g.CSValidateFen = (fen: string) => validateFen(fen)
g.CSDescribeEval = (fen: string, scoreCp: number | null, mateIn: number | null) =>
  describeEval({ fen, scoreCp, mateIn, depth: 0, bestMoveUci: null as string | null, pvSan: [], engineName: '' })
