import { describe, expect, it } from 'vitest'
import { formatMoveSeconds, movePacing } from '../moveTiming'

describe('chronométrage par coup (expérimental)', () => {
  it('formate en secondes avec virgule française', () => {
    expect(formatMoveSeconds(8_300)).toBe('8,3 s')
    expect(formatMoveSeconds(1_250)).toBe('1,3 s')
    expect(formatMoveSeconds(0)).toBe('0,0 s')
    expect(formatMoveSeconds(-5)).toBe('0,0 s') // jamais de temps négatif affiché
  })

  it('classifie le rythme du coup', () => {
    expect(movePacing(2_000)).toBe('rapide')
    expect(movePacing(4_999)).toBe('rapide')
    expect(movePacing(10_000)).toBe('normal')
    expect(movePacing(19_999)).toBe('normal')
    expect(movePacing(20_000)).toBe('réflexion')
  })
})
