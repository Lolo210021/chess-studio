import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'

/**
 * État de la démonstration de plateau du site. Fonctions pures : le composant
 * garde seulement la position courante et délègue les règles à chess.js.
 * Les pièces gardent un identifiant stable pour animer leur déplacement.
 */

export interface SitePiece {
  id: number
  type: PieceSymbol
  color: Color
  sq: Square
  /** Pièce capturée : elle reste une frame pour le fondu, puis disparaît au coup suivant. */
  captured?: boolean
}

export interface GameState {
  fen: string
  pieces: SitePiece[]
  nextId: number
  /** Coups SAN depuis la position de départ du site (initialMoves inclus). */
  sans: string[]
  last: { from: Square; to: Square } | null
  check: Square | null
  over: boolean
  outcome: string | null
}

const FILES = 'abcdefgh'

export function createGame(startMoves: readonly string[] = []): GameState {
  const chess = new Chess()
  for (const san of startMoves) {
    const ok = chess.move(san)
    if (!ok) throw new Error(`Coup de démonstration invalide : ${san}`)
  }
  const history = chess.history({ verbose: true })
  const last = history.length ? { from: history[history.length - 1].from, to: history[history.length - 1].to } : null
  return fromChess(chess, [...startMoves], last)
}

/** Position de départ arbitraire (puzzles). Lève une exception si la FEN est invalide. */
export function createGameFromFen(fen: string): GameState {
  return fromChess(new Chess(fen), [], null)
}

function fromChess(chess: Chess, sans: string[], last: GameState['last']): GameState {
  const pieces: SitePiece[] = []
  let id = 1
  chess.board().forEach((row, r) => {
    row.forEach((cell, c) => {
      if (cell) pieces.push({ id: id++, type: cell.type, color: cell.color, sq: (FILES[c] + (8 - r)) as Square })
    })
  })
  return snapshot(chess, pieces, id, sans, last)
}

function snapshot(chess: Chess, pieces: SitePiece[], nextId: number, sans: string[], last: GameState['last']): GameState {
  const check = chess.inCheck() ? kingSquare(pieces, chess.turn()) : null
  const over = chess.isGameOver()
  let outcome: string | null = null
  if (chess.isCheckmate()) outcome = chess.turn() === 'w' ? 'Échec et mat — les noirs gagnent.' : 'Échec et mat — les blancs gagnent.'
  else if (chess.isStalemate()) outcome = 'Pat — partie nulle.'
  else if (chess.isDraw()) outcome = 'Partie nulle.'
  return { fen: chess.fen(), pieces, nextId, sans, last, check, over, outcome }
}

function kingSquare(pieces: SitePiece[], color: Color): Square | null {
  return pieces.find((p) => !p.captured && p.type === 'k' && p.color === color)?.sq ?? null
}

/** Cases d'arrivée légales pour la pièce située en `from`. */
export function legalTargets(fen: string, from: Square): { to: Square; capture: boolean }[] {
  const chess = new Chess(fen)
  return chess
    .moves({ square: from, verbose: true })
    .map((m: Move) => ({ to: m.to as Square, capture: Boolean(m.captured) }))
}

export function pieceAt(state: GameState, sq: Square): SitePiece | undefined {
  return state.pieces.find((p) => !p.captured && p.sq === sq)
}

/** Joue un coup légal. Retourne null si le coup est illégal. Promotion automatique en dame. */
export function playMove(state: GameState, from: Square, to: Square): { state: GameState; move: Move } | null {
  const chess = new Chess(state.fen)
  const mover = pieceAt(state, from)
  const needsPromotion = mover?.type === 'p' && (to[1] === '1' || to[1] === '8')
  let move: Move
  try {
    // chess.js 1.x lève une exception sur un coup illégal.
    move = chess.move({ from, to, promotion: needsPromotion ? 'q' : undefined })
  } catch {
    return null
  }

  // Les captures précédentes ont déjà été animées : on les retire avant de continuer.
  const pieces = state.pieces.filter((p) => !p.captured).map((p) => ({ ...p }))
  let nextId = state.nextId

  const victimSq = move.isEnPassant()
    ? (move.color === 'w' ? `${to[0]}5` : `${to[0]}4`) as Square
    : to
  for (const p of pieces) {
    if (p.sq === victimSq && p.color !== move.color) p.captured = true
  }

  const moved = pieces.find((p) => p.sq === from && p.color === move.color && !p.captured)
  if (moved) {
    moved.sq = to
    if (move.promotion) moved.type = move.promotion
  }

  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    const rank = move.color === 'w' ? '1' : '8'
    const [rookFrom, rookTo] = move.isKingsideCastle() ? [`h${rank}`, `f${rank}`] : [`a${rank}`, `d${rank}`]
    const rook = pieces.find((p) => p.sq === rookFrom && p.type === 'r' && p.color === move.color && !p.captured)
    if (rook) rook.sq = rookTo as Square
  }

  if (!moved) {
    // Ne devrait pas arriver : on reconstruit proprement plutôt que de diverger.
    pieces.push({ id: nextId++, type: move.piece, color: move.color, sq: to })
  }

  const next = snapshot(chess, pieces, nextId, [...state.sans, move.san], { from, to })
  return { state: next, move }
}

/** Revient d'un coup en rejouant la liste SAN (sans animation). */
export function undoMove(state: GameState, startMoves: readonly string[]): GameState {
  if (state.sans.length <= startMoves.length) return state
  return createGame(state.sans.slice(0, -1))
}

/** Liste des coups par paires pour l'affichage : [numéro, blancs, noirs]. */
export function movePairs(sans: readonly string[]): { n: number; white: string; black?: string }[] {
  const out: { n: number; white: string; black?: string }[] = []
  for (let i = 0; i < sans.length; i += 2) {
    out.push({ n: i / 2 + 1, white: sans[i], black: sans[i + 1] })
  }
  return out
}
