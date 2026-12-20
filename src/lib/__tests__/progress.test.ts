import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from '../../store/useStore'

/**
 * Le classement Elo est calculé par `recordGameResult` du store : ces tests
 * appellent réellement cette action (et non une copie locale de la formule),
 * sinon une divergence entre le test et le produit passerait inaperçue.
 */

const rating = () => useStore.getState().stats.rating
const play = (
  result: 'white' | 'black' | 'draw',
  playerColor: 'white' | 'black',
  botLevel: number,
  botElo: number,
) => useStore.getState().recordGameResult(result, playerColor, botLevel, botElo)

const setRating = (value: number) => {
  const stats = useStore.getState().stats
  useStore.setState({ stats: { ...stats, rating: value, ratingHistory: [value] } })
}

beforeEach(() => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
    key: () => null,
    length: 0,
  })
  // Le middleware persist a capturé le storage à l'import : on le neutralise.
  useStore.persist.setOptions({
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  })
  useStore.getState().resetStats()
})

describe('système Elo du store', () => {
  it('battre un bot plus fort rapporte beaucoup', () => {
    const before = rating()
    play('white', 'white', 5, 1400)
    expect(rating() - before).toBeGreaterThan(20)
  })

  it('battre un bot plus faible rapporte peu', () => {
    setRating(1200)
    play('white', 'white', 1, 600)
    expect(rating() - 1200).toBeLessThan(3)
  })

  it('perdre contre un plus faible coûte cher', () => {
    setRating(1200)
    play('black', 'white', 1, 600)
    expect(rating() - 1200).toBeLessThan(-25)
  })

  it('une nulle contre un bot plus fort rapporte des points', () => {
    play('draw', 'white', 5, 1400)
    expect(rating()).toBeGreaterThan(805)
  })

  it('l’Elo ne descend jamais sous 100', () => {
    setRating(100)
    play('black', 'white', 5, 2600)
    expect(rating()).toBe(100)
  })

  it('met à jour l’historique et les compteurs de résultats', () => {
    play('white', 'white', 3, 900)
    play('black', 'white', 3, 900)
    play('draw', 'white', 3, 900)
    const stats = useStore.getState().stats
    expect(stats.gamesPlayed).toBe(3)
    expect(stats.wins).toBe(1)
    expect(stats.losses).toBe(1)
    expect(stats.draws).toBe(1)
    expect(stats.strongestBotBeaten).toBe(3)
    expect(stats.ratingHistory[stats.ratingHistory.length - 1]).toBe(stats.rating)
    expect(stats.ratingHistory.length).toBeGreaterThan(3)
  })

  it('borne l’historique à 60 entrées', () => {
    const stats = useStore.getState().stats
    useStore.setState({ stats: { ...stats, ratingHistory: Array.from({ length: 60 }, () => 800) } })
    play('white', 'white', 2, 800)
    expect(useStore.getState().stats.ratingHistory).toHaveLength(60)
  })
})
