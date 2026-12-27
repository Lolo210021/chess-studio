import { Chess } from 'chess.js'
import type { EngineAnalysis, MoveEvaluation, Puzzle, Language } from '../types'
import { translate } from './i18n/core'

/** Raisons de nulle de gameStatus → clés de traduction existantes. */
const DRAW_REASON_KEYS: Record<string, string> = {
  nulle: 'play.reason.nulle',
  pat: 'play.reason.pat',
  répétition: 'play.reason.repetition',
  'matériel insuffisant': 'play.reason.materiel',
  'règle des 50 coups': 'play.reason.cinquantieme',
}

/** Format UCI strict : quatre cases/caractères, promotion facultative. */
const UCI_PATTERN = /^[a-h][1-8][a-h][1-8][qrbn]?$/

/** Convertit un coup UCI (« e2e4 », « e7e8q ») en objet pour chess.js. */
export function uciToMove(u: string): { from: string; to: string; promotion?: string } {
  if (!UCI_PATTERN.test(u)) throw new Error(`Coup UCI invalide : ${u}`)
  return {
    from: u.slice(0, 2),
    to: u.slice(2, 4),
    promotion: u.length > 4 ? u[4] : undefined,
  }
}

export function tryMove(game: Chess, uci: string): ReturnType<Chess['move']> | null {
  try {
    const requested = uciToMove(uci)
    // chess.js ignore parfois une promotion sur un coup qui n'en est pas une.
    // On vérifie donc le coup complet contre les coups légaux avant d'applier
    // quoi que ce soit : une entrée malformée ne doit jamais muter la partie.
    const legal = game.moves({ verbose: true }).some((move) =>
      move.from === requested.from
      && move.to === requested.to
      && (move.promotion ?? undefined) === requested.promotion,
    )
    return legal ? game.move(requested) : null
  } catch {
    return null
  }
}

const PGN_TAG_PAIR = /^\[([A-Za-z0-9_]+)\s+"((?:\\.|[^"\\])*)"\]$/
const PGN_RESULTS = new Set(['1-0', '0-1', '1/2-1/2', '*'])

/** Valide la syntaxe des en-têtes PGN sans rejeter les parties sans en-têtes. */
export function validatePgnHeaders(pgn: string): string | null {
  const headers = new Map<string, string>()
  let inMovetext = false
  for (const line of pgn.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    if (!inMovetext && trimmed.startsWith('[')) {
      const match = trimmed.match(PGN_TAG_PAIR)
      if (!match) return `En-tête PGN invalide : ${trimmed}`
      headers.set(match[1], match[2])
      continue
    }
    if (trimmed.startsWith(';')) continue
    inMovetext = true
  }

  const result = headers.get('Result')
  if (result && !PGN_RESULTS.has(result)) return `Résultat PGN inconnu : ${result}`
  const setup = headers.get('SetUp')
  const fen = headers.get('FEN')
  if (setup && setup !== '0' && setup !== '1') return `SetUp PGN invalide : ${setup}`
  if (setup === '1' && !fen) return 'Un PGN avec SetUp 1 doit contenir un en-tête FEN.'
  if (fen) {
    try {
      new Chess(fen)
    } catch {
      return 'L’en-tête FEN du PGN est invalide.'
    }
  }
  return null
}

/** Parse un PGN avec tolérance d’erreur. Renvoie null si illisible. */
export function parsePgn(pgn: string): { history: string[]; headers: Record<string, string> } | null {
  if (!pgn || !pgn.trim()) return null
  if (validatePgnHeaders(pgn)) return null
  try {
    const game = new Chess()
    game.loadPgn(pgn, { strict: false })
    const history = game.history()
    if (history.length === 0) {
      // Peut-être juste un FEN/position sans coup : on accepte si PGN a des headers
      const headers = game.header() as unknown as Record<string, string>
      if (headers && Object.keys(headers).length > 0) return { history: [], headers }
      return null
    }
    return { history, headers: game.header() as unknown as Record<string, string> }
  } catch (e) {
    console.warn('[pgn] Échec du parsing :', e)
    return null
  }
}

/** Valide un FEN, renvoie un message d’erreur lisible ou null. */
export function validateFen(fen: string): string | null {
  return validatePosition(fen)
}

/**
 * Audit de légalité d’une position (pas seulement du texte FEN).
 *
 * chess.js valide la syntaxe, mais accepte des positions impossibles
 * (deux rois, pions sur la première rangée, camp qui ne doit pas jouer en
 * échec). Cette fonction est utilisée par l’éditeur, l’import de puzzles et
 * les tests : une position refusée ici ne doit jamais entrer dans l’app.
 */
export function validatePosition(fen: string): string | null {
  const trimmed = fen.trim()
  const parts = trimmed.split(/\s+/)
  if (parts.length < 4) return 'Le FEN doit contenir au moins 4 champs (position, trait, roque, prise en passant).'
  const turn = parts[1] === 'b' ? 'b' : 'w'
  const ep = parts[3]
  // Prise en passant : chess.js rejette une case sur la mauvaise rangée mais
  // laisse passer (voire efface) des cibles sans pion capturable. On contrôle
  // donc la cohérence complète ici, sur le FEN brut (parts[3]).
  if (ep !== '-') {
    if (!ep || !/^[a-h][36]$/.test(ep)) {
      return 'FEN invalide : la case de prise en passant doit être une case de la 3e ou 6e rangée (ou « - »).'
    }
    const epRank = Number(ep[1])
    if (epRank !== (turn === 'b' ? 3 : 6)) {
      return `Prise en passant incohérente : la case ${ep} ne correspond pas au trait ${turn === 'w' ? 'blanc' : 'noir'}.`
    }
  }
  let game: Chess
  try {
    game = new Chess(trimmed)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (/too many white kings/i.test(msg)) return 'La position doit contenir exactement un roi blanc.'
    if (/too many black kings/i.test(msg)) return 'La position doit contenir exactement un roi noir.'
    if (/pawns are on the edge rows/i.test(msg)) return 'Un pion ne peut pas se trouver sur la première ou la dernière rangée.'
    if (/missing white king/i.test(msg)) return 'La position doit contenir exactement un roi blanc.'
    if (/missing black king/i.test(msg)) return 'La position doit contenir exactement un roi noir.'
    if (/en-passant/i.test(msg)) return `Prise en passant incohérente : la case ${ep} est illégale pour ce trait.`
    return `FEN invalide : ${msg}`
  }

  const board = game.board()
  let whiteKings = 0
  let blackKings = 0
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = board[rank][file]
      if (!piece) continue
      if (piece.type === 'k') piece.color === 'w' ? whiteKings++ : blackKings++
      if (piece.type === 'p' && (rank === 0 || rank === 7)) {
        return 'Un pion ne peut pas se trouver sur la première ou la dernière rangée.'
      }
    }
  }
  if (whiteKings !== 1) return 'La position doit contenir exactement un roi blanc.'
  if (blackKings !== 1) return 'La position doit contenir exactement un roi noir.'

  const castling = parts[2]
  if (castling !== '-') {
    if (!/^[KQkq]+$/.test(castling) || new Set(castling).size !== castling.length) {
      return 'FEN invalide : les droits de roque doivent être uniques et limités à K, Q, k ou q.'
    }
    const pieceAt = (square: string) => board[8 - Number(square[1])]?.[square.charCodeAt(0) - 97]
    const requirements = [
      { right: 'K', color: 'w', king: 'e1', rook: 'h1' },
      { right: 'Q', color: 'w', king: 'e1', rook: 'a1' },
      { right: 'k', color: 'b', king: 'e8', rook: 'h8' },
      { right: 'q', color: 'b', king: 'e8', rook: 'a8' },
    ] as const
    for (const requirement of requirements) {
      if (!castling.includes(requirement.right)) continue
      const king = pieceAt(requirement.king)
      const rook = pieceAt(requirement.rook)
      if (king?.color !== requirement.color || king?.type !== 'k' || rook?.color !== requirement.color || rook?.type !== 'r') {
        return `Roque incohérent : le droit ${requirement.right} exige le roi et la tour sur ${requirement.king}/${requirement.rook}.`
      }
    }
  }

  if (ep !== '-') {
    const file = ep.charCodeAt(0) - 97
    const epRank = Number(ep[1])
    // Le pion venu d'un double pas se trouve juste derrière la case cible.
    const capturedRank = epRank === 6 ? 5 : 4
    const captured = board[8 - capturedRank]?.[file]
    const enemy = turn === 'w' ? 'b' : 'w'
    if (!captured || captured.type !== 'p' || captured.color !== enemy) {
      return `Prise en passant incohérente : aucun pion adverse sur ${ep[0]}${capturedRank} n'a pu avancer de deux cases.`
    }
    const canCapture = [file - 1, file + 1].some((f) => {
      const piece = f >= 0 && f < 8 ? board[8 - capturedRank]?.[f] : undefined
      return piece?.type === 'p' && piece.color === turn
    })
    if (!canCapture) {
      return `Prise en passant incohérente : aucun pion ${turn === 'w' ? 'blanc' : 'noir'} ne peut capturer sur ${ep}.`
    }
  }

  const other = turn === 'w' ? 'b' : 'w'
  // Le camp qui ne doit pas jouer ne peut pas être en échec : aucun coup
  // adverse ne vient de le mettre en échec, donc la position est impossible.
  try {
    const flipped = [...parts]
    flipped[1] = other
    // Sans le double pas qui a créé la cible, la case e.p. n'a plus de sens :
    // on la neutralise avant de tester l'échec du camp qui ne joue pas.
    flipped[3] = '-'
    const check = new Chess(flipped.join(' '))
    if (check.inCheck()) {
      return 'Position illégale : le camp qui ne doit pas jouer est en échec (le roi serait capturable).'
    }
  } catch {
    return 'Position illégale : le changement de trait produit un FEN invalide.'
  }

  return null
}


/** Rejoue une liste de coups SAN depuis une position de départ. */
export function replaySan(startFen: string | null, sans: string[]): { ok: boolean; game: Chess } {
  const game = startFen ? new Chess(startFen) : new Chess()
  for (const san of sans) {
    try {
      game.move(san)
    } catch {
      return { ok: false, game }
    }
  }
  return { ok: true, game }
}

/**
 * Classification des coups, à la manière des sites de référence.
 * Seuils en centipawns de perte (du point de vue du joueur) :
 *  - < 50  : bon coup
 *  - 50–99 : imprécision
 *  - 100–249 : erreur
 *  - >= 250 : gaffe
 * Les catégories « meilleur », « excellent », « théorie » et « coup manqué »
 * sont décidées par la revue de partie, qui compare le coup joué au meilleur
 * coup du moteur.
 */
export const CLASSIFICATION_THRESHOLDS = { bon: 50, imprecision: 50, erreur: 100, gaffe: 250 } as const

export function classifyMove(lossCp: number | null): MoveEvaluation['classification'] {
  if (lossCp == null || !Number.isFinite(lossCp)) return 'inconnu'
  if (lossCp >= CLASSIFICATION_THRESHOLDS.gaffe) return 'gaffe'
  if (lossCp >= CLASSIFICATION_THRESHOLDS.erreur) return 'erreur'
  if (lossCp >= CLASSIFICATION_THRESHOLDS.imprecision) return 'imprecision'
  return 'bon'
}

export const CLASSIFICATION_LABELS: Record<MoveEvaluation['classification'], string> = {
  brillant: 'Coup brillant !!',
  excellent: 'Excellent !',
  meilleur: 'Meilleur coup ★',
  bon: 'Bon coup',
  theorie: 'Coup théorique',
  imprecision: 'Imprécision ?!',
  erreur: 'Erreur ?',
  gaffe: 'Gaffe ??',
  coupManque: 'Coup manqué ✗',
  force: 'Coup forcé',
  inconnu: '—',
}

/** Description lisible d’une évaluation (score en cp, positif = blancs). */
export function describeEval(a: EngineAnalysis): string {
  if (a.mateIn != null) {
    return a.mateIn > 0 ? `Mat forcé pour les blancs en ${a.mateIn}` : `Mat forcé pour les noirs en ${-a.mateIn}`
  }
  const cp = a.scoreCp ?? 0
  const abs = Math.abs(cp)
  if (abs < 50) return 'Position équilibrée'
  if (cp > 0) {
    if (abs < 150) return 'Légère avance blanche'
    if (abs < 400) return 'Avantage blanc'
    return 'Avantage blanc décisif'
  }
  if (abs < 150) return 'Légère avance noire'
  if (abs < 400) return 'Avantage noir'
  return 'Avantage noir décisif'
}

/** Valeur des pièces (sans le roi) pour les motifs tactiques. */
const MOTIF_PIECES = 'nbrq'

type BoardCell = { color: 'w' | 'b'; type: string } | null

const FILES = 'abcdefgh'

/** Cases attaquées par une pièce, sur un plateau donné (index 0 = rangée 8). */
function attackedSquares(board: BoardCell[][], from: string, piece: { color: 'w' | 'b'; type: string }): string[] {
  const row = 8 - Number(from[1])
  const col = FILES.indexOf(from[0])
  const out: string[] = []
  const isEmpty = (r: number, c: number) => !board[r][c]
  const push = (r: number, c: number) => {
    if (r < 0 || r > 7 || c < 0 || c > 7) return false
    out.push(FILES[c] + (8 - r))
    return true
  }
  const ray = (dr: number, dc: number) => {
    let r = row + dr
    let c = col + dc
    while (push(r, c)) {
      if (!isEmpty(r, c)) break
      r += dr
      c += dc
    }
  }
  switch (piece.type) {
    case 'p': {
      const dr = piece.color === 'w' ? -1 : 1
      push(row + dr, col - 1)
      push(row + dr, col + 1)
      break
    }
    case 'n':
      for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
        push(row + dr, col + dc)
      }
      break
    case 'b':
      ray(-1, -1); ray(-1, 1); ray(1, -1); ray(1, 1)
      break
    case 'r':
      ray(-1, 0); ray(1, 0); ray(0, -1); ray(0, 1)
      break
    case 'q':
      ray(-1, -1); ray(-1, 1); ray(1, -1); ray(1, 1); ray(-1, 0); ray(1, 0); ray(0, -1); ray(0, 1)
      break
    case 'k':
      for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
        push(row + dr, col + dc)
      }
      break
  }
  return out
}

export interface ForkMotif {
  /** true si le coup crée une fourchette (≥ 2 pièces, ou échec + 1 pièce). */
  ok: boolean
  /** Cases des pièces adverses (hors pions/roi) attaquées après le coup. */
  attacked: string[]
  /** true si le coup donne échec. */
  check: boolean
}

/**
 * Vérifie qu'un coup de la solution crée réellement une fourchette :
 * la pièce jouée doit attaquer au moins deux pièces adverses (cavalier ou
 * plus), ou donner échec en attaquant au moins une pièce. Sert à contrôler
 * les puzzles « fourchette » : une simple avance ou un échec sec ne suffit pas.
 */
export function forkMotif(fen: string, uci: string): ForkMotif {
  const miss: ForkMotif = { ok: false, attacked: [], check: false }
  let game: Chess
  try {
    game = new Chess(fen)
  } catch {
    return miss
  }
  const move = tryMove(game, uci)
  if (!move) return miss
  const board = game.board() as unknown as BoardCell[][]
  const enemy = move.color === 'w' ? 'b' : 'w'
  // chess.js conserve piece: 'p' après une promotion ; il faut analyser la
  // pièce réellement présente sur la case d’arrivée (q, r, b ou n).
  const movedPiece = move.promotion ?? move.piece
  const attacked = attackedSquares(board, move.to, { color: move.color, type: movedPiece })
    .filter((sq) => {
      const cell = board[8 - Number(sq[1])][FILES.indexOf(sq[0])]
      return Boolean(cell && cell.color === enemy && MOTIF_PIECES.includes(cell.type))
    })
  const check = game.inCheck()
  return { ok: attacked.length >= 2 || (check && attacked.length >= 1), attacked, check }
}

/** Liste des thèmes de puzzles disponibles. */
export function puzzleThemes(puzzles: Puzzle[]): string[] {
  return Array.from(new Set(puzzles.map((p) => p.theme))).sort()
}

const CAPTURE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

export interface MaterialSummary {
  /** Pièces noires capturées par les blancs. */
  byWhite: string[]
  /** Pièces blanches capturées par les noirs. */
  byBlack: string[]
  /** Avantage matériel blanc en points (négatif = noirs). */
  diff: number
}

/** Calcule le matériel capturé à partir de l’historique verbose de chess.js. */
export function materialBalance(history: { color: 'w' | 'b'; captured?: string }[]): MaterialSummary {
  const byWhite: string[] = []
  const byBlack: string[] = []
  let diff = 0
  for (const move of history) {
    if (!move.captured) continue
    const value = CAPTURE_VALUES[move.captured] ?? 0
    if (move.color === 'w') {
      byWhite.push(move.captured)
      diff += value
    } else {
      byBlack.push(move.captured)
      diff -= value
    }
  }
  const order = 'qrbnp'
  const sort = (a: string, b: string) => order.indexOf(a) - order.indexOf(b)
  return { byWhite: byWhite.sort(sort), byBlack: byBlack.sort(sort), diff }
}

/** Avantage matériel d’une position (blancs - noirs), promotions comprises. */
export function materialScore(fen: string): number {
  try {
    const game = new Chess(fen)
    let score = 0
    for (const row of game.board()) {
      for (const piece of row) {
        if (!piece) continue
        const value = CAPTURE_VALUES[piece.type] ?? 0
        score += piece.color === 'w' ? value : -value
      }
    }
    return score
  } catch {
    return 0
  }
}

/** Résultat lisible d’une fin de partie chess.js. Langue optionnelle (défaut : français). */
export function gameStatus(game: Chess, lang: Language = 'fr'): { over: boolean; text: string; result: 'white' | 'black' | 'draw' | null; reason: string } {
  if (game.isCheckmate()) {
    const winner = game.turn() === 'w' ? 'black' : 'white'
    return { over: true, text: translate(lang, winner === 'white' ? 'status.checkmateWhite' : 'status.checkmateBlack'), result: winner, reason: 'mat' }
  }
  if (game.isDraw()) {
    let reason = 'nulle'
    if (game.isStalemate()) reason = 'pat'
    else if (game.isThreefoldRepetition()) reason = 'répétition'
    else if (game.isInsufficientMaterial()) reason = 'matériel insuffisant'
    else reason = 'règle des 50 coups'
    const reasonLabel = DRAW_REASON_KEYS[reason] ? translate(lang, DRAW_REASON_KEYS[reason]) : reason
    return { over: true, text: translate(lang, 'status.draw', { reason: reasonLabel }), result: 'draw', reason }
  }
  if (game.isCheck()) return { over: false, text: translate(lang, 'status.check'), result: null, reason: '' }
  return { over: false, text: '', result: null, reason: '' }
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

/** Parse la partie plateau d’un FEN sans validation chess.js (utile en mode éditeur). */
export function fenToBoard(fen: string): ({ color: 'w' | 'b'; type: string } | null)[][] {
  const rows = fen.split(' ')[0].split('/')
  const board: ({ color: 'w' | 'b'; type: string } | null)[][] = []
  for (let r = 0; r < 8; r++) {
    const row: ({ color: 'w' | 'b'; type: string } | null)[] = []
    const line = rows[r] ?? '8'
    for (const ch of line) {
      if (/\d/.test(ch)) {
        for (let i = 0; i < parseInt(ch, 10); i++) row.push(null)
      } else {
        row.push({ color: ch === ch.toUpperCase() ? 'w' : 'b', type: ch.toLowerCase() })
      }
    }
    while (row.length < 8) row.push(null)
    board.push(row)
  }
  return board
}
