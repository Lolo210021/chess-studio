import type { MoveClassification } from '../types'

/**
 * Seuil de chute de probabilité de victoire (en points de %) au-delà duquel
 * un coup est considéré comme un moment clé, même sans classification forte.
 * Ex : un coup « bon » qui fait passer de +80 % à +55 % de chances de victoire.
 */
export const KEY_MOMENT_DROP_THRESHOLD = 20

/**
 * Détermine si un coup est un « moment clé » de la partie — un moment qui
 * mérite d'être mis en avant dans une revue ou une alerte.
 *
 * Retourne true pour :
 * - **brillant** : sacrifice intelligent difficile à trouver
 * - **erreur** : mauvais coup donnant un avantage net à l'adversaire
 * - **gaffe** : coup qui rend la position perdante
 * - **coupManque** : occasion manquée (mat raté, etc.)
 * - tout coup dont la **chute de probabilité de victoire ≥ 20 points**,
 *   quelle que soit sa classification
 *
 * @param classification - Classification du coup (depuis MoveClassification)
 * @param winDrop - Chute de probabilité de victoire en points de %, calculée
 *   **du point de vue du joueur qui vient de jouer** (ex : 75 % → 50 % = 25)
 * @returns true si le coup est un moment clé
 */
export function isKeyMoment(classification: MoveClassification, winDrop: number): boolean {
  if (
    classification === 'brillant'
    || classification === 'erreur'
    || classification === 'gaffe'
    || classification === 'coupManque'
  ) {
    return true
  }
  return winDrop >= KEY_MOMENT_DROP_THRESHOLD
}
