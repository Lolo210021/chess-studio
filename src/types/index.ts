/** Types partagés de l'application. */

import type { Personality } from '../engine/studio/types'

export type Color = 'white' | 'black'

export type Difficulty = 'facile' | 'moyen' | 'difficile' | 'expert'

/** Cadence de jeu. base = secondes, increment = secondes par coup, null = sans horloge. */
export interface TimeControl {
  /** Identifiant lisible : 'none' | 'blitz5' | 'rapid10' | 'custom' */
  id: 'none' | 'blitz5' | 'rapid10' | 'custom'
  label: string
  /** Secondes initiales, null = sans horloge */
  baseSeconds: number | null
  /** Incrément en secondes */
  incrementSeconds: number
}

export interface BotProfile {
  id: string
  name: string
  description: string
  level: number
  /** Estimation indicative (non scientifique) */
  strengthHint: string
  /** Profondeur du moteur simple utilisée (les bots 4/5 basculent sur Stockfish si dispo). */
  depth: number
  /** Temps max de réflexion (ms) */
  thinkTimeMs: number
  /** Pour le bot débutant : part d'aléatoire (0 = toujours le meilleur coup) */
  randomness: number
  /** Estimation d'Elo indicative pour le système de classement local. */
  elo: number
  /** true si le bot préfère Stockfish quand disponible */
  preferStockfish?: boolean
  /** Personnalité de jeu (influence réellement l'évaluation et la recherche). */
  personality?: Personality
  /** Moteur utilisé : 'studio' | 'stockfish' */
  engine?: 'studio' | 'stockfish'
  /** Emoji d'avatar */
  avatar?: string
  /**
   * Catégorie de difficulté explicite. Absente = déduite du niveau
   * (difficultyForLevel). La catégorie « humain » regroupe les bots au jeu
   * imparfait (CX) : erreurs, temps de réaction, réflexion variable.
   */
  category?: BotCategory
  /** Traits humains : erreurs, mat raté, temps de réaction. Requis si category = 'humain'. */
  human?: BotHumanTraits
  /**
   * Style de jeu distinct (comportement mesurable dans chooseBotMove) :
   *  - 'opening'   : suit le livre d'ouvertures avec une adhérence renforcée
   *  - 'endgame'   : quand il est devant au matériel, cherche les échanges
   *                  pour simplifier vers une finale gagnante
   *  - 'counter'   : privilégie les coups qui contrent une menace adverse
   *                  (captures de pièces attaquées, parades)
   * Absent = comportement standard.
   */
  style?: 'opening' | 'endgame' | 'counter'
  /** Adhérence au livre d'ouvertures (0-1). Défaut : 0.7 (0.9 si Stockfish). */
  bookAdherence?: number
}

/** Catégories de difficulté de l'écurie (les groupes du sélecteur Jouer). */
export type BotCategory = 'facile' | 'moyen' | 'difficile' | 'expert' | 'humain'

/** Comportement « humain » d'un bot CX : imparfait, lent, faillible. */
export interface BotHumanTraits {
  /** Probabilité d'un coup médiocre joué au hasard (la vraie erreur humaine). */
  mistakeChance: number
  /** Probabilité de jouer le 2e/3e meilleur coup au lieu du meilleur. */
  softErrorChance: number
  /** Probabilité de *voir* un mat en 1 (les humains en ratent). */
  mateAwareness: number
  /** Réflexion + réaction simulées, en ms, tirées dans cet intervalle. */
  reactionMs: [number, number]
  /**
   * Tempérament du joueur : modifie le choix final sans jamais tricher
   * (tous les coups restent légaux et plausibles).
   *  - equilibre   : CX de référence, aucun biais.
   *  - sacrificeur : aime offrir du matériel pour l'initiative.
   *  - rempart     : défensif — ne laisse presque rien en prise.
   *  - attaquant   : cherche les échecs et la campagne du roi adverse.
   */
  style?: 'equilibre' | 'sacrificeur' | 'rempart' | 'attaquant'
}

export interface GameRecord {
  id: string
  /** Timestamp de début */
  startedAt: number
  finishedAt: number | null
  playerColor: Color
  botId: string
  botName: string
  timeControl: TimeControl
  /** PGN complet de la partie */
  pgn: string
  /** FEN final */
  finalFen: string
  result: 'white' | 'black' | 'draw' | 'unfinished'
  /** Cause de fin : mat, pat, abandon, temps, nulle acceptée... */
  endReason: string
  /** Mode de jeu : bot ou deux joueurs. */
  mode?: 'bot' | 'duo'
  /** Coups SAN */
  moves: string[]
  /** FEN de départ si la partie ne commence pas à la position initiale. */
  startFen?: string
  /** Bilan de l’analyse (rempli par la page Analyse). */
  evalSummary?: EvalSummary
  /** Nombre de coups joués par le joueur */
  playerMoves: number
}

export interface Puzzle {
  id: string
  title: string
  fen: string
  /** Côté qui doit jouer : 'w' | 'b' */
  turn: 'w' | 'b'
  /** Solution : coups UCI alternant joueur / réponse adverse. */
  solution: string[]
  /** Premiers coups alternatifs acceptés (chaque tableau est une variante complète). */
  alternatives?: string[][]
  theme: string
  difficulty: Difficulty
  description: string
  /** Source : 'builtin' | 'custom' */
  source?: 'builtin' | 'custom'
}

export interface EngineAnalysis {
  fen: string
  /** Score en centipawns du point de vue des blancs, ou mat en N coups. */
  scoreCp: number | null
  /** Mat en N coups depuis la position ; > 0 = les blancs matent, < 0 = les noirs. */
  mateIn: number | null
  depth: number
  bestMoveUci: string | null
  pvSan: string[]
  engineName: string
}

export type MoveClassification =
  | 'brillant'
  | 'excellent'
  | 'meilleur'
  | 'bon'
  | 'theorie'
  | 'imprecision'
  | 'erreur'
  | 'gaffe'
  | 'coupManque'
  | 'force'
  | 'inconnu'

export interface MoveEvaluation {
  /** Index du coup (0-based) dans la partie */
  ply: number
  san: string
  color: Color
  /** Évaluation avant le coup (du point de vue du joueur qui a le trait) */
  evalBeforeCp: number | null
  /** Évaluation après le coup (point de vue du joueur adverse, converti plus tard) */
  evalAfterCp: number | null
  classification: MoveClassification
}

/** Bilan d’analyse agrégé pour une partie. */
export interface EvalSummary {
  brillants: number
  gaffes: number
  erreurs: number
  imprecisions: number
  /** Perte moyenne estimée (cp) sur les coups classés. */
  avgLossCp: number
  analyzedAt: number
}

/** Bilan d’analyse agrégé pour une partie. */
export type ThemeMode = 'sombre' | 'clair' | 'auto'

export interface BoardStyle {
  light: string
  dark: string
}

/** Timbre sonore global (synthèse WebAudio, aucun fichier externe). */
export type SoundTheme = 'bois' | 'cristal' | 'minimal'

export type Language = 'fr' | 'en'

export interface Settings {
  /** Langue de l’interface (français par défaut). */
  language: Language
  theme: ThemeMode
  sounds: boolean
  /** Timbre utilisé par playSound : bois (défaut), cristal ou minimal. */
  soundTheme: SoundTheme
  /** Tic-tac discret de l'horloge dans les dix dernières secondes. */
  clockSound: boolean
  defaultOrientation: Color
  showCoordinates: boolean
  /** Affiche la barre d'évaluation à côté de l'échiquier. */
  showEvalBar: boolean
  /** Demande confirmation avant d'abandonner une partie. */
  confirmResign: boolean
  /** Id de skin d'échiquier (voir src/lib/skins.ts) */
  boardSkin: string
  /** Id de couleur d'accent (voir src/lib/accents.ts) */
  accentColor: string
  /** Vitesse des animations de pièces. */
  animationSpeed: 'douce' | 'normale' | 'rapide' | 'aucune'
  /** En mode deux joueurs, retourner le plateau après chaque coup. */
  autoFlip: boolean
  boardStyle: 'classique' | 'forêt' | 'ardoise'
  defaultBotLevel: number
  analysisDepth: number
  showLegalMoves: boolean
  /** Modèle de synthèse local (résumé de fin de partie et explication du dernier coup). */
  advancedAIEnabled: boolean
  /** Identifiant du modèle local sélectionné (voir LOCAL_LLM_MODELS). */
  advancedAIModel: string
  /** Résumé de fin de partie (bots uniquement) : modèle local si prêt, sinon mini-IA. */
  advancedAIPostGameSummary: boolean
  /** Explication du dernier coup à la demande dans le panneau de jeu (bots uniquement). */
  advancedAIMoveExplanation: boolean
  /** Consignes personnelles ajoutées au prompt du modèle de synthèse. */
  advancedAICustomInstructions: string
  /** Expérimental : masque la coque de navigation pendant une partie. */
  focusMode: boolean
  /** Expérimental : puzzle du jour proposé sur l'accueil. */
  dailyPuzzle: boolean
  /** Expérimental : télémétrie FULGURANCE (compteurs anti-latence) dans la partie. */
  fulguranceTelemetry: boolean
  /** Expérimental : chronométrage du temps passé par coup, affiché dans la partie. */
  moveTiming: boolean
  /** Expérimental : alertes de moments clés en direct pendant la partie. */
  keyMomentsAlerts: boolean
}

export interface PuzzleStats {
  attempted: number
  solved: number
  currentStreak: number
  bestStreak: number
  solvedIds: string[]
  /** Puzzle résolus par difficulté (progression d'entraînement). */
  solvedByDifficulty: Record<string, number>
}

export interface LocalStats {
  gamesPlayed: number
  wins: number
  losses: number
  draws: number
  strongestBotBeaten: number | null
  /** Elo local du joueur (évolue selon les résultats contre les bots). */
  rating: number
  ratingHistory: number[]
  puzzles: PuzzleStats
}
