/**
 * Tournoi Swiss local — logique pure.
 *
 * Participants nommés (humains ou bots), appariements suisses avec évitement
 * des revers de confrontation, saisie des résultats, classement avec départage
 * de Buchholz. Aucune simulation moteur : les résultats sont saisis.
 */

export interface SwissPlayer {
  id: string
  name: string
}

/** Résultat vu du camp des blancs : 1-0 blancs, 0-1 noirs, 1/2-1/2 nulle. */
export type SwissResult = '1-0' | '0-1' | '1/2-1/2'

/** Partie jouée ; blackId null = exemption (bye), créditée 1 point au joueur. */
export interface RecordedGame {
  round: number
  whiteId: string
  blackId: string | null
  result: SwissResult
}

export interface SwissPairing {
  whiteId: string
  blackId: string
}

export interface StandingRow {
  id: string
  name: string
  points: number
  buchholz: number
  played: number
  wins: number
  draws: number
  losses: number
}

function pointsOf(result: SwissResult, white: boolean): number {
  if (result === '1/2-1/2') return 0.5
  return (result === '1-0') === white ? 1 : 0
}

function hasPlayed(games: RecordedGame[], a: string, b: string): boolean {
  return games.some((g) => g.blackId != null
    && ((g.whiteId === a && g.blackId === b) || (g.whiteId === b && g.blackId === a)))
}

/** Points de chaque joueur (victoire 1, nulle ½, exemption 1). */
export function pointsByPlayer(players: SwissPlayer[], games: RecordedGame[]): Record<string, number> {
  const points: Record<string, number> = {}
  for (const p of players) points[p.id] = 0
  for (const g of games) {
    if (g.blackId == null) {
      points[g.whiteId] = (points[g.whiteId] ?? 0) + 1
      continue
    }
    points[g.whiteId] = (points[g.whiteId] ?? 0) + pointsOf(g.result, true)
    points[g.blackId] = (points[g.blackId] ?? 0) + pointsOf(g.result, false)
  }
  return points
}

/** Classement : points, puis Buchholz (somme des points des adversaires), puis nom. */
export function standings(players: SwissPlayer[], games: RecordedGame[]): StandingRow[] {
  const points = pointsByPlayer(players, games)
  const rows: StandingRow[] = players.map((p) => {
    const mine = games.filter((g) => g.whiteId === p.id || g.blackId === p.id)
    let buchholz = 0
    let wins = 0
    let draws = 0
    let losses = 0
    for (const g of mine) {
      if (g.blackId == null) continue // l'exemption n'a pas d'adversaire
      const opponentId = g.whiteId === p.id ? g.blackId : g.whiteId
      buchholz += points[opponentId] ?? 0
      const white = g.whiteId === p.id
      const gained = pointsOf(g.result, white)
      if (gained === 1) wins++
      else if (gained === 0.5) draws++
      else losses++
    }
    return {
      id: p.id,
      name: p.name,
      points: points[p.id] ?? 0,
      buchholz,
      played: mine.filter((g) => g.blackId != null).length,
      wins,
      draws,
      losses,
    }
  })
  return rows.sort((a, b) =>
    b.points - a.points || b.buchholz - a.buchholz || a.name.localeCompare(b.name, 'fr'))
}

/**
 * Appariements du prochain tour.
 * Tri par points (puis Buchholz, puis nom), appariement glouton des plus forts
 * entre eux en évitant les confrontations déjà jouées ; à nombre impair, le
 * plus faible sans exemption précédente reçoit le bye (1 point).
 */
export function pairRound(players: SwissPlayer[], games: RecordedGame[]): {
  pairings: SwissPairing[]
  byeId: string | null
} {
  if (players.length < 2) return { pairings: [], byeId: null }
  const table = standings(players, games)
  const ranked = table.map((r) => r.id)
  const byeIds = new Set(games.filter((g) => g.blackId == null).map((g) => g.whiteId))

  let byeId: string | null = null
  const contenders = [...ranked]
  if (contenders.length % 2 === 1) {
    // Du plus faible au plus fort : premier sans exemption déjà prise.
    const candidate = [...contenders].reverse().find((id) => !byeIds.has(id)) ?? contenders[contenders.length - 1]
    byeId = candidate
    contenders.splice(contenders.indexOf(candidate), 1)
  }

  const remaining = [...contenders]
  const pairings: SwissPairing[] = []
  while (remaining.length >= 2) {
    const a = remaining.shift()!
    let idx = remaining.findIndex((b) => !hasPlayed(games, a, b))
    if (idx === -1) idx = 0 // toutes les options sont des rematches : on en joue une
    const b = remaining.splice(idx, 1)[0]
    pairings.push({ whiteId: a, blackId: b })
  }
  return { pairings, byeId }
}
