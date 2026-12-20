import { describe, expect, it, vi } from 'vitest'
import {
  MINI_CHAT_INTENTS,
  MINI_CHAT_MAX_LENGTH,
  MINI_CHAT_MAX_INPUT,
  MINI_CHAT_MIN_CONFIDENCE,
  classifyIntent,
  miniChatReply,
  type MiniChatContext,
  type MiniChatIntent,
} from '../miniChat'
import { botReplyTo } from '../botChat'
import type { Personality } from '../../engine/studio/types'

const PERSONALITIES: Personality[] = [
  'agressif', 'positionnel', 'defensif', 'tactique', 'pragmatique',
  'creatif', 'equilibre', 'romantique', 'scientifique', 'contre',
]

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const CASTLING_FEN = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
const NO_CASTLING_FEN = '4k3/8/8/8/8/8/8/4K3 w - - 0 1'

/** Phrases de test (volontairement différentes des exemples d'entraînement). */
const SAMPLES: Record<MiniChatIntent, string[]> = {
  salutation: ['Bonjour à vous', 'bonsoir le bot', 'Hello !'],
  remerciement: ['Merci pour ton aide', 'merci infiniment', 'c’est très gentil'],
  compliment: ['Tu es vraiment fort', 'super coup', 'bravo pour la partie'],
  provocation: ['Tu es vraiment nul', 'je vais te battre', 'c’est trop facile'],
  aide: ['Aide-moi s’il te plaît', 'je suis un peu perdu', 'je bloque complètement'],
  revanche: ['On remet ça ?', 'une autre partie ?', 'je veux rejouer'],
  partie: ['Comment va la partie ?', 'tu peux analyser la position', 'que penses-tu de mon dernier coup'],
  smalltalk: ['Tu aimes le café ?', 'comment ça va aujourd’hui', 'tu connais Bobby Fischer'],
  insulte: ['T’es vraiment un idiot', 'ferme-la', 'tu es un crétin'],
  aurevoir: ['À la prochaine !', 'bonne nuit', 'je dois partir maintenant'],
  conseil: ['Quel coup me conseilles-tu ?', 'Qu’est-ce que je peux jouer là ?', 'Donne-moi une idée de coup'],
  ouverture: ['Quelle ouverture est jouée ?', 'C’est quoi ce début de partie ?', 'Parle-moi de l’ouverture'],
  strategie: ['Quelle stratégie adopter ?', 'Comment améliorer mon plan de jeu ?', 'Comment jouer le centre ?'],
  evaluation: ['Qui est en avance ?', 'Quelle est ton évaluation de la position ?', 'Est-ce que je gagne ?'],
  regles: ['Comment roquer ?', 'C’est quoi la prise en passant ?', 'Quand peut-on promouvoir un pion ?'],
  identite: ['Qui es-tu vraiment ?', 'Tu es une intelligence artificielle ?', 'Comment fonctionnes-tu ?'],
  blague: ['Raconte-moi une blague', 'Fais-moi rire un peu', 'Tu connais une histoire drôle ?'],
  appreciation: ['J’aime bien jouer contre toi', 'C’est agréable de discuter', 'Tu es vraiment sympa'],
  suivi: ['Explique-moi', 'Et ensuite ?', 'Pourquoi donc ?'],
}

const CONTEXTS: MiniChatContext[] = [
  {},
  {
    lastSan: 'Qh5',
    classification: 'gaffe',
    opening: 'Défense nimzo-indienne',
    evalCp: 320,
    botColor: 'black',
    outcome: 'victoire',
    history: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'],
    seed: 7,
  },
  { lastSan: 'Nf3', classification: 'theorie', opening: 'Partie italienne', history: ['e4', 'e5', 'Nf3'] },
  { mateIn: 3, botColor: 'white', classification: 'brillant', evalCp: -900 },
  { evalCp: 0, botColor: 'black', outcome: 'nulle' },
  { opening: 'Ouverture très longue '.repeat(12), history: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6'] },
  {
    fen: CASTLING_FEN,
    suggestion: 'Nf3',
    botColor: 'black',
    lastSan: 'Qh5',
    classification: 'erreur',
    conversation: [{ intent: 'evaluation', text: 'Qui a l’avantage ?', reply: 'Position équilibrée.' }],
    lastIntent: 'evaluation',
    seed: 3,
  },
]

describe('miniChat — classifieur d’intentions', () => {
  it('classe les 19 intentions françaises avec une confiance suffisante', () => {
    for (const intent of MINI_CHAT_INTENTS) {
      for (const phrase of SAMPLES[intent]) {
        const prediction = classifyIntent(phrase)
        expect(prediction.intent, `« ${phrase} »`).toBe(intent)
        expect(prediction.confidence, `« ${phrase} »`).toBeGreaterThanOrEqual(MINI_CHAT_MIN_CONFIDENCE)
      }
    }
  })

  it('couvre exactement les 19 intentions attendues', () => {
    expect(MINI_CHAT_INTENTS).toHaveLength(19)
    expect(new Set(MINI_CHAT_INTENTS).size).toBe(19)
    expect(MINI_CHAT_INTENTS).toEqual(expect.arrayContaining([
      'conseil', 'ouverture', 'strategie', 'evaluation', 'regles',
      'identite', 'blague', 'appreciation', 'suivi',
    ]))
  })

  it('reconnaît des formulations françaises variées hors échantillons', () => {
    const extra: [string, MiniChatIntent][] = [
      ['Quel est le meilleur coup ?', 'conseil'],
      ['Un conseil ?', 'conseil'],
      ['Que jouer en ouverture ?', 'ouverture'],
      ['Quelle est cette ouverture ?', 'ouverture'],
      ['Comment progresser aux échecs ?', 'strategie'],
      ['Comment jouer le centre ?', 'strategie'],
      ['Qui mène ?', 'evaluation'],
      ['Qui a l’avantage ?', 'evaluation'],
      ['Comment déclarer nulle ?', 'regles'],
      ['Qu’est-ce que le pat ?', 'regles'],
      ['Tu es un robot ?', 'identite'],
      ['Fais-moi rire', 'blague'],
      ['J’apprécie jouer avec toi', 'appreciation'],
      ['Développe ta réponse', 'suivi'],
      ['Et après ?', 'suivi'],
    ]
    for (const [phrase, intent] of extra) {
      const prediction = classifyIntent(phrase)
      expect(prediction.intent, `« ${phrase} »`).toBe(intent)
      expect(prediction.confidence, `« ${phrase} »`).toBeGreaterThanOrEqual(MINI_CHAT_MIN_CONFIDENCE)
    }
  })

  it('ignore accents, majuscules et ponctuation', () => {
    expect(classifyIntent('MERCI BEAUCOUP !!!').intent).toBe('remerciement')
    expect(classifyIntent('  Au   revoir…  ').intent).toBe('aurevoir')
    expect(classifyIntent('TROP FACILE').intent).toBe('provocation')
    expect(classifyIntent('COMMENT ROQUER ???').intent).toBe('regles')
  })

  it('ne devine pas quand le message est vide ou hors vocabulaire', () => {
    for (const unknown of ['', '   ', '!!!', 'zzzzqx', 'blabla inconnu xyz']) {
      const prediction = classifyIntent(unknown)
      expect(prediction.confidence, `« ${unknown} »`).toBeLessThan(MINI_CHAT_MIN_CONFIDENCE)
      expect(miniChatReply(unknown, { personality: 'equilibre' })).toBe('')
    }
  })
})

describe('miniChat — personnalités', () => {
  it('produit une réplique distincte pour chacune des 10 personnalités', () => {
    for (const intent of MINI_CHAT_INTENTS) {
      const phrase = SAMPLES[intent][0]
      const replies = PERSONALITIES.map((personality) => miniChatReply(phrase, { personality }))
      for (const reply of replies) expect(reply.length).toBeGreaterThan(0)
      expect(new Set(replies).size, `intention ${intent}`).toBe(PERSONALITIES.length)
    }
  })

  it('chaque personnalité garde son ton sur la même question de contexte', () => {
    const phrase = 'Qui a l’avantage ?'
    const ctx: MiniChatContext = { evalCp: -180, botColor: 'black', lastSan: 'Qh5', classification: 'gaffe' }
    const replies = PERSONALITIES.map((personality) => miniChatReply(phrase, { ...ctx, personality }))
    expect(new Set(replies).size).toBe(PERSONALITIES.length)
    // Tons caractéristiques (repères stables, pas des phrases complètes).
    expect(miniChatReply(phrase, { ...ctx, personality: 'agressif' })).toMatch(/évaluation|attaque|matière|pression|menace|charge/i)
    expect(miniChatReply(phrase, { ...ctx, personality: 'scientifique' })).toMatch(/hypothèse|mesure|données|chiffres|évaluation|mesur/i)
  })
})

describe('miniChat — contexte de partie', () => {
  const question = 'Qui a l’avantage ?'

  it('interprète l’évaluation du point de vue du bot', () => {
    expect(classifyIntent(question).intent).toBe('evaluation')
    const botBehind = miniChatReply(question, { personality: 'equilibre', evalCp: 320, botColor: 'black' })
    const botAhead = miniChatReply(question, { personality: 'equilibre', evalCp: -320, botColor: 'black' })
    expect(botBehind).toContain('−3,2')
    expect(botAhead).toContain('+3,2')
    expect(botBehind).not.toBe(botAhead)
    expect(miniChatReply(question, { personality: 'equilibre', evalCp: 0, botColor: 'black' })).toContain('0,0')
    // Les blancs voient l’évaluation dans l’autre sens.
    expect(miniChatReply(question, { personality: 'equilibre', evalCp: 320, botColor: 'white' })).toContain('+3,2')
  })

  it('considère le bot comme les noirs par défaut (comportement de Play)', () => {
    const implicit = miniChatReply(question, { personality: 'tactique', evalCp: -210 })
    const explicit = miniChatReply(question, { personality: 'tactique', evalCp: -210, botColor: 'black' })
    expect(implicit).toBe(explicit)
    expect(implicit).toContain('+2,1')
  })

  it('annonce un mat selon le camp qui mate', () => {
    const whiteMates = miniChatReply(question, { personality: 'agressif', mateIn: 2, botColor: 'white' })
    const blackMates = miniChatReply(question, { personality: 'agressif', mateIn: 2, botColor: 'black' })
    expect(whiteMates).toContain('mat en 2')
    expect(blackMates).toContain('mat en 2 contre moi')
    expect(whiteMates).not.toBe(blackMates)
  })

  it('cite le dernier coup et sa classification', () => {
    const reply = miniChatReply(question, {
      personality: 'agressif',
      lastSan: 'Qh5',
      classification: 'gaffe',
    })
    expect(reply).toContain('Qh5')
    expect(reply).toContain('gaffe')
    expect(reply).toContain('classé')
  })

  it('cite l’ouverture reconnue par le livre', () => {
    const reply = miniChatReply(question, { personality: 'positionnel', opening: 'Défense française' })
    expect(reply).toContain('Défense française')
  })

  it('déduit le dernier coup de l’historique SAN quand il n’est pas fourni', () => {
    const reply = miniChatReply(question, {
      personality: 'tactique',
      history: ['e4', 'e5', 'Nf3', 'Nc6'],
    })
    expect(reply).toContain('Nc6')
  })

  it('adapte le ton au coup du joueur dans les provocations et les conseils', () => {
    const provocation = miniChatReply('Tu es vraiment nul', {
      personality: 'agressif',
      lastSan: 'Qh5',
      classification: 'gaffe',
    })
    expect(provocation).toContain('Qh5')
    expect(provocation).toMatch(/gaffe|tremble/)
    const advice = miniChatReply('Tu peux me donner un conseil ?', {
      personality: 'tactique',
      lastSan: 'Qh5',
      classification: 'gaffe',
    })
    expect(advice).toContain('Qh5')
    expect(advice).toContain('gaffe')
  })

  it('utilise le résultat de la partie', () => {
    expect(miniChatReply('revanche', { personality: 'contre', outcome: 'defaite' })).toContain('défaite')
    expect(miniChatReply('au revoir', { personality: 'romantique', outcome: 'nulle' })).toContain('nulle')
    expect(miniChatReply('revanche', { personality: 'agressif', outcome: 'victoire' })).toContain('victoire')
  })

  it('change la réponse selon le contexte fourni', () => {
    const without = miniChatReply('bonjour', { personality: 'equilibre' })
    const withOpening = miniChatReply('bonjour', { personality: 'equilibre', opening: 'Partie italienne' })
    expect(withOpening).not.toBe(without)
    expect(withOpening).toContain('Partie italienne')
  })

  it('utilise le FEN pour décrire le trait, le matériel et le roque', () => {
    const start = miniChatReply(question, { personality: 'equilibre', fen: START_FEN })
    expect(start).toContain('trait aux Blancs')
    expect(start).toContain('à vous de jouer')
    expect(start).toContain('matériel équilibré')
    expect(start).toContain('roque possible')
    const botTurn = miniChatReply(question, { personality: 'equilibre', fen: START_FEN, botColor: 'white' })
    expect(botTurn).toContain('à moi de jouer')
    const material = miniChatReply(question, {
      personality: 'equilibre',
      fen: 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    })
    expect(material).toContain('matériel +9 pour les Blancs')
    const noCastle = miniChatReply('Comment roquer ?', { personality: 'tactique', fen: NO_CASTLING_FEN })
    expect(noCastle).toContain('aucun roque')
    const castle = miniChatReply('Comment roquer ?', { personality: 'tactique', fen: CASTLING_FEN })
    expect(castle).toContain('roque est encore possible')
    expect(castle).toContain('roi')
    expect(castle.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
  })

  it('ignore un FEN invalide sans casser la réponse', () => {
    const reply = miniChatReply(question, { personality: 'equilibre', fen: 'pas un fen valide' })
    expect(reply.length).toBeGreaterThan(0)
    expect(reply).not.toContain('Position :')
    expect(miniChatReply(question, { personality: 'equilibre', fen: '8/8/8/8/8/8/8/8 w - - 0 1' }).length).toBeGreaterThan(0)
  })

  it('tolère un contexte invalide sans lever ni produire de réponse vide', () => {
    const badContext: MiniChatContext = {
      evalCp: Number.NaN,
      mateIn: Number.POSITIVE_INFINITY,
      lastSan: 'coup avec espaces et saut\nde ligne',
      classification: 'inconnu',
      opening: '   ',
      history: ['pas un san !', 42 as unknown as string],
      personality: 'inconnue' as unknown as Personality,
      outcome: 'peut-être' as unknown as MiniChatContext['outcome'],
      fen: 'fen invalide',
      suggestion: 'coup invalide !',
      lastIntent: 'inconnue' as unknown as MiniChatIntent,
      conversation: [null, 42 as unknown as string, { intent: 'inconnue' as unknown as MiniChatIntent, text: 3 as unknown as string }],
    }
    const reply = miniChatReply('bonjour', badContext)
    expect(reply.length).toBeGreaterThan(0)
    expect(reply.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(reply).not.toContain('\n')
    expect(reply).not.toContain('invalide')
  })
})

describe('miniChat — suggestion de coup fournie par le moteur', () => {
  it('cite le coup suggéré en SAN, UCI ou via un objet { san, uci }', () => {
    const san = miniChatReply('Quel coup jouer ?', { personality: 'tactique', suggestion: 'Nf3' })
    expect(san).toContain('Nf3')
    expect(san).toMatch(/moteur|suggestion/i)
    expect(san.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    const uci = miniChatReply('Quel coup jouer ?', { personality: 'defensif', suggestion: 'e2e4' })
    expect(uci).toContain('e2e4')
    const object = miniChatReply('Quel coup jouer ?', { personality: 'romantique', suggestion: { san: 'O-O', uci: 'e1g1' } })
    expect(object).toContain('O-O')
    const uciFallback = miniChatReply('Quel coup jouer ?', {
      personality: 'agressif',
      suggestion: { san: '   ', uci: 'e7e8q' },
    })
    expect(uciFallback).toContain('e7e8q')
  })

  it('cite le coup suggéré même avec un contexte long', () => {
    const reply = miniChatReply('Tu peux me donner un conseil ?', {
      personality: 'scientifique',
      suggestion: 'Nf3',
      opening: 'O'.repeat(500),
      lastSan: 'Qh5',
      classification: 'gaffe',
      evalCp: 500,
    })
    expect(reply).toContain('Nf3')
    expect(reply.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
  })

  it('ignore une suggestion illisible au lieu de la citer', () => {
    for (const suggestion of ['coup invalide !', 'zz!!', 'e2e9', '', '   ']) {
      const reply = miniChatReply('Quel coup jouer ?', { personality: 'equilibre', suggestion })
      expect(reply.length).toBeGreaterThan(0)
      expect(reply).not.toContain('invalide')
      expect(reply).not.toContain('zz')
      expect(reply.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    }
  })

  it('ne calcule et n’invente aucun coup sans suggestion du moteur', () => {
    const moveToken = /\b(?:O-O(?:-O)?|[KQRBN]?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8][a-h][1-8][qrbn]?)\b/
    for (const personality of PERSONALITIES) {
      for (let seed = 0; seed < 12; seed++) {
        const reply = miniChatReply('Quel coup jouer ?', { personality, seed })
        expect(reply, `${personality} / graine ${seed}`).not.toMatch(moveToken)
        expect(reply.length).toBeGreaterThan(0)
        expect(reply.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
      }
    }
  })

  it('reste compatible avec botReplyTo et son contexte', () => {
    expect(botReplyTo('Quel coup jouer ?', 'tactique', { suggestion: 'e4' })).toContain('e4')
    expect(botReplyTo('Quel coup jouer ?', 'tactique')).not.toContain('e4')
  })
})

describe('miniChat — mémoire légère de conversation', () => {
  it('répond aux relances selon lastIntent et le contexte courant', () => {
    expect(classifyIntent('Explique-moi').intent).toBe('suivi')
    const evalReply = miniChatReply('Explique-moi', {
      personality: 'equilibre',
      lastIntent: 'evaluation',
      evalCp: 120,
      botColor: 'black',
    })
    expect(evalReply).toMatch(/évaluation/i)
    expect(evalReply).toContain('−1,2')
    const openingReply = miniChatReply('Explique-moi', { personality: 'equilibre', lastIntent: 'ouverture' })
    expect(openingReply).toMatch(/ouverture/i)
    expect(evalReply).not.toBe(openingReply)
  })

  it('précise une règle déjà évoquée grâce au texte du tour précédent', () => {
    const reply = miniChatReply('Explique-moi', {
      personality: 'equilibre',
      conversation: [{ intent: 'regles', text: 'Comment roquer ?', reply: 'Le roque…' }],
    })
    expect(reply).toContain('roque')
    expect(reply).toContain('roi')
    expect(reply.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
  })

  it('déduit l’intention précédente de conversation quand lastIntent manque', () => {
    const fromIntent = miniChatReply('Explique-moi', {
      personality: 'equilibre',
      conversation: [{ intent: 'strategie' }],
    })
    expect(fromIntent).toMatch(/stratégie|plan/i)
    const fromText = miniChatReply('Explique-moi', {
      personality: 'equilibre',
      conversation: [{ text: 'Qui a l’avantage ?' }],
    })
    expect(fromText).toMatch(/évaluation/i)
  })

  it('comprend aussi les tours au format du fil de chat de Play ({ who, text })', () => {
    const followUp = miniChatReply('Explique-moi', {
      personality: 'equilibre',
      conversation: [
        { who: 'player', text: 'Quelle est ton évaluation de la position ?' },
        { who: 'bot', text: 'L’évaluation est équilibrée.' },
      ],
    })
    expect(followUp).toMatch(/évaluation/i)

    const first = miniChatReply('bonjour', { personality: 'agressif', seed: 1 })
    const second = miniChatReply('bonjour', {
      personality: 'agressif',
      seed: 1,
      conversation: [
        { who: 'player', text: 'bonjour' },
        { who: 'bot', text: first },
      ],
    })
    expect(second).not.toBe(first)
  })

  it('donne la priorité à lastIntent explicite sur conversation', () => {
    const reply = miniChatReply('Explique-moi', {
      personality: 'equilibre',
      lastIntent: 'strategie',
      conversation: [{ intent: 'evaluation' }],
    })
    expect(reply).toMatch(/stratégie|plan/i)
  })

  it('réutilise la suggestion en relance et tolère une conversation invalide', () => {
    const withSuggestion = miniChatReply('Explique-moi', {
      personality: 'tactique',
      lastIntent: 'conseil',
      suggestion: 'Nf3',
    })
    expect(withSuggestion).toContain('Nf3')
    const robust = miniChatReply('Explique-moi', {
      personality: 'equilibre',
      conversation: ['texte simple', null, 42 as unknown as string, { intent: 'inconnue' as unknown as MiniChatIntent, reply: 7 as unknown as string }],
    })
    expect(robust.length).toBeGreaterThan(0)
    expect(robust.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
  })

  it('évite de répéter exactement la réponse précédente, de façon déterministe', () => {
    const first = miniChatReply('bonjour', { personality: 'agressif', seed: 1 })
    const secondCtx: MiniChatContext = {
      personality: 'agressif',
      seed: 1,
      conversation: [{ intent: 'salutation', text: 'bonjour', reply: first }],
    }
    const second = miniChatReply('bonjour', secondCtx)
    const again = miniChatReply('bonjour', secondCtx)
    expect(second).not.toBe(first)
    expect(again).toBe(second)
    expect(second.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)

    const advice = miniChatReply('Quel coup jouer ?', { personality: 'tactique', suggestion: 'Nf3', seed: 3 })
    const adviceCtx: MiniChatContext = {
      personality: 'tactique',
      suggestion: 'Nf3',
      seed: 3,
      conversation: [{ intent: 'conseil', text: 'Quel coup jouer ?', reply: advice }],
    }
    const adviceAgain = miniChatReply('Quel coup jouer ?', adviceCtx)
    expect(adviceAgain).not.toBe(advice)
    expect(adviceAgain).toContain('Nf3')
    expect(adviceAgain.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
  })

  it('reste déterministe avec les nouveaux champs de contexte', () => {
    const ctx: MiniChatContext = {
      personality: 'tactique',
      fen: CASTLING_FEN,
      suggestion: 'Nf3',
      lastIntent: 'evaluation',
      conversation: [{ intent: 'evaluation', text: 'Qui a l’avantage ?', reply: 'Évaluation : +0,5.' }],
      evalCp: 120,
      seed: 9,
    }
    for (const intent of MINI_CHAT_INTENTS) {
      const phrase = SAMPLES[intent][0]
      expect(miniChatReply(phrase, ctx)).toBe(miniChatReply(phrase, ctx))
    }
  })
})

describe('miniChat — longueur, forme et robustesse', () => {
  it('borne toutes les réponses et n’en produit aucune de vide', () => {
    let maxSeen = 0
    for (const phrases of Object.values(SAMPLES)) {
      for (const phrase of phrases) {
        for (const personality of PERSONALITIES) {
          for (const ctx of CONTEXTS) {
            const reply = miniChatReply(phrase, { ...ctx, personality })
            expect(reply.length, `« ${phrase} » / ${personality}`).toBeGreaterThan(0)
            expect(reply.length, `« ${phrase} » / ${personality}`).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
            expect(reply).toBe(reply.trim())
            expect(reply).not.toMatch(/[\u0000-\u001f\u007f]/)
            expect(reply).not.toMatch(/ {2}/)
            maxSeen = Math.max(maxSeen, reply.length)
          }
        }
      }
    }
    expect(maxSeen).toBeGreaterThan(0)
    expect(maxSeen).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
  })

  it('tronque proprement une ouverture démesurée et borne la longueur', () => {
    const reply = miniChatReply('Qui a l’avantage ?', {
      personality: 'scientifique',
      opening: 'O'.repeat(500),
      evalCp: 40,
      lastSan: 'Qh5',
      classification: 'erreur',
    })
    expect(reply.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(reply.endsWith('…')).toBe(false) // les clauses tiennent dans la borne
  })

  it('refuse les messages vides ou trop longs (repli de l’appelant)', () => {
    expect(miniChatReply('', { personality: 'equilibre' })).toBe('')
    expect(miniChatReply('   \n\t', { personality: 'equilibre' })).toBe('')
    const long = `bonjour ${'x'.repeat(MINI_CHAT_MAX_INPUT)}`
    expect(long.length).toBeGreaterThan(MINI_CHAT_MAX_INPUT)
    expect(miniChatReply(long, { personality: 'equilibre' })).toBe('')
  })

  it('reste dans le ton français et ne promet aucun service réseau', () => {
    const banned = /\b(internet|web|en ligne|serveur|cloud|r[ée]seau|api|https?|www\.|t[ée]l[ée]charg\w*|connexion|connect\w*|distant\w*|externe)\b/i
    const fetchSpy = vi.fn(() => {
      throw new Error('appel réseau interdit')
    })
    const wsSpy = vi.fn(() => {
      throw new Error('appel réseau interdit')
    })
    vi.stubGlobal('fetch', fetchSpy)
    vi.stubGlobal('WebSocket', wsSpy)
    try {
      for (const phrases of Object.values(SAMPLES)) {
        for (const phrase of phrases) {
          for (const personality of PERSONALITIES) {
            for (const ctx of CONTEXTS) {
              const reply = miniChatReply(phrase, { ...ctx, personality })
              expect(reply).not.toMatch(banned)
              const fallback = botReplyTo(phrase, personality, ctx)
              expect(fallback).not.toMatch(banned)
            }
          }
        }
      }
    } finally {
      vi.unstubAllGlobals()
    }
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(wsSpy).not.toHaveBeenCalled()
  })

  it('répond en moins de 20 ms par message (moyenne, modèle chaud)', () => {
    const phrase = 'Tu es vraiment nul'
    const ctx: MiniChatContext = { lastSan: 'Qh5', classification: 'gaffe', evalCp: -120, opening: 'Partie italienne' }
    miniChatReply(phrase, ctx) // construit le modèle une fois
    const calls = 600
    const start = performance.now()
    for (let i = 0; i < calls; i++) {
      miniChatReply(phrase, { ...ctx, personality: PERSONALITIES[i % PERSONALITIES.length] })
    }
    const avgMs = (performance.now() - start) / calls
    expect(avgMs).toBeLessThan(20)
  })
})

describe('miniChat — reproductibilité', () => {
  it('donne exactement la même réponse pour les mêmes entrées', () => {
    const ctx: MiniChatContext = {
      lastSan: 'Qh5',
      classification: 'gaffe',
      opening: 'Partie italienne',
      evalCp: 85,
      botColor: 'black',
      history: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
      seed: 12,
    }
    for (const intent of MINI_CHAT_INTENTS) {
      for (const personality of PERSONALITIES) {
        const first = miniChatReply(SAMPLES[intent][0], { ...ctx, personality })
        const second = miniChatReply(SAMPLES[intent][0], { ...ctx, personality })
        expect(second).toBe(first)
      }
    }
  })

  it('fait varier la réponse avec la graine, de façon reproductible', () => {
    const variants = new Set<string>()
    for (let seed = 0; seed < 40; seed++) {
      const reply = miniChatReply('bonjour', { personality: 'agressif', seed })
      expect(miniChatReply('bonjour', { personality: 'agressif', seed })).toBe(reply)
      variants.add(reply)
    }
    expect(variants.size).toBeGreaterThanOrEqual(2)
    // Toutes les variantes restent dans la banque de salutations de l’agressif.
    for (const reply of variants) {
      expect([
        'Salut. J’espère que vous êtes venu vous battre.',
        'Bonjour. Pas de round d’observation aujourd’hui.',
      ]).toContain(reply)
    }
  })

  it('varie aussi les nouvelles intentions avec la graine', () => {
    for (const [phrase, minimal] of [
      ['Raconte-moi une blague', 4],
      ['Comment roquer ?', 2],
      ['Quelle stratégie adopter ?', 2],
    ] as [string, number][]) {
      const variants = new Set<string>()
      for (let seed = 0; seed < 60; seed++) {
        const reply = miniChatReply(phrase, { personality: 'equilibre', seed })
        expect(miniChatReply(phrase, { personality: 'equilibre', seed })).toBe(reply)
        expect(reply.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
        variants.add(reply)
      }
      expect(variants.size, phrase).toBeGreaterThanOrEqual(minimal)
    }
  })
})

describe('botReplyTo — délégation et repli', () => {
  it('délègue à la mini-IA locale avec la personnalité et le contexte', () => {
    const ctx: MiniChatContext = { opening: 'Partie italienne', lastSan: 'Qh5', classification: 'gaffe' }
    expect(botReplyTo('bonjour', 'agressif', ctx)).toBe(
      miniChatReply('bonjour', { ...ctx, personality: 'agressif' }),
    )
    expect(botReplyTo('Qui a l’avantage ?', 'tactique', ctx)).toBe(
      miniChatReply('Qui a l’avantage ?', { ...ctx, personality: 'tactique' }),
    )
  })

  it('impose la personnalité passée en argument, même si ctx en contient une autre', () => {
    const fromArg = miniChatReply('bonjour', { personality: 'agressif' })
    const viaBot = botReplyTo('bonjour', 'agressif', { personality: 'defensif' })
    expect(viaBot).toBe(fromArg)
    expect(viaBot).not.toBe(miniChatReply('bonjour', { personality: 'defensif' }))
  })

  it('transmet les nouveaux champs de contexte (suggestion, mémoire, FEN)', () => {
    const ctx: MiniChatContext = {
      suggestion: 'Nf3',
      lastIntent: 'conseil',
      fen: START_FEN,
      seed: 4,
      conversation: [{ intent: 'conseil', text: 'Quel coup jouer ?', reply: 'Coup suggéré : Nf3.' }],
    }
    const viaBot = botReplyTo('Explique-moi', 'tactique', ctx)
    expect(viaBot).toBe(miniChatReply('Explique-moi', { ...ctx, personality: 'tactique' }))
    expect(viaBot).toContain('Nf3')
  })

  it('retombe sur les répliques historiques quand la mini-IA ne produit rien', () => {
    const legacyAgressif = [
      'Moins de bavardage, plus d’attaques !',
      'Je joue mieux quand on me provoque.',
    ]
    const legacyEquilibre = ['Bonne chance pour la suite !', 'Continuez, c’est serré.']
    // Message vide.
    expect(miniChatReply('', { personality: 'equilibre' })).toBe('')
    expect(legacyEquilibre).toContain(botReplyTo('', 'equilibre'))
    // Message hors vocabulaire.
    expect(miniChatReply('zzzzqx', { personality: 'agressif' })).toBe('')
    expect(legacyAgressif).toContain(botReplyTo('zzzzqx', 'agressif'))
    // Message trop long : le moteur se tait, l’ancien générateur par mots-clés répond.
    const longGreeting = `bonjour ${'x'.repeat(MINI_CHAT_MAX_INPUT + 10)}`
    expect(miniChatReply(longGreeting, { personality: 'equilibre' })).toBe('')
    expect([
      'Bonjour ! À nous de jouer.',
      'Salutations. Votre premier coup décidera de mon humeur.',
      'Bonjour ! Blancs ou noirs, la lutte sera belle.',
    ]).toContain(botReplyTo(longGreeting, 'equilibre'))
  })

  it('reste compatible avec l’appel historique à deux arguments', () => {
    for (const personality of PERSONALITIES) {
      expect(botReplyTo('bonjour', personality).length).toBeGreaterThan(0)
      expect(botReplyTo('merci', personality).length).toBeGreaterThan(0)
    }
  })

  it('rend aussi le repli déterministe avec la graine et évite la répétition immédiate', () => {
    const first = botReplyTo('zzzzqx', 'equilibre', { seed: 5 })
    expect(botReplyTo('zzzzqx', 'equilibre', { seed: 5 })).toBe(first)
    const legacyEquilibre = ['Bonne chance pour la suite !', 'Continuez, c’est serré.']
    expect(legacyEquilibre).toContain(first)
    const second = botReplyTo('zzzzqx', 'equilibre', {
      seed: 5,
      conversation: [{ reply: first }],
    })
    expect(legacyEquilibre).toContain(second)
    expect(second).not.toBe(first)
  })
})
