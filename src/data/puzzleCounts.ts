/**
 * Compteurs statiques des puzzles intégrés.
 *
 * L'accueil n'a besoin que de ces trois nombres : importer les 231 kB de
 * données de puzzles pour afficher un compteur alourdissait le bundle initial.
 * Les valeurs sont vérifiées par `puzzleCounts.test.ts` contre les tableaux
 * réels ; les mettre à jour avec les générateurs.
 */
export const PUZZLE_COUNTS = {
  builtin: 31,
  generated: 206,
  extra: 3200,
} as const
