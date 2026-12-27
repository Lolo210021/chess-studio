import { describe, expect, it } from 'vitest'
import { pairRound, pointsByPlayer, standings, type RecordedGame, type SwissPlayer } from '../swiss'

// Contrats du tournoi Swiss :
//  - les points (victoire 1, nulle ½, exemption 1) sont exacts ;
//  - le classement trie par points puis Buchholz puis nom ;
//  - les appariements évitent les confrontations déjà jouées ;
//  - à nombre impair, le bye va au plus faible sans exemption précédente.

const P = (n: number): SwissPlayer[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Joueur ${i + 1}` }))

describe('pointsByPlayer — points des joueurs', () => {
  it('compte victoires, nulles et exemptions', () => {
    const players = P(3)
    const games: RecordedGame[] = [
      { round: 1, whiteId: 'p1', blackId: 'p2', result: '1-0' }, // p1 gagne
      { round: 1, whiteId: 'p2', blackId: 'p3', result: '1/2-1/2' }, // nulle
      { round: 2, whiteId: 'p3', blackId: null, result: '1-0' }, // exemption p3
    ]
    const points = pointsByPlayer(players, games)
    expect(points.p1).toBe(1)
    expect(points.p2).toBe(0.5)
    expect(points.p3).toBe(1.5) // 0,5 + 1 d'exemption
  })
})

describe('standings — classement et Buchholz', () => {
  it('trie par points puis Buchholz', () => {
    const players = P(4)
    const games: RecordedGame[] = [
      { round: 1, whiteId: 'p1', blackId: 'p2', result: '1-0' }, // p1 1pt, p2 0
      { round: 1, whiteId: 'p3', blackId: 'p4', result: '1-0' }, // p3 1pt, p4 0
      { round: 2, whiteId: 'p1', blackId: 'p3', result: '1-0' }, // p1 2pt, p3 1pt
      { round: 2, whiteId: 'p2', blackId: 'p4', result: '1-0' }, // p2 1pt, p4 0
    ]
    const rows = standings(players, games)
    expect(rows[0].id).toBe('p1') // 2 points
    // p2 et p3 ont 1 point : Buchholz départage (adversaires de 2 pts vs 2 pts...
    // p2 a affronté p1(2) et p4(0) → 2 ; p3 a affronté p4(0) et p1(2) → 2 : égalité,
    // le nom départage alors).
    expect(rows[1].points).toBe(1)
    expect(rows[2].points).toBe(1)
    expect(rows[3].id).toBe('p4') // 0 point
  })

  it('Buchholz somme les points des adversaires réellement affrontés', () => {
    const players = P(3)
    const games: RecordedGame[] = [
      { round: 1, whiteId: 'p1', blackId: 'p2', result: '1-0' },
      { round: 1, whiteId: 'p2', blackId: 'p3', result: '0-1' }, // p3 gagne
    ]
    const rows = standings(players, games)
    const p1 = rows.find((r) => r.id === 'p1')!
    // p1 a affronté p2 qui a 0,5 point (nulle? non : p2 a perdu contre p1 et p3 → 0)
    expect(p1.buchholz).toBe(0)
    const p3 = rows.find((r) => r.id === 'p3')!
    expect(p3.buchholz).toBe(0) // p3 a affronté p2 (0 point)
    expect(p3.points).toBe(1)
  })
})

describe('pairRound — appariements suisses', () => {
  it('apparie les plus forts entre eux au premier tour', () => {
    const { pairings, byeId } = pairRound(P(4), [])
    expect(byeId).toBeNull()
    expect(pairings).toHaveLength(2)
    expect(pairings[0]).toEqual({ whiteId: 'p1', blackId: 'p2' })
    expect(pairings[1]).toEqual({ whiteId: 'p3', blackId: 'p4' })
  })

  it('évite une confrontation déjà jouée quand une alternative existe', () => {
    const players = P(4)
    const games: RecordedGame[] = [
      { round: 1, whiteId: 'p1', blackId: 'p2', result: '1-0' },
      { round: 1, whiteId: 'p3', blackId: 'p4', result: '1-0' },
    ]
    // Scores : p1=1, p3=1, p2=0, p4=0. Au tour 2, p1 ne doit pas rejouer p2.
    const { pairings } = pairRound(players, games)
    const played = new Set(games.map((g) => `${g.whiteId}|${g.blackId}`))
    for (const pairing of pairings) {
      const key = `${pairing.whiteId}|${pairing.blackId}`
      const reverse = `${pairing.blackId}|${pairing.whiteId}`
      expect(played.has(key) || played.has(reverse)).toBe(false)
    }
  })

  it('attribue le bye au plus faible sans exemption au tour impair', () => {
    const players = P(3)
    const games: RecordedGame[] = [
      { round: 1, whiteId: 'p1', blackId: 'p2', result: '1-0' },
      { round: 1, whiteId: 'p3', blackId: null, result: '1-0' }, // p3 a eu le bye
    ]
    // p2 (0 pt) doit recevoir le bye au tour 2, pas p3 qui l'a déjà eu.
    const { pairings, byeId } = pairRound(players, games)
    expect(byeId).toBe('p2')
    expect(pairings).toHaveLength(1)
  })

  it('ne produit rien avec moins de deux joueurs', () => {
    expect(pairRound([], [])).toEqual({ pairings: [], byeId: null })
    expect(pairRound(P(1), [])).toEqual({ pairings: [], byeId: null })
  })
})

describe('cycle complet — deux tours sans rematch', () => {
  it('tour 1 puis tour 2 : classements cohérents et pas de rematch', () => {
    const players = P(4)
    const round1 = pairRound(players, [])
    const games: RecordedGame[] = round1.pairings.map((p, i) => ({
      round: 1,
      whiteId: p.whiteId,
      blackId: p.blackId,
      result: (i === 0 ? '1-0' : '1/2-1/2') as RecordedGame['result'],
    }))
    const table = standings(players, games)
    expect(table[0].points).toBe(1)
    const round2 = pairRound(players, games)
    const played = new Set(games.map((g) => `${g.whiteId}|${g.blackId}`))
    for (const pairing of round2.pairings) {
      expect(played.has(`${pairing.whiteId}|${pairing.blackId}`)
        || played.has(`${pairing.blackId}|${pairing.whiteId}`)).toBe(false)
    }
  })
})
