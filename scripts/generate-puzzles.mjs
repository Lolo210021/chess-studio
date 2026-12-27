/**
 * Générateur de problèmes : construit des positions à partir de motifs
 * classiques et VALIDE chaque puzzle avec chess.js (FEN légal, coups
 * jouables, mat confirmé pour les mats). Sortie : src/data/generatedPuzzles.ts
 *
 * Une solution est une liste d'UCI complets ('a1a8', 'g7g8q').
 * Les motifs invalides sont signalés et ignorés (comptés à part).
 */
import { Chess } from 'chess.js'
import { writeFileSync } from 'fs'

const puzzles = []
let n = 0
const failed = []

const rowToFen = (cells) => {
  let out = '', empty = 0
  for (const c of cells) {
    if (!c) empty++
    else { if (empty) { out += empty; empty = 0 } out += c.color === 'w' ? c.type.toUpperCase() : c.type }
  }
  if (empty) out += empty
  return out || '8'
}
const emptyRow = () => new Array(8).fill(null)
const put = (row, file, type, color = 'w') => { row[file.charCodeAt(0) - 97] = { color, type } }
const fenFrom = (rows) => `${rows.join('/')} w - - 0 1`
const board = (map) => {
  // map : { rank: rowArray } — les rangées absentes sont vides
  const rows = []
  for (let r = 8; r >= 1; r--) {
    const v = map[r]
    rows.push(typeof v === 'string' ? v : rowToFen(v || emptyRow()))
  }
  return fenFrom(rows)
}
const tryPush = (title, fen, solution, theme, difficulty, description, isMate = false) => {
  try {
    push(title, fen, solution, theme, difficulty, description, isMate)
  } catch (e) {
    failed.push(`${title} — ${e.message} (${fen})`)
  }
}

const push = (title, fen, solution, theme, difficulty, description, isMate = false) => {
  let g
  try { g = new Chess(fen) } catch { throw new Error(`FEN invalide`) }
  if (g.turn() !== 'w') throw new Error('trait')
  // Vérifie que la position de départ n'est pas déjà un échec sur le roi noir
  // (accepté) ni sur le roi blanc (interdit).
  const probe = new Chess(fen)
  if (probe.isGameOver()) throw new Error('partie déjà finie')
  // Le camp qui ne doit pas jouer ne peut pas être en échec (position impossible).
  const other = probe.turn() === 'w' ? 'b' : 'w'
  const fields = fen.split(' ')
  fields[1] = other
  if (new Chess(fields.join(' ')).inCheck()) throw new Error('roi adverse en échec')
  const played = []
  for (const u of solution) {
    const mv = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined })
    if (!mv) throw new Error(`coup illégal ${u}`)
    played.push(mv.san)
  }
  if (isMate && !g.isCheckmate()) throw new Error(`pas mat (coups : ${played.join(' ')})`)
  n++
  puzzles.push({ id: `g${String(n).padStart(3, '0')}`, title, fen, turn: 'w', solution, theme, difficulty, description, source: 'builtin' })
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

// Place une pièce depuis une notation de case ('h1') : retourne une rangée FEN
const sqRow = (u, type, color = 'w') => {
  const r = emptyRow()
  put(r, u[0], type, color)
  return { rank: parseInt(u[1]), row: r }
}
const withSq = (map, u, type, color = 'w') => {
  const { rank, row } = sqRow(u, type, color)
  map[rank] = row
  return map
}

// ============ A. Mat de la dernière rangée (Kg8, pions f7 g7 h7) ============
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const r1 = emptyRow(); put(r1, f, 'r'); put(r1, 'g', 'k')
  tryPush(`Mat du couloir (tour ${f}1)`, board({ 8: '6k1', 7: '5ppp', 1: r1 }),
    [f + '1' + f + '8'], 'mat en 1', 'facile', 'Le roi noir est bloqué par ses propres pions : la tour file et mate.', true)
}
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const r1 = emptyRow(); put(r1, f, 'q'); put(r1, 'g', 'k')
  tryPush(`Mat du couloir (dame ${f}1)`, board({ 8: '6k1', 7: '5ppp', 1: r1 }),
    [f + '1' + f + '8'], 'mat en 1', 'facile', 'La dame file sur la dernière rangée : mat du couloir.', true)
}
// Variante avec roi blanc g6 couvrant f7 (pions g7 h7)
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const r1 = emptyRow(); put(r1, f, 'r')
  const r6 = emptyRow(); put(r6, 'g', 'k')
  tryPush(`Couloir, roi couvre f7 (tour ${f}1)`, board({ 8: '6k1', 7: '6p1', 6: r6, 1: r1 }),
    [f + '1' + f + '8'], 'mat en 1', 'moyen', 'Le roi blanc couvre f7 : la rangée 8 est fatale.', true)
}

// ============ B. Mat au coin (Ka8, pions a7 b7) ============
for (const f of ['c', 'd', 'e', 'f', 'g']) {
  const r1 = emptyRow(); put(r1, f, 'r'); put(r1, 'h', 'k')
  tryPush(`Mat au coin (tour ${f}1)`, board({ 8: 'k7', 7: 'pp6', 1: r1 }),
    [f + '1' + f + '8'], 'mat en 1', 'facile', 'Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.', true)
}
for (const f of ['c', 'd', 'e', 'f', 'g']) {
  const r1 = emptyRow(); put(r1, f, 'q'); put(r1, 'h', 'k')
  tryPush(`Mat au coin (dame ${f}1)`, board({ 8: 'k7', 7: 'pp6', 1: r1 }),
    [f + '1' + f + '8'], 'mat en 1', 'facile', 'La dame file sur la 8e rangée : mat au coin.', true)
}

// ============ C. Dame + roi : mat au bord (Kh8 / Kb6 blanc) ============
// Qh7# appuyé par le roi g6 (aucun pion noir ne le menace ici)
for (const q of ['h1', 'h2', 'h3', 'h4', 'h5', 'b7', 'c7', 'd7', 'e7', 'f7', 'g7']) {
  tryPush(`Mat au bord (dame ${q})`, board(withSq({ 8: '7k', 6: '6K1' }, q, 'q')),
    [q + 'h7'], 'mat en 1', 'moyen', 'Le roi blanc protège la case h7 : la dame s’y installe et mate.', true)
}
// Miroir : Ka8, roi blanc b6, Qa7#
for (const q of ['a1', 'a2', 'a3', 'a4', 'a5', 'b7', 'c7', 'd7', 'e7', 'f7', 'g7']) {
  tryPush(`Mat au coin appuyé (dame ${q})`, board(withSq({ 8: 'k7', 6: '1K6' }, q, 'q')),
    [q + 'a7'], 'mat en 1', 'moyen', 'Le roi blanc protège a7 : la dame acheve au coin.', true)
}

// ============ D. Mat étouffé (Kh8, Rg8, cavalier → f7) ============
for (const [kstart, gpawn] of [['g5', true], ['e5', true], ['d6', true], ['h6', true], ['g5', true], ['e5', true], ['d6', true], ['h6', true]]) {
  const r8 = emptyRow(); put(r8, 'g', 'r', 'b'); put(r8, 'h', 'k', 'b')
  const r7 = emptyRow(); put(r7, 'h', 'p', 'b'); if (gpawn) put(r7, 'g', 'p', 'b')
  const rows = { 8: r8, 7: r7 }
  const fr = parseInt(kstart[1])
  const rf = emptyRow(); put(rf, kstart[0], 'n'); rows[fr] = rf
  const kw = emptyRow(); put(kw, 'b', 'k'); rows[1] = kw
  tryPush(`Mat étouffé (cavalier ${kstart}${gpawn ? '' : ', pion g7 absent'})`, board(rows),
    [kstart + 'f7'], 'mat en 1', 'moyen', 'Le roi noir est prisonnier de ses propres pièces : le cavalier achève.', true)
}
// Miroir : Ka8, Rb8, cavalier → c7
for (const [kstart, bpawn] of [['b5', true], ['d5', true], ['a6', true], ['e6', true], ['b5', true], ['d5', true], ['a6', true], ['e6', true]]) {
  const r8 = emptyRow(); put(r8, 'b', 'r', 'b'); put(r8, 'a', 'k', 'b')
  const r7 = emptyRow(); put(r7, 'a', 'p', 'b'); if (bpawn) put(r7, 'b', 'p', 'b')
  const rows = { 8: r8, 7: r7 }
  const fr = parseInt(kstart[1])
  const rf = emptyRow(); put(rf, kstart[0], 'n'); rows[fr] = rf
  const kw = emptyRow(); put(kw, 'g', 'k'); rows[1] = kw
  tryPush(`Mat étouffé miroir (cavalier ${kstart}${bpawn ? '' : ', pion b7 absent'})`, board(rows),
    [kstart + 'c7'], 'mat en 1', 'moyen', 'Version miroir du mat étouffé : le cavalier saute en c7.', true)
}

// ============ E. Mat arabe (cavalier f6 + tour → h7 ; miroir c6 → a7) ============
for (const rookStart of ['h1', 'h2', 'h4', 'h5', 'a7', 'b7', 'c7', 'd7', 'e7', 'g7']) {
  const r8 = emptyRow(); put(r8, 'h', 'k', 'b')
  const r6 = emptyRow(); put(r6, 'f', 'n')
  const rows = { 8: r8, 6: r6 }
  const fr = parseInt(rookStart[1])
  const rr = emptyRow(); put(rr, rookStart[0], 'r'); rows[fr] = rr
  const kw = emptyRow(); put(kw, 'd', 'k'); rows[4] = kw
  tryPush(`Mat arabe (tour ${rookStart})`, board(rows),
    [rookStart + 'h7'], 'mat en 1', 'moyen', 'La tour rejoint h7, protégée par le cavalier f6 : mat du bord.', true)
}
for (const rookStart of ['a1', 'a2', 'a4', 'a5', 'b7', 'c7', 'd7', 'e7', 'f7', 'g7']) {
  const r8 = emptyRow(); put(r8, 'a', 'k', 'b')
  const r6 = emptyRow(); put(r6, 'c', 'n')
  const rows = { 8: r8, 6: r6 }
  const fr = parseInt(rookStart[1])
  const rr = emptyRow(); put(rr, rookStart[0], 'r'); rows[fr] = rr
  const kw = emptyRow(); put(kw, 'e', 'k'); rows[4] = kw
  tryPush(`Mat arabe miroir (tour ${rookStart})`, board(rows),
    [rookStart + 'a7'], 'mat en 1', 'moyen', 'Miroir du mat arabe : la tour arrive en a7, protégée par le cavalier c6.', true)
}

// ============ F. Promotions mates ============
// Noir Kh8 ; blancs : pion g7 + roi soutenant la promotion.
for (const [kf, kr] of [['a', '2'], ['c', '2'], ['e', '2'], ['a', '3'], ['c', '3'], ['e', '3']]) {
  const r8 = emptyRow(); put(r8, 'h', 'k', 'b')
  const r7 = emptyRow(); put(r7, 'g', 'p')
  const rows = { 8: r8, 7: r7 }
  const rk = emptyRow(); put(rk, kf, 'k'); rows[parseInt(kr)] = rk
  const rr = emptyRow(); put(rr, 'g', 'r'); rows[1] = rr
  tryPush(`Promotion mat (roi ${kf}${kr})`, board(rows), ['g7g8q'], 'promotion', 'moyen',
    'La tour soutient la promotion : g8=D et mat.', true)
}
// Miroir : Noir Ka8, pion blanc b7, roi soutenant.
for (const [kf, kr] of [['h', '2'], ['f', '2'], ['d', '2'], ['h', '3'], ['f', '3'], ['d', '3']]) {
  const r8 = emptyRow(); put(r8, 'a', 'k', 'b')
  const r7 = emptyRow(); put(r7, 'b', 'p')
  const rows = { 8: r8, 7: r7 }
  const rk = emptyRow(); put(rk, kf, 'k'); rows[parseInt(kr)] = rk
  const rr = emptyRow(); put(rr, 'b', 'r'); rows[1] = rr
  tryPush(`Promotion mat miroir (roi ${kf}${kr})`, board(rows), ['b7b8q'], 'promotion', 'moyen',
    'La tour soutient la promotion : b8=D et mat.', true)
}
// Tour + pion : promotion en tour/dame selon le besoin
{
  const r8 = emptyRow(); put(r8, 'a', 'k', 'b')
  const r7 = emptyRow(); put(r7, 'a', 'p', 'b'); put(r7, 'c', 'p', 'b')
  const r2 = emptyRow(); put(r2, 'c', 'k')
  const r1 = emptyRow(); put(r1, 'b', 'r')
  tryPush('Promotion au coin', board({ 8: r8, 7: r7, 2: r2, 1: r1 }), ['b7c8n'], 'promotion', 'difficile',
    'Le pion file vers la case de promotion : le roi noir est dépassé.', false)
}

// ============ G. Prise de dame hangée (gains de matériel) ============
// Dame noire isolée (seul le roi noir est présent) : alignez une pièce blanche.
// Tours (alignement colonne, depuis la rangée 1) :
for (const [qf, qr] of [['a', '5'], ['c', '5'], ['d', '6'], ['e', '4'], ['f', '5'], ['g', '4']]) {
  const r8 = emptyRow(); put(r8, 'h', 'k', 'b')
  const rq = emptyRow(); put(rq, qf, 'q', 'b')
  const r1 = emptyRow(); put(r1, qf, 'r'); put(r1, 'h', 'k')
  tryPush(`Tour prend la dame (${qf}${qr})`, board({ 8: r8, [parseInt(qr)]: rq, 1: r1 }),
    [`${qf}1${qf}${qr}`], 'gain de matériel', 'facile',
    'La dame noire n’est pas défendue : prenez-la.')
}
// Tours (alignement rangée, depuis la colonne a ou h) :
for (const [qf, qr, rf] of [['b', '5', 'a'], ['c', '6', 'a'], ['d', '4', 'a'], ['e', '5', 'h'], ['f', '6', 'h'], ['g', '4', 'h']]) {
  const r8 = emptyRow(); put(r8, 'h', 'k', 'b')
  const rRow = emptyRow(); put(rRow, qf, 'q', 'b'); put(rRow, rf, 'r')
  const rr = emptyRow(); put(rr, 'h', 'k')
  tryPush(`Tour prend la dame en travers (${qf}${qr})`, board({ 8: r8, [parseInt(qr)]: rRow, 1: rr }),
    [`${rf}${qr}${qf}${qr}`], 'gain de matériel', 'facile',
    'La dame noire n’est pas défendue : la tour la cueille.')
}
// Fous (diagonales) :
for (const [qs, bs] of [['d5', 'b3'], ['e6', 'c4'], ['c6', 'a4'], ['f5', 'h3'], ['d4', 'f6'], ['e5', 'g7']]) {
  const r8 = emptyRow(); put(r8, 'h', 'k', 'b')
  const rows = { 8: r8, 1: (() => { const r = emptyRow(); put(r, 'h', 'k'); return r })() }
  const qRow = emptyRow(); put(qRow, qs[0], 'q', 'b'); rows[parseInt(qs[1])] = qRow
  const bRow = emptyRow(); put(bRow, bs[0], 'b'); rows[parseInt(bs[1])] = bRow
  tryPush(`Fou prend la dame (${qs})`, board(rows), [bs + qs], 'gain de matériel', 'moyen',
    'La dame noire est sur la diagonale du fou, sans défense : prenez-la.')
}
// Cavaliers :
for (const [qs, ns] of [['d5', 'c3'], ['e5', 'd3'], ['f6', 'e4'], ['c5', 'b3'], ['d6', 'b5'], ['e4', 'c3']]) {
  const r8 = emptyRow(); put(r8, 'h', 'k', 'b')
  const rows = { 8: r8, 1: (() => { const r = emptyRow(); put(r, 'h', 'k'); return r })() }
  const qRow = emptyRow(); put(qRow, qs[0], 'q', 'b'); rows[parseInt(qs[1])] = qRow
  const nRow = emptyRow(); put(nRow, ns[0], 'n'); rows[parseInt(ns[1])] = nRow
  tryPush(`Cavalier prend la dame (${qs})`, board(rows), [ns + qs], 'gain de matériel', 'facile',
    'Un saut de cavalier et la dame non défendue tombe.')
}
// Pions :
for (const [qs, ps] of [['d5', 'c4'], ['e5', 'd4'], ['c5', 'b4'], ['f5', 'e4'], ['d6', 'e5'], ['e6', 'd5']]) {
  const r8 = emptyRow(); put(r8, 'h', 'k', 'b')
  const rows = { 8: r8, 1: (() => { const r = emptyRow(); put(r, 'h', 'k'); return r })() }
  const qRow = emptyRow(); put(qRow, qs[0], 'q', 'b'); rows[parseInt(qs[1])] = qRow
  const pRow = emptyRow(); put(pRow, ps[0], 'p'); rows[parseInt(ps[1])] = pRow
  tryPush(`Pion prend la dame (${qs})`, board(rows), [ps + qs], 'gain de matériel', 'facile',
    'Le petit pion cueille la dame imprudente.')
}
// Dames blanches :
for (const [qs, qws] of [['d5', 'd1'], ['e5', 'e1'], ['c6', 'c1'], ['f4', 'f1'], ['b5', 'b1'], ['g5', 'g1']]) {
  const r8 = emptyRow(); put(r8, 'h', 'k', 'b')
  const rows = { 8: r8, 1: (() => { const r = emptyRow(); put(r, 'h', 'k'); return r })() }
  const qRow = emptyRow(); put(qRow, qs[0], 'q', 'b'); rows[parseInt(qs[1])] = qRow
  const wRow = emptyRow(); put(wRow, qws[0], 'q'); rows[parseInt(qws[1])] = wRow
  const kb = emptyRow(); put(kb, 'g', 'k'); rows[2] = kb
  tryPush(`Dame contre dame (${qs})`, board(rows), [qws + qs], 'gain de matériel', 'facile',
    'Échange direct : la dame noire n’est pas défendue.')
}

// ============ H. Fourchettes ============
const forks = [
  ['2q1k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5d6', 'Le cavalier donne l’échec et fourchette la dame en c8.'],
  ['2r1k3/8/8/8/4N3/8/8/4K3 w - - 0 1', 'e4d6', 'Le cavalier donne l’échec et fourchette la tour en c8.'],
  ['4k3/7q/8/8/6N1/8/8/K7 w - - 0 1', 'g4f6', 'Le cavalier donne échec au roi et attaque la dame en h7.'],
  ['2r1k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5d6', 'Échec + attaque de la tour en c8.'],
  ['2r1k3/8/8/5N2/8/8/8/4K3 w - - 0 1', 'f5d6', 'Échec + attaque de la tour en c8.'],
  ['1r1k4/8/8/8/3N4/8/8/4K3 w - - 0 1', 'd4c6', 'Échec + attaque de la tour en b8.'],
  ['4k3/8/8/1q6/4N3/8/8/4K3 w - - 0 1', 'e4d6', 'Le cavalier attaque roi et dame.'],
  ['k3r3/8/8/3N4/8/8/8/3K4 w - - 0 1', 'd5c7', 'Échec au roi en a8 + attaque de la tour en e8.'],
  ['2b5/1r1k4/8/8/4N3/8/8/4K3 w - - 0 1', 'e4d6', 'Le cavalier fourchette la tour en b7 et le fou en c8.'],
  ['1q1k4/8/8/4N3/8/8/8/4K3 w - - 0 1', 'e5c6', 'Échec au roi d8 + dame en b8.'],
]
for (const [i, [fen, sol, desc]] of forks.entries()) {
  tryPush(`Fourchette de cavalier ${i + 1}`, fen, [sol], 'fourchette', 'moyen', desc)
}
{
  tryPush('Fourchette de pion (roi/tour)', '8/3k1r2/8/4P3/8/8/8/4K3 w - - 0 1', ['e5e6'], 'fourchette', 'moyen',
    'Le pion donne l’échec au roi et attaque la tour en f7.')
  tryPush('Fourchette de pion miroir', '8/4k1r1/8/5P2/8/8/8/4K3 w - - 0 1', ['f5f6'], 'fourchette', 'moyen',
    'Le pion attaque le roi et la tour d’un coup.')
  tryPush('Fourchette de pion (roi/tour)', '8/1r1k4/8/2P5/8/8/8/4K3 w - - 0 1', ['c5c6'], 'fourchette', 'moyen',
    'Le pion donne l’échec et attaque la tour.')
  tryPush('Fourchette de pion miroir (roi/tour)', '8/r1k5/8/1P6/8/8/8/4K3 w - - 0 1', ['b5b6'], 'fourchette', 'moyen',
    'Le pion avance et attaque simultanément le roi et la tour.')
}

// ============ I. Pièces en prise (tour/fou/cavalier/tour) ============
const hanging = [
  ['5k2/8/8/5q2/8/8/8/5R1K w - - 0 1', 'f1f5', 'tour contre dame isolée'],
  ['4k3/8/8/3q4/8/8/3R4/3K4 w - - 0 1', 'd2d5', 'tour prend sur la colonne'],
  ['k7/8/8/8/3q4/8/1B6/6K1 w - - 0 1', 'b2d4', 'fou sur la grande diagonale'],
  ['4k3/8/8/8/1q6/3N4/8/4K3 w - - 0 1', 'd3b4', 'cavalier cueille la dame'],
  ['4k3/8/8/b7/8/8/8/R3K3 w - - 0 1', 'a1a5', 'tour prend le fou'],
  ['2k5/8/2q5/8/8/5B2/8/6K1 w - - 0 1', 'f3c6', 'fou sur la diagonale'],
  ['4k3/8/8/2n5/1P6/8/8/4K3 w - - 0 1', 'b4c5', 'pion contre cavalier'],
  ['4k3/8/8/1n6/P7/8/8/4K3 w - - 0 1', 'a4b5', 'pion contre cavalier miroir'],
  ['4k3/8/8/2n1n3/3P4/8/8/4K3 w - - 0 1', 'd4c5', 'le pion choisit le bon cavalier'],
  ['3k4/8/8/2r5/3B4/8/8/6K1 w - - 0 1', 'd4c5', 'le fou prend la tour en c5'],
  ['2kr4/8/8/8/8/8/3R4/3K4 w - - 0 1', 'd2d8', 'la tour gagne le duel de colonne'],
]
for (const [fen, sol, hint] of hanging) {
  tryPush(`Pièce en prise (${hint})`, fen, [sol], 'gain de matériel', 'facile',
    'Une pièce adverse est insuffisamment défendue : prenez-la.')
}

// ============ J. Attaque du point f7 / f2 ============
{
  const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1'
  tryPush('Attaque du point f7 (mat du berger)', fen, ['h5f7'], 'attaque du roi', 'moyen',
    'f7 n’est défendu que par le roi, et le fou de c4 protège la dame.', true)
}
{
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1'
  tryPush('Attaque du point f7 (sans cavalier f6)', fen, ['h5f7'], 'attaque du roi', 'moyen',
    'Le cavalier f6 n’est pas là pour bloquer : Qxf7#.', true)
}

// ============ K. Doble coup : dame puis tour (mats en 2 forcés) ============
// Noir Kh8 seul + tour blanche : Tf8+ ... non, mat direct. Ajoutons des mats en 2 simples :
// Noir Ka8, pion a7 ; blancs Rb1 + Rb2 (échelle) : Rb8# direct… plutôt :
// Noir Kh8, pions g7 h7 ; blancs Da1 + tour f1 : 1.Dh8?? non.
// Mat en 2 classique : noir Kg8 pions f7 g7 h7, blancs Da8? déjà mat… Prenons :
// Noir Kh8, blancs Dg2 + Rf6? non.
// Mat en 2 de la tour « échelle » : noir Kd8, blancs Ta7 + Tb1 : 1.Tb8#.
for (const kf of ['c', 'd', 'e', 'f', 'g']) {
  const r8 = emptyRow(); put(r8, kf, 'k', 'b')
  const r6 = emptyRow(); put(r6, 'a', 'r'); put(r6, 'b', 'r')
  tryPush(`L’échelle de tours (roi ${kf}8)`, board({ 8: r8, 6: r6 }), ['b6b8'], 'mat en 1', 'facile',
    'La tour monte en b8, protégée par sa jumelle en a6 : mat.', true)
}
// Noir Kh8, pions g7 h7 ; blancs Ta1 + Tb2 : 1.Ta8#? g8 libre → non. Avec Dc2→g8? Bon, mat du couloir assisté :
// Noir Kg8 pions f7 g7 h7, blancs Ta1 Tb2 → Ta8#.
for (const [fa, fb] of [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e'], ['e', 'f']]) {
  if (fa === 'f') continue
  const r1 = emptyRow(); put(r1, fa, 'r'); put(r1, 'g', 'k')
  const r2 = emptyRow(); put(r2, fb, 'r')
  tryPush(`Échelle et couloir (${fa}1/${fb}2)`, board({ 8: '6k1', 7: '5ppp', 2: r2, 1: r1 }),
    [fa + '1' + fa + '8'], 'mat en 1', 'facile', 'La seconde tour protège la première : mat du couloir garanti.', true)
}

// --- Variabilité : variantes en miroir (a↔h) + mélange à graine datée ---
// Les motifs de base sont déterministes ; pour ne pas retomber toujours sur
// les mêmes puzzles, on ajoute à chaque motif une variante miroir
// (colonnes inversées, roques impossibles supprimés, case en passant adaptée), on ne garde que
// les miroirs qui passent la même validation que les motifs, puis on mélange.
const mirrorSquare = (sq) => FILES[7 - FILES.indexOf(sq[0])] + sq.slice(1)
const mirrorUci = (u) => mirrorSquare(u.slice(0, 2)) + mirrorSquare(u.slice(2, 4)) + (u[4] || '')
const mirrorFen = (fen) => {
  const fields = fen.split(' ')
  // miroir de chaque rangée : renverser la chaîne préserve les chiffres de cases vides
  fields[0] = fields[0].split('/').map((r) => [...r].reverse().join('')).join('/')
  // Un miroir horizontal déplace les rois hors des cases e1/e8 : les droits
  // de roque standard ne sont plus représentables. Les supprimer évite de
  // produire des FEN impossibles que chess.js accepte pourtant silencieusement.
  fields[2] = '-'
  if (fields[3] && fields[3] !== '-') fields[3] = mirrorSquare(fields[3])
  return fields.join(' ')
}
// Le motif d'origine se termine-t-il par un mat ? (pour exiger un mat identique côté miroir)
const endsInMate = (fen, solution) => {
  const g = new Chess(fen)
  for (const u of solution) g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined })
  return g.isCheckmate()
}

let seed = Date.now() % 2147483647
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }

const final = []
const seenFen = new Set()
const mirrorFailed = []
for (const p of puzzles) {
  if (!seenFen.has(p.fen)) { seenFen.add(p.fen); final.push(p) }
  try {
    const mf = mirrorFen(p.fen)
    if (seenFen.has(mf)) continue // motif symétrique : miroir identique, on écarte
    const ms = p.solution.map(mirrorUci)
    const g = new Chess(mf)
    const played = []
    for (const u of ms) {
      const mv = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined })
      if (!mv) throw new Error(`coup miroir illégal ${u}`)
      played.push(mv.san)
    }
    if (endsInMate(p.fen, p.solution) && !g.isCheckmate()) throw new Error(`miroir pas mat (${played.join(' ')})`)
    seenFen.add(mf)
    final.push({ ...p, fen: mf, solution: ms })
  } catch (e) {
    mirrorFailed.push(`${p.title} — ${e.message}`)
  }
}
// Mélange Fisher-Yates avec la graine du jour
for (let i = final.length - 1; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1))
  ;[final[i], final[j]] = [final[j], final[i]]
}
// Identifiants stables après mélange
final.forEach((p, i) => { p.id = `g${String(i + 1).padStart(3, '0')}` })

const header = `import type { Puzzle } from '../types'

/**
 * ${final.length} problèmes générés et validés par chess.js
 * (scripts/generate-puzzles.mjs). Ne pas éditer à la main.
 */
export const GENERATED_PUZZLES: Puzzle[] = ${JSON.stringify(final, null, 2)}
`
writeFileSync('src/data/generatedPuzzles.ts', header)
console.log(`OK : ${final.length} puzzles générés (${final.length - puzzles.length + mirrorFailed.length} variantes miroir tentées, ${mirrorFailed.length} écartées)`)
if (failed.length) console.log(`${failed.length} motifs écartés :`)
for (const f of failed) console.log('  ✗', f)
