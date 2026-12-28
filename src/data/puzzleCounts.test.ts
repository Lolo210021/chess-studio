import { describe, expect, it } from 'vitest'
import { BUILTIN_PUZZLES } from './puzzles'
import { GENERATED_PUZZLES } from './generatedPuzzles'
import { EXTRA_PUZZLES } from './puzzleBank'
import { LICHESS_PUZZLES } from './lichessPuzzles'
import { PUZZLE_COUNTS } from './puzzleCounts'

describe('compteurs de puzzles de l’accueil', () => {
  it('restent synchronisés avec les données réelles', () => {
    expect(PUZZLE_COUNTS.builtin).toBe(BUILTIN_PUZZLES.length)
    expect(PUZZLE_COUNTS.generated).toBe(GENERATED_PUZZLES.length)
    expect(PUZZLE_COUNTS.extra).toBe(EXTRA_PUZZLES.length)
    expect(PUZZLE_COUNTS.lichess).toBe(LICHESS_PUZZLES.length)
  })
})
