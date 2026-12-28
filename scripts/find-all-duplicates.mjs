/**
 * Analyseur de doublons entre les banques de puzzles.
 *
 * Parses les quatre banques (builtin, generated, extra, lichess) et signale :
 * - les doublons de position (clé FEN = 4 premiers champs) intra-banque ;
 * - les doublons de position inter-banques ;
 * - les doublons d'identifiants.
 *
 * Usage : node scripts/find-all-duplicates.mjs
 * Code de sortie toujours 0 : c'est un rapport, pas un garde-fou.
 * Les garde-fous sont dans src/data/puzzles.test.ts (unicité).
 */
import { readFileSync } from 'fs'

const fenKey = (fen) => fen.split(' ').slice(0, 4).join(' ')

/** Extrait le tableau JSON d'un fichier `export const X: ...[] = [ ... ]`. */
function readJsonArray(path, marker) {
  const src = readFileSync(path, 'utf-8')
  const start = src.indexOf(marker)
  if (start < 0) throw new Error(`marqueur introuvable dans ${path}: ${marker}`)
  const jsonStart = start + marker.length
  const jsonEnd = src.lastIndexOf(']')
  return JSON.parse(src.slice(jsonStart, jsonEnd + 1))
}

function loadBanks() {
  const banks = new Map()

  // builtin : format TS à clés non quotées
  const builtinSrc = readFileSync('src/data/puzzles.ts', 'utf-8')
  banks.set(
    'builtin',
    [...builtinSrc.matchAll(/id: '(p\d+)'[\s\S]*?fen: '([^']+)'/g)].map((m) => ({ id: m[1], fen: m[2] })),
  )

  // generated / lichess : tableaux JSON
  banks.set(
    'generated',
    readJsonArray('src/data/generatedPuzzles.ts', 'export const GENERATED_PUZZLES: Puzzle[] = ').map((p) => ({
      id: p.id,
      fen: p.fen,
    })),
  )
  banks.set(
    'lichess',
    readJsonArray('src/data/lichessPuzzles.ts', 'export const LICHESS_PUZZLES: LichessPuzzle[] = ').map((p) => ({
      id: p.id,
      fen: p.fen,
    })),
  )

  // extra : lignes compactes « id|fen|uci|theme|difficulty »
  const bankSrc = readFileSync('src/data/puzzleBank.ts', 'utf-8')
  banks.set(
    'extra',
    [...bankSrc.matchAll(/'(x\d+)\|([^|]+)\|[^']*'/g)].map((m) => ({ id: m[1], fen: m[2] })),
  )

  return banks
}

const banks = loadBanks()

console.log('Banques chargées :')
for (const [name, entries] of banks) console.log(`  ${name}: ${entries.length} puzzles`)

// Doublons de position
const byFen = new Map()
for (const [bank, entries] of banks) {
  for (const e of entries) {
    const key = fenKey(e.fen)
    if (!byFen.has(key)) byFen.set(key, [])
    byFen.get(key).push({ bank, id: e.id })
  }
}

let intraGroups = 0
let intraEntries = 0
const interGroups = []
for (const [key, list] of byFen) {
  if (list.length < 2) continue
  const banksInvolved = new Set(list.map((e) => e.bank))
  if (banksInvolved.size === 1) {
    intraGroups++
    intraEntries += list.length
  } else {
    interGroups.push({ key, list })
  }
}

console.log(`\nDoublons de position INTRA-banque : ${intraGroups} groupes (${intraEntries} entrées)`)
let shownIntra = 0
for (const [key, list] of byFen) {
  if (list.length > 1 && new Set(list.map((e) => e.bank)).size === 1) {
    if (shownIntra < 20) console.log(`  [${list[0].bank}] ${key} => ${list.map((e) => e.id).join(', ')}`)
    shownIntra++
  }
}
if (intraGroups > 20) console.log(`  … (${intraGroups - 20} autres groupes non affichés)`)

console.log(`\nDoublons de position INTER-banques : ${interGroups.length} groupes`)
for (const { key, list } of interGroups) {
  console.log(`  ${key} => ${list.map((e) => `${e.bank}:${e.id}`).join(' | ')}`)
}

// Doublons d'identifiants
const byId = new Map()
for (const [bank, entries] of banks) {
  for (const e of entries) {
    if (!byId.has(e.id)) byId.set(e.id, [])
    byId.get(e.id).push(bank)
  }
}
const idDups = [...byId.entries()].filter(([, banks]) => banks.length > 1)
console.log(`\nDoublons d'identifiants : ${idDups.length}`)
for (const [id, banks] of idDups) console.log(`  ${id} (${banks.join(', ')})`)
