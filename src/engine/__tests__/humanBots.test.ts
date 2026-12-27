import { describe, it, expect, vi } from 'vitest'
import { Chess } from 'chess.js'
import {
  BOTS,
  BOTS_BY_DIFFICULTY,
  DIFFICULTY_ORDER,
  DIFFICULTY_LABELS,
  DIFFICULTY_DESCRIPTIONS,
  DIFFICULTY_ICONS,
  difficultyForLevel,
  chooseBotMove,
} from '../index'
import { humanThinkDelayMs, pickHumanMove, leavesLoosePiece, type ThinkContext } from '../humanBots'
import type { BotProfile } from '../../types'

// La recherche CX passe par le repli « fil principal coopératif » en test
// (pas de Web Worker sous vitest) : ~250 ms par coup, les boucles de 20-30
// appels dépassent le timeout par défaut.
vi.setConfig({ testTimeout: 60_000 })

/** Position où une tour blanche capture une dame noire libre en d5 : la prise est trivialement meilleure. */
const FREE_QUEEN = '4k3/pppppppp/8/3q4/8/5P2/PPP1PPPP/3RK3 w - - 0 1'

describe('catégorie Humain — intégrité de l\u2019écurie', () => {
  it('la catégorie humain existe dans l\u2019ordre, les libellés et les icônes', () => {
    expect(DIFFICULTY_ORDER).toContain('humain')
    expect(DIFFICULTY_LABELS.humain).toBe('Humain')
    expect(DIFFICULTY_DESCRIPTIONS.humain.length).toBeGreaterThan(10)
    expect(DIFFICULTY_ICONS.humain.length).toBeGreaterThan(0)
  })

  it('les bots CX vivent exclusivement dans leur catégorie', () => {
    const cx = BOTS.filter((b) => b.category === 'humain')
    expect(cx.length).toBeGreaterThanOrEqual(3)
    expect(cx.every((b) => b.id.startsWith('cx'))).toBe(true)
    expect(BOTS_BY_DIFFICULTY.humain.map((b) => b.id)).toEqual(cx.map((b) => b.id).sort((a, b) => {
      const ea = cx.find((x) => x.id === a)!.elo
      const eb = cx.find((x) => x.id === b)!.elo
      return ea - eb
    }))
    // Aucun bot classique n'a été aspiré dans le groupe.
    expect(BOTS_BY_DIFFICULTY.humain.every((b) => b.category === 'humain')).toBe(true)
    // Le mapping par niveau est inchangé.
    expect(difficultyForLevel(2)).toBe('facile')
    expect(difficultyForLevel(9)).toBe('expert')
  })

  it('chaque bot humain déclare des traits cohérents', () => {
    for (const bot of BOTS_BY_DIFFICULTY.humain) {
      expect(bot.human).toBeDefined()
      const h = bot.human!
      expect(h.mistakeChance).toBeGreaterThanOrEqual(0)
      expect(h.mistakeChance).toBeLessThan(0.3)
      expect(h.softErrorChance).toBeGreaterThanOrEqual(0)
      expect(h.mateAwareness).toBeGreaterThan(0)
      expect(h.mateAwareness).toBeLessThanOrEqual(1)
      expect(h.reactionMs[0]).toBeLessThan(h.reactionMs[1])
      expect(bot.randomness).toBe(0) // l'imperfection passe par les traits humains
    }
  })
})

describe('pickHumanMove — comportement', () => {
  it('renvoie toujours un coup légal, sur 30 positions variées', async () => {
    const cx = BOTS.find((b) => b.id === 'cx')!
    const game = new Chess()
    let checked = 0
    for (let i = 0; i < 30 && checked < 12; i++) {
      const res = await pickHumanMove(game.fen(), cx, { skipReactionDelay: true })
      const legal = game.moves({ verbose: true }).map((m) => m.lan)
      expect(legal).toContain(res.bestMoveUci)
      game.move(res.bestMoveUci)
      checked++
      if (game.isGameOver()) break
    }
    expect(checked).toBeGreaterThan(5)
  })

  it('un bot avec mistakeChance = 1 s\u2019écarte du meilleur coup (erreur franche réelle)', async () => {
    const base = BOTS.find((b) => b.id === 'cx')!
    const bot: BotProfile = { ...base, human: { ...base.human!, mistakeChance: 1, softErrorChance: 0 } }
    const legal = new Chess(FREE_QUEEN).moves({ verbose: true }).map((m) => m.lan)
    expect(legal.length).toBeGreaterThan(15) // assez de coups pour que le hasard s'écarte
    let different = 0
    for (let i = 0; i < 20; i++) {
      const res = await pickHumanMove(FREE_QUEEN, bot, { skipReactionDelay: true })
      expect(legal).toContain(res.bestMoveUci)
      if (res.bestMoveUci !== 'd1d5') different++
    }
    expect(different).toBeGreaterThan(10)
  })

  it('un bot quasi parfait joue le meilleur coup à la longue', async () => {
    const base = BOTS.find((b) => b.id === 'cx')!
    const bot: BotProfile = { ...base, human: { mistakeChance: 0, softErrorChance: 0, mateAwareness: 1, reactionMs: [0, 0] } }
    let best = 0
    for (let i = 0; i < 8; i++) {
      const res = await pickHumanMove(FREE_QUEEN, bot, { skipReactionDelay: true })
      if (res.bestMoveUci === 'd1d5') best++
    }
    expect(best).toBe(8)
  })

  it('un bot avec mateAwareness = 1 ne rate pas le mat en 1', async () => {
    const base = BOTS.find((b) => b.id === 'cx')!
    const bot: BotProfile = { ...base, human: { ...base.human!, mateAwareness: 1 } }
    const mateFen = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1' // Ra8#
    const res = await pickHumanMove(mateFen, bot, { skipReactionDelay: true })
    expect(res.bestMoveUci).toBe('a1a8')
    expect(res.mateIn).toBe(1)
  })

  it('un bot distrait peut rater le mat en 1 (mateAwareness = 0)', async () => {
    const base = BOTS.find((b) => b.id === 'cx')!
    const bot: BotProfile = { ...base, human: { ...base.human!, mateAwareness: 0, mistakeChance: 0, softErrorChance: 0 } }
    const mateFen = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
    for (let i = 0; i < 20; i++) {
      const res = await pickHumanMove(mateFen, bot, { skipReactionDelay: true })
      // Il ne « trouve » jamais le mat par hasard : il ne le voit pas.
      expect(res.bestMoveUci).not.toBe('a1a8')
    }
  })
})

describe('temps de réflexion humain', () => {
  it('le délai reste dans l\u2019intervalle déclaré', () => {
    const cx = BOTS.find((b) => b.id === 'cx')!
    for (let i = 0; i < 50; i++) {
      const d = humanThinkDelayMs(cx)
      expect(d).toBeGreaterThanOrEqual(cx.human!.reactionMs[0])
      expect(d).toBeLessThanOrEqual(cx.human!.reactionMs[1])
    }
  })

  it('position forcée (peu de coups légaux ou mat en 1) : décision rapide', () => {
    const cx = BOTS.find((b) => b.id === 'cx')!
    const [min, max] = cx.human!.reactionMs
    const context: ThinkContext = {
      legalMoves: 3, isOpening: false, isEndgame: false,
      hasChecks: false, hasCaptures: false, hasMateIn1: false,
    }
    // Avec le facteur 0.4, le délai est borné mais tend vers le bas de l'intervalle.
    let total = 0
    const n = 200
    for (let i = 0; i < n; i++) {
      const d = humanThinkDelayMs(cx, context)
      expect(d).toBeGreaterThanOrEqual(min)
      expect(d).toBeLessThanOrEqual(max)
      total += d
    }
    // La moyenne doit être nettement inférieure à la moyenne sans contexte (~milieu d'intervalle).
    const mid = (min + max) / 2
    expect(total / n).toBeLessThan(mid)
  })

  it('mat en 1 disponible : décision encore plus rapide', () => {
    const cx = BOTS.find((b) => b.id === 'cx')!
    const [min, max] = cx.human!.reactionMs
    const context: ThinkContext = {
      legalMoves: 20, isOpening: false, isEndgame: false,
      hasChecks: true, hasCaptures: false, hasMateIn1: true,
    }
    let total = 0
    const n = 200
    for (let i = 0; i < n; i++) {
      const d = humanThinkDelayMs(cx, context)
      expect(d).toBeGreaterThanOrEqual(min)
      expect(d).toBeLessThanOrEqual(max)
      total += d
    }
    expect(total / n).toBeLessThan((min + max) / 2)
  })

  it('tactique présente (échecs/prises) : réflexion plus longue que la moyenne', () => {
    const cx = BOTS.find((b) => b.id === 'cx')!
    const [min, max] = cx.human!.reactionMs
    const context: ThinkContext = {
      legalMoves: 30, isOpening: false, isEndgame: false,
      hasChecks: true, hasCaptures: true, hasMateIn1: false,
    }
    let total = 0
    const n = 200
    for (let i = 0; i < n; i++) {
      const d = humanThinkDelayMs(cx, context)
      expect(d).toBeGreaterThanOrEqual(min)
      expect(d).toBeLessThanOrEqual(max)
      total += d
    }
    // Facteur 1.3 : la moyenne tend vers le haut de l'intervalle, mais bornée à max.
    expect(total / n).toBeGreaterThan(min + (max - min) * 0.3)
  })

  it('finale épurée sans tactique : décision plus rapide', () => {
    const cx = BOTS.find((b) => b.id === 'cx')!
    const [min, max] = cx.human!.reactionMs
    const context: ThinkContext = {
      legalMoves: 25, isOpening: false, isEndgame: true,
      hasChecks: false, hasCaptures: false, hasMateIn1: false,
    }
    let total = 0
    const n = 200
    for (let i = 0; i < n; i++) {
      const d = humanThinkDelayMs(cx, context)
      expect(d).toBeGreaterThanOrEqual(min)
      expect(d).toBeLessThanOrEqual(max)
      total += d
    }
    expect(total / n).toBeLessThan((min + max) / 2)
  })

  it('ouverture : réflexion longue (théorie)', () => {
    const cx = BOTS.find((b) => b.id === 'cx')!
    const [min, max] = cx.human!.reactionMs
    const context: ThinkContext = {
      legalMoves: 20, isOpening: true, isEndgame: false,
      hasChecks: false, hasCaptures: false, hasMateIn1: false,
    }
    let total = 0
    const n = 200
    for (let i = 0; i < n; i++) {
      const d = humanThinkDelayMs(cx, context)
      expect(d).toBeGreaterThanOrEqual(min)
      expect(d).toBeLessThanOrEqual(max)
      total += d
    }
    // Facteur 1.2 : tendance vers le haut de l'intervalle.
    expect(total / n).toBeGreaterThan(min + (max - min) * 0.4)
  })

  it('chooseBotMove route les bots humains vers pickHumanMove (coup légal)', async () => {
    const cx = BOTS.find((b) => b.id === 'cx-veteran')!
    const res = await chooseBotMove(FREE_QUEEN, cx)
    const legal = new Chess(FREE_QUEEN).moves({ verbose: true }).map((m) => m.lan)
    expect(legal).toContain(res.bestMoveUci)
  })
})

describe('tempéraments CX (styles)', () => {
  const opts = { skipReactionDelay: true }
  const botOf = (id: string, overrides: Partial<NonNullable<BotProfile['human']>> = {}): BotProfile => {
    const base = BOTS.find((b) => b.id === id)!
    return { ...base, human: { ...base.human!, ...overrides } } as BotProfile
  }

  it('l\u2019écurie CX compte 6 bots, un seul par tempérament', () => {
    const cx = BOTS.filter((b) => b.category === 'humain')
    expect(cx.map((b) => b.id).sort()).toEqual(
      ['cx', 'cx-cadet', 'cx-flamme', 'cx-rempart', 'cx-sacrifice', 'cx-veteran'].sort(),
    )
    expect(cx.filter((b) => b.human?.style === 'sacrificeur').map((b) => b.id)).toEqual(['cx-sacrifice'])
    expect(cx.filter((b) => b.human?.style === 'rempart').map((b) => b.id)).toEqual(['cx-rempart'])
    expect(cx.filter((b) => b.human?.style === 'attaquant').map((b) => b.id)).toEqual(['cx-flamme'])
    // Tri par Elo croissant dans l'ordre de déclaration.
    const elos = cx.map((b) => b.elo)
    expect([...elos].sort((a, b) => a - b)).toEqual(elos)
  })

  it('CX Sacrifice offre du matériel régulièrement (légal, jamais systématique)', async () => {
    const bot = botOf('cx-sacrifice', { mistakeChance: 0, softErrorChance: 0 })
    const fen = '4k3/3r4/8/8/8/8/PPP2PPP/3QK3 w - - 0 1'
    const legal = new Chess(fen).moves({ verbose: true }).map((m) => m.lan)
    let sacrifices = 0
    for (let i = 0; i < 24; i++) {
      const res = await pickHumanMove(fen, bot, opts)
      expect(legal).toContain(res.bestMoveUci)
      // Dame offerte sur la colonne d à la tour d7 (sauf d1d7 qui GAGNE la tour).
      if (res.bestMoveUci!.startsWith('d1d') && res.bestMoveUci !== 'd1d7') sacrifices++
    }
    expect(sacrifices).toBeGreaterThanOrEqual(3)
    expect(sacrifices).toBeLessThanOrEqual(22)
  })

  it('CX Rempart ne laisse jamais une pièce en prise (hors erreur franche)', async () => {
    const bot = botOf('cx-rempart', { mistakeChance: 0 })
    const fen = '4k3/3q4/8/8/8/8/8/4K2R w - - 0 1'
    for (let i = 0; i < 20; i++) {
      const res = await pickHumanMove(fen, bot, opts)
      expect(leavesLoosePiece(fen, res.bestMoveUci!), `coup lâche joué : ${res.bestMoveUci}`).toBe(false)
    }
  })

  it('CX Flamme saute sur les échecs disponibles (même imparfaits), sans excès', async () => {
    const bot = botOf('cx-flamme', { mistakeChance: 0, softErrorChance: 0 })
    const fen = '4k3/8/8/3q4/8/8/8/R3K3 w - - 0 1'
    const legal = new Chess(fen).moves({ verbose: true }).map((m) => m.lan)
    let checks = 0
    for (let i = 0; i < 24; i++) {
      const res = await pickHumanMove(fen, bot, opts)
      expect(legal).toContain(res.bestMoveUci)
      // Ra8+ est le seul échec de la position — et il perd la tour (d5-a8).
      if (res.bestMoveUci === 'a1a8') checks++
    }
    expect(checks).toBeGreaterThanOrEqual(4)
    expect(checks).toBeLessThanOrEqual(21)
  })
})
