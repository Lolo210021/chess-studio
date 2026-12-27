import { describe, expect, it } from 'vitest'
import { importedGameRecord, parsePgnGame, parsePgnGames, splitPgnGames } from '../pgnImport'

// Contrats de l'import PGN :
//  - une partie avec en-têtes est rejouée (coups SAN, résultat, FEN final) ;
//  - un fichier multi-parties est découpé en parties individuelles ;
//  - une position de départ alternative ([SetUp 1] + [FEN]) est conservée ;
//  - un PGN invalide produit une erreur explicite, pas de plante ;
//  - l'enregistrement bibliothèque est complet et marqué « import ».

const GAME_1 = `[Event "Partie test"]
[Site "Local"]
[Date "2026.01.01"]
[Round "1"]
[White "Alice"]
[Black "Bob"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O *`

const GAME_2 = `[Event "Seconde"]
[Result "0-1"]

1. d4 d5 2. c4 e6 0-1`

describe('splitPgnGames — découpage multi-parties', () => {
  it('sépare deux parties avec en-têtes', () => {
    const games = splitPgnGames(`${GAME_1}\n\n${GAME_2}`)
    expect(games).toHaveLength(2)
    expect(games[0]).toContain('Partie test')
    expect(games[1]).toContain('Seconde')
  })

  it('retourne une seule partie pour un PGN simple', () => {
    expect(splitPgnGames(GAME_1)).toHaveLength(1)
  })

  it('retourne rien pour un texte vide', () => {
    expect(splitPgnGames('   \n  ')).toHaveLength(0)
  })
})

describe('parsePgnGame — lecture d’une partie', () => {
  it('rejoue les coups et mappe le résultat', () => {
    const g = parsePgnGame(GAME_1)
    expect(g.error).toBeUndefined()
    expect(g.moves).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O'])
    expect(g.result).toBe('white')
    expect(g.startFen).toBeUndefined()
  })

  it('lit le résultat 0-1', () => {
    expect(parsePgnGame(GAME_2).result).toBe('black')
  })

  it('conserve une position de départ alternative ([SetUp 1] + [FEN])', () => {
    // Position après 1. e4, aux noirs de jouer.
    const pgn = `[SetUp "1"]
[FEN "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"]
[Result "*"]

1... c5 *`
    const g = parsePgnGame(pgn)
    expect(g.error).toBeUndefined()
    expect(g.moves).toEqual(['c5'])
    expect(g.startFen).toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')
  })

  it('signale une erreur explicite sur un PGN invalide', () => {
    const g = parsePgnGame('1. e4 e5 2. Ke2???')
    expect(g.error).toBeTruthy()
    expect(g.moves).toEqual([])
  })
})

describe('parsePgnGames — fichier complet', () => {
  it('importe les deux parties d’un fichier multi-parties', () => {
    const games = parsePgnGames(`${GAME_1}\n\n${GAME_2}`)
    expect(games).toHaveLength(2)
    expect(games[0].result).toBe('white')
    expect(games[1].result).toBe('black')
    expect(games[1].moves[0]).toBe('d4')
  })

  it('signale l’absence de PGN', () => {
    const games = parsePgnGames('bonjour le monde')
    expect(games).toHaveLength(1)
    expect(games[0].error).toBeTruthy()
  })
})

describe('importedGameRecord — enregistrement bibliothèque', () => {
  it('construit une fiche complète marquée import', () => {
    const imported = parsePgnGame(GAME_1)
    const rec = importedGameRecord(imported, 'id-test', 1234)
    expect(rec.id).toBe('id-test')
    expect(rec.botId).toBe('import')
    expect(rec.mode).toBe('duo')
    expect(rec.moves).toHaveLength(9)
    expect(rec.playerMoves).toBe(5)
    expect(rec.result).toBe('white')
    expect(rec.timeControl.label).toBe('Import PGN')
    expect(rec.startedAt).toBe(1234)
  })
})
