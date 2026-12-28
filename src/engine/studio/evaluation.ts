/**
 * Studio Engine — évaluation positionnelle.
 *
 * Score en centipawns du point de vue des blancs. Évaluation **taperée** :
 * les termes de milieu de jeu et de finale sont interpolés selon le matériel
 * non-pion restant. Aucune règle dupliquée : la position vient de chess.js.
 *
 * Termes réels, tous mesurables :
 *  - matériel + piece-square tables (perspective blanche, miroir pour les noirs) ;
 *  - structure de pions : doublés, isolés, liés, passés (bonus par rangée) ;
 *  - paire de fous, tours sur colonnes ouvertes / semi-ouvertes / 7e rangée ;
 *  - sécurité du roi : bouclier, colonnes ouvertes, PST de roi taperée ;
 *  - mobilité légale, contrôle du centre, activité des pièces avancées ;
 *  - mop-up roi + pièce contre roi seul, pour convertir les finales.
 */
import { Chess } from 'chess.js'
import type { EvalWeights } from './types'
import { PERSONALITY_WEIGHTS, PIECE_VALUES } from './types'

// PIECE_VALUES vit désormais dans types.ts (partagé avec la recherche) ;
// il reste ré-exporté ici pour les consommateurs historiques de evaluation.ts.
export { PIECE_VALUES } from './types'

/** Tables du point de vue des blancs, index 0 = a1, index 63 = h8. */
const PST_PAWN = [
  0, 0, 0, 0, 0, 0, 0, 0,
  5, 10, 10, -20, -20, 10, 10, 5,
  5, -5, -10, 0, 0, -10, -5, 5,
  0, 0, 0, 20, 20, 0, 0, 0,
  5, 5, 10, 25, 25, 10, 5, 5,
  10, 10, 20, 30, 30, 20, 10, 10,
  50, 50, 50, 50, 50, 50, 50, 50,
  0, 0, 0, 0, 0, 0, 0, 0,
]
const PST_KNIGHT = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
]
const PST_BISHOP = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10,
  -10, 0, 10, 10, 10, 10, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
]
const PST_ROOK = [
  0, 0, 0, 0, 0, 0, 0, 0,
  5, 10, 10, 10, 10, 10, 10, 5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 0, 5, 5, 0, 0, 0,
]
const PST_QUEEN = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 5, 5, 5, 0, -5,
  0, 0, 5, 5, 5, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
]
const PST_KING_MG = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
]
const PST_KING_EG = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50,
]

const PASSED_BONUS = [0, 5, 10, 20, 35, 60, 100, 0]

type BoardCell = { square: string; type: string; color: 'w' | 'b' } | null

/** Index PST d'une case pour les blancs (a1 = 0). */
function whiteIndex(r: number, f: number): number {
  return (7 - r) * 8 + f
}
/** Index PST miroir pour les noirs. */
function blackIndex(r: number, f: number): number {
  return r * 8 + f
}

interface PawnInfo {
  files: { w: number[]; b: number[] }
  ranks: Record<'w' | 'b', number[][]>
}

/** Recense les pions par fichier et leurs rangs (board row). */
function pawnInfo(board: BoardCell[][]): PawnInfo {
  const files = { w: new Array(8).fill(0), b: new Array(8).fill(0) }
  const ranks = { w: Array.from({ length: 8 }, () => [] as number[]), b: Array.from({ length: 8 }, () => [] as number[]) }
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f]
      if (p && p.type === 'p') {
        files[p.color][f]++
        ranks[p.color][f].push(r)
      }
    }
  }
  return { files, ranks }
}

/** Un pion est passé si aucun pion adverse ne le précède sur sa colonne/adjacentes. */
function isPassed(board: BoardCell[][], r: number, f: number, color: 'w' | 'b'): boolean {
  const step = color === 'w' ? -1 : 1
  for (let rr = r + step; rr >= 0 && rr < 8; rr += step) {
    for (const df of [-1, 0, 1]) {
      const nf = f + df
      if (nf < 0 || nf > 7) continue
      const q = board[rr][nf]
      if (q && q.type === 'p' && q.color !== color) return false
    }
  }
  return true
}

/** Nombre de pièces non-pionnes : sert à interpoler milieu de jeu / finale. */
function phaseOf(board: BoardCell[][]): number {
  let nonPawn = 0
  for (const row of board) {
    for (const p of row) {
      if (p && p.type !== 'p' && p.type !== 'k') nonPawn += PIECE_VALUES[p.type] ?? 0
    }
  }
  return Math.min(1, nonPawn / 6000)
}

/** Compte les cases attaquées par un camp (mobilité pseudo-légale, sans
 * génération de coups : assez rapide pour être évalué à chaque feuille). */
function pseudoMobility(board: BoardCell[][], color: 'w' | 'b'): number {
  let total = 0
  const enemy = color === 'w' ? 'b' : 'w'
  const on = (r: number, f: number) => r >= 0 && r < 8 && f >= 0 && f < 8
  const knight = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
  const king = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]
  const rays = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f]
      if (!p || p.color !== color) continue
      if (p.type === 'n') {
        for (const [dr, df] of knight) {
          const nr = r + dr, nf = f + df
          if (!on(nr, nf)) continue
          const q = board[nr][nf]
          if (!q || q.color === enemy) total++
        }
      } else if (p.type === 'k') {
        for (const [dr, df] of king) {
          const nr = r + dr, nf = f + df
          if (!on(nr, nf)) continue
          const q = board[nr][nf]
          if (!q || q.color === enemy) total++
        }
      } else if (p.type === 'p') {
        const step = color === 'w' ? -1 : 1
        const start = color === 'w' ? 6 : 1
        if (on(r + step, f) && !board[r + step][f]) {
          total++
          if (r === start && on(r + 2 * step, f) && !board[r + 2 * step][f]) total++
        }
        for (const df of [-1, 1]) {
          const nr = r + step, nf = f + df
          if (on(nr, nf) && board[nr][nf]?.color === enemy) total++
        }
      } else {
        const dirs = p.type === 'b' ? rays.slice(4) : p.type === 'r' ? rays.slice(0, 4) : rays
        for (const [dr, df] of dirs) {
          let nr = r + dr, nf = f + df
          while (on(nr, nf)) {
            const q = board[nr][nf]
            if (!q) total++
            else {
              if (q.color === enemy) total++
              break
            }
            nr += dr
            nf += df
          }
        }
      }
    }
  }
  return total
}

/** Évalue la position (cp, perspective blanche).
 * Détection terminale par défaut : un appel `evaluate(game)` note toujours
 * mat (±100000 cp) ou nulle (0), jamais une position déjà perdue par
 * heuristique. `assumePlayable` est réservé au cœur de recherche, qui a déjà
 * écarté mat/pat avant d'évaluer et ne peut pas payer une génération de coups
 * à chaque feuille.
 */
export function evaluate(
  game: Chess,
  weights?: EvalWeights,
  rng?: () => number,
  withMobility = true,
  options: { assumePlayable?: boolean } = {},
): number {
  const w = weights ?? PERSONALITY_WEIGHTS.equilibre
  if (!options.assumePlayable) {
    const moves = game.moves()
    if (moves.length === 0) return game.isCheck() ? (game.turn() === 'w' ? -100000 : 100000) : 0
    if (game.isDraw()) return 0
  }

  const board = game.board() as unknown as BoardCell[][]
  const pawns = pawnInfo(board)
  const phase = phaseOf(board)
  // Mobilité pseudo-légale des deux camps : calculée sur le plateau (pas de
  // game.moves()), assez peu coûteuse pour chaque feuille. `withMobility`
  // permet de l'exclure explicitement (défaut : true, comportement historique).
  const mobility = withMobility ? pseudoMobility(board, 'w') - pseudoMobility(board, 'b') : 0
  let score = 0
  let whiteMaterial = 0, blackMaterial = 0
  let whiteKing: { r: number; f: number } | null = null
  let blackKing: { r: number; f: number } | null = null
  let whiteBishops = 0, blackBishops = 0

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f]
      if (!p) continue
      const sign = p.color === 'w' ? 1 : -1
      const idx = p.color === 'w' ? whiteIndex(r, f) : blackIndex(r, f)

      if (p.type !== 'k') {
        if (p.color === 'w') whiteMaterial += PIECE_VALUES[p.type] ?? 0
        else blackMaterial += PIECE_VALUES[p.type] ?? 0
      } else if (p.color === 'w') whiteKing = { r, f }
      else blackKing = { r, f }

      switch (p.type) {
        case 'p': {
          score += sign * w.material * (PIECE_VALUES.p + PST_PAWN[idx])
          const fileCount = pawns.files[p.color][f]
          const ownFiles = pawns.files[p.color]
          const neighbor = (ownFiles[f - 1] ?? 0) + (ownFiles[f + 1] ?? 0)
          if (fileCount > 1) score -= sign * 12 * w.pawnStructure
          if (neighbor === 0) score -= sign * 14 * w.pawnStructure
          if (neighbor > 0) score += sign * 6 * w.pawnStructure
          if (isPassed(board, r, f, p.color)) {
            const progress = p.color === 'w' ? 6 - r : r - 1
            score += sign * PASSED_BONUS[Math.max(0, Math.min(6, progress))] * w.pawnStructure
          }
          break
        }
        case 'n':
          score += sign * w.material * (PIECE_VALUES.n + PST_KNIGHT[idx])
          break
        case 'b':
          score += sign * w.material * (PIECE_VALUES.b + PST_BISHOP[idx])
          if (p.color === 'w') whiteBishops++
          else blackBishops++
          break
        case 'r': {
          score += sign * w.material * (PIECE_VALUES.r + PST_ROOK[idx])
          const ownPawns = pawns.files[p.color][f]
          const enemyPawns = pawns.files[p.color === 'w' ? 'b' : 'w'][f]
          if (ownPawns === 0) score += sign * (enemyPawns === 0 ? 18 : 8) * w.pieceActivity
          // Tour sur la 7e rangée adverse.
          if (p.color === 'w' ? r === 1 : r === 6) score += sign * 18 * w.pieceActivity
          break
        }
        case 'q':
          score += sign * w.material * (PIECE_VALUES.q + PST_QUEEN[idx])
          break
        case 'k': {
          const kingPst = PST_KING_MG[idx] * phase + PST_KING_EG[idx] * (1 - phase)
          score += sign * kingPst * (w.kingSafety / 10)
          // Bouclier de pions devant le roi.
          const shieldRank = p.color === 'w' ? r - 1 : r + 1
          if (shieldRank >= 0 && shieldRank < 8) {
            for (const df of [-1, 0, 1]) {
              const nf = f + df
              if (nf < 0 || nf > 7) continue
              const s = board[shieldRank][nf]
              if (s && s.type === 'p' && s.color === p.color) score += sign * w.kingSafety
              else score -= sign * (w.kingSafety / 3)
            }
          }
          // Colonnes ouvertes à proximité du roi : danger réel.
          for (const df of [-1, 0, 1]) {
            const nf = f + df
            if (nf < 0 || nf > 7) continue
            if (pawns.files[p.color][nf] === 0) {
              score -= sign * 10 * (w.kingSafety / 10)
            }
          }
          break
        }
      }

      if ((f === 3 || f === 4) && (r === 3 || r === 4)) score += sign * w.center
      if (p.type !== 'k' && p.type !== 'p') {
        const adv = p.color === 'w' ? r : 7 - r
        if (adv <= 3) score += sign * w.attack * (4 - adv)
      }
    }
  }

  if (whiteBishops >= 2) score += 30 * w.material
  if (blackBishops >= 2) score -= 30 * w.material

  // La mobilité est optionnelle : elle est calculée pour l'interface, pas
  // dans chaque feuille de recherche (coût de génération des coups légaux).
  score += mobility * w.mobility
  // Petit tempo : le camp au trait a un léger avantage initiatif.
  score += game.turn() === 'w' ? 8 : -8

  // Mop-up : pousser le roi faible vers le bord, rapprocher le roi fort.
  // Sans ce terme, une dame de plus peut répéter la position jusqu'à la nulle.
  const materialDiff = whiteMaterial - blackMaterial
  const weakerMaterial = materialDiff > 0 ? blackMaterial : whiteMaterial
  if (Math.abs(materialDiff) >= 500 && weakerMaterial <= 100 && whiteKing && blackKing) {
    const strongIsWhite = materialDiff > 0
    const strongSign = strongIsWhite ? 1 : -1
    const weakKing = strongIsWhite ? blackKing : whiteKing
    const strongKing = strongIsWhite ? whiteKing : blackKing
    const edgeDistance = Math.min(weakKing.f, 7 - weakKing.f, weakKing.r, 7 - weakKing.r)
    const kingDistance = Math.abs(strongKing.f - weakKing.f) + Math.abs(strongKing.r - weakKing.r)
    score += strongSign * ((3 - edgeDistance) * 70 - kingDistance * 25)
  }

  if (w.noise > 0 && rng) score += (rng() - 0.5) * 2 * w.noise

  return Math.round(score)
}
