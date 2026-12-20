import { describe, expect, it } from 'vitest'
import { MINI_CHAT_INTENTS, MINI_CHAT_MAX_LENGTH } from '../miniChat'
import {
  ADVICE_PLAIN_TEMPLATES,
  ADVICE_SUGGESTION_TEMPLATES,
  APPRECIATION_BODIES,
  CORE_INTENTS,
  EVAL_LINES,
  FOLLOW_UP_BODIES,
  IDENTITY_BODIES,
  JOKE_LEADS,
  JOKES,
  MOVE_LABEL,
  OUVERTURE_BODIES,
  REPLIES,
  RULE_ANSWERS,
  RULE_PATTERNS,
  RULE_TOPIC_LABELS,
  STRATEGY_PATTERNS,
  STRATEGY_TIPS,
  SUIVI_NO_CONTEXT,
  TONE_LEADS,
  TRAINING,
  type RuleTopic,
  type StrategyTopic,
} from '../miniChatKnowledge'
import type { Personality } from '../../engine/studio/types'

const PERSONALITIES: Personality[] = [
  'agressif', 'positionnel', 'defensif', 'tactique', 'pragmatique',
  'creatif', 'equilibre', 'romantique', 'scientifique', 'contre',
]

const BANNED = /\b(internet|web|en ligne|serveur|cloud|r[ée]seau|api|https?|www\.|t[ée]l[ée]charg\w*|connexion|connect\w*|distant\w*|externe)\b/i

describe('miniChatKnowledge — base de connaissances', () => {
  it('fournit au moins 20 exemples français par intention et 600 au total', () => {
    let total = 0
    for (const intent of MINI_CHAT_INTENTS) {
      const examples = TRAINING[intent]
      expect(examples.length, intent).toBeGreaterThanOrEqual(20)
      for (const phrase of examples) {
        expect(phrase.trim().length, `${intent} : « ${phrase} »`).toBeGreaterThan(0)
      }
      total += examples.length
    }
    expect(total).toBeGreaterThanOrEqual(600)
  })

  it('n’a aucun exemple d’entraînement dupliqué (accents/casse/ponctuation ignorés)', () => {
    const normalize = (value: string): string => value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[’'`]/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
    const seen = new Map<string, string>()
    for (const intent of MINI_CHAT_INTENTS) {
      for (const phrase of TRAINING[intent]) {
        const key = normalize(phrase)
        const previous = seen.get(key)
        expect(previous, `« ${phrase} » (${intent}) déjà vu en ${previous}`).toBeUndefined()
        seen.set(key, intent)
      }
    }
  })

  it('garde les 10 intentions historiques avec une banque complète par personnalité', () => {
    expect(CORE_INTENTS).toHaveLength(10)
    for (const intent of CORE_INTENTS) {
      expect(MINI_CHAT_INTENTS).toContain(intent)
      for (const personality of PERSONALITIES) {
        expect(REPLIES[intent][personality].length, `${intent}/${personality}`).toBeGreaterThan(0)
        for (const reply of REPLIES[intent][personality]) {
          expect(reply.length).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
        }
      }
    }
  })

  it('couvre toutes les fiches de règles et de stratégie par des motifs', () => {
    const ruleTopics = Object.keys(RULE_ANSWERS) as RuleTopic[]
    const coveredRules = new Set(RULE_PATTERNS.map((entry) => entry.topic))
    for (const topic of ruleTopics) {
      expect(RULE_ANSWERS[topic].length, topic).toBeGreaterThan(20)
      if (topic !== 'general') expect(coveredRules.has(topic), topic).toBe(true)
    }
    const strategyTopics = Object.keys(STRATEGY_TIPS) as StrategyTopic[]
    const coveredStrategy = new Set(STRATEGY_PATTERNS.map((entry) => entry.topic))
    for (const topic of strategyTopics) {
      expect(STRATEGY_TIPS[topic].length, topic).toBeGreaterThan(20)
      if (topic !== 'general') expect(coveredStrategy.has(topic), topic).toBe(true)
    }
  })

  it('garde les morceaux statiques assez courts pour tenir dans 200 caractères', () => {
    const maxOf = (lists: readonly (readonly string[])[]): number =>
      Math.max(...lists.flatMap((lines) => lines.map((line) => line.length)))
    const toneMax = maxOf(Object.values(TONE_LEADS))
    const jokeLeadMax = maxOf(Object.values(JOKE_LEADS))
    const ruleMax = maxOf([Object.values(RULE_ANSWERS)])
    const strategyMax = maxOf([Object.values(STRATEGY_TIPS)])
    const followMax = maxOf(Object.values(FOLLOW_UP_BODIES))
    expect(toneMax + ruleMax).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(jokeLeadMax + maxOf([JOKES])).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(toneMax + strategyMax).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(toneMax + followMax).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(toneMax + maxOf([ADVICE_PLAIN_TEMPLATES])).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(toneMax + maxOf([ADVICE_SUGGESTION_TEMPLATES]) + 12).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(toneMax + maxOf([OUVERTURE_BODIES])).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(toneMax + maxOf([IDENTITY_BODIES])).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(toneMax + maxOf([APPRECIATION_BODIES])).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
    expect(toneMax + maxOf([SUIVI_NO_CONTEXT])).toBeLessThanOrEqual(MINI_CHAT_MAX_LENGTH)
  })

  it('expose des libellés français pour toutes les fiches de règles et toutes les classifications', () => {
    for (const topic of Object.keys(RULE_ANSWERS) as RuleTopic[]) {
      expect(RULE_TOPIC_LABELS[topic], `règle ${topic}`).toBeTruthy()
      expect(RULE_TOPIC_LABELS[topic].length).toBeGreaterThan(2)
    }
    const classifications = ['brillant', 'excellent', 'meilleur', 'bon', 'theorie', 'imprecision', 'erreur', 'gaffe', 'coupManque', 'inconnu']
    for (const kind of classifications) {
      expect(MOVE_LABEL[kind as keyof typeof MOVE_LABEL], `classification ${kind}`).toBeTruthy()
    }
  })

  it('ne contient aucun vocabulaire de service distant', () => {
    const strings: string[] = []
    const collect = (value: unknown): void => {
      if (typeof value === 'string') strings.push(value)
      else if (Array.isArray(value)) for (const item of value) collect(item)
      else if (value && typeof value === 'object') for (const item of Object.values(value)) collect(item)
    }
    for (const intent of MINI_CHAT_INTENTS) collect(TRAINING[intent])
    for (const intent of CORE_INTENTS) collect(REPLIES[intent])
    collect(EVAL_LINES)
    collect(TONE_LEADS)
    collect(JOKE_LEADS)
    collect(JOKES)
    collect(RULE_ANSWERS)
    collect(STRATEGY_TIPS)
    collect(FOLLOW_UP_BODIES)
    collect(OUVERTURE_BODIES)
    collect(IDENTITY_BODIES)
    collect(APPRECIATION_BODIES)
    collect(ADVICE_PLAIN_TEMPLATES)
    collect(ADVICE_SUGGESTION_TEMPLATES)
    collect(SUIVI_NO_CONTEXT)
    for (const text of strings) expect(text, text).not.toMatch(BANNED)
  })
})
