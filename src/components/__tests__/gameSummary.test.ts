import { describe, expect, it } from 'vitest'
import {
  GAME_SUMMARY_MAX_CHARS,
  buildGameSummaryMessages,
  buildMiniGameSummary,
  cleanGameSummary,
  describeGameSummaryFacts,
  describeMoveCounts,
  isUsableGameSummary,
  playerOutcome,
  type GameSummaryFacts,
} from '../chat/gameSummary'

// Contrats du résumé de fin de partie (fonction expérimentale) : faits
// factuels, repli mini-IA déterministe et borné, prompt strict du modèle local
// et validation de sa sortie. Module pur, sans React ni client LLM.

function facts(overrides: Partial<GameSummaryFacts> = {}): GameSummaryFacts {
  return {
    botName: 'Ada',
    personality: 'equilibre',
    opening: 'Ouverture italienne',
    moves: ['e4', 'e5', 'Nf3'],
    result: 'white',
    playerColor: 'white',
    reason: 'abandon',
    counts: { bon: 2, erreur: 1 },
    lastEvalCp: 120,
    ...overrides,
  }
}

describe('playerOutcome — résultat du point de vue du joueur', () => {
  it('traduit victoire, défaite et nulle selon la couleur du joueur', () => {
    expect(playerOutcome({ result: 'white', playerColor: 'white' })).toBe('victoire')
    expect(playerOutcome({ result: 'black', playerColor: 'black' })).toBe('victoire')
    expect(playerOutcome({ result: 'black', playerColor: 'white' })).toBe('defaite')
    expect(playerOutcome({ result: 'white', playerColor: 'black' })).toBe('defaite')
    expect(playerOutcome({ result: 'draw', playerColor: 'white' })).toBe('nulle')
    expect(playerOutcome({ result: 'draw', playerColor: 'black' })).toBe('nulle')
  })
})

describe('describeMoveCounts — classement des coups du joueur', () => {
  it('liste les classifications du plus notable au moins notable, avec pluriel', () => {
    expect(describeMoveCounts({ erreur: 2, brillant: 1, gaffe: 1, bon: 3 })).toBe(
      '1 brillant, 3 bons, 2 erreurs, 1 gaffe',
    )
    expect(describeMoveCounts({ theorie: 1, imprecision: 1, coupManque: 1 })).toBe(
      '1 théorie, 1 imprécision, 1 occasion manquée',
    )
    expect(describeMoveCounts({ meilleur: 1, excellent: 2 })).toBe('2 excellents, 1 meilleur')
  })

  it('ignore les classifications absentes ou à zéro', () => {
    expect(describeMoveCounts({})).toBe('')
    expect(describeMoveCounts({ erreur: 0, gaffe: 0 })).toBe('')
  })
})

describe('describeGameSummaryFacts — faits transmis au modèle', () => {
  it('décrit résultat, adversaire, raison, ouverture, classement, évaluation et derniers coups', () => {
    const lines = describeGameSummaryFacts(facts())
    expect(lines).toEqual([
      'Résultat pour le joueur (qui avait les Blancs) : victoire.',
      'Adversaire : Ada (personnalité equilibre).',
      'Raison de la fin : abandon.',
      'Nombre de coups joués : 3.',
      'Ouverture reconnue : Ouverture italienne.',
      'Classement des coups du joueur : 2 bons, 1 erreur.',
      'Dernière évaluation (point de vue des Blancs) : +1,2.',
      'Derniers coups : e4 e5 Nf3.',
    ])
  })

  it('qualifie les Noirs, les évaluations négatives et omet les faits inconnus', () => {
    const lines = describeGameSummaryFacts(facts({
      playerColor: 'black',
      result: 'white',
      opening: null,
      counts: {},
      lastEvalCp: -150,
      moves: [],
    }))
    expect(lines[0]).toBe('Résultat pour le joueur (qui avait les Noirs) : defaite.')
    expect(lines.some((line) => line.startsWith('Ouverture reconnue'))).toBe(false)
    expect(lines.some((line) => line.startsWith('Classement des coups'))).toBe(false)
    expect(lines).toContain('Dernière évaluation (point de vue des Blancs) : -1,5.')
    expect(lines[lines.length - 1]).toBe('Derniers coups : aucun coup.')
    const noEval = describeGameSummaryFacts(facts({ lastEvalCp: null }))
    expect(noEval.some((line) => line.includes('Dernière évaluation'))).toBe(false)
  })

  it('borne les derniers coups aux dix derniers', () => {
    const moves = ['a3', 'a6', 'b3', 'b6', 'c3', 'c6', 'd3', 'd6', 'e3', 'e6', 'f3', 'f6']
    const lines = describeGameSummaryFacts(facts({ moves }))
    const last = lines[lines.length - 1]
    expect(last).toBe('Derniers coups : b3 b6 c3 c6 d3 d6 e3 e6 f3 f6.')
    expect(last).not.toContain('a3')
  })
})

describe('buildMiniGameSummary — repli déterministe et borné', () => {
  it('résume victoire, défaite et nulle avec le nom du bot, les coups et l’ouverture', () => {
    const win = buildMiniGameSummary(facts({ counts: {} }))
    expect(win).toContain('Victoire contre Ada en 3 coups (Ouverture italienne).')
    expect(win).toContain('Belle maîtrise')
    expect(win).toContain('Fin : abandon.')

    const loss = buildMiniGameSummary(facts({ result: 'black', counts: { erreur: 2 } }))
    expect(loss).toContain('Défaite contre Ada en 3 coups')
    expect(loss).toContain('Rejouez la position après vos erreurs')
    expect(loss).toContain('Vos coups : 2 erreurs.')

    const draw = buildMiniGameSummary(facts({ result: 'draw', playerColor: 'white', counts: { brillant: 1 }, reason: '' }))
    expect(draw).toContain('Partie nulle contre Ada en 3 coups')
    expect(draw).toContain('De beaux coups de part et d’autre.')
    expect(draw).not.toContain('Fin :')
  })

  it('adapte le conseil de repli aux erreurs et à l’absence de coup notable', () => {
    expect(buildMiniGameSummary(facts({ counts: { gaffe: 1 } }))).toContain('Corrigez encore les erreurs')
    expect(buildMiniGameSummary(facts({ result: 'black', counts: {} }))).toContain('La partie s’est jouée sur peu de chose')
    expect(buildMiniGameSummary(facts({ result: 'draw', counts: {} }))).toContain('Une partie équilibrée jusqu’au bout')
  })

  it('n’inclut pas d’ouverture vide et reste toujours sous la borne de longueur', () => {
    const noOpening = buildMiniGameSummary(facts({ opening: null }))
    expect(noOpening).not.toContain('()')
    const huge = buildMiniGameSummary(facts({ botName: 'Bot '.repeat(200), opening: 'Ouverture '.repeat(40) }))
    expect(huge.length).toBeLessThanOrEqual(GAME_SUMMARY_MAX_CHARS)
    expect(huge.endsWith('…')).toBe(true)
  })
})

describe('buildGameSummaryMessages — prompt strict du modèle local', () => {
  it('interdit les inventions, les variantes et le markdown, et transmet uniquement les faits', () => {
    const messages = buildGameSummaryMessages(facts())
    expect(messages).toHaveLength(2)
    expect(messages[0].role).toBe('system')
    const system = messages[0].content
    expect(system).toMatch(/français/)
    expect(system).toMatch(/300 caractères au maximum/)
    expect(system).toContain('Utilise seulement les faits fournis')
    expect(system).toContain('n’invente aucun coup, aucune pièce, aucune évaluation, aucune variante')
    expect(system).toContain('Ne propose pas de coup précis')
    expect(system).toContain('ni emoji, ni markdown')

    expect(messages[1].role).toBe('user')
    const user = messages[1].content
    expect(user).toContain('Voici les faits de la partie :')
    for (const line of describeGameSummaryFacts(facts())) {
      expect(user).toContain(`- ${line}`)
    }
    expect(user.trimEnd().endsWith('Écris le résumé de la partie.')).toBe(true)
  })
})

describe('cleanGameSummary / isUsableGameSummary — validation de la sortie', () => {
  it('nettoie la sortie brute, borne la longueur et renvoie une chaîne vide si rien d’exploitable', () => {
    expect(cleanGameSummary('*Commentaire*   Un   résumé   de la partie.  ')).toBe('Un résumé de la partie.')
    expect(cleanGameSummary('   ')).toBe('')
    expect(cleanGameSummary('« Une belle partie. »')).toBe('Une belle partie.')
    const long = cleanGameSummary('mot '.repeat(200))
    expect(long.length).toBeLessThanOrEqual(GAME_SUMMARY_MAX_CHARS)
    expect(long.endsWith('…')).toBe(true)
  })

  // Défaut applicatif résiduel documenté dans `llmPersona.cleanLLMReply` :
  // la passe markdown `/\*[^*]+\*/g` supprime le contenu entre deux astérisques
  // au lieu des seuls marqueurs (`Un **très** bon …` → `Un bon …`). Un résumé
  // qui contient du gras perd donc des mots. Ce test passera au vert quand le
  // nettoyage conservera le texte en gras.
  it('conserve le texte en gras du modèle au lieu de le supprimer', () => {
    expect(cleanGameSummary('Un **très** bon résumé de la partie.')).toBe(
      'Un très bon résumé de la partie.',
    )
  })

  it('refuse un résumé trop court ou pollué par des artefacts de gabarit', () => {
    expect(isUsableGameSummary('Partie nulle.')).toBe(false)
    expect(isUsableGameSummary('')).toBe(false)
    expect(isUsableGameSummary('   ')).toBe(false)
    expect(isUsableGameSummary('<tool_call>{"name":"x"}</tool_call> Voilà un long résumé de partie.')).toBe(false)
    expect(isUsableGameSummary('Une partie très équilibrée, avec une belle maîtrise de la part des deux joueurs.')).toBe(true)
  })
})
