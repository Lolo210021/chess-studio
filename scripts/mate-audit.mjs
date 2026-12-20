/**
 * Outil d’audit : cherche le mat forcé le plus court dans une petite position
 * et imprime la variante principale. Utilisé pour vérifier les puzzles avancés.
 *
 * Usage : node scripts/mate-audit.mjs "FEN" [profondeur=9]
 */
import { Chess } from 'chess.js'

const fen = process.argv[2]
const maxDepth = Number(process.argv[3] ?? 9)
if (!fen) {
  console.error('Usage : node scripts/mate-audit.mjs "FEN" [profondeur]')
  process.exit(1)
}

const INF = 999
const memo = new Map()

function solve(game, depth) {
  if (game.isCheckmate()) return game.turn() === 'w' ? INF : { d: 0, line: [] }
  if (game.isDraw() || depth === 0) return { d: INF, line: [] }
  const key = game.fen() + '|' + depth
  if (memo.has(key)) return memo.get(key)

  const moves = game.moves({ verbose: true })
  const white = game.turn() === 'w'
  let best = { d: INF, line: [] }
  for (const mv of moves) {
    const child = new Chess(game.fen())
    child.move(mv)
    const sub = solve(child, depth - 1)
    const d = sub.d === INF ? INF : sub.d + 1
    if (white) {
      if (d < best.d) best = { d, line: [mv, ...sub.line] }
    } else {
      // Noir : la défense choisit la ligne qui survit le plus longtemps.
      if (d > best.d) best = { d, line: [mv, ...sub.line] }
      if (best.d === INF) break
    }
  }
  memo.set(key, best)
  return best
}

const g = new Chess(fen)
if (g.turn() !== 'w') {
  console.error('Le trait doit être aux blancs.')
  process.exit(2)
}
const res = solve(g, maxDepth)
if (res.d === INF) {
  console.log('Aucun mat forcé trouvé à cette profondeur.')
  process.exit(0)
}
console.log(`MAT forcé en ${res.d} plies (${Math.ceil(res.d / 2)} coups)`)
const replay = new Chess(fen)
for (const mv of res.line) {
  replay.move(mv)
  console.log(replay.history().length + '. ' + mv.san)
}
console.log('UCI:', res.line.map((m) => m.from + m.to + (m.promotion ?? '')).join(' '))
