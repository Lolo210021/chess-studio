import { Chess } from 'chess.js'

/**
 * Livre d'ouvertures de Chess Studio.
 *
 * Volontairement court et lisible : les lignes réellement connues servent à
 * trois choses — nommer l'ouverture, proposer les « coups théoriques » dans le
 * salon d'analyse, et donner aux bots une ouverture crédible. Tout le reste
 * est analysé par le moteur, jamais inventé.
 */

interface OpeningLine {
  name: string
  moves: string[]
}

/** Lignes exposées pour les tests et l’affichage. */
export const OPENING_LINES: OpeningLine[] = [
  { name: 'Partie italienne', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Nc3', 'Nxe4', 'O-O'] },
  { name: 'Italienne · Pianissimo', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'O-O', 'd6', 'c3', 'O-O'] },
  { name: 'Ouverture espagnole', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O'] },
  { name: 'Sicilienne · Najdorf', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3', 'e5', 'Nb3', 'Be6'] },
  { name: 'Sicilienne · Dragon', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6', 'Be3', 'Bg7', 'f3', 'O-O'] },
  { name: 'Défense française', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6', 'e5', 'Nfd7', 'f4', 'c5', 'Nf3', 'Nc6'] },
  { name: 'Défense Caro-Kann', moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6', 'h4', 'h6'] },
  { name: 'Gambit dame', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'h6'] },
  { name: 'Système de Londres', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'e6', 'e3', 'c5', 'c3', 'Nc6', 'Nbd2', 'Bd6'] },
  { name: 'Défense est-indienne', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5'] },
  { name: 'Défense scandinave', moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3', 'c6', 'Bc4', 'Bf5'] },
  { name: 'Partie viennoise', moves: ['e4', 'e5', 'Nc3', 'Nf6', 'f4', 'd5', 'fxe5', 'Nxe4', 'Nf3', 'Be7', 'd4', 'O-O'] },
  { name: 'Ouverture anglaise', moves: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'd5', 'cxd5', 'Nxd5', 'Bg2', 'Nb6'] },
  { name: 'Défense hollandaise', moves: ['d4', 'f5', 'g3', 'Nf6', 'Bg2', 'e6', 'Nf3', 'Be7', 'O-O', 'O-O', 'c4', 'd6'] },
  { name: 'Défense Pirc', moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6', 'Nf3', 'Bg7', 'Be2', 'O-O', 'O-O', 'c6'] },
  { name: 'Partie écossaise', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Bc5', 'Be3', 'Qf6', 'c3', 'Nge7'] },
  { name: 'Quatre cavaliers', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6', 'Bb5', 'Bb4', 'O-O', 'O-O', 'd3', 'd6'] },
  { name: 'Défense nimzo-indienne', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O', 'Bd3', 'd5', 'Nf3', 'c5'] },
  { name: 'Ouverture catalane', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7', 'Nf3', 'O-O', 'O-O', 'Nbd7'] },
  { name: 'Gambit du roi refusé', moves: ['e4', 'e5', 'f4', 'Bc5', 'Nf3', 'd6', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb6'] },
]

export interface BookMove {
  uci: string
  san: string
}

export interface BookPosition {
  /** Nom de l'ouverture connue pour cette position (null hors livre). */
  name: string | null
  /** Coups théoriques disponibles depuis cette position. */
  moves: BookMove[]
}

const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

interface BookEntry {
  /** Nom de l'ouverture la plus profonde connue pour cette position. */
  name: string | null
  /** Profondeur (en demi-coups) de la ligne qui a nommé la position. */
  depth: number
  moves: BookMove[]
}

const book = new Map<string, BookEntry>()

;(() => {
  for (const line of OPENING_LINES) {
    const game = new Chess()
    for (let i = 0; i < line.moves.length; i++) {
      const san = line.moves[i]
      const key = positionKey(game.fen())
      let entry = book.get(key)
      if (!entry) {
        entry = { name: null, depth: 0, moves: [] }
        book.set(key, entry)
      }
      // Pas de nom avant deux coups complets : « 1.e4 e5 » ne suffit pas à
      // nommer une ouverture (italienne, espagnole, écossaise…). La ligne la
      // plus profonde gagne.
      if (i >= 4 && i > entry.depth) {
        entry.name = line.name
        entry.depth = i
      }
      try {
        const mv = game.move(san)
        if (mv && !entry.moves.some((m) => m.uci === mv.lan)) {
          entry.moves.push({ uci: mv.lan, san: mv.san })
        }
      } catch {
        break
      }
    }
    const endKey = positionKey(game.fen())
    const end = book.get(endKey)
    if (end && !end.name) {
      end.name = line.name
      end.depth = line.moves.length
    }
  }
})()

/** Informations de livre pour une position (nom + coups théoriques). */
export function bookAt(fen: string): BookPosition {
  return book.get(positionKey(fen)) ?? { name: null, moves: [] }
}

/** Le coup est-il un coup théorique connu depuis cette position ? */
export function isBookMove(fen: string, uci: string): boolean {
  return bookAt(fen).moves.some((m) => m.uci === uci)
}

/** Nom d'ouverture pour une position, ou null. */
export function openingName(fen: string): string | null {
  return bookAt(fen).name
}

/** Coup théorique aléatoire (ou null hors livre). */
export function bookMove(fen: string, random: () => number = Math.random): BookMove | null {
  const { moves } = bookAt(fen)
  if (moves.length === 0) return null
  return moves[Math.floor(random() * moves.length)]
}
