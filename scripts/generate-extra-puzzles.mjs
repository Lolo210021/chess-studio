/**
 * Générateur « grande collection » : positions construites sur des motifs
 * classiques (mat du couloir, mat au coin appuyé, promotion, fourchette),
 * avec randomisation large et VÉRIFICATION directe par chess.js :
 * le coup candidat est joué et le motif confirmé (mat, échec, cibles).
 * Chaque position : légale (roi noir non attaqué, roi blanc présent),
 * FEN unique. Sortie compacte : src/data/puzzleBank.ts
 *
 * Usage : node scripts/generate-extra-puzzles.mjs [total=3000] [seed=42]
 */
import { Chess } from 'chess.js'
import { writeFileSync } from 'fs'

const TOTAL = Number(process.argv[2] ?? 3000)
let seed = Number(process.argv[3] ?? 42)
const rnd = () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = (a) => a[Math.floor(rnd() * a.length)]
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const randRank = (min, max) => min + Math.floor(rnd() * (max - min + 1))

/** Grille 8x8 : grid[0] = rangée 8 … grid[7] = rangée 1. */
const newGrid = () => Array.from({ length: 8 }, () => new Array(8).fill(''))
const toFen = (grid) =>
  `${grid.map(compressRow).join('/')} w - - 0 ${randRank(1, 3)}`

const compressRow = (row) => {
  let out = ''
  let empty = 0
  for (const ch of row) {
    if (!ch) empty++
    else { if (empty) { out += empty; empty = 0 } out += ch }
  }
  if (empty) out += empty
  return out || '8'
}

const seen = new Set()
const entries = []
const counts = { 'mat en 1': 0, 'fourchette': 0, 'promotion': 0 }
const rej = { check: 0, over: 0, invalid: 0, candidate: 0, noTarget: 0 }
let skipped = 0

function addPuzzle(fen, uci, theme, difficulty) {
  if (seen.has(fen)) { globalThis.__dupes = (globalThis.__dupes ?? 0) + 1; if (globalThis.__dupes < 4) console.error('DUPE', fen); return false }
  seen.add(fen)
  entries.push({ fen, uci, theme, difficulty })
  counts[theme]++
  return true
}

/** Position légale (trait blanc) : roi noir non attaqué, jeu non fini. */
function legalWhite(fenW) {
  try {
    const gb = new Chess(fenW.replace(' w ', ' b '))
    if (gb.inCheck()) { rej.check++; return null }
    if (gb.isGameOver()) { rej.over++; return null }
    return new Chess(fenW)
  } catch { rej.invalid++; return null }
}

/** Joue un coup uci ; retourne le Chess APRÈS le coup, ou null. */
function play(g, uci) {
  try {
    const mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined })
    return mv ? g : null
  } catch { return null }
}

/** Place une pièce sur une case libre de la grille. */
const put = (grid, rIdx, fIdx, ch) => { grid[rIdx][fIdx] = ch }
const emptyAt = (grid, rIdx, fIdx) => grid[rIdx][fIdx] === ''

// ——— Motif 1 : mat de la dernière rangée (couloir) ———
const dbgC = { calls: 0, legal: 0, mate: 0, skip: 0 }
function couloir() {
  dbgC.calls++
  const grid = newGrid()
  const kf = 1 + Math.floor(rnd() * 6)
  put(grid, 0, kf, 'k')
  if (rnd() < 0.3) {
    const f = (kf + pick([-2, -1, 1, 2]) + 8) % 8
    if (emptyAt(grid, 0, f)) put(grid, 0, f, pick(['r', 'n', 'b']))
  }
  for (let df = -1; df <= 1; df++) {
    const f = kf + df
    if (f >= 0 && f <= 7) put(grid, 1, f, 'p')
  }
  const ff = Math.floor(rnd() * 8)
  const rIdx = 8 - randRank(1, 7)
  if (grid[rIdx].some((c) => c !== '')) { skipped++; return }
  const piece = rnd() < 0.5 ? 'R' : 'Q'
  put(grid, rIdx, ff, piece)
  // roi blanc : rangée libre quelconque (rangées 5-7, cases vides)
  const krIdx = 8 - randRank(1, 3)
  const kfW = Math.floor(rnd() * 8)
  if (!emptyAt(grid, krIdx, kfW)) { skipped++; return }
  put(grid, krIdx, kfW, 'K')
  if (rnd() < 0.3) {
    const xIdx = 8 - randRank(2, 6)
    const xf = Math.floor(rnd() * 8)
    if (emptyAt(grid, xIdx, xf)) put(grid, xIdx, xf, pick(['B', 'N', 'R']))
  }
  const fen = toFen(grid)
  if (globalThis.__dbg && globalThis.__dbg.length < 5) globalThis.__dbg.push(fen)
  const g = legalWhite(fen)
  if (!g) return
  dbgC.legal++
  const rr = 8 - rIdx
  const uci = `${FILES[ff]}${rr}${FILES[ff]}8`
  const after = play(g, uci)
  if (after && after.isCheckmate()) { dbgC.mate++; (globalThis.__cf ??= new Set()); if (!globalThis.__cf.has(fen)) globalThis.__cf.add(fen); addPuzzle(fen, uci, 'mat en 1', 'facile') }
  else { rej.candidate++; skipped++ }
}

// ——— Motif 2 : mat au coin appuyé (dame/tour + roi protecteur) ———
function coin() {
  const grid = newGrid()
  const left = rnd() < 0.5
  const kf = left ? 0 : 7
  put(grid, 0, kf, 'k')
  if (rnd() < 0.3) {
    const f = left ? 2 + Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 3)
    if (emptyAt(grid, 0, f)) put(grid, 0, f, pick(['r', 'n']))
  }
  put(grid, 2, left ? 1 : 6, 'K')
  const ff = Math.floor(rnd() * 8)
  const rIdx = 8 - randRank(1, 7)
  if (!emptyAt(grid, rIdx, ff)) { skipped++; return }
  const piece = rnd() < 0.8 ? 'Q' : 'R'
  put(grid, rIdx, ff, piece)
  const fen = toFen(grid)
  const g = legalWhite(fen)
  if (!g) return
  const rr = 8 - rIdx
  const target = left ? 'a7' : 'h7'
  const uci = `${FILES[ff]}${rr}${target}`
  const after = play(g, uci)
  if (after && after.isCheckmate()) addPuzzle(fen, uci, 'mat en 1', 'moyen')
  else { rej.candidate++; skipped++ }
}

// ——— Motif 3 : promotion décisive (avec échec, parfois mat) ———
function promotion() {
  const grid = newGrid()
  const pf = Math.floor(rnd() * 8)
  const kf = Math.floor(rnd() * 8)
  put(grid, 0, kf, 'k')
  if (rnd() < 0.3) {
    const f = (kf + pick([-2, -1, 1, 2]) + 8) % 8
    if (emptyAt(grid, 0, f)) put(grid, 0, f, pick(['r', 'n', 'b']))
  }
  put(grid, 1, pf, 'P')
  const kkf = Math.max(0, Math.min(7, pf + (rnd() < 0.5 ? -1 : 1)))
  put(grid, 2, kkf, 'K')
  if (rnd() < 0.4) {
    const f = Math.floor(rnd() * 8)
    if (emptyAt(grid, 2, f)) put(grid, 2, f, pick(['B', 'N', 'R']))
  }
  if (rnd() < 0.25) {
    const f = Math.floor(rnd() * 8)
    if (emptyAt(grid, 6, f)) put(grid, 6, f, pick(['P', 'R', 'N']))
  }
  const fen = toFen(grid)
  const g = legalWhite(fen)
  if (!g) return
  const uci = `${FILES[pf]}7${FILES[pf]}8q`
  const after = play(g, uci)
  if (after && after.isCheck()) {
    addPuzzle(fen, uci, 'promotion', after.isCheckmate() ? 'moyen' : 'facile')
  } else { rej.candidate++; skipped++ }
}

// ——— Motif 4 : fourchette de cavalier (roi + dame noirs sur la rangée 8) ———
function fourchette() {
  const kf = Math.floor(rnd() * 8)
  const qf = (kf + pick([2, 4, 6])) % 8
  if (qf === kf) return
  // case(s) cible(s) à distance de cavalier du roi ET de la dame
  const targets = []
  for (let f = 0; f < 8; f++) {
    for (let r = 3; r <= 7; r++) {
      const dk = [Math.abs(f - kf), Math.abs(r - 8)].sort((a, b) => a - b).join(',')
      const dq = [Math.abs(f - qf), Math.abs(r - 8)].sort((a, b) => a - b).join(',')
      if (dk === '1,2' && dq === '1,2') targets.push([f, r])
    }
  }
  if (!targets.length) { rej.noTarget++; skipped++; return }
  const [tf, tr] = pick(targets)
  // case de départ du cavalier : à un saut de cavalier de la cible
  const starts = []
  for (let f = 0; f < 8; f++) {
    for (let r = 1; r <= 6; r++) {
      const d = [Math.abs(f - tf), Math.abs(r - tr)].sort((a, b) => a - b).join(',')
      if (d === '1,2') starts.push([f, r])
    }
  }
  if (!starts.length) { rej.noTarget++; skipped++; return }
  const [sf, sr] = pick(starts)
  const grid = newGrid()
  put(grid, 0, kf, 'k')
  put(grid, 0, qf, 'q')
  put(grid, 8 - sr, sf, 'N')
  const kfW = Math.floor(rnd() * 8)
  if (!emptyAt(grid, 7, kfW) && !emptyAt(grid, 6, kfW)) { skipped++; return }
  put(grid, 7, kfW, 'K')
  const fen = toFen(grid)
  const g = legalWhite(fen)
  if (!g) return
  const uci = `${FILES[sf]}${sr}${FILES[tf]}${tr}`
  const after = play(g, uci)
  if (!after) { rej.candidate++; skipped++; return }
  // La fourchette est confirmée si le cavalier (sur sa case cible) donne
  // échec au roi ET attaque la dame en même temps (distance de cavalier).
  const dQ = [Math.abs(tf - qf), Math.abs(tr - 8)].sort((a, b) => a - b).join(',')
  if (after.isCheck() && dQ === '1,2') addPuzzle(fen, uci, 'fourchette', 'moyen')
  else { rej.candidate++; skipped++ }
}

globalThis.__dbg=[]
let attempts = 0
const MAX_ATTEMPTS = TOTAL * 40
while (entries.length < TOTAL && attempts < MAX_ATTEMPTS) {
  attempts++
  const t = rnd()
  if (t < 0.5) couloir()
  else if (t < 0.68) coin()
  else if (t < 0.84) promotion()
  else fourchette()
}

const id = (i) => `x${String(i + 1).padStart(4, '0')}`
const lines = entries.map((e, i) => `${id(i)}|${e.fen}|${e.uci}|${e.theme}|${e.difficulty}`)
const themeDesc = {
  'mat en 1': 'Trouvez le coup qui mate immédiatement.',
  'fourchette': 'Le cavalier peut frapper plusieurs cibles : trouvez la case d’atterrissage.',
  'promotion': 'Le pion est proche du bout : poussez-le et transformez-le en avantage.',
}
const out = `/**
 * ${entries.length} problèmes supplémentaires générés (scripts/generate-extra-puzzles.mjs)
 * et validés par chess.js : chaque position est légale, chaque coup est joué
 * et le motif est confirmé (mat, échec, fourchette). Format compact
 * « id|fen|uci|theme|difficulty », décompacté par expandPuzzleBank().
 * Généré automatiquement : ne pas éditer à la main.
 */

export interface Puzzle {
  id: string
  title: string
  fen: string
  turn: 'w' | 'b'
  solution: string[]
  theme: string
  difficulty: string
  description: string
  source: string
}

const BANK_LINES = [
${lines.map((l) => `  '${l}',`).join('\n')}
]

const THEME_TITLES: Record<string, string> = {
  'mat en 1': 'Mat en un coup',
  'fourchette': 'Fourchette de cavalier',
  'promotion': 'Promotion décisive',
}

const THEME_DESC: Record<string, string> = {
${Object.entries(themeDesc).map(([k, v]) => `  '${k}': '${v}',`).join('\n')}
}

/** Décompaction de la banque compacte en puzzles complets. */
export function expandPuzzleBank(): Puzzle[] {
  return BANK_LINES.map((line) => {
    const [id, fen, uci, theme, difficulty] = line.split('|')
    return {
      id,
      title: THEME_TITLES[theme] ?? 'Problème',
      fen,
      turn: 'w' as const,
      solution: [uci],
      theme,
      difficulty,
      description: THEME_DESC[theme] ?? 'Trouvez le meilleur coup.',
      source: 'generated-v2',
    }
  })
}

export const EXTRA_PUZZLES: Puzzle[] = expandPuzzleBank()
`
writeFileSync('src/data/puzzleBank.ts', out)
console.error('DBGC', JSON.stringify(dbgC), 'uniqueCouloirMates', (globalThis.__cf ?? new Set()).size)
console.log(`OK : ${entries.length} puzzles — ${JSON.stringify(counts)} ; rejets : ${skipped} ${JSON.stringify(rej)} ; tentatives : ${attempts}`)
