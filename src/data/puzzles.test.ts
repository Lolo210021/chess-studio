import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { BUILTIN_PUZZLES } from './puzzles'
import { GENERATED_PUZZLES } from './generatedPuzzles'
import { EXTRA_PUZZLES } from './puzzleBank'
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

describe('puzzles intégrés', () => {
  it('contiennent au moins 15 puzzles', () => {
    expect(BUILTIN_PUZZLES.length).toBeGreaterThanOrEqual(15)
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

describe('motifs annoncés par les puzzles', () => {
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