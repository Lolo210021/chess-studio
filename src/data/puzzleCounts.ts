/**
 * Compteurs statiques des puzzles intégrés.
 *
 * L'accueil n'a besoin que de ces quatre nombres : importer les données de
 * puzzles pour afficher un compteur alourdissait le bundle initial.
 * Les valeurs sont vérifiées par `puzzleCounts.test.ts` contre les tableaux
 * réels ; les mettre à jour avec les générateurs.
 */
export const PUZZLE_COUNTS = {
  builtin: 30,
  generated: 199,
  extra: 3200,
  lichess: 80,
} as const
