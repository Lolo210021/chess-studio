import type { GameReview } from './gameReview'
import type { MoveClassification } from '../types'

/**
 * Symboles PGN universels pour les classifications Chess Studio.
 * Aucun texte traduit : uniquement des symboles compréhensibles partout.
 */
const CLASSIFICATION_SYMBOLS: Record<MoveClassification, string> = {
  brillant: '!!',
  excellent: '!',
  meilleur: '★',
  bon: '✓',
  imprecision: '?!',
  erreur: '?',
  gaffe: '??',
  coupManque: '✗',
  force: '⇒',
  // theorie et inconnu : pas de symbole (livre / analyse absente)
  theorie: '',
  inconnu: '',
}

/**
 * Génère un PGN linéaire annoté à partir des coups SAN et de la revue d'analyse.
 *
 * - En-têtes minimaux (Event, Site, Date, White, Black, Result)
 * - FEN/SetUp si startFen est fourni (partie depuis une position personnalisée)
 * - Numérotation correcte des coups (1. e4 e5 2. Nf3 ...)
 * - Commentaires symbolic après chaque SAN selon review.moves
 * - Perte en cp incluse si disponible, ex : {?? -320 cp}
 * - Coups invalides ignorés sans planter
 * - Aucune analyse inventée : si review.moves est plus court que moves, les coups
 *   supplémentaires sont émis sans commentaire
 */
export function annotatedPgn(options: {
  startFen?: string | null
  moves: string[]
  review: GameReview
}): string {
  const { startFen, moves, review } = options

  // En-têtes minimaux PGN
  const headers: string[] = [
    '[Event "Chess Studio"]',
    '[Site "Local"]',
    `[Date "${new Date().toISOString().slice(0, 10).replace(/-/g, '.')}"]`,
    '[White "White"]',
    '[Black "Black"]',
    '[Result "*"]',
  ]

  if (startFen) {
    headers.push(`[FEN "${startFen}"]`)
    headers.push('[SetUp "1"]')
  }

  // Indexer les reviews par ply (0-based) pour lookup rapide
  const reviewByPly = new Map<number, (typeof review.moves)[number]>()
  for (const r of review.moves) {
    reviewByPly.set(r.ply - 1, r) // ply est 1-based dans MoveReview
  }

  // Construire le corps du PGN : numérotation + SAN + commentaires
  const bodyParts: string[] = []
  let moveNumber = 1
  let isWhiteTurn = true

  // Déterminer la couleur de départ et le numéro de coup depuis le FEN si fourni
  if (startFen) {
    const parts = startFen.split(' ')
    isWhiteTurn = parts[1] === 'w'
    moveNumber = parseInt(parts[5] ?? '1', 10) || 1 // fullmove number (champ FEN 5)
  }

  for (let i = 0; i < moves.length; i++) {
    const san = moves[i]
    const reviewMove = reviewByPly.get(i)

    // Numérotation PGN :
    // - coup des blancs : « 12. »
    // - premier coup des noirs quand le FEN les a au trait : « 12... »
    // - noirs en alternance normale : pas de préfixe (ils suivent le coup des blancs)
    if (isWhiteTurn) {
      bodyParts.push(`${moveNumber}.`)
    } else if (i === 0) {
      bodyParts.push(`${moveNumber}...`)
    }

    bodyParts.push(san)

    // Ajouter le commentaire symbolic + perte cp si disponible
    if (reviewMove) {
      const symbol = CLASSIFICATION_SYMBOLS[reviewMove.classification] ?? ''
      const lossCp = reviewMove.lossCp
      if (symbol || lossCp != null) {
        const parts: string[] = []
        if (symbol) parts.push(symbol)
        if (lossCp != null) parts.push(`${lossCp > 0 ? '-' : ''}${lossCp} cp`)
        bodyParts.push(`{${parts.join(' ')}}`)
      }
    }

    // Alterner les tours
    if (isWhiteTurn) {
      isWhiteTurn = false
    } else {
      isWhiteTurn = true
      moveNumber++
    }
  }

  bodyParts.push('*') // résultat non terminé

  return [...headers, '', bodyParts.join(' ')].join('\n')
}
