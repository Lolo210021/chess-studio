import { Chess } from 'chess.js'
import type { GameRecord } from '../types'
import { validatePgnHeaders } from './chessUtils'

/**
 * Import PGN — analyse libre de parties venues de l'extérieur.
 *
 * Découpe un fichier PGN (une ou plusieurs parties) en parties individuelles,
 * rejoue chaque partie avec chess.js et expose les données nécessaires à
 * l'enregistrement (Bibliothèque) et à la revue (GameReviewModal).
 * Module pur : aucun effet de bord, facile à tester.
 */

export interface ImportedPgnGame {
  /** PGN d'origine de la partie (en-têtes + coups). */
  pgn: string
  /** Coups SAN dans l'ordre joué. */
  moves: string[]
  /** FEN final après rejeu. */
  finalFen: string
  /** FEN de départ alternative ([SetUp 1] + [FEN]), absente en position standard. */
  startFen?: string
  result: GameRecord['result']
  /** Nom de l'ouverture si reconnu par le livre local, sinon null. */
  error?: string
}

const RESULT_FROM_HEADER: Record<string, GameRecord['result']> = {
  '1-0': 'white',
  '0-1': 'black',
  '1/2-1/2': 'draw',
  '*': 'unfinished',
}

/**
 * Découpe un texte PGN en parties. Une nouvelle partie commence dès qu'une
 * ligne d'en-tête ([...]) apparaît après des coups joués. Les parties sans
 * en-têtes séparées ne sont pas détectables : une seule partie est alors lue.
 */
export function splitPgnGames(text: string): string[] {
  const games: string[] = []
  let current: string[] = []
  let inMovetext = false
  const flush = () => {
    if (current.some((l) => l.trim().length > 0)) games.push(current.join('\n'))
    current = []
    inMovetext = false
  }
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    const isTag = trimmed.startsWith('[')
    if (isTag && inMovetext) flush()
    current.push(line)
    if (trimmed.length > 0 && !isTag) inMovetext = true
  }
  flush()
  return games
}

function headerValue(pgn: string, name: string): string | null {
  const m = pgn.match(new RegExp(`\\[${name}\\s+"([^"]*)"\\]`))
  return m ? m[1] : null
}

/** Convertit un PGN en partie importée, ou renvoie l'erreur de lecture. */
export function parsePgnGame(pgn: string): ImportedPgnGame {
  const game = new Chess()
  const headerError = validatePgnHeaders(pgn)
  if (headerError) {
    return {
      pgn,
      moves: [],
      finalFen: game.fen(),
      result: 'unfinished',
      error: headerError,
    }
  }
  try {
    game.loadPgn(pgn, { strict: false })
  } catch (e) {
    return {
      pgn,
      moves: [],
      finalFen: game.fen(),
      result: 'unfinished',
      error: e instanceof Error ? e.message : 'PGN illisible',
    }
  }
  const moves = game.history()
  const resultHeader = headerValue(pgn, 'Result') ?? '*'
  const setup = headerValue(pgn, 'SetUp')
  const fenHeader = headerValue(pgn, 'FEN')
  return {
    pgn,
    moves,
    finalFen: game.fen(),
    startFen: setup === '1' && fenHeader ? fenHeader : undefined,
    result: RESULT_FROM_HEADER[resultHeader] ?? 'unfinished',
  }
}

/** Import complet : découpe puis lit chaque partie du fichier. */
export function parsePgnGames(text: string): ImportedPgnGame[] {
  const chunks = splitPgnGames(text)
  if (chunks.length === 0) {
    return [{
      pgn: text,
      moves: [],
      finalFen: new Chess().fen(),
      result: 'unfinished',
      error: 'Aucun PGN trouvé dans le fichier.',
    }]
  }
  return chunks.map(parsePgnGame)
}

/** Construit l'enregistrement bibliothèque d'une partie importée. */
export function importedGameRecord(imported: ImportedPgnGame, id: string, now = Date.now()): GameRecord {
  return {
    id,
    startedAt: now,
    finishedAt: now,
    playerColor: 'white',
    botId: 'import',
    botName: 'Partie importée',
    timeControl: { id: 'none', label: 'Import PGN', baseSeconds: null, incrementSeconds: 0 },
    pgn: imported.pgn,
    finalFen: imported.finalFen,
    result: imported.result,
    endReason: 'import',
    mode: 'duo',
    moves: imported.moves,
    playerMoves: Math.ceil(imported.moves.length / 2),
    startFen: imported.startFen,
  }
}
