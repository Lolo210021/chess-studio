import { describe, expect, it } from 'vitest'
import { createGame, legalTargets, movePairs, playMove, undoMove, pieceAt } from './chessState'

describe('chessState', () => {
  it('construit la position de départ avec 32 pièces', () => {
    const g = createGame()
    expect(g.pieces.filter((p) => !p.captured)).toHaveLength(32)
    expect(g.sans).toEqual([])
    expect(g.last).toBeNull()
  })

  it('rejoue une séquence d’ouverture et garde l’historique SAN', () => {
    const g = createGame(['e4', 'e5', 'Nf3'])
    expect(g.sans).toEqual(['e4', 'e5', 'Nf3'])
    expect(g.last).toEqual({ from: 'g1', to: 'f3' })
    expect(pieceAt(g, 'f3')?.type).toBe('n')
  })

  it('refuse un coup illégal sans modifier la position', () => {
    const g = createGame()
    expect(playMove(g, 'e2', 'e5')).toBeNull()
    expect(g.fen).toBe(createGame().fen)
  })

  it('marque la pièce capturée et déplace l’attaquant', () => {
    const g = createGame(['e4', 'd5'])
    const res = playMove(g, 'e4', 'd5')!
    expect(res).not.toBeNull()
    const victim = res.state.pieces.find((p) => p.sq === 'd5' && p.color === 'b')
    expect(victim?.captured).toBe(true)
    expect(pieceAt(res.state, 'd5')?.color).toBe('w')
  })

  it('gère la prise en passant', () => {
    const g = createGame(['e4', 'a6', 'e5', 'd5'])
    const res = playMove(g, 'e5', 'd6')!
    expect(res).not.toBeNull()
    expect(res.move.isEnPassant()).toBe(true)
    expect(res.state.pieces.find((p) => p.sq === 'd5')?.captured).toBe(true)
  })

  it('déplace la tour lors du petit roque', () => {
    const g = createGame(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'])
    const res = playMove(g, 'e1', 'g1')!
    expect(res.move.isKingsideCastle()).toBe(true)
    expect(pieceAt(res.state, 'f1')?.type).toBe('r')
    expect(pieceAt(res.state, 'h1')).toBeUndefined()
  })

  it('promeut automatiquement en dame, y compris en capturant', () => {
    const g = createGame(['h4', 'a6', 'h5', 'a5', 'h6', 'a4', 'hxg7', 'a3'])
    const res = playMove(g, 'g7', 'h8')!
    expect(res).not.toBeNull()
    expect(res.move.promotion).toBe('q')
    expect(pieceAt(res.state, 'h8')).toMatchObject({ type: 'q', color: 'w' })
    expect(res.state.pieces.find((p) => p.sq === 'h8' && p.color === 'b')?.captured).toBe(true)
  })

  it('liste les cases légales et signale les captures', () => {
    const g = createGame(['e4', 'd5'])
    const targets = legalTargets(g.fen, 'e4')
    expect(targets.map((t) => t.to).sort()).toEqual(['d5', 'e5'])
    expect(targets.find((t) => t.to === 'd5')?.capture).toBe(true)
  })

  it('annule le dernier coup', () => {
    const start = ['e4', 'e5']
    const g = createGame(['e4', 'e5', 'Nf3'])
    const back = undoMove(g, start)
    expect(back.sans).toEqual(['e4', 'e5'])
  })

  it('regroupe les coups par paires', () => {
    expect(movePairs(['e4', 'e5', 'Nf3'])).toEqual([
      { n: 1, white: 'e4', black: 'e5' },
      { n: 2, white: 'Nf3', black: undefined },
    ])
  })
})
