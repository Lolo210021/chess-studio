import { describe, expect, it } from 'vitest'
import { miniChatReply } from '../miniChat'

describe('miniChat — cohérence des droits de roque du FEN', () => {
  it('ne prétend pas qu’un roque est possible sans roi et tour correspondants', () => {
    const reply = miniChatReply('Comment roquer ?', {
      personality: 'tactique',
      fen: '4k3/8/8/8/8/8/8/4K3 w KQ - 0 1',
    })
    expect(reply.length).toBeGreaterThan(0)
    expect(reply).not.toContain('roque est encore possible')
  })

  it('conserve l’information lorsqu’un roque est réellement possible', () => {
    const reply = miniChatReply('Comment roquer ?', {
      personality: 'tactique',
      fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',
    })
    expect(reply).toContain('roque est encore possible')
  })
})
