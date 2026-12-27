import { describe, expect, it } from 'vitest'
import { ensureSuggestionInReply, type MoveSuggestion } from '../chat/moveSuggestion'

const shortCastle: MoveSuggestion = { uci: 'e1g1', san: 'O-O' }
const longCastle: MoveSuggestion = { uci: 'e1c1', san: 'O-O-O' }

describe('ensureSuggestionInReply — roques en chiffres', () => {
  it.each([
    ['Je propose 0-0.', longCastle, 'O-O-O'],
    ['Je propose 0-0-0.', shortCastle, 'O-O'],
    ['Je propose O-O.', longCastle, 'O-O-O'],
  ])('écarte le coup contradictoire de %s', (reply, suggestion, displayed) => {
    expect(ensureSuggestionInReply(reply, suggestion)).toBe(`Coup suggéré : ${displayed}.`)
  })

  it('conserve le roque valide écrit en chiffres', () => {
    expect(ensureSuggestionInReply('Faites 0-0.', shortCastle)).toBe('Faites 0-0.')
    expect(ensureSuggestionInReply('Faites 0-0-0.', longCastle)).toBe('Faites 0-0-0.')
  })
})
