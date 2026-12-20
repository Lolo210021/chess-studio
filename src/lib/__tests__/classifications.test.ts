import { describe, expect, it } from 'vitest'
import { classifyMove, CLASSIFICATION_LABELS } from '../chessUtils'

describe('classification façon chess.com', () => {
  it('couvre toutes les catégories', () => {
    expect(classifyMove(null)).toBe('inconnu')
    expect(classifyMove(0)).toBe('bon')
    expect(classifyMove(60)).toBe('imprecision')
    expect(classifyMove(120)).toBe('erreur')
    expect(classifyMove(300)).toBe('gaffe')
  })
  it('toutes les classes ont un libellé français', () => {
    for (const c of ['brillant', 'excellent', 'meilleur', 'bon', 'theorie', 'imprecision', 'erreur', 'gaffe', 'coupManque', 'inconnu'] as const) {
      expect(CLASSIFICATION_LABELS[c]).toBeTruthy()
    }
  })
})
