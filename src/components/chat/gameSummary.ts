/**
 * Résumé de fin de partie (fonction expérimentale) : construit les faits de la
 * partie, un résumé déterministe de repli (mini-IA) et le prompt envoyé au
 * modèle local quand il est prêt. Fonctions pures, sans dépendance à React ni
 * à `localLLM` : Play.tsx décide seule quand et avec quel modèle générer.
 */
import type { Personality } from '../../engine/studio/types'
import type { MoveClassification } from '../../types'
import {
  LLMMessage,
  cleanLLMReply,
  isUsableLLMReply,
} from './llmPersona'

/** Longueur maximale affichée d'un résumé de partie (caractères). */
export const GAME_SUMMARY_MAX_CHARS = 340

export interface GameSummaryFacts {
  botName: string
  personality: Personality
  opening: string | null
  moves: readonly string[]
  /** Résultat du point de vue des Blancs. */
  result: 'white' | 'black' | 'draw'
  playerColor: 'white' | 'black'
  reason: string
  /** Nombre de coups du joueur par classification (badges en direct). */
  counts: Partial<Record<MoveClassification, number>>
  lastEvalCp: number | null
}

const CLASSIFICATION_LABELS: Record<MoveClassification, string> = {
  brillant: 'brillant',
  excellent: 'excellent',
  meilleur: 'meilleur',
  bon: 'bon',
  theorie: 'théorie',
  imprecision: 'imprécision',
  erreur: 'erreur',
  gaffe: 'gaffe',
  coupManque: 'occasion manquée',
  force: 'coup forcé',
  inconnu: 'non classé',
}

const COUNT_ORDER: readonly MoveClassification[] = [
  'brillant',
  'excellent',
  'meilleur',
  'bon',
  'theorie',
  'imprecision',
  'erreur',
  'gaffe',
  'coupManque',
]

export type PlayerOutcome = 'victoire' | 'defaite' | 'nulle'

export function playerOutcome(facts: Pick<GameSummaryFacts, 'result' | 'playerColor'>): PlayerOutcome {
  if (facts.result === 'draw') return 'nulle'
  return facts.result === facts.playerColor ? 'victoire' : 'defaite'
}

/** Liste les coups classés du joueur, du plus notable au moins notable. */
export function describeMoveCounts(counts: Partial<Record<MoveClassification, number>>): string {
  const parts: string[] = []
  for (const cls of COUNT_ORDER) {
    const n = counts[cls] ?? 0
    if (n > 0) parts.push(`${n} ${CLASSIFICATION_LABELS[cls]}${n > 1 ? 's' : ''}`)
  }
  return parts.join(', ')
}

/** Coups joués au format « e4 e5 Nf3 », bornés pour un petit modèle local. */
function recentMoves(moves: readonly string[]): string {
  if (moves.length === 0) return 'aucun coup'
  return moves.slice(-10).join(' ')
}

/** Faits factuels transmis au modèle (un fait par ligne). */
export function describeGameSummaryFacts(facts: GameSummaryFacts): string[] {
  const outcome = playerOutcome(facts)
  const lines: string[] = [
    `Résultat pour le joueur (qui avait les ${facts.playerColor === 'white' ? 'Blancs' : 'Noirs'}) : ${outcome}.`,
    `Adversaire : ${facts.botName} (personnalité ${facts.personality}).`,
    `Raison de la fin : ${facts.reason}.`,
    `Nombre de coups joués : ${facts.moves.length}.`,
  ]
  if (facts.opening) lines.push(`Ouverture reconnue : ${facts.opening}.`)
  const counts = describeMoveCounts(facts.counts)
  if (counts) lines.push(`Classement des coups du joueur : ${counts}.`)
  if (facts.lastEvalCp != null && Number.isFinite(facts.lastEvalCp)) {
    const pawns = facts.lastEvalCp / 100
    lines.push(`Dernière évaluation (point de vue des Blancs) : ${pawns > 0 ? '+' : ''}${pawns.toFixed(1).replace('.', ',')}.`)
  }
  lines.push(`Derniers coups : ${recentMoves(facts.moves)}.`)
  return lines
}

/**
 * Résumé déterministe de repli (mini-IA locale) : toujours disponible, même
 * sans modèle chargé. Borné à `GAME_SUMMARY_MAX_CHARS`.
 */
export function buildMiniGameSummary(facts: GameSummaryFacts): string {
  const outcome = playerOutcome(facts)
  const opening = facts.opening ? ` (${facts.opening})` : ''
  const head = outcome === 'victoire'
    ? `Victoire contre ${facts.botName} en ${facts.moves.length} coups${opening}.`
    : outcome === 'defaite'
      ? `Défaite contre ${facts.botName} en ${facts.moves.length} coups${opening}.`
      : `Partie nulle contre ${facts.botName} en ${facts.moves.length} coups${opening}.`
  const counts = describeMoveCounts(facts.counts)
  const middle = counts ? ` Vos coups : ${counts}.` : ''
  const bad = (facts.counts.erreur ?? 0) + (facts.counts.gaffe ?? 0)
  const good = (facts.counts.brillant ?? 0) + (facts.counts.excellent ?? 0)
  const closing = outcome === 'victoire'
    ? (bad > 0 ? ' Corrigez encore les erreurs pour consolider vos gains.' : ' Belle maîtrise, continuez ainsi.')
    : outcome === 'defaite'
      ? (bad > 0 ? ' Rejouez la position après vos erreurs pour progresser.' : ' La partie s’est jouée sur peu de chose : persévérez.')
      : (good > 0 ? ' De beaux coups de part et d’autre.' : ' Une partie équilibrée jusqu’au bout.')
  const reason = facts.reason ? ` Fin : ${facts.reason}.` : ''
  const text = `${head}${middle}${closing}${reason}`.replace(/\s+/g, ' ').trim()
  if (text.length <= GAME_SUMMARY_MAX_CHARS) return text
  const cut = text.slice(0, GAME_SUMMARY_MAX_CHARS - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > GAME_SUMMARY_MAX_CHARS * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.!?]+$/, '')}…`
}

/** Prompt strict pour le modèle local : résumé court, ancré sur les faits. */
export function buildGameSummaryMessages(facts: GameSummaryFacts): LLMMessage[] {
  const system = [
    'Tu es commentateur d’échecs dans l’application locale Chess Studio.',
    'Rédige en français un résumé court de la partie qui vient de se terminer : deux à trois phrases, 300 caractères au maximum, sans titre ni liste.',
    'Utilise seulement les faits fournis ; n’invente aucun coup, aucune pièce, aucune évaluation, aucune variante.',
    'Ne propose pas de coup précis et n’utilise ni emoji, ni markdown.',
  ].join('\n')
  const user = [
    'Voici les faits de la partie :',
    ...describeGameSummaryFacts(facts).map((line) => `- ${line}`),
    'Écris le résumé de la partie.',
  ].join('\n')
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]
}

/** Nettoie la sortie brute du modèle pour l'affichage du résumé. */
export function cleanGameSummary(raw: string): string {
  return cleanLLMReply(raw, undefined, GAME_SUMMARY_MAX_CHARS)
}

/** Vrai si la sortie du modèle est exploitable comme résumé. */
export function isUsableGameSummary(raw: string): boolean {
  const text = cleanGameSummary(raw)
  return Boolean(text) && isUsableLLMReply(text, 30)
}
