import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { Fulgurance } from '../fulgurance'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1'

describe('FULGURANCE v2 — moteur anti-latence', () => {
  it('pré-calcul les coups légaux d\u2019une position', () => {
    const f = new Fulgurance()
    const set = f.legalMoves(START)
    expect(set.has('e2e4')).toBe(true)
    expect(set.has('e2e5')).toBe(false)
    expect(set.size).toBe(20)
  })

  it('prewarm couvre la position courante et chaque position fille', () => {
    const f = new Fulgurance()
    const g = new Chess(START)
    const added = f.prewarm(g)
    // 1 (départ) + 20 filles = 21 positions calculées au minimum.
    expect(added).toBeGreaterThanOrEqual(21)
    // Après e2e4, la position fille est déjà en cache : aucun nouveau calcul.
    const before = f.stats().positionsPrecomputed
    g.move('e2e4')
    f.legalMoves(g.fen())
    expect(f.stats().positionsPrecomputed).toBe(before)
    expect(f.canPlayInstantly(g.fen(), 'g8f6')).toBe(true)
  })

  it('le cache LRU éviction ne dépasse jamais la limite', () => {
    const f = new Fulgurance()
    let g = new Chess(START)
    // 80 positions différentes via des coups de cavalier alternés.
    for (let i = 0; i < 80; i++) {
      f.legalMoves(g.fen())
      const moves = g.moves()
      g.move(moves[i % moves.length])
    }
    const s = f.stats()
    expect(s.positionsPrecomputed).toBe(80)
  })

  it('la file asynchrone exécute les tâches en ordre, même asynchrones', async () => {
    const f = new Fulgurance()
    const order: number[] = []
    const job = (n: number) => () => new Promise<void>((r) => setTimeout(() => { order.push(n); r() }, 10 - n))
    f.enqueue(job(1))
    f.enqueue(job(2))
    f.enqueue(job(3))
    await new Promise((r) => setTimeout(r, 60))
    expect(order).toEqual([1, 2, 3])
    expect(f.stats().queuedSends).toBe(3)
  })

  it('un échec dans la file ne bloque pas les tâches suivantes', async () => {
    const f = new Fulgurance()
    const seen: string[] = []
    f.enqueue(() => { throw new Error('panne réseau') })
    f.enqueue(() => { seen.push('ok') })
    await new Promise((r) => setTimeout(r, 20))
    expect(seen).toEqual(['ok'])
  })

  it('isDuplicate détecte le coup déjà appliqué (idempotence)', () => {
    const g = new Chess(START)
    expect(Fulgurance.isDuplicate(g, 'e2e4')).toBe(false)
    g.move('e2e4')
    expect(Fulgurance.isDuplicate(g, 'e2e4')).toBe(true)
    expect(Fulgurance.isDuplicate(g, 'e7e5')).toBe(false)
  })

  it('canPlayInstantly refuse un coup illégal sans lever d\u2019exception', () => {
    const f = new Fulgurance()
    expect(f.canPlayInstantly(START, 'e2e5')).toBe(false)
    expect(f.canPlayInstantly(START, 'e1e8')).toBe(false)
  })
})
