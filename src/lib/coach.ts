import { Chess, type Move } from 'chess.js'
import { PIECE_VALUES } from '../engine/simpleEngineAnalysis'
import type { Color } from '../types'

/** Libellés français des pièces. */
const NAMES: Record<string, string> = { p: 'pion', n: 'cavalier', b: 'fou', r: 'tour', q: 'dame', k: 'roi' }

/**
 * Détecte les pièces précieuses du camp `color` attaquées par l'adversaire
 * (et non défendues) : menace concrète signalable par le coach.
 */
export function findHangingPieces(fen: string, color: Color): { square: string; name: string; value: number }[] {
  const threats: { square: string; name: string; value: number }[] = []
  try {
    // On demande les captures de l'adversaire en inversant le trait.
    const parts = fen.split(' ')
    parts[1] = color === 'white' ? 'b' : 'w'
    const opp = new Chess(parts.join(' '))
    const targets = new Map<string, number>()
    for (const m of opp.moves({ verbose: true }) as Move[]) {
      if (!m.captured) continue
      targets.set(m.to, Math.max(targets.get(m.to) ?? 0, PIECE_VALUES[m.captured] ?? 0))
    }
    // Une pièce est « en danger » si elle est attaquée et peu défendue.
    const g = new Chess(fen)
    for (const [sq, value] of targets) {
      if (value < 300) continue
      const piece = g.get(sq as never)
      if (!piece || (piece.color === 'w' ? 'white' : 'black') !== color) continue
      threats.push({ square: sq, name: NAMES[piece.type] ?? 'pièce', value })
    }
  } catch {
    /* position illégale : pas de menace signalable */
  }
  return threats.sort((a, b) => b.value - a.value).slice(0, 2)
}

/** Conseil d'ouverture basé sur des principes simples (développement, roque). */
export function openingAdvice(g: Chess, playerColor: Color): string | null {
  if (g.history().length > 16) return null
  const moves = g.history({ verbose: true }) as Move[]
  const mine = moves.filter((m) => (m.color === 'w' ? 'white' : 'black') === playerColor)
  const developed = mine.filter((m) => ['n', 'b'].includes(m.piece) && m.from[1] !== '1' && m.from[1] !== '8').length
  const castled = mine.some((m) => m.san.startsWith('O-O'))
  const centerPawns = mine.filter((m) => m.piece === 'p' && ['d', 'e'].includes(m.from[0])).length
  if (centerPawns === 0 && mine.length >= 2) return 'Ouvrez le centre : avancez un pion de la colonne d ou e pour libérer vos pièces.'
  if (developed < 2) return 'Développez vos cavaliers et vos fous — chaque pièce inerte est un joueur en moins.'
  if (!castled && mine.length >= 6) return 'Pensez au roque : un roi au centre est une cible.'
  return null
}
