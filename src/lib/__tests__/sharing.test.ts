import { describe, it, expect } from 'vitest'
import { parseSharedFen, shareUrlForFen, exportAllPgn } from '../sharing'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('parseSharedFen — lien ?fen= partagé', () => {
  it('accepte un FEN valide', () => {
    const res = parseSharedFen(START)
    expect(res).not.toBeNull()
    expect(res?.ok).toBe(true)
    if (res?.ok) expect(res.fen).toBe(START)
  })

  it('tronque les espaces parasites', () => {
    const res = parseSharedFen(`  ${START}  `)
    expect(res?.ok).toBe(true)
    if (res?.ok) expect(res.fen).toBe(START)
  })

  it("renvoie l'erreur de validation pour un FEN invalide", () => {
    const res = parseSharedFen('pas-un-fen')
    expect(res).not.toBeNull()
    expect(res?.ok).toBe(false)
    if (res && !res.ok) expect(res.error.length).toBeGreaterThan(0)
  })

  it('renvoie null quand le paramètre est absent', () => {
    expect(parseSharedFen(null)).toBeNull()
    expect(parseSharedFen('')).toBeNull()
  })
})

describe('shareUrlForFen — URL de partage', () => {
  it('encode le FEN dans le hash router', () => {
    const url = shareUrlForFen(START, 'https://example.org/app/')
    expect(url.startsWith('https://example.org/app/')).toBe(true)
    expect(url).toContain('#/jouer?fen=')
    expect(url).toContain(encodeURIComponent(START))
  })

  it('est symétrique avec parseSharedFen', () => {
    const url = shareUrlForFen(START, 'https://example.org/')
    const param = url.split('?fen=')[1]
    const decoded = decodeURIComponent(param)
    const res = parseSharedFen(decoded)
    expect(res?.ok).toBe(true)
  })
})

describe('exportAllPgn — export groupé de la bibliothèque', () => {
  it('concatène les PGN en les séparant par une ligne vide', () => {
    const res = exportAllPgn([{ pgn: '[Event "A"]\n\n1. e4 e5 *' }, { pgn: '[Event "B"]\n\n1. d4 d5 *' }])
    expect(res.count).toBe(2)
    expect(res.content).toBe('[Event "A"]\n\n1. e4 e5 *\n\n[Event "B"]\n\n1. d4 d5 *')
  })

  it('ignore les parties sans PGN', () => {
    const res = exportAllPgn([{ pgn: '' }, { pgn: '1. e4 e5 *' }, { pgn: '   ' }])
    expect(res.count).toBe(1)
    expect(res.content).toBe('1. e4 e5 *')
  })

  it('renvoie un contenu vide pour une bibliothèque vide', () => {
    const res = exportAllPgn([])
    expect(res.count).toBe(0)
    expect(res.content).toBe('')
  })
})
