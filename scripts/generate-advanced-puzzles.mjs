/**
 * Génère des puzzles avancés (mat forcé en 2 ou 3 coups) par composition
 * aléatoire, puis VÉRIFIE chaque ligne avec un solveur négamax.
 *
 * Sortie : /tmp/advanced-puzzles.json — à relire avant intégration.
 * Usage : node scripts/generate-advanced-puzzles.mjs [nombre=24]
 */
import { Chess } from 'chess.js'
import { writeFileSync } from 'fs'

const TARGET = Number(process.argv[2] ?? 24)
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
let seed = 20261215
const rnd = () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = (a) => a[Math.floor(rnd() * a.length)]
const sq = () => pick(FILES) + (1 + Math.floor(rnd() * 8))

const INF = 999
function solve(game, depth, memo) {
  if (game.isCheckmate()) return game.turn() === 'w' ? INF : { d: 0, line: [] }
  if (game.isDraw() || depth === 0) return { d: INF, line: [] }
  const key = game.fen() + '|' + depth
  if (memo.has(key)) return memo.get(key)
  const white = game.turn() === 'w'
  let best = { d: INF, line: [] }
  for (const mv of game.moves({ verbose: true })) {
    const child = new Chess(game.fen())
    child.move(mv)
    const sub = solve(child, depth - 1, memo)
    const d = sub.d === INF ? INF : sub.d + 1
    if (white) {
      if (d < best.d) best = { d, line: [mv, ...sub.line] }
    } else {
      if (d > best.d) best = { d, line: [mv, ...sub.line] }
      if (best.d === INF) break
    }
  }
  memo.set(key, best)
  return best
}

function place(grid, square, piece) {
  const f = FILES.indexOf(square[0])
  const r = 8 - Number(square[1])
  grid[r][f] = piece
}
function toFen(grid) {
  return grid.map((row) => {
    let out = '', empty = 0
    for (const c of row) {
      if (!c) { empty++; continue }
      if (empty) { out += empty; empty = 0 }
      out += c
    }
    return out + (empty ? empty : '')
  }).join('/') + ' w - - 0 1'
}

function candidate() {
  const grid = Array.from({ length: 8 }, () => new Array(8).fill(''))
  const bk = sq()
  place(grid, bk, 'k')
  let wk = sq()
  for (let i = 0; i < 50; i++) {
    const wf = FILES.indexOf(wk[0]), wr = 8 - Number(wk[1])
    const bf = FILES.indexOf(bk[0]), br = 8 - Number(bk[1])
    if (Math.abs(wf - bf) > 1 || Math.abs(wr - br) > 1) break
    wk = sq()
  }
  place(grid, wk, 'K')
  const used = new Set([wk, bk])
  const put = (piece, n) => {
    for (let k = 0; k < n; k++) {
      let s = sq()
      for (let i = 0; i < 30 && used.has(s); i++) s = sq()
      used.add(s); place(grid, s, piece)
    }
  }
  put('Q', 1)
  put('R', 1)
  // Matériel noir : rend les mats moins triviaux que « dame seule ».
  put('p', 1 + Math.floor(rnd() * 3))
  if (rnd() < 0.5) put('r', 1)
  else if (rnd() < 0.5) put('b', 1)
  return toFen(grid)
}

const found = []
const seen = new Set()
let tries = 0
while (found.length < TARGET && tries < 4000) {
  tries++
  const fen = candidate()
  if (seen.has(fen)) continue
  seen.add(fen)
  let g
  try { g = new Chess(fen) } catch { continue }
  // Position légale : le camp qui ne joue pas ne doit pas être en échec.
  const parts = fen.split(' '); parts[1] = 'b'
  let flipped
  try { flipped = new Chess(parts.join(' ')) } catch { continue }
  if (flipped.inCheck()) continue
  if (g.isGameOver() || g.isCheck()) continue
  const memo = new Map()
  const res = solve(g, 5, memo)
  if (res.d !== 3 && res.d !== 5) continue
  // Pas de mat immédiat : les puzzles « pas simples » commencent au 2e coup.
  const mate1 = g.moves({ verbose: true }).some((mv) => {
    g.move(mv); const yes = g.isCheckmate(); g.undo(); return yes
  })
  if (mate1) continue
  const uci = res.line.map((m) => m.from + m.to + (m.promotion ?? '')).join(' ')
  const sans = (() => {
    const r = new Chess(fen); const out = []
    for (const m of res.line) { r.move(m); out.push(m.san) }
    return out
  })()
  found.push({ fen, plies: res.d, uci, sans })
  console.log(`#${found.length} mat en ${Math.ceil(res.d / 2)} — ${sans.join(' ')}`)
}

writeFileSync('/tmp/advanced-puzzles.json', JSON.stringify(found, null, 2))
console.log(`\n${found.length} puzzles avancés générés (${tries} essais)`)
