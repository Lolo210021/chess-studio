/**
 * Studio Engine — types partagés de l'architecture modulaire.
 *
 * Modules :
 *  - types.ts      : types partagés, poids des personnalités, valeurs matérielles
 *  - evaluation.ts : évaluation positionnelle paramétrée par des poids
 *  - evaluator.ts  : contrat `Evaluator` remplaçable + évaluateur maison
 *  - search.ts     : recherche (négamax alpha-bêta, approfondissement itératif)
 *  - engine.ts     : façade publique (ChessEngine) + benchmark mesuré
 *
 * Les coups légaux proviennent de chess.js : aucune règle n'est dupliquée,
 * le moteur ne peut donc pas produire de coup illégal.
 */

/**
 * Politique de versions de Studio Engine (liée aux backups de Chess Studio) :
 *  - « refaire le moteur »  → version MAJEURE (Studio Engine 2, 3…)
 *  - « améliorer le moteur » → version MINEURE (1.1, 1.2…)
 * Chaque changement de version est accompagné d'un backup compressé
 * backups/chess-studio-vX.Y.Z-studio-engine-N.M.0-*.zip.
 */
export const STUDIO_ENGINE_VERSION = '5.1.0' // 5.1 : correctifs d'audit P0/P1 — itération racine interrompue, quiescence mat/pat, hardExceeded/TT, multipv, évaluateur sur position terminale, CX FEN/personality, UCI timers, clé TT halfmove, withMobility, chooseBotMove illégal, benchmarks async

/** Valeurs matérielles (cp) — partagées par l'évaluation et l'ordonnancement. */
export const PIECE_VALUES: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }

/** Personnalités influençant réellement l'évaluation et la recherche. */
export type Personality =
  | 'agressif'
  | 'positionnel'
  | 'defensif'
  | 'tactique'
  | 'pragmatique'
  | 'creatif'
  | 'equilibre'
  | 'romantique'
  | 'scientifique'
  | 'contre'

/** Poids d'évaluation (centipawns). Chaque personnalité définit les siens. */
export interface EvalWeights {
  /** Bonus multiplicatif sur le matériel capturé (agressif > 1). */
  material: number
  /** Poids de la mobilité. */
  mobility: number
  /** Poids du contrôle du centre. */
  center: number
  /** Poids de la sécurité du roi (bouclier de pions + roque). */
  kingSafety: number
  /** Pénalité sur les pions doublés/isolés (positionnel élevé). */
  pawnStructure: number
  /** Poids de l'activité des pièces (cases avancées). */
  pieceActivity: number
  /** Bonus pour les pièces attaquant le camp adverse. */
  attack: number
  /** Écart-type de bruit ajouté à l'évaluation (créatif > 0). */
  noise: number
}

export const PERSONALITY_WEIGHTS: Record<Personality, EvalWeights> = {
  equilibre: { material: 1, mobility: 2, center: 8, kingSafety: 10, pawnStructure: 1, pieceActivity: 1, attack: 0, noise: 0 },
  agressif: { material: 1.05, mobility: 3, center: 6, kingSafety: 6, pawnStructure: 0.6, pieceActivity: 1.5, attack: 25, noise: 0 },
  positionnel: { material: 1, mobility: 1, center: 12, kingSafety: 14, pawnStructure: 2.2, pieceActivity: 0.6, attack: 0, noise: 0 },
  defensif: { material: 1, mobility: 1.5, center: 6, kingSafety: 20, pawnStructure: 1.6, pieceActivity: 0.7, attack: 0, noise: 0 },
  tactique: { material: 1.02, mobility: 3, center: 8, kingSafety: 6, pawnStructure: 0.6, pieceActivity: 1.6, attack: 14, noise: 0 },
  pragmatique: { material: 1, mobility: 2, center: 8, kingSafety: 12, pawnStructure: 1.2, pieceActivity: 1, attack: 4, noise: 0 },
  creatif: { material: 0.98, mobility: 2.5, center: 9, kingSafety: 8, pawnStructure: 0.9, pieceActivity: 1.4, attack: 10, noise: 18 },
  romantique: { material: 0.96, mobility: 3, center: 7, kingSafety: 6, pawnStructure: 0.7, pieceActivity: 1.7, attack: 22, noise: 8 },
  scientifique: { material: 1.02, mobility: 1.5, center: 11, kingSafety: 16, pawnStructure: 2.4, pieceActivity: 0.7, attack: 0, noise: 0 },
  contre: { material: 1, mobility: 1.8, center: 7, kingSafety: 18, pawnStructure: 1.4, pieceActivity: 1, attack: 8, noise: 0 },
}

export const PERSONALITY_LABELS: Record<Personality, string> = {
  agressif: 'Agressif',
  positionnel: 'Positionnel',
  defensif: 'Défensif',
  tactique: 'Tactique',
  pragmatique: 'Pragmatique',
  creatif: 'Créatif',
  equilibre: 'Équilibré',
  romantique: 'Romantique',
  scientifique: 'Scientifique',
  contre: 'Contre-attaquant',
}

/** Priorités d'ordonnancement des coups (effet réel sur la profondeur atteinte). */
export interface SearchTuning {
  /** Bonus d'ordonnancement pour les échecs. */
  checkBonus: number
  /** Bonus d'ordonnancement pour les avances de pion vers le camp adverse (agressif/tactique). */
  advanceBonus: number
  /** Profondeur de quiescence. */
  quiescenceDepth: number
}

export const PERSONALITY_SEARCH: Record<Personality, SearchTuning> = {
  equilibre: { checkBonus: 60, advanceBonus: 0, quiescenceDepth: 2 },
  agressif: { checkBonus: 120, advanceBonus: 40, quiescenceDepth: 4 },
  positionnel: { checkBonus: 40, advanceBonus: 0, quiescenceDepth: 2 },
  defensif: { checkBonus: 30, advanceBonus: 0, quiescenceDepth: 2 },
  tactique: { checkBonus: 110, advanceBonus: 20, quiescenceDepth: 5 },
  pragmatique: { checkBonus: 60, advanceBonus: 0, quiescenceDepth: 3 },
  creatif: { checkBonus: 80, advanceBonus: 15, quiescenceDepth: 3 },
  romantique: { checkBonus: 130, advanceBonus: 25, quiescenceDepth: 4 },
  scientifique: { checkBonus: 30, advanceBonus: 0, quiescenceDepth: 3 },
  contre: { checkBonus: 70, advanceBonus: 0, quiescenceDepth: 4 },
}

export interface StudioSearchOptions {
  depth?: number
  timeMs?: number
  multipv?: number
  personality?: Personality
}

export interface StudioLine {
  uci: string
  san: string
  score: number
}

export interface StudioResult {
  bestMoveUci: string | null
  /** Score du point de vue du camp au trait (cp). */
  scoreCp: number | null
  mateIn: number | null
  depth: number
  pvUci: string[]
  pvSan: string[]
  nodes: number
  rootMoves?: StudioLine[]
  personality: Personality
}

/** Résultat de benchmark — uniquement des mesures réelles. */
export interface StudioBenchmark {
  fen: string
  label: string
  /** Profondeur réellement atteinte pendant la mesure. */
  depth: number
  /** Profondeur demandée (cible de la position). */
  targetDepth?: number
  nodes: number
  timeMs: number
  nodesPerSec: number
  bestMoveUci: string
  scoreCp: number
}
