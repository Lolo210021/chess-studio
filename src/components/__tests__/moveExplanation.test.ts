import { describe, expect, it } from 'vitest'
import {
  MOVE_EXPLANATION_MAX_CHARS,
  buildMiniMoveExplanation,
  buildMoveExplanationMessages,
  cleanMoveExplanation,
  describeMoveFacts,
  isUsableMoveExplanation,
  type MoveExplanationFacts,
} from '../chat/moveExplanation'

// Contrats de l'explication du dernier coup (fonction expérimentale) : faits
// factuels, repli mini-IA déterministe et borné, prompt strict du modèle local
// et validation de sa sortie. Module pur, sans React ni client LLM.

const FEN = 'rnbqkb1r/pppppppp/5n2/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 2 2'

function facts(overrides: Partial<MoveExplanationFacts> = {}): MoveExplanationFacts {
  return {
    san: 'Nf3',
    mover: 'player',
    moverColor: 'white',
    ply: 2,
    classification: 'bon',
    isCheck: false,
    isCapture: false,
    isCastle: false,
    capturedPiece: null,
    opening: 'Ouverture italienne',
    evalCp: 40,
    mateIn: null,
    fen: FEN,
    botName: 'Ada',
    personality: 'equilibre',
    ...overrides,
  }
}

describe('describeMoveFacts — faits du dernier coup transmis au modèle', () => {
  it('décrit le coup, son auteur, sa classification, l’ouverture, l’évaluation et la FEN', () => {
    const lines = describeMoveFacts(facts())
    expect(lines).toEqual([
      'Dernier coup : Nf3 (bon coup), joué par le joueur (Blancs).',
      'Coup numéro 2 de la partie.',
      'Ouverture reconnue : Ouverture italienne.',
      'Évaluation du moteur (point de vue des Blancs) : +0,4.',
      `Position après le coup (FEN) : ${FEN}.`,
      'Personnalité du bot : equilibre.',
    ])
  })

  it('qualifie un coup du bot, un classement inconnu et les coups spéciaux', () => {
    const bot = describeMoveFacts(facts({
      mover: 'bot',
      moverColor: 'black',
      classification: null,
      opening: null,
      isCheck: true,
      isCapture: true,
      isCastle: true,
      capturedPiece: 'n',
    }))
    expect(bot[0]).toBe('Dernier coup : Nf3 (coup non classé), joué par le bot Ada (Noirs).')
    expect(bot).toContain('Le coup met le roi adverse en échec.')
    expect(bot).toContain('Le coup capture un cavalier.')
    expect(bot).toContain('Le coup roi-tour (roque) met le roi à l’abri.')
    expect(bot.some((line) => line.startsWith('Ouverture reconnue'))).toBe(false)
    // Une pièce capturée inconnue reste décrite sans inventer de pièce.
    const unknownPiece = describeMoveFacts(facts({ isCapture: true, capturedPiece: null }))
    expect(unknownPiece).toContain('Le coup capture un pièce.')
  })

  it('annonce le mat forcé avant l’évaluation et omet l’évaluation quand le mat est connu', () => {
    const mateWhite = describeMoveFacts(facts({ mateIn: 3 }))
    expect(mateWhite).toContain('Mat forcé annoncé pour les Blancs en 3.')
    expect(mateWhite.some((line) => line.startsWith('Évaluation du moteur'))).toBe(false)

    const mateBlack = describeMoveFacts(facts({ mateIn: -2 }))
    expect(mateBlack).toContain('Mat forcé annoncé pour les Noirs en 2.')

    // mateIn = 0 n'est pas un mat : l'évaluation prend le relais.
    const noMate = describeMoveFacts(facts({ mateIn: 0 }))
    expect(noMate.some((line) => line.includes('Mat forcé'))).toBe(false)
    expect(noMate).toContain('Évaluation du moteur (point de vue des Blancs) : +0,4.')
    const noEval = describeMoveFacts(facts({ evalCp: null, fen: null }))
    expect(noEval.some((line) => line.includes('Évaluation du moteur'))).toBe(false)
    expect(noEval.some((line) => line.includes('(FEN)'))).toBe(false)
  })
})

describe('buildMiniMoveExplanation — repli déterministe et borné', () => {
  it('explique un coup du joueur puis un coup du bot avec la raison de sa classification', () => {
    expect(buildMiniMoveExplanation(facts())).toBe(
      'Le dernier coup est Nf3, joué par vous (bon coup). C’est un coup solide, sans concession majeure. La partie suit l’ouverture Ouverture italienne.',
    )
    const botBlunder = buildMiniMoveExplanation(facts({
      san: 'Qh5',
      mover: 'bot',
      moverColor: 'black',
      classification: 'gaffe',
      opening: null,
    }))
    expect(botBlunder).toBe(
      'Le dernier coup est Qh5, joué par Ada (gaffe). Il compromet sérieusement la position.',
    )
  })

  it('couvre les classifications et le cas non classé sans inventer d’évaluation', () => {
    expect(buildMiniMoveExplanation(facts({ classification: 'brillant' }))).toContain('Il sacrifie du matériel pour un gain décisif.')
    expect(buildMiniMoveExplanation(facts({ classification: 'meilleur' }))).toContain('C’est le meilleur coup de la position d’après le moteur.')
    expect(buildMiniMoveExplanation(facts({ classification: 'erreur' }))).toContain('Il donne un avantage net à l’adversaire.')
    expect(buildMiniMoveExplanation(facts({ classification: 'coupManque' }))).toContain('Une occasion plus forte existait dans la position.')
    expect(buildMiniMoveExplanation(facts({ classification: null }))).toContain('L’évaluation du moteur n’est pas encore disponible.')
    expect(buildMiniMoveExplanation(facts({ classification: 'theorie', ply: 4 }))).toContain('La partie suit l’ouverture Ouverture italienne.')
  })

  it('ajoute échec, capture et ouverture précoce seulement quand ils s’appliquent', () => {
    const special = buildMiniMoveExplanation(facts({
      isCheck: true,
      isCapture: true,
      capturedPiece: 'q',
      ply: 12,
    }))
    expect(special).toContain('Il met le roi adverse en échec.')
    expect(special).toContain('Il capture un dame.')
    expect(special).toContain('La partie suit l’ouverture Ouverture italienne.')
    // Après le 12e demi-coup, l'ouverture n'est plus mise en avant.
    const late = buildMiniMoveExplanation(facts({ opening: 'Ouverture italienne', ply: 13 }))
    expect(late).not.toContain('La partie suit l’ouverture')
  })

  it('borne toujours l’explication à la longueur maximale', () => {
    const huge = buildMiniMoveExplanation(facts({ san: 'Nf3'.padEnd(200, 'x'), botName: 'Bot '.repeat(150) }))
    expect(huge.length).toBeLessThanOrEqual(MOVE_EXPLANATION_MAX_CHARS)
    expect(huge.endsWith('…')).toBe(true)
  })
})

describe('buildMoveExplanationMessages — prompt strict du modèle local', () => {
  it('interdit les inventions, les meilleurs coups et le markdown, et transmet uniquement les faits', () => {
    const messages = buildMoveExplanationMessages(facts())
    expect(messages).toHaveLength(2)
    expect(messages[0].role).toBe('system')
    const system = messages[0].content
    expect(system).toMatch(/Explique en français le dernier coup/)
    expect(system).toMatch(/300 caractères au maximum/)
    expect(system).toContain('Utilise seulement les faits fournis')
    expect(system).toContain('n’invente aucun coup, aucune pièce, aucune évaluation, aucune variante')
    expect(system).toContain('Ne propose pas de meilleur coup')
    expect(system).toContain('ni emoji, ni markdown')

    expect(messages[1].role).toBe('user')
    const user = messages[1].content
    expect(user).toContain('Voici les faits du dernier coup :')
    for (const line of describeMoveFacts(facts())) {
      expect(user).toContain(`- ${line}`)
    }
    expect(user.trimEnd().endsWith('Explique ce coup.')).toBe(true)
  })
})

describe('cleanMoveExplanation / isUsableMoveExplanation — validation de la sortie', () => {
  it('nettoie la sortie brute, borne la longueur et renvoie une chaîne vide si rien d’exploitable', () => {
    expect(cleanMoveExplanation('*sourire* Un   bon   coup.')).toBe('Un bon coup.')
    expect(cleanMoveExplanation('   ')).toBe('')
    expect(cleanMoveExplanation('« Un coup solide. »')).toBe('Un coup solide.')
    const long = cleanMoveExplanation('mot '.repeat(200))
    expect(long.length).toBeLessThanOrEqual(MOVE_EXPLANATION_MAX_CHARS)
    expect(long.endsWith('…')).toBe(true)
  })

  it('refuse une explication trop courte ou polluée par des artefacts de gabarit', () => {
    expect(isUsableMoveExplanation('Bon coup.')).toBe(false)
    expect(isUsableMoveExplanation('')).toBe(false)
    expect(isUsableMoveExplanation('<tool_call>{"name":"x"}</tool_call> Ce coup contrôle le centre du plateau.')).toBe(false)
    expect(isUsableMoveExplanation('Ce coup de développement prépare le roque et contrôle le centre.')).toBe(true)
  })
})
