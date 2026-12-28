/**
 * Non-régression Maestro — signe des évaluations affichées.
 *
 * Convention du projet : `EngineAnalysis.scoreCp` est TOUJOURS du point de
 * vue des blancs (positif = avantage blanc), comme `describeEval`.
 *
 * Défaut corrigé : les variantes secondaires de `analyzePosition` inversaient
 * le signe dans les DEUX cas (blancs au trait → score negatif affiché ;
 * noirs au trait → score positif affiché), ce qui rendait les évaluations
 * des variantes incohérentes avec la ligne principale.
 *
 * Positions de référence : blancs gagnants avec une dame de plus → TOUTES
 * les lignes (principale et secondaires) doivent être positives pour les
 * blancs au trait, négatives pour les noirs au trait.
 */
import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { StudioEngine } from './engine'

const WIN_WHITE_TO_MOVE = '4k3/8/8/8/8/8/8/4KQ2 w - - 0 1'
const WIN_BLACK_TO_MOVE = '4k3/8/8/8/8/8/8/4KQ2 b - - 0 1'
const BLACK_WINNING = '4K3/8/8/8/8/8/8/4kq2 b - - 0 1'

describe('Maestro — signe des évaluations (perspective blanche constante)', () => {
  it('blancs au trait : toutes les lignes affichées sont positives', async () => {
    const engine = new StudioEngine()
    const lines = await engine.analyzePosition(WIN_WHITE_TO_MOVE, { depth: 2, timeMs: 4000 })
    expect(lines.length).toBeGreaterThan(0)
    for (const l of lines) {
      expect(l.scoreCp ?? 0, `ligne ${l.bestMoveUci}`).toBeGreaterThan(0)
    }
  })

  it('noirs au trait : position blanche gagnante → toutes les lignes positives', async () => {
    const engine = new StudioEngine()
    const lines = await engine.analyzePosition(WIN_BLACK_TO_MOVE, { depth: 2, timeMs: 4000 })
    expect(lines.length).toBeGreaterThan(0)
    for (const l of lines) {
      expect(l.scoreCp ?? 0, `ligne ${l.bestMoveUci}`).toBeGreaterThan(0)
    }
  })

  it('noirs au trait : position noire gagnante → toutes les lignes négatives', async () => {
    const engine = new StudioEngine()
    const lines = await engine.analyzePosition(BLACK_WINNING, { depth: 2, timeMs: 4000 })
    expect(lines.length).toBeGreaterThan(0)
    for (const l of lines) {
      expect(l.scoreCp ?? 0, `ligne ${l.bestMoveUci}`).toBeLessThan(0)
    }
  })

  it('les coups affichés (principal et variantes) sont légaux', async () => {
    const engine = new StudioEngine()
    const lines = await engine.analyzePosition(WIN_WHITE_TO_MOVE, { depth: 2, timeMs: 4000 })
    const legal = new Set(new Chess(WIN_WHITE_TO_MOVE).moves({ verbose: true }).map((m) => m.lan))
    for (const l of lines) expect(legal.has(l.bestMoveUci ?? ''), l.bestMoveUci ?? '').toBe(true)
  })

  it('mat en 1 pour les blancs : mateIn vaut +1, pas une distance arbitraire', async () => {
    const engine = new StudioEngine()
    const [line] = await engine.analyzePosition('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 2, timeMs: 3000 })
    expect(line.mateIn).toBe(1)
    expect(line.scoreCp ?? 0).toBeGreaterThan(90000)
  })

  it('mat en 1 pour les noirs : mateIn est négatif (perspective blanche)', async () => {
    const engine = new StudioEngine()
    const [line] = await engine.analyzePosition('4r1k1/8/8/8/8/8/5PPP/6K1 b - - 0 1', { depth: 2, timeMs: 3000 })
    expect(line.mateIn).toBe(-1)
    expect(line.scoreCp ?? 0).toBeLessThan(-90000)
  })

  it('mat en 2 : la distance au mat est conservée', async () => {
    const engine = new StudioEngine()
    // Budget large (4 s) : le mat en 2 n'est détecté qu'à la profondeur 3 de
    // la racine (coup + réplique + mat). Sous charge CPU (suites de tests en
    // parallèle), 3000 ms de temps mural ne garantissent pas l'aboutissement
    // de cette itération — le moteur publie alors par design le dernier
    // niveau TERMINÉ, sans mat. Le sujet de ce test est la conversion du
    // signe/de la distance, pas la vitesse de recherche (couverte par
    // limits.test.ts, même position, budget 4 s).
    const [line] = await engine.analyzePosition('7k/8/8/8/8/8/R7/1R5K w - - 0 1', { depth: 4, timeMs: 4000 })
    expect(line.mateIn).toBe(2)
    expect(line.bestMoveUci).toBe('a2a7')
  }, 15000)
})
