import type { BotProfile } from '../types'
import { Chess } from 'chess.js'
import { SimpleEngine } from './workerClient'
import { StockfishEngine } from './stockfishAdapter'
import type { ChessEngine, EngineResult, SearchOptions } from './types'
import type { EngineAnalysis } from '../types'
import { bookMove } from '../lib/openings'
import { humanThinkDelayMs, pickHumanMove } from './humanBots'
import { unifiedFromEngine, unifiedToAnalysisList, type UnifiedEngine } from './unified'

export const simpleEngine = new SimpleEngine()
/** Build léger (WASM ≈ 360 Ko) : prêt en < 1 s, utilisé pour le direct, la revue et les bots forts. */
export const fastStockfishEngine = new StockfishEngine('stockfish-fast/stockfish.js', 'Stockfish 10 (rapide)')

/** 9 niveaux de difficulté, du Débutant au Maximum. */
export const LEVEL_LABELS = ['Débutant', 'Facile', 'Intermédiaire', 'Confirmé', 'Avancé', 'Expert', 'Maître', 'Très fort', 'Maximum']

/** Profils de bots. L'Elo indiqué est une estimation indicative. */
export const BOTS: BotProfile[] = [
  // --- Niveau 1 : Débutant ---
  { id: 'baby', name: 'Bébé Pion', description: 'Découvre les règles en jouant presque au hasard.', level: 1, strengthHint: 'Débutant', depth: 1, thinkTimeMs: 120, randomness: 0.9, elo: 400, personality: 'pragmatique', engine: 'studio' },
  { id: 'pixel', name: 'Pixel', description: 'Regarde les captures, oublie souvent le reste.', level: 1, strengthHint: 'Débutant', depth: 1, thinkTimeMs: 150, randomness: 0.65, elo: 550, personality: 'agressif', engine: 'studio' },
  // --- Niveau 2 : Facile ---
  { id: 'ada', name: 'Ada', description: 'Prudente et simple : elle prend ce qu’on lui laisse.', level: 2, strengthHint: 'Facile', depth: 2, thinkTimeMs: 400, randomness: 0.25, elo: 750, personality: 'pragmatique', engine: 'studio' },
  { id: 'echo', name: 'Écho', description: 'Irrégulier : parfois inspiré, parfois absent.', level: 2, strengthHint: 'Facile', depth: 2, thinkTimeMs: 500, randomness: 0.4, elo: 850, personality: 'tactique', engine: 'studio' },
  // --- Niveau 3 : Intermédiaire ---
  { id: 'boris', name: 'Boris', description: 'Fonceur : il adore les échanges et les attaques directes.', level: 3, strengthHint: 'Intermédiaire', depth: 3, thinkTimeMs: 900, randomness: 0.1, elo: 1100, personality: 'agressif', engine: 'studio' },
  { id: 'camille', name: 'Camille', description: 'Structures de pions propres et progrès lents.', level: 3, strengthHint: 'Intermédiaire', depth: 3, thinkTimeMs: 900, randomness: 0.05, elo: 1150, personality: 'positionnel', engine: 'studio' },
  // --- Niveau 4 : Confirmé ---
  { id: 'victor', name: 'Victor', description: 'Attaquant calculé : les sacrifices se méfient.', level: 4, strengthHint: 'Confirmé', depth: 4, thinkTimeMs: 1200, randomness: 0, elo: 1350, personality: 'agressif', engine: 'studio' },
  { id: 'sofia', name: 'Sofia', description: 'Solide, elle ferme les positions et attend l’erreur.', level: 4, strengthHint: 'Confirmé', depth: 4, thinkTimeMs: 1200, randomness: 0, elo: 1400, personality: 'defensif', engine: 'studio' },
  // --- Niveau 5 : Avancé ---
  { id: 'ravel', name: 'Ravel', description: 'Créatif : des plans originaux, parfois géniaux, parfois risqués.', level: 5, strengthHint: 'Avancé', depth: 4, thinkTimeMs: 1400, randomness: 0, elo: 1600, personality: 'creatif', engine: 'studio' },
  { id: 'toucan', name: 'Toucan', description: 'Chasseur de combinaisons : méfiez-vous des fourchettes.', level: 5, strengthHint: 'Avancé', depth: 5, thinkTimeMs: 1500, randomness: 0, elo: 1650, personality: 'tactique', engine: 'studio' },
  // --- Niveau 6 : Expert (Stockfish si disponible, Studio Engine sinon) ---
  { id: 'diana', name: 'Diana', description: 'Experte polyvalente : aucun cadeaux, aucun gaspillage.', level: 6, strengthHint: 'Expert', depth: 7, thinkTimeMs: 1200, randomness: 0, elo: 1850, personality: 'equilibre', preferStockfish: true, engine: 'stockfish' },
  { id: 'vicky', name: 'Vicky', description: 'Blitzarde : Stockfish en un éclair.', level: 6, strengthHint: 'Expert', depth: 6, thinkTimeMs: 300, randomness: 0, elo: 1900, personality: 'tactique', preferStockfish: true, engine: 'stockfish' },
  // --- Niveau 7 : Maître ---
  { id: 'minerva', name: 'Minerva', description: 'Stockfish sage : elle ne pardonne rien.', level: 7, strengthHint: 'Maître', depth: 14, thinkTimeMs: 1200, randomness: 0, elo: 2350, personality: 'equilibre', preferStockfish: true, engine: 'stockfish' },
  // --- Niveau 8 : Très fort ---
  { id: 'nova', name: 'Nova', description: 'Stockfish offensif à gros budget : la pression ne retombe jamais.', level: 8, strengthHint: 'Très fort', depth: 16, thinkTimeMs: 3000, randomness: 0, elo: 2500, personality: 'agressif', preferStockfish: true, engine: 'stockfish' },
  { id: 'astra', name: 'Astra', description: 'Stockfish défensif : murs infranchissables.', level: 8, strengthHint: 'Très fort', depth: 16, thinkTimeMs: 3000, randomness: 0, elo: 2520, personality: 'defensif', preferStockfish: true, engine: 'stockfish' },
  // --- Niveau 9 : Maximum ---
  { id: 'titan', name: 'Titan', description: 'Le boss final : Stockfish au maximum raisonnable du navigateur.', level: 9, strengthHint: 'Maximum', depth: 20, thinkTimeMs: 3500, randomness: 0, elo: 2600, personality: 'equilibre', preferStockfish: true, engine: 'stockfish' },
  // --- Niveau 1 : Débutant (suite) ---
  { id: 'lila', name: 'Lila', description: 'Débutante curieuse : elle avance ses pions, parfois trop.', level: 1, strengthHint: 'Débutant', depth: 1, thinkTimeMs: 100, randomness: 0.85, elo: 460, personality: 'creatif', engine: 'studio' },
  { id: 'boulon', name: 'Boulon', description: 'Robot de bricolage : quelques idées fausses, beaucoup d’entrain.', level: 1, strengthHint: 'Débutant', depth: 1, thinkTimeMs: 120, randomness: 0.8, elo: 500, personality: 'pragmatique', engine: 'studio' },
  { id: 'plume', name: 'Plume', description: 'Légère et imprévisible : parfaite pour apprendre les bases.', level: 1, strengthHint: 'Débutant', depth: 1, thinkTimeMs: 100, randomness: 0.75, elo: 480, personality: 'equilibre', engine: 'studio' },
  // --- Niveau 2 : Facile (suite) ---
  { id: 'basile', name: 'Basile', description: 'Gros ours : il mange les pièces négligées et rien d’autre.', level: 2, strengthHint: 'Facile', depth: 2, thinkTimeMs: 350, randomness: 0.3, elo: 720, personality: 'agressif', engine: 'studio' },
  { id: 'margot', name: 'Margot', description: 'Patienta et consolide : un mur tranquille.', level: 2, strengthHint: 'Facile', depth: 2, thinkTimeMs: 400, randomness: 0.2, elo: 800, personality: 'defensif', engine: 'studio' },
  { id: 'nezio', name: 'Nezio', description: 'Joueur de rue : dynamique, un peu brouillon.', level: 2, strengthHint: 'Facile', depth: 2, thinkTimeMs: 350, randomness: 0.28, elo: 780, personality: 'tactique', engine: 'studio' },
  { id: 'perle', name: 'Perle', description: 'Simple et honnête : peu d’audace, peu d’erreurs.', level: 2, strengthHint: 'Facile', depth: 2, thinkTimeMs: 400, randomness: 0.22, elo: 790, personality: 'pragmatique', engine: 'studio' },
  // --- Niveau 3 : Intermédiaire (suite) ---
  { id: 'otello', name: 'Otello', description: 'Dramatique : il adore les échanges de dames et les catastrophes.', level: 3, strengthHint: 'Intermédiaire', depth: 3, thinkTimeMs: 850, randomness: 0.08, elo: 1080, personality: 'agressif', engine: 'studio' },
  { id: 'iris', name: 'Iris', description: 'Positionnelle rigoureuse : carrés faibles et colonnes ouvertes.', level: 3, strengthHint: 'Intermédiaire', depth: 3, thinkTimeMs: 950, randomness: 0.03, elo: 1200, personality: 'positionnel', engine: 'studio' },
  { id: 'marcel', name: 'Marcel', description: 'Solide comme une baguette : difficile à casser.', level: 3, strengthHint: 'Intermédiaire', depth: 3, thinkTimeMs: 900, randomness: 0.05, elo: 1120, personality: 'defensif', engine: 'studio' },
  { id: 'zeno', name: 'Zeno', description: 'Pragmatique : il joue le coup le plus simple qui gagne.', level: 3, strengthHint: 'Intermédiaire', depth: 3, thinkTimeMs: 800, randomness: 0.06, elo: 1100, personality: 'pragmatique', engine: 'studio' },
  // --- Niveau 4 : Confirmé (suite) ---
  { id: 'mira', name: 'Mira', description: 'Observatrice : elle voit les menaces avant qu’elles existent.', level: 4, strengthHint: 'Confirmé', depth: 4, thinkTimeMs: 1300, randomness: 0, elo: 1380, personality: 'tactique', engine: 'studio' },
  { id: 'vald', name: 'Vald', description: 'Attaquant frontal : les rois ne dorment plus.', level: 4, strengthHint: 'Confirmé', depth: 4, thinkTimeMs: 1300, randomness: 0, elo: 1420, personality: 'agressif', engine: 'studio' },
  { id: 'solene', name: 'Solène', description: 'Architecte des structures : chaque pion a son plan.', level: 4, strengthHint: 'Confirmé', depth: 4, thinkTimeMs: 1400, randomness: 0, elo: 1440, personality: 'positionnel', engine: 'studio' },
  // --- Niveau 5 : Avancé (suite) ---
  { id: 'korvin', name: 'Korvin', description: 'Prédateur patient : il traque les faiblesses pendant des dizaines de coups.', level: 5, strengthHint: 'Avancé', depth: 5, thinkTimeMs: 1600, randomness: 0, elo: 1620, personality: 'tactique', engine: 'studio' },
  { id: 'noemi', name: 'Noémi', description: 'Sereine et profonde : elle ne force jamais rien à tort.', level: 5, strengthHint: 'Avancé', depth: 5, thinkTimeMs: 1600, randomness: 0, elo: 1650, personality: 'pragmatique', engine: 'studio' },
  { id: 'belzar', name: 'Belzar', description: 'Créatif assumé : des sacrifices, parfois justifiés.', level: 5, strengthHint: 'Avancé', depth: 4, thinkTimeMs: 1500, randomness: 0, elo: 1600, personality: 'creatif', engine: 'studio' },
  // --- Niveau 6 : Expert (suite) ---
  { id: 'ordo', name: 'Ordo', description: 'Méthodique : il compte mieux que vous, promis.', level: 6, strengthHint: 'Expert', depth: 7, thinkTimeMs: 1300, randomness: 0, elo: 1880, personality: 'pragmatique', preferStockfish: true, engine: 'stockfish' },
  { id: 'sacha', name: 'Sacha', description: 'Tempête de combinaisons : tactique pure, profondeur maximale.', level: 6, strengthHint: 'Expert', depth: 8, thinkTimeMs: 1500, randomness: 0, elo: 1950, personality: 'tactique', preferStockfish: true, engine: 'stockfish' },
  { id: 'vela', name: 'Véla', description: 'Marinière du milieu de jeu : elle manœuvre avec classe.', level: 6, strengthHint: 'Expert', depth: 7, thinkTimeMs: 1400, randomness: 0, elo: 1860, personality: 'positionnel', preferStockfish: true, engine: 'stockfish' },
  { id: 'ardent', name: 'Ardent', description: 'Expert offensif : rois attaqués, idées tranchantes.', level: 6, strengthHint: 'Expert', depth: 7, thinkTimeMs: 1300, randomness: 0, elo: 1900, personality: 'agressif', preferStockfish: true, engine: 'stockfish' },
  // --- Niveau 7 : Maître (suite) ---
  { id: 'lyra', name: 'Lyra', description: 'Maître créative : les plans inattendus sont sa signature.', level: 7, strengthHint: 'Maître', depth: 13, thinkTimeMs: 2000, randomness: 0, elo: 2280, personality: 'creatif', preferStockfish: true, engine: 'stockfish' },
  { id: 'orion', name: 'Orion', description: 'Maître tacticien : une imprécision et c’est fini.', level: 7, strengthHint: 'Maître', depth: 13, thinkTimeMs: 2000, randomness: 0, elo: 2300, personality: 'tactique', preferStockfish: true, engine: 'stockfish' },
  { id: 'bastion', name: 'Bastion', description: 'Maître défensif : tenez bon… ou pas.', level: 7, strengthHint: 'Maître', depth: 12, thinkTimeMs: 2000, randomness: 0, elo: 2260, personality: 'defensif', preferStockfish: true, engine: 'stockfish' },
  // --- Niveau 8 : Très fort (suite) ---
  { id: 'cypher', name: 'Cypher', description: 'Stockfish positionnel : le long jeu méthodique.', level: 8, strengthHint: 'Très fort', depth: 17, thinkTimeMs: 3200, randomness: 0, elo: 2540, personality: 'positionnel', preferStockfish: true, engine: 'stockfish' },
  { id: 'helios', name: 'Hélios', description: 'Stockfish agressif : l’initiative ne s’échange jamais.', level: 8, strengthHint: 'Très fort', depth: 17, thinkTimeMs: 3200, randomness: 0, elo: 2550, personality: 'agressif', preferStockfish: true, engine: 'stockfish' },
  { id: 'nyx', name: 'Nyx', description: 'Stockfish tacticien : les brancardiers s’arrêtent ici.', level: 8, strengthHint: 'Très fort', depth: 17, thinkTimeMs: 3200, randomness: 0, elo: 2560, personality: 'tactique', preferStockfish: true, engine: 'stockfish' },
  // --- Niveau 9 : Maximum (suite) ---
  { id: 'atlas', name: 'Atlas', description: 'Stockfish pragmatique au maximum : efficace, sans faute.', level: 9, strengthHint: 'Maximum', depth: 20, thinkTimeMs: 3500, randomness: 0, elo: 2610, personality: 'pragmatique', preferStockfish: true, engine: 'stockfish' },
  { id: 'ravena', name: 'Ravenna', description: 'Stockfish créatif au plus haut niveau : redoutable et surprenante.', level: 9, strengthHint: 'Maximum', depth: 20, thinkTimeMs: 3500, randomness: 0, elo: 2620, personality: 'creatif', preferStockfish: true, engine: 'stockfish' },
  { id: 'sentinelle', name: 'Sentinelle', description: 'Le mur de la maison : Stockfish défensif au plafond du navigateur.', level: 9, strengthHint: 'Maximum', depth: 20, thinkTimeMs: 3500, randomness: 0, elo: 2630, personality: 'defensif', preferStockfish: true, engine: 'stockfish' },
  // --- Nouveaux profils (v0.6.0) : styles supplémentaires ---
  { id: 'roca', name: 'Roca', description: 'Opportuniste : il ne force rien, puis convertit la moindre erreur.', level: 4, strengthHint: 'Confirmé', depth: 4, thinkTimeMs: 1200, randomness: 0, elo: 1390, personality: 'pragmatique', engine: 'studio' },
  { id: 'anvil', name: 'Enclume', description: 'Patient et solide : se tend comme un ressort et attend.', level: 5, strengthHint: 'Avancé', depth: 5, thinkTimeMs: 1500, randomness: 0, elo: 1585, personality: 'defensif', engine: 'studio' },
  // --- Génération 0.7 : personnalités romantique, scientifique et contre-attaquante ---
  { id: 'isaure', name: 'Isaure', description: 'Romantique : elle préfère un beau sacrifice à une nulle paisible.', level: 2, strengthHint: 'Facile', depth: 2, thinkTimeMs: 500, randomness: 0.24, elo: 830, personality: 'romantique', engine: 'studio' },
  { id: 'nox', name: 'Nox', description: 'Contre-attaquante : elle recule pour mieux frapper.', level: 3, strengthHint: 'Intermédiaire', depth: 3, thinkTimeMs: 950, randomness: 0.06, elo: 1160, personality: 'contre', engine: 'studio' },
  { id: 'carmen', name: 'Carmen', description: 'Défense élastique et contre-attaque cinglante.', level: 4, strengthHint: 'Confirmé', depth: 4, thinkTimeMs: 1300, randomness: 0, elo: 1460, personality: 'contre', engine: 'studio' },
  { id: 'sabre', name: 'Sabre', description: 'Attaquant romantique : chaque position mérite un sacrifice.', level: 5, strengthHint: 'Avancé', depth: 5, thinkTimeMs: 1600, randomness: 0, elo: 1680, personality: 'romantique', engine: 'studio' },
  { id: 'higgs', name: 'Higgs', description: 'Scientifique : précision froide, aucun coup sans justification.', level: 6, strengthHint: 'Expert', depth: 8, thinkTimeMs: 1500, randomness: 0, elo: 1920, personality: 'scientifique', preferStockfish: true, engine: 'stockfish' },
  { id: 'tesla', name: 'Tesla', description: 'Scientifique de haut niveau : la position est un problème à résoudre.', level: 7, strengthHint: 'Maître', depth: 13, thinkTimeMs: 2000, randomness: 0, elo: 2320, personality: 'scientifique', preferStockfish: true, engine: 'stockfish' },
  // --- Styles distincts (v5.1) : comportements mesurables, pas des renommages.
  { id: 'libra', name: 'Libra', description: 'Spécialiste d’ouverture : elle suit la théorie des coups quasi systématiquement dans les seize premiers demi-coups.', level: 3, strengthHint: 'Intermédiaire', depth: 3, thinkTimeMs: 800, randomness: 0, elo: 1150, personality: 'positionnel', engine: 'studio', style: 'opening', bookAdherence: 0.95 },
  { id: 'finale', name: 'Finale', description: 'Technicienne de finale : quand elle est devant au matériel, elle simplifie sans attendre pour convertir la partie.', level: 5, strengthHint: 'Avancé', depth: 4, thinkTimeMs: 1300, randomness: 0, elo: 1600, personality: 'pragmatique', engine: 'studio', style: 'endgame' },
  { id: 'contre', name: 'Contre', description: 'Spécialiste de la contre-attaque : elle répond aux menaces par des captures et des échecs forcants.', level: 4, strengthHint: 'Confirmé', depth: 4, thinkTimeMs: 1200, randomness: 0, elo: 1420, personality: 'contre', engine: 'studio', style: 'counter' },
  // --- Catégorie « Humain » : CX joue comme une personne, pas comme un moteur.
  { id: 'cx-cadet', name: 'CX Cadet', description: 'CX débutant : il réfléchit longtemps et se trompe souvent, comme un joueur qui apprend.', level: 2, strengthHint: 'Humain · 800', depth: 2, thinkTimeMs: 600, randomness: 0, elo: 800, personality: 'pragmatique', engine: 'studio', category: 'humain', human: { mistakeChance: 0.18, softErrorChance: 0.3, mateAwareness: 0.45, reactionMs: [900, 2600] } },
  { id: 'cx', name: 'CX', description: 'Le joueur humain de référence : solide mais faillible, réfléchit puis agit, rate parfois le mat.', level: 4, strengthHint: 'Humain · 1250', depth: 3, thinkTimeMs: 800, randomness: 0, elo: 1250, personality: 'equilibre', engine: 'studio', category: 'humain', human: { mistakeChance: 0.1, softErrorChance: 0.22, mateAwareness: 0.75, reactionMs: [700, 2200] } },
  { id: 'cx-sacrifice', name: 'CX Sacrifice', description: 'CX romantique : il adore offrir du matériel pour l’attaque — des gambits parfois brillants, parfois ruineux.', level: 4, strengthHint: 'Humain · 1350', depth: 3, thinkTimeMs: 700, randomness: 0, elo: 1350, personality: 'agressif', engine: 'studio', category: 'humain', human: { mistakeChance: 0.1, softErrorChance: 0.2, mateAwareness: 0.7, reactionMs: [500, 1800], style: 'sacrificeur' } },
  { id: 'cx-rempart', name: 'CX Rempart', description: 'CX défensif : solide comme un mur, il ne laisse presque rien en prise et préfère la sécurité à l’éclat.', level: 5, strengthHint: 'Humain · 1400', depth: 4, thinkTimeMs: 900, randomness: 0, elo: 1400, personality: 'defensif', engine: 'studio', category: 'humain', human: { mistakeChance: 0.06, softErrorChance: 0.15, mateAwareness: 0.85, reactionMs: [600, 2000], style: 'rempart' } },
  { id: 'cx-flamme', name: 'CX Flamme', description: 'CX attaquant : obsédé par le roi adverse, il cherche les échecs et les pièces qui s’approchent — parfois au prix de la raison.', level: 5, strengthHint: 'Humain · 1500', depth: 4, thinkTimeMs: 800, randomness: 0, elo: 1500, personality: 'agressif', engine: 'studio', category: 'humain', human: { mistakeChance: 0.08, softErrorChance: 0.18, mateAwareness: 0.8, reactionMs: [400, 1500], style: 'attaquant' } },
  { id: 'cx-veteran', name: 'CX Vétéran', description: 'CX expérimenté : peu d’erreurs, mais il reste humain — fatigue, distractions, coups précipités.', level: 6, strengthHint: 'Humain · 1650', depth: 5, thinkTimeMs: 1000, randomness: 0, elo: 1650, personality: 'positionnel', engine: 'studio', category: 'humain', human: { mistakeChance: 0.05, softErrorChance: 0.12, mateAwareness: 0.95, reactionMs: [500, 1600] } },
]

/** Catégories de difficulté de l'interface (inspirées des usages du domaine, sans copie). */
export type BotDifficulty = 'facile' | 'moyen' | 'difficile' | 'expert' | 'humain'

export const DIFFICULTY_ORDER: BotDifficulty[] = ['facile', 'moyen', 'difficile', 'expert', 'humain']

export const DIFFICULTY_LABELS: Record<BotDifficulty, string> = {
  facile: 'Facile',
  moyen: 'Moyen',
  difficile: 'Difficile',
  expert: 'Expert',
  humain: 'Humain',
}

/** Description honnête de chaque difficulté (affichée dans le sélecteur). */
export const DIFFICULTY_DESCRIPTIONS: Record<BotDifficulty, string> = {
  facile: 'Adversaires indulgents : idéals pour apprendre les règles et les captures.',
  moyen: 'Joueurs de club occasionnels : ils punissent les grosses erreurs.',
  difficile: 'Joueurs solides : tactique propre, peu de cadeaux.',
  expert: 'Niveau master : aucune erreur pardonnée.',
  humain: 'CX joue comme un être humain : erreurs, temps de réaction, réflexion variable, mats ratés.',
}

/**
 * Mapping niveau → difficulté : 1-2 Facile, 3-4 Moyen, 5-6 Difficile, 7-9 Expert.
 * Fonction pure, testée : l'interface et les tests s'appuient sur elle.
 */
export function difficultyForLevel(level: number): BotDifficulty {
  if (level <= 2) return 'facile'
  if (level <= 4) return 'moyen'
  if (level <= 6) return 'difficile'
  return 'expert'
}

/** Icônes SVG (pas d'emoji) associées aux difficultés, via <Icon name=…>. */
export const DIFFICULTY_ICONS: Record<BotDifficulty, string> = {
  facile: 'check',
  moyen: 'balance',
  difficile: 'target',
  expert: 'knight',
  humain: 'user',
}

/**
 * Difficulté d'affichage d'un bot : sa catégorie explicite si elle existe
 * (CX → « humain »), sinon la difficulté déduite de son niveau.
 * Source unique utilisée par le regroupement ET par l'interface de jeu —
 * c'est elle qui empêche l'onglet « Humain » de rebondir vers le niveau brut.
 */
export function difficultyOfBot(bot: BotProfile): BotDifficulty {
  return (bot.category ?? difficultyForLevel(bot.level)) as BotDifficulty
}

/** Bots groupés par difficulté, triés par force croissante dans chaque groupe.
 *  Un bot peut déclarer sa catégorie (`category`) — c'est ainsi que CX vit
 *  dans son propre groupe « Humain » indépendamment de son niveau brut. */
export const BOTS_BY_DIFFICULTY: Record<BotDifficulty, BotProfile[]> = {
  facile: [],
  moyen: [],
  difficile: [],
  expert: [],
  humain: [],
}
for (const bot of BOTS) {
  BOTS_BY_DIFFICULTY[difficultyOfBot(bot)].push(bot)
}
for (const d of DIFFICULTY_ORDER) BOTS_BY_DIFFICULTY[d].sort((a, b) => a.elo - b.elo)

let stockfishPromise: Promise<boolean> | null = null
let activeStockfish: StockfishEngine | null = null

/**
 * Vérifie (une fois) si le Stockfish rapide est utilisable. La promesse est
 * mémorisée : deux composants montés en même temps (ou le double montage de
 * StrictMode) ne doivent pas déclencher deux initialisations concurrentes.
 */
export function checkStockfish(): Promise<boolean> {
  if (stockfishPromise) return stockfishPromise
  stockfishPromise = (async () => {
    if (await fastStockfishEngine.tryInit()) {
      activeStockfish = fastStockfishEngine
      return true
    }
    return false
  })()
  return stockfishPromise
}

/** Moteur Stockfish actif (null tant que la détection n'a pas abouti). */
export function activeStockfishEngine(): StockfishEngine | null {
  return activeStockfish
}

/** Choisit le moteur pour un bot donné. */
export async function engineForBot(bot: BotProfile): Promise<ChessEngine> {
  if (bot.preferStockfish && (await checkStockfish()) && activeStockfish) return activeStockfish
  return simpleEngine
}

/** Choisit le coup du bot : aléatoire pondéré pour les débutants, recherche sinon. */
export async function chooseBotMove(fen: string, bot: BotProfile): Promise<EngineResult> {
  // Bots « humains » (CX) : réaction simulée puis coup imparfait — tout se
  // passe dans pickHumanMove (délai inclus, recherche hors fil principal).
  if (bot.category === 'humain' && bot.human) {
    return pickHumanMove(fen, bot)
  }
  const game = new Chess(fen)
  const moves = game.moves({ verbose: true })
  if (moves.length === 0) throw new Error('Aucun coup légal')

  // Repli légal garanti : un moteur en panne (exception) ne doit jamais faire
  // échouer le bot NI publier un coup illégal — on publie un coup légal.
  const randomLegal = (): EngineResult => {
    const m = moves[Math.floor(Math.random() * moves.length)]
    return { bestMoveUci: m.lan, scoreCp: null, mateIn: null, depth: 0, pvUci: [m.lan], pvSan: [m.san], nodes: 0 }
  }
  /** Sélection du moteur, garantie sans exception : en panne → null. */
  const engineFor = async (): Promise<ChessEngine | null> => {
    try {
      return await engineForBot(bot)
    } catch {
      return null
    }
  }
  /** Recherche moteur, garantie sans exception : en panne → résultat
   *  « sans coup », que les replis légaux ci-dessous prennent le relais. */
  const searchEngine = async (engine: ChessEngine, options: SearchOptions): Promise<EngineResult> => {
    try {
      return await engine.getBestMove(fen, options)
    } catch {
      return { bestMoveUci: null, scoreCp: null, mateIn: null, depth: 0, pvUci: [], pvSan: [], nodes: 0 }
    }
  }

  if (bot.randomness > 0) {
    // Débutant : tirage pondéré, bonus captures et échecs.
    const weights = moves.map((m) => {
      let w = 1
      if (m.captured) w += 4
      if (m.san.includes('+')) w += 3
      if (m.san.includes('#')) w += 100
      return w
    })
    if (Math.random() < bot.randomness) {
      let total = weights.reduce((a, b) => a + b, 0)
      let roll = Math.random() * total
      for (let i = 0; i < moves.length; i++) {
        roll -= weights[i]
        if (roll <= 0) {
          return { bestMoveUci: moves[i].lan, scoreCp: null, mateIn: null, depth: 0, pvUci: [moves[i].lan], pvSan: [moves[i].san], nodes: 0 }
        }
      }
    }
  }

  // Ouverture variée : pour les bots non-moteur, un peu de variété théorique
  // au premier coup (les bots ne jouent pas deux parties identiques).
  // Le nombre de demi-coups vient du FEN : `new Chess(fen).history()` est
  // toujours vide, ce qui faisait jouer ce tirage « d'ouverture » à n'importe
  // quel moment de la partie.
  const fenFields = fen.split(' ')
  const fullmove = Number.parseInt(fenFields[5] ?? '1', 10) || 1
  const ply = (fullmove - 1) * 2 + (fenFields[1] === 'b' ? 1 : 0)
  if (ply <= 1 && !bot.preferStockfish && bot.randomness === 0) {
    const sensible = moves.filter(
      (m) => (m.piece === 'p' || m.piece === 'n') && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5', 'Nf3', 'Nc6', 'Nf6'].includes(m.san),
    )
    if (sensible.length > 0 && Math.random() < 0.25) {
      const m = sensible[Math.floor(Math.random() * sensible.length)]
      return { bestMoveUci: m.lan, scoreCp: null, mateIn: null, depth: 0, pvUci: [m.lan], pvSan: [m.san], nodes: 0 }
    }
  }

  // Ne jamais rater un mat immédiat, quel que soit le niveau du bot.
  const mateMove = moves.find((m) => m.san.includes('#'))
  if (mateMove) {
    return { bestMoveUci: mateMove.lan, scoreCp: null, mateIn: 1, depth: 1, pvUci: [mateMove.lan], pvSan: [mateMove.san], nodes: 0 }
  }

  // Ouverture crédible : dans les 16 premiers demi-coups, les bots suivent
  // le livre quand la position y figure. L'adhérence dépend du style :
  // 'opening' suit le livre quasi systématiquement, les autres 0.7 (0.9
  // pour Stockfish), ou la valeur explicite `bookAdherence`.
  if (ply <= 16) {
    const theory = bookMove(fen)
    const adherence = bot.bookAdherence
      ?? (bot.style === 'opening' ? 0.95 : bot.preferStockfish ? 0.9 : 0.7)
    if (theory && Math.random() < adherence) {
      return { bestMoveUci: theory.uci, scoreCp: null, mateIn: null, depth: 1, pvUci: [theory.uci], pvSan: [theory.san], nodes: 0 }
    }
  }

  // Style « endgame » : quand le bot est devant au matériel et que la
  // position se simplifie, il privilégie les échanges pour convertir sa
  // avance en finale gagnante. Mesurable : sur une position avec avantage
  // matériel, ce bot joue plus de captures/échanges qu'un bot standard.
  if (bot.style === 'endgame' && bot.depth >= 3) {
    const verbose = game.moves({ verbose: true })
    // Évalue le matériel pour détecter une avance.
    const PIECE_VAL: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }
    let ourMaterial = 0
    let theirMaterial = 0
    const us = game.turn()
    for (const row of game.board()) {
      for (const sq of row) {
        if (!sq || sq.type === 'k') continue
        if (sq.color === us) ourMaterial += PIECE_VAL[sq.type] ?? 0
        else theirMaterial += PIECE_VAL[sq.type] ?? 0
      }
    }
    const ahead = ourMaterial - theirMaterial
    if (ahead >= 300) {
      // Devant : chercher les échanges (captures) qui simplifient.
      const captures = verbose.filter((m) => m.captured)
      if (captures.length > 0 && Math.random() < 0.7) {
        // Prendre la plus grosse pièce capturable.
        captures.sort((a, b) => (PIECE_VAL[b.captured ?? 'p'] ?? 0) - (PIECE_VAL[a.captured ?? 'p'] ?? 0))
        const m = captures[0]
        return { bestMoveUci: m.lan, scoreCp: null, mateIn: null, depth: 1, pvUci: [m.lan], pvSan: [m.san], nodes: 0 }
      }
    }
  }

  // Style « counter » : privilégie les coups qui contrent une menace.
  // Mesurable : sur une position où l'adversaire menace une pièce, ce bot
  // joue plus souvent la parade (capture de l'attaquant, déplacement de la
  // pièce menacée) qu'un bot standard.
  if (bot.style === 'counter' && bot.depth >= 3) {
    const verbose = game.moves({ verbose: true })
    // Détecter les pièces de notre camp attaquées par l'adversaire.
    // Heuristique simple : les captures disponibles qui retirent une pièce
    // adverse active sont privilégiées.
    const captures = verbose.filter((m) => m.captured)
    const checks = verbose.filter((m) => m.san.includes('+'))
    // Un contre-attaquant mixte captures + échecs en priorité.
    const counterMoves = [...captures, ...checks]
    if (counterMoves.length > 0 && Math.random() < 0.6) {
      // Choisir le coup tactique le plus « forçant » (échec d'abord).
      const forcing = counterMoves.filter((m) => m.san.includes('+') || m.san.includes('#'))
      const pool = forcing.length > 0 ? forcing : counterMoves
      const m = pool[Math.floor(Math.random() * pool.length)]
      return { bestMoveUci: m.lan, scoreCp: null, mateIn: null, depth: 1, pvUci: [m.lan], pvSan: [m.san], nodes: 0 }
    }
  }

  // Ne pas donner une pièce gratuitement quand on est fort : si le meilleur
  // coup moteur offre un mat en 1 à l'adversaire, on prend le meilleur coup sûr.
  if (bot.depth >= 3) {
    const engine = await engineFor()
    const useStockfish = engine?.name === 'stockfish'
    const result = engine
      ? await searchEngine(engine, {
          depth: useStockfish ? Math.min(24, Math.max(6, bot.depth * 2)) : bot.depth,
          timeMs: bot.thinkTimeMs,
          personality: bot.personality,
        })
      : { bestMoveUci: null, scoreCp: null, mateIn: null, depth: 0, pvUci: [], pvSan: [], nodes: 0 }
    if (result.bestMoveUci && engine) {
      const g2 = new Chess(fen)
      let engineMoveLegal = false
      try {
        g2.move(result.bestMoveUci)
        engineMoveLegal = true
        const opponentMates = g2.moves({ verbose: true }).some((om) => om.san.includes('#'))
        if (!opponentMates) return result
        // Le coup moteur offre le mat : on choisit le meilleur coup qui ne l'offre pas.
        const safe = moves.filter((m) => {
          game.move(m)
          const mates = game.moves({ verbose: true }).some((om) => om.san.includes('#'))
          game.undo()
          return !mates
        })
        if (safe.length > 0) {
          const quick = await searchEngine(engine, { depth: Math.max(2, bot.depth - 1), timeMs: 600, personality: bot.personality })
          if (quick.bestMoveUci && safe.some((m) => m.lan === quick.bestMoveUci)) return quick
          const s = safe[Math.floor(Math.random() * safe.length)]
          return { bestMoveUci: s.lan, scoreCp: null, mateIn: null, depth: 1, pvUci: [s.lan], pvSan: [s.san], nodes: 0 }
        }
      } catch {
        // Coup illégal du moteur : on NE returns PAS result (ce serait un
        // coup illégal publié !). On tombe dans le repli légal ci-dessous.
        engineMoveLegal = false
      }
      if (!engineMoveLegal) {
        // Le moteur a renvoyé un coup illégal (bug moteur ou position
        // incohérente) : repli sur un coup légal aléatoire, jamais sur le
        // coup du moteur.
        return randomLegal()
      }
      return result
    }
  }

  const engine = await engineFor()
  if (engine) {
    const useStockfish = engine.name === 'stockfish'
    const result = await searchEngine(engine, {
      depth: useStockfish ? Math.min(24, Math.max(6, bot.depth * 2)) : bot.depth,
      timeMs: bot.thinkTimeMs,
      personality: bot.personality,
    })
    if (result.bestMoveUci) return result
  }
  // Repli ultime : coup légal aléatoire (jamais d'exception, jamais d'illégal).
  return randomLegal()
}

/** Analyse avec le meilleur moteur disponible (utilisé par la page Analyse). */
/**
 * Analyse multi-lignes via le contrat unifié (Studio Engine 5) : Stockfish
 * d'abord — désormais avec un vrai multi-variantes UCI (3 lignes) — puis
 * Studio Engine en repli. Sortie : `EngineAnalysis[]`, score blancs.
 */
let unifiedFast: UnifiedEngine | null = null

export async function analyzeWithFallback(fen: string, depth: number, timeMs: number): Promise<EngineAnalysis[]> {
  if (await checkStockfish() && activeStockfish) {
    try {
      unifiedFast ??= unifiedFromEngine(activeStockfish)
      const unified = await unifiedFast.analyze(fen, { depth, timeMs, multipv: 3 })
      if (unified.bestMoveUci) return unifiedToAnalysisList(unified)
    } catch {
      unifiedFast = null // worker en échec : on repartira de zéro au prochain appel
      /* repli Studio Engine */
    }
  }
  return simpleEngine.analyzePosition(fen, { depth, timeMs })
}

/**
 * Analyse « direct » : Stockfish rapide quand il est prêt, sinon Studio Engine
 * à faible profondeur. Budget volontairement court (200–300 ms) pour ne jamais
 * bloquer l'échiquier pendant une partie.
 */
export async function analyzeFast(fen: string, timeMs = 240): Promise<EngineAnalysis[]> {
  if (await checkStockfish() && activeStockfish) {
    try {
      const res = await activeStockfish.analyzePosition(fen, { timeMs })
      if (res.length) return res
    } catch {
      /* repli */
    }
  }
  return simpleEngine.analyzePosition(fen, { depth: 2, timeMs: Math.min(600, timeMs * 2) })
}

/** Version bas niveau (EngineResult) pour l'évaluation en direct. */
export async function analyzeLiveMove(fen: string, timeMs = 240): Promise<EngineResult> {
  if (await checkStockfish() && activeStockfish) {
    try {
      return await activeStockfish.getBestMove(fen, { timeMs })
    } catch {
      /* repli */
    }
  }
  return simpleEngine.getBestMove(fen, { depth: 2, timeMs: Math.min(600, timeMs * 2) })
}

export function engineDisplayName(): string {
  if (activeStockfish?.isAvailable()) return activeStockfish.label
  return simpleEngine.label
}

export type { ChessEngine, EngineResult } from './types'
