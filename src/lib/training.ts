import { Chess } from 'chess.js'
import type { GameRecord, LocalStats, Puzzle } from '../types'
import { tryMove } from './chessUtils'

export type TrainingFocus = 'tactique' | 'finale' | 'ouverture' | 'strategie'
export type TrainingReason = 'games' | 'progression' | 'exploration'

export interface TrainingRecommendation {
  puzzle: Puzzle
  focus: TrainingFocus
  reason: TrainingReason
}

export interface TrainingPlanInput {
  puzzles: Puzzle[]
  stats: LocalStats
  games: GameRecord[]
  count?: number
}

const FOCUS_BY_THEME: Array<[RegExp, TrainingFocus]> = [
  [/mat en [234]|promotion|technique|échelle/i, 'finale'],
  [/ouverture|théorie|theorie/i, 'ouverture'],
  [/mat|fourchette|attaque|clouage|gain|sacrifice|deflection|déflection/i, 'tactique'],
]

function focusOf(puzzle: Puzzle): TrainingFocus {
  for (const [pattern, focus] of FOCUS_BY_THEME) {
    if (pattern.test(puzzle.theme)) return focus
  }
  return 'strategie'
}

function pieceCount(fen: string): number {
  try {
    const placement = fen.trim().split(/\s+/)[0]
    return placement.replace(/\d/g, '').length
  } catch {
    return Number.POSITIVE_INFINITY
  }
}

function stableUnit(id: string): number {
  let hash = 2166136261
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) / 4294967295
}

/**
 * Construit un plan court et déterministe à partir de données réellement
 * persistées. Les parties analysées orientent les erreurs vers la tactique ;
 * les finales courtes vers la technique ; les parties longues vers les ouvertures.
 */
export function buildTrainingPlan({ puzzles, stats, games, count = 3 }: TrainingPlanInput): TrainingRecommendation[] {
  const recentGames = games.slice(0, 5)
  const analysedGames = recentGames.filter((game) => game.evalSummary)
  const mistakes = analysedGames.reduce((sum, game) => {
    const summary = game.evalSummary!
    return sum + summary.gaffes + summary.erreurs
  }, 0)
  const shortGames = recentGames.filter((game) => game.playerMoves <= 20 || pieceCount(game.finalFen) <= 10)
  const longGames = recentGames.filter((game) => game.moves.length > 20)

  const weights: Record<TrainingFocus, number> = {
    tactique: 1 + (mistakes > 0 ? 3 : 0),
    finale: 1 + (shortGames.length > 0 ? 2 : 0),
    ouverture: 0.5 + (longGames.length > 0 ? 1 : 0),
    strategie: 1,
  }
  const attempted = stats.puzzles.attempted
  const successRate = attempted > 0 ? stats.puzzles.solved / attempted : 0.5
  const targetDifficulty = successRate < 0.5 ? 'facile' : successRate < 0.8 ? 'moyen' : 'difficile'
  const solvedIds = new Set(stats.puzzles.solvedIds)

  const scored = puzzles
    .filter((puzzle) => puzzle.solution.length > 0)
    .map((puzzle) => {
      const focus = focusOf(puzzle)
      let score = weights[focus]
      if (puzzle.difficulty === targetDifficulty) score += 2
      if (!solvedIds.has(puzzle.id)) score += 1
      if (focus === 'tactique' && mistakes > 0) score += 2
      if (focus === 'finale' && shortGames.length > 0) score += 1
      // Départage stable, sans aléa ni dépendances temporelles.
      score += stableUnit(puzzle.id) / 1000
      const reason: TrainingReason = focus === 'tactique' && mistakes > 0
        ? 'games'
        : !solvedIds.has(puzzle.id) ? 'progression' : 'exploration'
      return { puzzle, focus, reason, score }
    })
    .sort((a, b) => b.score - a.score || a.puzzle.id.localeCompare(b.puzzle.id))

  // Diversifie d'abord les familles, puis complète avec les meilleurs scores.
  const selected: typeof scored = []
  const remaining = [...scored]
  const focusOrder = (Object.keys(weights) as TrainingFocus[]).sort((a, b) => weights[b] - weights[a])
  for (const focus of focusOrder) {
    if (selected.length >= count) break
    const index = remaining.findIndex((entry) => entry.focus === focus)
    if (index >= 0) selected.push(...remaining.splice(index, 1))
  }
  while (selected.length < count && remaining.length > 0) selected.push(remaining.shift()!)

  return selected.slice(0, count).map(({ puzzle, focus, reason }) => ({ puzzle, focus, reason }))
}

export type TrainingMoveStatus = 'illegal' | 'wrong' | 'playing' | 'solved' | 'error'

export interface TrainingMoveResult {
  game: Chess
  step: number
  status: TrainingMoveStatus
  solved: boolean
  lastMoveUci?: string
}

/**
 * Applique un coup de session sans muter l'échiquier fourni. Les variantes
 * alternatives conservent leur propre réponse adverse au lieu de mélanger les
 * lignes de solution.
 */
export function applyTrainingMove(puzzle: Puzzle, current: Chess, step: number, uci: string): TrainingMoveResult {
  // chess.js n’expose pas clone() dans cette version : le PGN conserve à la
  // fois la FEN de départ (si présente) et tout l’historique des coups.
  const clone = () => {
    const copy = new Chess()
    try {
      copy.loadPgn(current.pgn(), { strict: false })
      return copy
    } catch {
      return new Chess(current.fen())
    }
  }
  const lines = [puzzle.solution, ...(puzzle.alternatives ?? [])]
  const line = lines.find((candidate) => candidate[step] === uci)

  if (!line) {
    const probe = clone()
    const legal = tryMove(probe, uci)
    return { game: clone(), step, status: legal ? 'wrong' : 'illegal', solved: false }
  }

  const next = clone()
  const userMove = tryMove(next, uci)
  if (!userMove) return { game: clone(), step, status: 'illegal', solved: false }

  // Une solution peut se terminer sur le coup du joueur ou après la réponse.
  if (step + 1 >= line.length || step + 2 === line.length) {
    return { game: next, step: step + 1, status: 'solved', solved: true, lastMoveUci: userMove.lan }
  }

  const reply = line[step + 1]
  if (!reply) return { game: next, step: step + 1, status: 'error', solved: false }
  const replyMove = tryMove(next, reply)
  if (!replyMove) return { game: clone(), step, status: 'error', solved: false }
  return { game: next, step: step + 2, status: 'playing', solved: false, lastMoveUci: replyMove.lan }
}
