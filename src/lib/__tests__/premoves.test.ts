import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { PremoveQueue, isValidUci, parsePremoveParam, premoveLegalInFen } from '../premoves'

// Contrats des premoves (logique pure, sans UI) :
//  - le format UCI est validé à la saisie, la légalité seulement après le coup adverse ;
//  - un premove légal dans la position resultante est joué et consommé ;
//  - un premove illégal est annulé et signalé ;
//  - clear() annule sans laisser de trace ; les promotions sont gérées.

const after_e4 = new Chess()
after_e4.move('e4')
const FEN_AFTER_E4 = after_e4.fen() // noirs au trait

function fenAfter(moves: string[]): string {
  const g = new Chess()
  for (const san of moves) g.move(san)
  return g.fen()
}

describe('isValidUci — format', () => {
  it('accepte les coups normaux et les promotions', () => {
    expect(isValidUci('e2e4')).toBe(true)
    expect(isValidUci('e7e8q')).toBe(true)
    expect(isValidUci('g1f3')).toBe(true)
  })

  it('rejette les formats invalides', () => {
    expect(isValidUci('e2e9')).toBe(false)
    expect(isValidUci('e2e2')).toBe(false)
    expect(isValidUci('xxxx')).toBe(false)
    expect(isValidUci('e2')).toBe(false)
    expect(isValidUci('')).toBe(false)
  })
})

describe('premoveLegalInFen — légalité réelle', () => {
  it('valide un coup légal et rejette un coup illégal', () => {
    expect(premoveLegalInFen(fenAfter(['e4', 'e5']), 'g1f3')).toBe(true)
    expect(premoveLegalInFen(fenAfter(['e4', 'e5']), 'e2e4')).toBe(false) // pion déjà en e4
  })

  it('gère les promotions', () => {
    const fen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1' // pion blanc en a7
    expect(premoveLegalInFen(fen, 'a7a8q')).toBe(true)
    expect(premoveLegalInFen(fen, 'a7a8')).toBe(false) // promotion obligatoire
  })
})

describe('parsePremoveParam — saisie par URL, sans UI', () => {
  it('renvoie l’UCI si valide', () => {
    expect(parsePremoveParam('e2e4')).toBe('e2e4')
    expect(parsePremoveParam(' e7e8q ')).toBe('e7e8q')
  })

  it('renvoie null si absent ou invalide', () => {
    expect(parsePremoveParam(null)).toBeNull()
    expect(parsePremoveParam('')).toBeNull()
    expect(parsePremoveParam('pas-un-coup')).toBeNull()
  })
})

describe('PremoveQueue — cycle complet', () => {
  it('joue le premove s’il est légal après le coup adverse, puis le consomme', () => {
    const queue = new PremoveQueue()
    // Blancs (pas au trait) enregistrent Cf3 ; les noirs jouent e5.
    expect(queue.set(FEN_AFTER_E4, 'g1f3')).toEqual({ ok: true })
    const result = queue.resolveAfterOpponentMove(fenAfter(['e4', 'e5']))
    expect(result).toEqual({ play: 'g1f3' })
    expect(queue.current).toBeNull()
    expect(queue.resolveAfterOpponentMove(fenAfter(['e4', 'e5']))).toBeNull()
  })

  it('annule le premove s’il est illégal après le coup adverse', () => {
    const queue = new PremoveQueue()
    queue.set(FEN_AFTER_E4, 'e2e4') // illégal plus tard : le pion n’est plus en e2
    const result = queue.resolveAfterOpponentMove(fenAfter(['e4', 'e5']))
    expect(result).toEqual({ cancelled: 'e2e4' })
    expect(queue.current).toBeNull()
  })

  it('rejette un format invalide à la saisie sans enregistrer', () => {
    const queue = new PremoveQueue()
    const result = queue.set(FEN_AFTER_E4, 'pas-un-coup')
    expect(result.ok).toBe(false)
    expect(queue.current).toBeNull()
  })

  it('clear() annule le premove', () => {
    const queue = new PremoveQueue()
    queue.set(FEN_AFTER_E4, 'g1f3')
    queue.clear()
    expect(queue.current).toBeNull()
    expect(queue.resolveAfterOpponentMove(fenAfter(['e4', 'e5']))).toBeNull()
  })

  it('ne renvoie rien sans premove enregistré', () => {
    expect(new PremoveQueue().resolveAfterOpponentMove(FEN_AFTER_E4)).toBeNull()
  })
})
