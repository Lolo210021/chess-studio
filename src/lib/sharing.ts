import { validateFen } from './chessUtils'
import type { GameRecord } from '../types'

/**
 * Partage de positions et d'archives — petites fonctions pures réutilisées
 * par la page Jouer (lien ?fen=) et la Bibliothèque (export PGN groupé).
 */

/** Résultat du décodage d'un FEN partagé par URL. */
export type SharedFen =
  | { ok: true; fen: string }
  | { ok: false; error: string }

/** Décode le paramètre ?fen= d'un lien de position partagé (null = absent). */
export function parseSharedFen(param: string | null): SharedFen | null {
  if (!param) return null
  const fen = param.trim()
  const err = validateFen(fen)
  if (err) return { ok: false, error: err }
  return { ok: true, fen }
}

/** URL de partage d'une position (routeur par hash : `#/jouer?fen=…`). */
export function shareUrlForFen(fen: string, base?: string): string {
  const origin =
    base ??
    (typeof window !== 'undefined' && window.location
      ? `${window.location.origin}${window.location.pathname}`
      : '/')
  return `${origin}#/jouer?fen=${encodeURIComponent(fen)}`
}

/** Concatène les PGN de plusieurs parties en un seul contenu exportable. */
export function exportAllPgn(games: Array<Partial<GameRecord> & { pgn: string }>): {
  content: string
  count: number
} {
  const parts = games
    .map((g) => g.pgn || '')
    .filter((p) => p.trim().length > 0)
  return { content: parts.join('\n\n'), count: parts.length }
}
