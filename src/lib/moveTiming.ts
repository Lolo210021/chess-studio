/**
 * Chronométrage par coup (fonction expérimentale).
 *
 * Mesures honnêtes : le temps affiché est le temps réel écoulé entre
 * l'application du coup précédent et celle du coup courant — rien d'estimé.
 */

/** Formate un temps en millisecondes à la française : « 8,3 s ». */
export function formatMoveSeconds(ms: number): string {
  const s = Math.max(0, ms) / 1000
  return `${s.toFixed(1).replace('.', ',')} s`
}

/** Étiquette de rythme : coup rapide, normal ou long coup de réflexion. */
export function movePacing(ms: number): 'rapide' | 'normal' | 'réflexion' {
  if (ms < 5_000) return 'rapide'
  if (ms < 20_000) return 'normal'
  return 'réflexion'
}
