import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import type { EngineAnalysis } from '../../types'
import {
  SUGGESTION_MAX_REPLY_CHARS,
  ensureSuggestionInReply,
  fallbackLegalSuggestion,
  isMoveSuggestionRequest,
  replyMentionsSuggestion,
  resolveMoveSuggestion,
  suggestionFromAnalysis,
  type MoveSuggestion,
} from '../chat/moveSuggestion'

// Contrats des suggestions de coup : un coup toujours légal (moteur validé ou
// repli), une détection fiable des demandes, et une réponse qui cite le coup.

function analysis(overrides: Partial<EngineAnalysis> = {}): EngineAnalysis {
  return {
    fen: new Chess().fen(),
    scoreCp: 20,
    mateIn: null,
    depth: 2,
    bestMoveUci: 'e2e4',
    pvSan: ['e4'],
    engineName: 'test',
    ...overrides,
  }
}

function legalMoves(fen: string): string[] {
  return new Chess(fen).moves()
}

function expectLegal(fen: string, suggestion: MoveSuggestion | null): void {
  expect(suggestion).not.toBeNull()
  const game = new Chess(fen)
  const legal = game.moves({ verbose: true })
  const move = legal.find((m) => m.lan === suggestion!.uci && m.san === suggestion!.san)
  expect(move, `${suggestion?.uci} doit être un coup légal de ${fen}`).toBeTruthy()
}

const START = new Chess().fen()

describe('isMoveSuggestionRequest — détecte une demande de coup', () => {
  it('reconnaît les demandes explicites, questions et impératifs', () => {
    const requests = [
      'Un conseil ?',
      'Tu as un conseil pour moi ?',
      'Quel est le meilleur coup ?',
      'Quel coup jouer ?',
      'Que jouer ?',
      'Quoi jouer maintenant ?',
      'Je joue quoi ?',
      'Que dois-je jouer ?',
      'Tu conseilles quoi ?',
      'Donne-moi un coup',
      'Proposez une idée',
      'Suggère un coup',
      'Comment gagner ?',
      'Un indice ?',
      'aide-moi',
      'give me a hint',
    ]
    for (const text of requests) {
      expect(isMoveSuggestionRequest(text), text).toBe(true)
    }
  })

  it('ignore les salutations, remarques et questions sur la partie', () => {
    const others = [
      '',
      '   ',
      'Bonjour',
      'Salut !',
      'Qui a l’avantage ?',
      'Bien joué !',
      'Belle partie.',
      'Tu penses quoi de la position ?',
      'C’est à qui de jouer ?',
      'Quelle est cette ouverture ?',
      'Merci',
    ]
    for (const text of others) {
      expect(isMoveSuggestionRequest(text), text).toBe(false)
    }
  })
})

describe('suggestionFromAnalysis — coup du moteur revérifié avec chess.js', () => {
  it('retient le coup UCI valide et son SAN', () => {
    const suggestion = suggestionFromAnalysis(START, analysis({ bestMoveUci: 'e2e4', pvSan: [] }))
    expect(suggestion).toEqual({ uci: 'e2e4', san: 'e4' })
    expectLegal(START, suggestion)
  })

  it('accepte la casse, les espaces et une promotion complète', () => {
    expect(suggestionFromAnalysis(START, analysis({ bestMoveUci: ' E2E4 ', pvSan: [] }))).toEqual({
      uci: 'e2e4',
      san: 'e4',
    })
    const promotionFen = '7k/P7/8/8/8/8/8/7K w - - 0 1'
    const promotion = suggestionFromAnalysis(
      promotionFen,
      analysis({ fen: promotionFen, bestMoveUci: 'a7a8q', pvSan: [] }),
    )
    expect(promotion?.uci).toBe('a7a8q')
    expect(promotion?.san).toBe('a8=Q+')
    expectLegal(promotionFen, promotion)
  })

  it('retombe sur le premier SAN de la variante quand l’UCI est absente ou illégale', () => {
    expect(suggestionFromAnalysis(START, analysis({ bestMoveUci: null, pvSan: ['d4', 'd5'] }))).toEqual({
      uci: 'd2d4',
      san: 'd4',
    })
    expect(suggestionFromAnalysis(START, analysis({ bestMoveUci: 'e2e5', pvSan: ['Nf3'] }))).toEqual({
      uci: 'g1f3',
      san: 'Nf3',
    })
    // SAN avec marque d'échec/mat ou casse différente : canonisé avant comparaison.
    const mateFen = '6k1/5ppp/8/8/8/8/8/R6K w - - 0 1'
    expect(suggestionFromAnalysis(mateFen, analysis({ fen: mateFen, bestMoveUci: null, pvSan: ['RA8#'] }))).toEqual({
      uci: 'a1a8',
      san: 'Ra8#',
    })
  })

  it('refuse un coup illégal ou une analyse vide, et un FEN invalide', () => {
    expect(suggestionFromAnalysis(START, analysis({ bestMoveUci: 'e2e5', pvSan: [] }))).toBeNull()
    expect(suggestionFromAnalysis(START, analysis({ bestMoveUci: 'Qh5', pvSan: ['Qh5'] }))).toBeNull()
    expect(suggestionFromAnalysis(START, analysis({ bestMoveUci: null, pvSan: [] }))).toBeNull()
    expect(suggestionFromAnalysis(START, null)).toBeNull()
    expect(suggestionFromAnalysis(START, undefined)).toBeNull()
    expect(suggestionFromAnalysis('pas un fen', analysis({ bestMoveUci: 'e2e4' }))).toBeNull()
  })

  it('ne rend rien quand la position est terminée (pat ou mat)', () => {
    const mate = new Chess()
    for (const san of ['f3', 'e5', 'g4', 'Qh4#']) mate.move(san)
    const mateFen = mate.fen()
    expect(mate.isCheckmate()).toBe(true)
    expect(suggestionFromAnalysis(mateFen, analysis({ fen: mateFen, bestMoveUci: 'e2e4' }))).toBeNull()
    // Pat : roi noir a8, dame blanche c7, roi blanc h1 (aucun coup légal noir).
    const stalemateFen = 'k7/2Q5/8/8/8/8/8/7K b - - 0 1'
    expect(new Chess(stalemateFen).isStalemate()).toBe(true)
    expect(suggestionFromAnalysis(stalemateFen, analysis({ fen: stalemateFen, bestMoveUci: 'a8a7' }))).toBeNull()
  })
})

describe('fallbackLegalSuggestion — repli toujours légal', () => {
  it('préfère le mat, puis l’échec, puis la capture, sinon le premier coup légal', () => {
    const mateFen = '6k1/5ppp/8/8/8/8/8/R6K w - - 0 1'
    const mate = fallbackLegalSuggestion(mateFen)
    expect(mate?.san).toContain('#')
    expectLegal(mateFen, mate)

    const checkFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1'
    const check = fallbackLegalSuggestion(checkFen)
    expect(check?.san).toContain('+')
    expect(check?.san).not.toContain('#')
    expectLegal(checkFen, check)

    const captureFen = '7k/8/8/8/8/8/p7/R6K w - - 0 1'
    const capture = fallbackLegalSuggestion(captureFen)
    expect(capture?.san).toMatch(/^Rxa2/)
    expectLegal(captureFen, capture)

    const quietFen = '4k3/8/8/8/8/8/8/4K3 w - - 0 1'
    const firstLegal = new Chess(quietFen).moves({ verbose: true })[0]
    const quiet = fallbackLegalSuggestion(quietFen)
    expect(quiet).toEqual({ uci: firstLegal.lan, san: firstLegal.san })
    expectLegal(quietFen, quiet)
  })

  it('ne rend rien sur un FEN invalide ou une position sans coup légal', () => {
    expect(fallbackLegalSuggestion('pas un fen')).toBeNull()
    const mate = new Chess()
    for (const san of ['f3', 'e5', 'g4', 'Qh4#']) mate.move(san)
    expect(fallbackLegalSuggestion(mate.fen())).toBeNull()
    const stalemateFen = 'k7/2Q5/8/8/8/8/8/7K b - - 0 1'
    expect(fallbackLegalSuggestion(stalemateFen)).toBeNull()
  })

  it('reste légal sur plusieurs positions de départ réalistes', () => {
    const game = new Chess()
    for (const san of ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6']) {
      const before = game.fen()
      const suggestion = fallbackLegalSuggestion(before)
      expectLegal(before, suggestion)
      game.move(san)
    }
    expect(legalMoves(START).length).toBeGreaterThan(0)
  })
})

describe('resolveMoveSuggestion — moteur d’abord, repli légal ensuite', () => {
  it('retient le coup du moteur quand il est légal', () => {
    const suggestion = resolveMoveSuggestion(START, analysis({ bestMoveUci: 'd2d4', pvSan: ['d4'] }))
    expect(suggestion).toEqual({ uci: 'd2d4', san: 'd4' })
  })

  it('écarte un coup moteur illégal et choisit un coup légal de secours', () => {
    const suggestion = resolveMoveSuggestion(START, analysis({ bestMoveUci: 'e2e5', pvSan: ['Qh9'] }))
    expect(suggestion).not.toBeNull()
    expect(suggestion?.uci).not.toBe('e2e5')
    expectLegal(START, suggestion)
  })

  it('sans analyse (moteur indisponible), produit quand même un coup légal', () => {
    const suggestion = resolveMoveSuggestion(START, null)
    expect(suggestion).not.toBeNull()
    expectLegal(START, suggestion)
    const mate = new Chess()
    for (const san of ['f3', 'e5', 'g4', 'Qh4#']) mate.move(san)
    expect(resolveMoveSuggestion(mate.fen(), null)).toBeNull()
  })
})

describe('replyMentionsSuggestion — la réponse cite le coup validé', () => {
  const e4: MoveSuggestion = { uci: 'e2e4', san: 'e4' }

  it('détecte le SAN ou l’UCI, quelle que soit la casse ou la ponctuation', () => {
    expect(replyMentionsSuggestion('Je vous conseille e4.', e4)).toBe(true)
    expect(replyMentionsSuggestion('Le meilleur coup est E4 !', e4)).toBe(true)
    expect(replyMentionsSuggestion('Jouez e2e4 pour prendre le centre.', e4)).toBe(true)
    expect(replyMentionsSuggestion('e4+ semble solide', e4)).toBe(true)
    expect(replyMentionsSuggestion('e4, sans hésiter', e4)).toBe(true)
  })

  it('ne confond pas un coup avec un préfixe ou un autre coup', () => {
    expect(replyMentionsSuggestion('Je propose be4 ou e45.', e4)).toBe(false)
    expect(replyMentionsSuggestion('Jouez d4.', e4)).toBe(false)
    expect(replyMentionsSuggestion('', e4)).toBe(false)
    expect(replyMentionsSuggestion('e4', null)).toBe(false)
    expect(replyMentionsSuggestion('e4', undefined)).toBe(false)
  })

  it('distingue le petit et le grand roque', () => {
    const castleShort: MoveSuggestion = { uci: 'e1g1', san: 'O-O' }
    const castleLong: MoveSuggestion = { uci: 'e1c1', san: 'O-O-O' }
    expect(replyMentionsSuggestion('Faites O-O pour sécuriser le roi.', castleShort)).toBe(true)
    expect(replyMentionsSuggestion('Faites 0-0 pour sécuriser le roi.', castleShort)).toBe(true)
    expect(replyMentionsSuggestion('Faites O-O-O, plus ambitieux.', castleLong)).toBe(true)
    expect(replyMentionsSuggestion('Faites 0-0-0, plus ambitieux.', castleLong)).toBe(true)
  })

  // Limite connue côté application : `mentionsToken` vérifie qu'un tiret suit
  // « O-O » mais pas qu'un tiret le précède, donc « O-O-O » est aussi compté
  // comme citant « O-O ». Ce test documente le défaut sans le masquer ; il
  // passera au vert quand `moveSuggestion.ts` distinguera les deux roques.
  it('ne confond pas le grand roque O-O-O avec le petit roque O-O', () => {
    const castleShort: MoveSuggestion = { uci: 'e1g1', san: 'O-O' }
    expect(replyMentionsSuggestion('Faites O-O-O, plus ambitieux.', castleShort)).toBe(false)
  })
})

describe('ensureSuggestionInReply — le coup réel figure toujours dans la réponse', () => {
  const e4: MoveSuggestion = { uci: 'e2e4', san: 'e4' }

  it('laisse intacte une réponse qui cite déjà le coup', () => {
    expect(ensureSuggestionInReply('Jouez e4 pour le centre.', e4)).toBe('Jouez e4 pour le centre.')
    expect(ensureSuggestionInReply('  Jouez   e2e4.  ', e4)).toBe('Jouez e2e4.')
  })

  it('ajoute le coup suggéré quand le modèle l’a oublié ou répondu vide', () => {
    expect(ensureSuggestionInReply('Développez vos pièces.', e4)).toBe(
      'Développez vos pièces. Coup suggéré : e4.',
    )
    expect(ensureSuggestionInReply('   ', e4)).toBe('Coup suggéré : e4.')
    expect(ensureSuggestionInReply('Je propose d4.', e4)).toBe('Coup suggéré : e4.')
  })

  it('sans suggestion ou sans libellé, la réponse est seulement normalisée', () => {
    expect(ensureSuggestionInReply('  Belle   partie.  ', null)).toBe('Belle partie.')
    expect(ensureSuggestionInReply('  Belle   partie.  ', undefined)).toBe('Belle partie.')
    expect(ensureSuggestionInReply('Belle partie.', { uci: 'e2e4', san: '   ' })).toBe(
      'Belle partie. Coup suggéré : e2e4.',
    )
    expect(ensureSuggestionInReply('Belle partie.', { uci: '', san: '' })).toBe('Belle partie.')
  })

  it('borne la longueur sans jamais couper le coup ajouté', () => {
    const long = 'mot '.repeat(120).trim()
    const bounded = ensureSuggestionInReply(long, e4, 120)
    expect(bounded.length).toBeLessThanOrEqual(120)
    expect(bounded.endsWith('Coup suggéré : e4.')).toBe(true)
    // La borne par défaut s'applique quand aucune n'est fournie.
    expect(ensureSuggestionInReply(long, e4).length).toBeLessThanOrEqual(SUGGESTION_MAX_REPLY_CHARS)
    expect(ensureSuggestionInReply(long, e4)).toContain('Coup suggéré : e4.')
    // Même avec une borne minuscule, le suffixe reste présent et la longueur tenue.
    const tiny = ensureSuggestionInReply(long, e4, 20)
    expect(tiny.length).toBeLessThanOrEqual(20)
    expect(tiny.endsWith('Coup suggéré : e4.')).toBe(true)
  })

  // Défaut applicatif résiduel documenté (audit moteur) :
  // `ensureSuggestionInReply` ajoute le coup validé mais ne retire pas un autre
  // coup proposé par le modèle (« Je propose d4 » alors que le moteur a validé
  // e4). La réponse affichée propose donc deux coups contradictoires, contre la
  // promesse du prompt « ne propose aucun autre coup ». Ce test passera au vert
  // quand le helper écartera les coups autres que la suggestion validée.
  it('rejette un autre coup proposé par le modèle au profit du seul coup validé', () => {
    const reply = ensureSuggestionInReply('Je propose d4, qui contrôle le centre.', e4)
    expect(reply).not.toContain('d4')
    expect(reply).toContain('Coup suggéré : e4.')
  })
})
