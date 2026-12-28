import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { BUILTIN_PUZZLES } from './puzzles'
import { GENERATED_PUZZLES } from './generatedPuzzles'
import { EXTRA_PUZZLES } from './puzzleBank'
import { LICHESS_PUZZLES } from './lichessPuzzles'
import { forkMotif, uciToMove, validatePosition } from '../lib/chessUtils'

const validate = (p: { fen: string; turn: string; solution: string[]; id: string }) => {
  expect(validatePosition(p.fen), `position illégale dans ${p.id}`).toBeNull()
  const g = new Chess(p.fen)
  expect(g.turn()).toBe(p.turn)
  for (const uci of p.solution) {
    const mv = g.move(uciToMove(uci))
    expect(mv, `coup ${uci} illégal dans ${p.id}`).toBeTruthy()
  }
}

/** Clé FEN pour détection de doublons (4 premiers champs) */
const fenKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

describe('puzzles intégrés', () => {
  it('contiennent au moins 15 puzzles', () => {
    expect(BUILTIN_PUZZLES.length).toBeGreaterThanOrEqual(15)
  })

  it('identifiants uniques', () => {
    const ids = BUILTIN_PUZZLES.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('positions uniques (pas de doublons FEN)', () => {
    const keys = BUILTIN_PUZZLES.map((p) => fenKey(p.fen))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it.each(BUILTIN_PUZZLES)('$id : FEN légal et solution jouable', (p) => {
    validate(p)
  })

  it('chaque puzzle « mat en 1 » des données intégrées est réellement un mat', () => {
    for (const p of BUILTIN_PUZZLES.filter((x) => x.theme === 'mat en 1')) {
      const g = new Chess(p.fen)
      for (const uci of p.solution) g.move(uciToMove(uci))
      expect(g.isCheckmate(), `${p.id} n'est pas un mat en 1`).toBe(true)
    }
  })

  it('tous les coups UCI sont au format standard (pas de + ou #)', () => {
    for (const p of BUILTIN_PUZZLES) {
      for (const uci of p.solution) {
        expect(uci, `${p.id} : coup ${uci} contient un caractère non-UCI`).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/)
      }
    }
  })
})

describe('puzzles générés', () => {
  it('contiennent au moins 100 puzzles', () => {
    expect(GENERATED_PUZZLES.length).toBeGreaterThanOrEqual(100)
  })

  it('identifiants uniques', () => {
    expect(new Set(GENERATED_PUZZLES.map((p) => p.id)).size).toBe(GENERATED_PUZZLES.length)
  })

  it.each(GENERATED_PUZZLES)('$id : FEN légal et solution jouable', (p) => {
    validate(p)
  })
})

describe('grande banque (génération v2)', () => {
  it('contient au moins 3000 puzzles supplémentaires', () => {
    expect(EXTRA_PUZZLES.length).toBeGreaterThanOrEqual(3000)
  })

  it('identifiants uniques', () => {
    expect(new Set(EXTRA_PUZZLES.map((p) => p.id)).size).toBe(EXTRA_PUZZLES.length)
  })

  it('couvre les trois thèmes générés', () => {
    const themes = new Set(EXTRA_PUZZLES.map((p) => p.theme))
    expect(themes.has('mat en 1')).toBe(true)
    expect(themes.has('fourchette')).toBe(true)
    expect(themes.has('promotion')).toBe(true)
  })

  // Échantillon aléatoire : valider TOUTES les 3000+ positions à chaque run
  // coûterait ~10 s ; on vérifie l'intégralité via un pas léger, et chaque
  // puzzle à la demande.
  it.each(EXTRA_PUZZLES)('$id : FEN légal et solution jouable', (p) => {
    validate(p)
  })
})

describe('puzzles Lichess (CC0)', () => {
  it('contiennent au moins 60 puzzles', () => {
    expect(LICHESS_PUZZLES.length).toBeGreaterThanOrEqual(60)
  })

  it('identifiants uniques', () => {
    const ids = LICHESS_PUZZLES.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('positions uniques (pas de doublons FEN)', () => {
    const keys = LICHESS_PUZZLES.map((p) => fenKey(p.fen))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('couvre plusieurs difficultés', () => {
    const difficulties = new Set(LICHESS_PUZZLES.map((p) => p.difficulty))
    expect(difficulties.size).toBeGreaterThanOrEqual(3)
  })

  it('couvre les deux traits (blancs et noirs)', () => {
    const turns = new Set(LICHESS_PUZZLES.map((p) => p.turn))
    expect(turns.has('w')).toBe(true)
    expect(turns.has('b')).toBe(true)
  })

  it('chaque puzzle porte sa provenance Lichess typée', () => {
    for (const p of LICHESS_PUZZLES) {
      expect(p.lichessId, `${p.id} : lichessId manquant`).toMatch(/^[0-9a-z]+$/i)
      expect(p.lichessRating, `${p.id} : lichessRating invalide`).toBeGreaterThan(0)
      expect(p.lichessThemes.length, `${p.id} : lichessThemes vide`).toBeGreaterThan(0)
      for (const t of p.lichessThemes) expect(t, `${p.id} : thème non textuel`).toBeTypeOf('string')
      expect(p.lichessGameId, `${p.id} : lichessGameId invalide`).toMatch(/^game\/.+#\d+$/)
      expect(p.lichessUrl, `${p.id} : lichessUrl invalide`).toMatch(/^https:\/\/lichess\.org\//)
      expect(p.lichessUrl.includes(p.lichessGameId.replace(/^game\//, '')), `${p.id} : lichessUrl ne correspond pas à lichessGameId`).toBe(true)
    }
  })

  it('les lichessId sont uniques', () => {
    const ids = LICHESS_PUZZLES.map((p) => p.lichessId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it.each(LICHESS_PUZZLES)('$id : FEN légal et solution jouable', (p) => {
    validate(p)
  })

  it('tous les coups UCI sont au format standard', () => {
    for (const p of LICHESS_PUZZLES) {
      for (const uci of p.solution) {
        expect(uci, `${p.id} : coup ${uci} non-UCI`).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/)
      }
    }
  })
})

describe('unicité globale (toutes banques confondues)', () => {
  // Les doublons builtin ↔ generated ont été retirés de generatedPuzzles.ts
  // (g006, g024, g027, g085, g090, g093, g127) ; les tests ci-dessous
  // garantissent qu'ils n'y reviennent pas. Les puzzles Lichess ne doivent
  // ajouter aucun doublon non plus.
  const NON_LICHESS = [...BUILTIN_PUZZLES, ...GENERATED_PUZZLES]
  const NON_LICHESS_FENS = new Set(NON_LICHESS.map((p) => fenKey(p.fen)))
  const NON_LICHESS_IDS = new Set(NON_LICHESS.map((p) => p.id))

  it('builtin et generated ne partagent aucune position', () => {
    const generatedFens = new Set(GENERATED_PUZZLES.map((p) => fenKey(p.fen)))
    for (const p of BUILTIN_PUZZLES) {
      expect(generatedFens.has(fenKey(p.fen)), `${p.id} : position déjà présente dans generated`).toBe(false)
    }
  })

  it('builtin et generated ne partagent aucun identifiant', () => {
    const generatedIds = new Set(GENERATED_PUZZLES.map((p) => p.id))
    for (const p of BUILTIN_PUZZLES) {
      expect(generatedIds.has(p.id), `${p.id} : identifiant déjà présent dans generated`).toBe(false)
    }
  })

  it('les puzzles Lichess ne dupliquent pas les positions existantes', () => {
    for (const p of LICHESS_PUZZLES) {
      expect(NON_LICHESS_FENS.has(fenKey(p.fen)), `${p.id} : position déjà existante`).toBe(false)
    }
  })

  it('les puzzles Lichess ne dupliquent pas les identifiants existants', () => {
    for (const p of LICHESS_PUZZLES) {
      expect(NON_LICHESS_IDS.has(p.id), `${p.id} : identifiant déjà existant`).toBe(false)
    }
  })

  it('identifiants Lichess uniques entre eux', () => {
    const ids = LICHESS_PUZZLES.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('positions Lichess uniques entre elles', () => {
    const keys = LICHESS_PUZZLES.map((p) => fenKey(p.fen))
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('motifs annoncés par les puzzles', () => {
  // Note : les puzzles Lichess ne sont pas inclus dans les tests de motifs
  // car leurs thèmes Lichess ne correspondent pas exactement aux motifs
  // attendus par forkMotif et les tests de capture.
  const ALL_PUZZLES = [...BUILTIN_PUZZLES, ...GENERATED_PUZZLES, ...EXTRA_PUZZLES]

  it.each(ALL_PUZZLES.filter((p) => p.theme === 'fourchette'))(
    '$id : le premier coup crée une vraie fourchette',
    (p) => {
      const motif = forkMotif(p.fen, p.solution[0])
      expect(
        motif.ok,
        `${p.id} : pièces attaquées [${motif.attacked.join(', ') || '—'}], échec=${motif.check}`,
      ).toBe(true)
    },
  )

  it.each(ALL_PUZZLES.filter((p) => p.theme === 'gain de matériel'))(
    '$id : le premier coup gagne du matériel',
    (p) => {
      const game = new Chess(p.fen)
      const mv = game.move(uciToMove(p.solution[0]))
      expect(mv?.captured, `${p.id} : ${p.solution[0]} ne capture aucune pièce`).toBeTruthy()
    },
  )
})
