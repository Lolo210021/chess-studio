/**
 * Importateur de puzzles depuis le dataset Lichess CC0 via Hugging Face.
 *
 * Source : https://huggingface.co/datasets/Lichess/chess-puzzles
 * Licence : CC0 (domaine public)
 *
 * Conversion :
 * - Le FEN Lichess est AVANT le premier coup adverse
 * - On applique ce premier coup pour obtenir le FEN présenté
 * - Solution = Moves.slice(1) (tous les coups sauf le premier)
 * - On déduit le trait (turn) du nouveau FEN avec chess.js
 *
 * Usage : node scripts/import-lichess-puzzles.mjs [nombre] [offset]
 */
import { Chess } from 'chess.js'
import { writeFileSync, readFileSync, existsSync } from 'fs'

const TARGET_COUNT = Number(process.argv[2] ?? 80)
const START_OFFSET = Number(process.argv[3] ?? 0)
const API_BASE = 'https://datasets-server.huggingface.co/rows'
const DATASET = 'Lichess%2Fchess-puzzles'

// Thèmes Lichess → thèmes français de l'app
const THEME_MAP = {
  advancedPawn: 'avancée de pion',
  advantage: 'avantage',
  advantageous: 'avantage',
  anomaly: 'anomalie',
  bishopEndgame: 'final de fous',
  clearance: 'dégagement',
  crushing: 'écrasement',
  doubleBishopMate: 'mat des fous',
  endgame: 'finale',
  fork: 'fourchette',
  hangingPiece: 'pièce en prise',
  kingSafety: 'sécurité du roi',
  long: 'long',
  master: 'maître',
  mate: 'mat',
  mateIn1: 'mat en 1',
  mateIn2: 'mat en 2',
  mateIn3: 'mat en 3',
  mateIn4: 'mat en 4',
  mateIn5: 'mat en 5',
  middlegame: 'milieu de partie',
  oneMove: 'un coup',
  opening: 'ouverture',
  pawnEndgame: 'final de pions',
  pin: 'clouage',
  promotion: 'promotion',
  queenEndgame: 'final de dames',
  queenRookEndgame: 'final dame-tour',
  rookEndgame: 'final de tours',
  sameColorBishops: 'fous de même couleur',
  short: 'court',
  skewer: 'pique',
  strangeMove: 'coup étrange',
  veryLong: 'très long',
  xRay: 'rayon X',
  zugzwang: 'zugzwang',
}

// Mapping de difficulté basé sur le rating Lichess
function ratingToDifficulty(rating) {
  if (rating < 1400) return 'facile'
  if (rating < 1800) return 'moyen'
  if (rating < 2200) return 'difficile'
  return 'expert'
}

// Choisir le thème principal (priorité aux thèmes de mat)
function pickTheme(themes) {
  if (!themes || themes.length === 0) return 'tactique'
  // Priorité : mat en 1/2/3 > fourchette > promotion > clouage > autres
  const priority = ['mateIn1', 'mateIn2', 'mateIn3', 'fork', 'promotion', 'pin', 'hangingPiece', 'skewer', 'mate']
  for (const p of priority) {
    if (themes.includes(p)) return THEME_MAP[p] || p
  }
  // Sinon prendre le premier thème mappé
  for (const t of themes) {
    if (THEME_MAP[t]) return THEME_MAP[t]
  }
  return themes[0]
}

// Générer un titre à partir des thèmes
function generateTitle(themes, rating) {
  const theme = pickTheme(themes)
  const titles = {
    'mat en 1': 'Mat en un coup',
    'mat en 2': 'Mat en deux coups',
    'mat en 3': 'Mat en trois coups',
    'mat en 4': 'Mat en quatre coups',
    'mat en 5': 'Mat en cinq coups',
    'mat': 'Mat forcé',
    'fourchette': 'Fourchette tactique',
    'promotion': 'Promotion décisive',
    'clouage': 'Clouage gagnant',
    'pièce en prise': 'Pièce en prise',
    'pique': 'Pique royale',
    'dégagement': 'Dégagement de case',
    'écrasement': 'Attaque écrasante',
    'sécurité du roi': 'Attaque du roi',
    'rayon X': 'Attaque en rayon X',
    'zugzwang': 'Zugzwang',
    'avantage': 'Conversion gagnante',
    'finale': 'Technique de finale',
    'milieu de partie': 'Jeu de milieu de partie',
  }
  return titles[theme] || `Tactique Lichess ${rating}`
}

function generateDescription(themes, rating, gameId) {
  const theme = pickTheme(themes)
  const diff = ratingToDifficulty(rating)
  const themesFr = themes.map(t => THEME_MAP[t] || t).join(', ')
  const url = gameId ? `https://lichess.org/${gameId.replace('game/', '').split('#')[0]}` : 'Lichess'
  return `Puzzle Lichess (rating ${rating}) — Thèmes : ${themesFr}. Difficulté : ${diff}. Source : ${url}`
}

// Extraire les 4 premiers champs FEN pour la détection de doublons
function fenKey(fen) {
  return fen.split(' ').slice(0, 4).join(' ')
}

// Charger les FEN et IDs existants pour éviter les doublons
function loadExistingFensAndIds() {
  const existingFens = new Set()
  const existingIds = new Set()
  try {
    // Lire puzzles.ts
    if (existsSync('src/data/puzzles.ts')) {
      const content = readFileSync('src/data/puzzles.ts', 'utf-8')
      const fenMatches = content.matchAll(/fen:\s*'([^']+)'/g)
      for (const m of fenMatches) existingFens.add(fenKey(m[1]))
      const idMatches = content.matchAll(/id:\s*'([^']+)'/g)
      for (const m of idMatches) existingIds.add(m[1])
    }
    // Lire generatedPuzzles.ts
    if (existsSync('src/data/generatedPuzzles.ts')) {
      const content = readFileSync('src/data/generatedPuzzles.ts', 'utf-8')
      const fenMatches = content.matchAll(/"fen":\s*"([^"]+)"/g)
      for (const m of fenMatches) existingFens.add(fenKey(m[1]))
      const idMatches = content.matchAll(/"id":\s*"([^"]+)"/g)
      for (const m of idMatches) existingIds.add(m[1])
    }
    // Lire puzzleBank.ts
    if (existsSync('src/data/puzzleBank.ts')) {
      const content = readFileSync('src/data/puzzleBank.ts', 'utf-8')
      const lineMatches = content.matchAll(/'x\d+\|([^|]+)\|/g)
      for (const m of lineMatches) existingFens.add(fenKey(m[1]))
    }
    // Lire lichessPuzzles.ts (au cas où on relance)
    if (existsSync('src/data/lichessPuzzles.ts')) {
      const content = readFileSync('src/data/lichessPuzzles.ts', 'utf-8')
      const fenMatches = content.matchAll(/"fen":\s*"([^"]+)"/g)
      for (const m of fenMatches) existingFens.add(fenKey(m[1]))
      const idMatches = content.matchAll(/"id":\s*"([^"]+)"/g)
      for (const m of idMatches) existingIds.add(m[1])
    }
  } catch (e) {
    console.warn('Erreur lecture FEN/IDs existants:', e.message)
  }
  return { existingFens, existingIds }
}

async function fetchRows(offset, length) {
  const url = `${API_BASE}?dataset=${DATASET}&config=default&split=train&offset=${offset}&length=${length}`
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)
  const data = await response.json()
  return data.rows.map(r => r.row)
}

function convertLichessPuzzle(row) {
  const { PuzzleId, GameId, FEN, Moves, Rating, Themes } = row
  
  if (!Moves || !FEN) return null
  
  const moves = Moves.split(' ').filter(m => m.length > 0)
  if (moves.length < 2) return null // Besoin d'au moins un coup adverse + une solution
  
  try {
    // Le FEN Lichess est avant le premier coup adverse
    // Appliquer le premier coup pour obtenir le FEN présenté
    const game = new Chess(FEN)
    const firstMove = moves[0]
    const mv = game.move({ from: firstMove.slice(0, 2), to: firstMove.slice(2, 4), promotion: firstMove[4] || undefined })
    if (!mv) return null
    
    const presentedFen = game.fen()
    const turn = game.turn()
    const solution = moves.slice(1)
    
    // Valider que la solution est jouable
    const solutionGame = new Chess(presentedFen)
    for (const uci of solution) {
      const smv = solutionGame.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined })
      if (!smv) return null // Solution invalide
    }
    
    return {
      id: `l${PuzzleId.toLowerCase()}`,
      title: generateTitle(Themes, Rating),
      fen: presentedFen,
      turn,
      solution,
      theme: pickTheme(Themes),
      difficulty: ratingToDifficulty(Rating),
      description: generateDescription(Themes, Rating, GameId),
      // `source` reste 'custom' : le type Puzzle ne connaît que
      // 'builtin' | 'custom'. La provenance Lichess est typée via les
      // champs lichess* (interface LichessPuzzle dans lichessPuzzles.ts).
      source: 'custom',
      lichessId: PuzzleId,
      lichessRating: Rating,
      lichessThemes: Themes,
      lichessGameId: GameId,
      lichessUrl: GameId ? `https://lichess.org/${GameId.replace(/^game\//, '')}` : 'https://lichess.org',
    }
  } catch (e) {
    return null
  }
}

async function main() {
  console.log(`Import de ${TARGET_COUNT} puzzles Lichess depuis offset ${START_OFFSET}...`)
  
  const { existingFens, existingIds } = loadExistingFensAndIds()
  console.log(`${existingFens.size} FEN et ${existingIds.size} IDs existants chargés pour déduplication`)
  
  const imported = []
  const seenFens = new Set()
  const seenIds = new Set()
  let offset = START_OFFSET
  const batchSize = 100
  let attempts = 0
  const maxAttempts = 20 // Maximum 20 batches de 100 = 2000 puzzles examinés
  
  while (imported.length < TARGET_COUNT && attempts < maxAttempts) {
    console.log(`Récupération batch à offset ${offset}...`)
    const rows = await fetchRows(offset, batchSize)
    if (rows.length === 0) break
    
    for (const row of rows) {
      if (imported.length >= TARGET_COUNT) break
      
      const puzzle = convertLichessPuzzle(row)
      if (!puzzle) continue
      
      const fenK = fenKey(puzzle.fen)
      if (seenFens.has(fenK) || existingFens.has(fenK)) continue
      if (seenIds.has(puzzle.id) || existingIds.has(puzzle.id)) continue
      
      seenFens.add(fenK)
      seenIds.add(puzzle.id)
      imported.push(puzzle)
    }
    
    offset += batchSize
    attempts++
  }
  
  console.log(`\n✅ ${imported.length} puzzles importés`)
  
  // Statistiques
  const stats = {
    total: imported.length,
    byDifficulty: {},
    byTheme: {},
    byTurn: { w: 0, b: 0 },
    ratingRange: { min: Infinity, max: 0 },
  }
  
  for (const p of imported) {
    stats.byDifficulty[p.difficulty] = (stats.byDifficulty[p.difficulty] || 0) + 1
    stats.byTheme[p.theme] = (stats.byTheme[p.theme] || 0) + 1
    stats.byTurn[p.turn]++
    if (p.lichessRating) {
      stats.ratingRange.min = Math.min(stats.ratingRange.min, p.lichessRating)
      stats.ratingRange.max = Math.max(stats.ratingRange.max, p.lichessRating)
    }
  }
  
  console.log('\nStatistiques:')
  console.log(`  Par difficulté: ${JSON.stringify(stats.byDifficulty)}`)
  console.log(`  Par trait: ${JSON.stringify(stats.byTurn)}`)
  console.log(`  Rating: ${stats.ratingRange.min} - ${stats.ratingRange.max}`)
  console.log(`  Thèmes: ${Object.keys(stats.byTheme).length} différents`)
  
  // Générer le fichier TypeScript avec la provenance typée (interface
  // LichessPuzzle) : les champs lichess* sont inclus dans les entrées.
  const header = `import type { Puzzle } from '../types'

/**
 * Puzzle issu du dataset Lichess CC0, avec provenance typée.
 *
 * \`source\` reste « custom » car le type Puzzle (src/types/index.ts) ne
 * connaît que 'builtin' | 'custom' ; la provenance Lichess est portée par
 * les champs lichess* ci-dessous.
 */
export interface LichessPuzzle extends Puzzle {
  /** Identifiant du puzzle dans le dataset Lichess/chess-puzzles. */
  lichessId: string
  /** Rating Lichess du puzzle. */
  lichessRating: number
  /** Thèmes Lichess d'origine (anglais, ex. « fork », « mateIn1 »). */
  lichessThemes: string[]
  /** Identifiant de la partie Lichess d'origine (ex. « game/787zsVup/black#48 »). */
  lichessGameId: string
  /** URL de la partie Lichess d'origine (analyse directement rejouable). */
  lichessUrl: string
}

/**
 * ${imported.length} puzzles importés du dataset Lichess CC0
 * via Hugging Face (https://huggingface.co/datasets/Lichess/chess-puzzles).
 * Licence : CC0 (domaine public).
 * Généré automatiquement par scripts/import-lichess-puzzles.mjs
 */
export const LICHESS_PUZZLES: LichessPuzzle[] = ${JSON.stringify(imported, null, 2)}
`
  
  writeFileSync('src/data/lichessPuzzles.ts', header)
  console.log('\n✅ Fichier src/data/lichessPuzzles.ts généré (provenance typée)')
  
  // Sauvegarder aussi les métadonnées brutes pour référence
  writeFileSync('src/data/lichessPuzzles.meta.json', JSON.stringify(imported, null, 2))
  console.log('✅ Fichier src/data/lichessPuzzles.meta.json généré (sauvegarde JSON)')
}

main().catch(console.error)
