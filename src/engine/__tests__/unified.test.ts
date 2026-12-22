import { describe, it, expect } from 'vitest'
import { Chess } from 'chess.js'
import { StudioEngine } from '../studio/engine'
import { unifiedFromStudio, unifiedFromEngine, unifiedToAnalysisList } from '../unified'
import { UciInfoCollector } from '../stockfishAdapter'

/**
 * Tests d'équivalence du contrat unifié (étape 2 de docs/engine-fusion.md) :
 * même FEN, mêmes invariants, quel que soit le moteur derrière — score du
 * point de vue des BLANCS, rootMoves cohérents et légaux, PV rejouable.
 */

const MATE_IN_1_WHITE = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K2R w KQkq - 0 1' // Qxf7#
const MATE_IN_1_BLACK = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2' // Qh4#
const PROMOTION = '8/P6k/8/8/8/8/7K/8 w - - 0 1' // a8=dame
const CALM = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('contrat unifié — adaptateur Studio', () => {
  it('mat en 1 des blancs : mateInWhite = +1 et le coup matant est en tête', async () => {
    const u = unifiedFromStudio(new StudioEngine())
    const a = await u.analyze(MATE_IN_1_WHITE, { depth: 3, multipv: 3 })
    expect(a.bestMoveUci).toBe('f3f7')
    expect(a.mateInWhite).toBe(1)
    expect(a.pvSan[0]).toBe('Qxf7#')
    expect(a.pvSan.join(' ')).not.toMatch(/[a-h][1-8][a-h][1-8]/) // pas d'UCI brut
  })

  it('mat en 1 des noirs : mateInWhite = -1 (convention blancs, pas camp au trait)', async () => {
    const u = unifiedFromStudio(new StudioEngine())
    const a = await u.analyze(MATE_IN_1_BLACK, { depth: 3, multipv: 3 })
    expect(a.bestMoveUci).toBe('d8h4')
    expect(a.mateInWhite).toBe(-1)
    // Cohérence : mateInWhite négatif ⇒ pvSan commence par le mat noir.
    expect(a.pvSan[0]).toBe('Qh4#')
  })

  it('promotion : la ligne principale promeut', async () => {
    const u = unifiedFromStudio(new StudioEngine())
    const a = await u.analyze(PROMOTION, { depth: 3, multipv: 2 })
    expect(a.bestMoveUci?.slice(0, 4)).toBe('a7a8')
    expect(a.bestMoveUci?.[4]).toMatch(/[qrbn]/)
    expect(a.pvSan[0]).toContain('=')
  })

  it('position calme : PV légale de bout en bout, score blancs borné', async () => {
    const u = unifiedFromStudio(new StudioEngine())
    const a = await u.analyze(CALM, { depth: 2, multipv: 3 })
    expect(a.bestMoveUci).not.toBeNull()
    const g = new Chess(CALM)
    for (const uci of a.pvUci) {
      const mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      expect(mv, `PV illégal : ${uci}`).not.toBeNull()
    }
    if (a.scoreCpWhite != null) expect(Math.abs(a.scoreCpWhite)).toBeLessThan(10_000)
  })

  it('rootMoves : légaux, uniques, ligne principale en tête', async () => {
    const u = unifiedFromStudio(new StudioEngine())
    const a = await u.analyze(CALM, { depth: 2, multipv: 3 })
    expect(a.rootMoves).toBeDefined()
    const root = a.rootMoves!
    expect(root.length).toBeGreaterThan(1)
    expect(root[0].uci).toBe(a.bestMoveUci)
    expect(new Set(root.map((l) => l.uci)).size).toBe(root.length)
    const g = new Chess(CALM)
    for (const line of root) {
      expect(g.moves({ verbose: true }).some((m) => m.lan === line.uci), `coup illégal : ${line.uci}`).toBe(true)
    }
    // Convention blancs : le mate d'une variante est également converti.
    const mateRoot = await u.analyze(MATE_IN_1_WHITE, { depth: 3, multipv: 3 })
    expect(mateRoot.rootMoves![0].mateInWhite).toBe(1)
  })

  it('unifiedFromEngine route selon `name` et la conversion retour reste blanche', async () => {
    const engine = new StudioEngine()
    const u = unifiedFromEngine(engine)
    const a = await u.analyze(MATE_IN_1_BLACK, { depth: 3, multipv: 2 })
    const list = unifiedToAnalysisList(a)
    expect(list.length).toBeGreaterThanOrEqual(1)
    expect(list[0].mateIn).toBe(-1)
    expect(list[0].engineName).toBe(engine.label)
    // Pas de variante quand le moteur n'en a pas fourni (repli mono-PV documenté).
    const mono = unifiedToAnalysisList({ ...a, rootMoves: undefined })
    expect(mono.length).toBe(1)
  })
})

describe('collecteur UCI (pur, sans worker)', () => {
  it('parse la ligne principale UCI classique', () => {
    const c = new UciInfoCollector()
    c.feedInfo('info depth 12 seldepth 15 multipv 1 score cp 34 nodes 1234 nps 56789 pv e2e4 e7e5 g1f3')
    c.feedInfo('info depth 13 seldepth 16 multipv 1 score cp 41 nodes 2345 nps 56789 pv e2e4 e7e5 g1f3')
    const main = c.main()
    expect(main?.depth).toBe(13)
    expect(main?.scoreCp).toBe(41)
    expect(main?.pvUci).toEqual(['e2e4', 'e7e5', 'g1f3'])
    expect(c.lineCount).toBe(1)
  })

  it('ignore les infos plus superficielles et les lignes sans pv', () => {
    const c = new UciInfoCollector()
    c.feedInfo('info depth 10 score cp 10 pv e2e4')
    c.feedInfo('info depth 9 score cp 99 pv a1a2') // plus superficielle : ignorée
    c.feedInfo('info string hash 123') // sans pv : ignorée
    expect(c.main()?.scoreCp).toBe(10)
    expect(c.lineCount).toBe(1)
  })

  it('agrège le multi-variantes UCI (multipv 1..3) trié par index', () => {
    const c = new UciInfoCollector()
    c.feedInfo('info depth 10 multipv 1 score cp 40 pv e2e4')
    c.feedInfo('info depth 10 multipv 2 score cp 12 pv d2d4')
    c.feedInfo('info depth 10 multipv 3 score cp 5 pv g1f3')
    const root = c.rootLines('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')
    expect(root.map((l) => l.uci)).toEqual(['e2e4', 'd2d4', 'g1f3'])
    expect(root.map((l) => l.san)).toEqual(['e4', 'd4', 'Nf3'])
    // Scores UCI = camp au trait : ici les blancs au trait, valeurs telles quelles.
    expect(root.map((l) => l.score)).toEqual([40, 12, 5])
  })

  it('convertit un mat UCI sur l\u2019échelle du moteur (roundtrip avec mateInFromScore)', async () => {
    const c = new UciInfoCollector()
    c.feedInfo('info depth 5 multipv 1 score mate 1 pv f3f7')
    c.feedInfo('info depth 5 multipv 2 score cp -30 pv e2e4')
    const root = c.rootLines('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K2R w KQkq - 0 1')
    expect(root[0].score).toBe(99_999) // mat en 1 (camp au trait) = MATE_SCORE - 1
    const { mateInFromScore } = await import('../studio/search')
    expect(mateInFromScore(root[0].score)).toBe(1)
    expect(root[0].san).toBe('Qxf7#')
  })
})
