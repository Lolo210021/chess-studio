/**
 * Tests des bots : intégrité des données, sélection par difficulté et
 * comportements différenciés. Les tests de comportement sont déterministes
 * (Math.random piloté) : aucun test fragile fondé sur un seul coup aléatoire.
 */
import { describe, expect, it, vi, afterEach } from 'vitest'
import {
  BOTS,
  BOTS_BY_DIFFICULTY,
  DIFFICULTY_ORDER,
  DIFFICULTY_LABELS,
  DIFFICULTY_DESCRIPTIONS,
  DIFFICULTY_ICONS,
  difficultyForLevel,
  difficultyOfBot,
  chooseBotMove,
} from '../index'
import { requiresBotSelection } from '../../lib/gameSetup'
import { Chess } from 'chess.js'
import type { BotProfile } from '../../types'

const findBot = (id: string): BotProfile => {
  const b = BOTS.find((x) => x.id === id)
  if (!b) throw new Error(`bot introuvable : ${id}`)
  return b
}

afterEach(() => vi.restoreAllMocks())

describe('Données des bots', () => {
  it('identifiants uniques, niveaux 1-9, descriptions non vides', () => {
    const ids = new Set(BOTS.map((b) => b.id))
    expect(ids.size).toBe(BOTS.length)
    for (const b of BOTS) {
      expect(b.level).toBeGreaterThanOrEqual(1)
      expect(b.level).toBeLessThanOrEqual(9)
      expect(b.description.length).toBeGreaterThan(5)
      expect(b.elo).toBeGreaterThan(0)
    }
  })

  it('chaque difficulté est complète : libellés, descriptions, icônes, bots', () => {
    for (const d of DIFFICULTY_ORDER) {
      expect(DIFFICULTY_LABELS[d]).toBeTruthy()
      expect(DIFFICULTY_DESCRIPTIONS[d]).toBeTruthy()
      expect(DIFFICULTY_ICONS[d]).toBeTruthy()
      expect(BOTS_BY_DIFFICULTY[d].length, d).toBeGreaterThan(0)
    }
  })

  it('mapping niveau → difficulté : 1-2 facile, 3-4 moyen, 5-6 difficile, 7-9 expert', () => {
    expect(difficultyForLevel(1)).toBe('facile')
    expect(difficultyForLevel(2)).toBe('facile')
    expect(difficultyForLevel(3)).toBe('moyen')
    expect(difficultyForLevel(4)).toBe('moyen')
    expect(difficultyForLevel(5)).toBe('difficile')
    expect(difficultyForLevel(6)).toBe('difficile')
    expect(difficultyForLevel(7)).toBe('expert')
    expect(difficultyForLevel(9)).toBe('expert')
    // Cohérence : chaque bot est rangé dans le groupe de son niveau,
    // sauf les bots qui déclarent leur propre catégorie (famille CX).
    for (const b of BOTS) {
      const group = b.category ?? difficultyForLevel(b.level)
      expect(BOTS_BY_DIFFICULTY[group].some((x) => x.id === b.id)).toBe(true)
    }
  })

  it('dans chaque groupe, les bots sont triés par force croissante et couvrent des styles variés', () => {
    for (const d of DIFFICULTY_ORDER) {
      const elos = BOTS_BY_DIFFICULTY[d].map((b) => b.elo)
      const sorted = [...elos].sort((a, b) => a - b)
      expect(elos).toEqual(sorted)
    }
    //Styles distincts au sein du groupe « difficile » : au moins 2 personnalités.
    const styles = new Set(BOTS_BY_DIFFICULTY.difficile.map((b) => b.personality))
    expect(styles.size).toBeGreaterThan(1)
  })
})

describe('Choix de bot : comportements différenciés', () => {
  // Dame noire en f5, tout est vide : la tour f1 peut la prendre (f1f5+).
  const FEN_DAME_LIBRE = '5k2/8/8/5q2/8/8/8/5R1K w - - 0 1'

  it('un bot fort prend systématiquement la dame gratuite (5/5)', async () => {
    const sofia = findBot('sofia') // niveau 4, randomness 0, profondeur 4
    expect(sofia.randomness).toBe(0)
    for (let i = 0; i < 5; i++) {
      const res = await chooseBotMove(FEN_DAME_LIBRE, sofia)
      expect(res.bestMoveUci).toBe('f1f5')
    }
  })

  it('un bot débutant à aléatoire maximal rate la dame dans ce flux aléatoire déterministe', async () => {
    const baby = findBot('baby') // randomness 0.9
    // Flux déterministe : 1er appel = décision de branche (0.5 → aléatoire),
    // 2e appel = tirage pondéré (0.99 → fin de la table, coup calme).
    let call = 0
    vi.spyOn(Math, 'random').mockImplementation(() => (call++ % 2 === 0 ? 0.5 : 0.99))
    const moves = new Chess(FEN_DAME_LIBRE).moves()
    expect(moves.length).toBeGreaterThan(10) // le tirage « fin de table » est bien un autre coup
    for (let i = 0; i < 6; i++) {
      const res = await chooseBotMove(FEN_DAME_LIBRE, baby)
      expect(res.bestMoveUci).not.toBe('f1f5')
    }
  })

  it('tous les bots produisent des coups légaux (position de départ, budget réduit)', async () => {
    // Échantillon représentatif de chaque difficulté (les moteurs distants ne
    // sont jamais requis : preferStockfish retombe sur Studio Engine).
    const sample = ['baby', 'ada', 'camille', 'toucan', 'roca', 'anvil'].map(findBot)
    const start = new Chess()
    const legal = new Set(start.moves({ verbose: true }).map((m) => m.lan))
    for (const bot of sample) {
      const res = await chooseBotMove(start.fen(), bot)
      expect(legal.has(res.bestMoveUci ?? ''), `${bot.id} → ${res.bestMoveUci}`).toBe(true)
    }
  }, 60000)
})

describe('difficultyOfBot — source unique de l\u2019onglet de difficulté', () => {
  it('les bots CX renvoient « humain », les autres leur niveau', () => {
    for (const b of BOTS) {
      if (b.category) expect(difficultyOfBot(b), b.id).toBe(b.category)
      else expect(difficultyOfBot(b), b.id).toBe(difficultyForLevel(b.level))
    }
    const cx = BOTS.find((b) => b.id === 'cx')!
    const veteran = BOTS.find((b) => b.id === 'cx-veteran')!
    // C'est la régression corrigée : un bot CX de niveau 6 ne renvoie PAS « difficile ».
    expect(difficultyForLevel(veteran.level)).toBe('difficile')
    expect(difficultyOfBot(veteran)).toBe('humain')
    expect(difficultyOfBot(cx)).toBe('humain')
    // Cohérence avec le regroupement affiché.
    for (const b of BOTS) {
      expect(BOTS_BY_DIFFICULTY[difficultyOfBot(b)].some((x) => x.id === b.id)).toBe(true)
    }
  })
})

describe('Découplage du Coach', () => {
  it('aucune sélection de bot en mode Coach ni en duo ; requise uniquement en mode bot', () => {
    expect(requiresBotSelection('bot')).toBe(true)
    expect(requiresBotSelection('coach')).toBe(false)
    expect(requiresBotSelection('duo')).toBe(false)
  })
})
