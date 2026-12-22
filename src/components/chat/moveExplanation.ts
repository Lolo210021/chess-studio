/**
 * Explication du dernier coup à la demande (fonction expérimentale).
 * Construit les faits, une explication déterministe de repli (mini-IA) et le
 * prompt strict du modèle local. Fonctions pures, sans React ni `localLLM`.
 */
import type { Personality } from '../../engine/studio/types'
import type { MoveClassification } from '../../types'
import { cleanLLMReply, isUsableLLMReply, type LLMMessage } from './llmPersona'

export const MOVE_EXPLANATION_MAX_CHARS = 340

export interface MoveExplanationFacts {
  san: string
  /** Coup joué par le joueur ou par le bot. */
  mover: 'player' | 'bot'
  moverColor: 'white' | 'black'
  ply: number
  classification: MoveClassification | null
  isCheck: boolean
  isCapture: boolean
  isCastle: boolean
  capturedPiece: string | null
  opening: string | null
  evalCp: number | null
  mateIn: number | null
  fen: string | null
  botName: string
  personality: Personality
}

const CLASSIFICATION_LABELS: Record<MoveClassification, string> = {
  brillant: 'coup brillant',
  excellent: 'excellent coup',
  meilleur: 'meilleur coup',
  bon: 'bon coup',
  theorie: 'coup de théorie',
  imprecision: 'imprécision',
  erreur: 'erreur',
  gaffe: 'gaffe',
  coupManque: 'occasion manquée',
  force: 'coup forcé',
  inconnu: 'coup non classé',
}

const CLASSIFICATION_WHY: Record<MoveClassification, string> = {
  brillant: 'Il sacrifie du matériel pour un gain décisif.',
  excellent: 'Il exploite très bien la position.',
  meilleur: 'C’est le meilleur coup de la position d’après le moteur.',
  bon: 'C’est un coup solide, sans concession majeure.',
  theorie: 'C’est un coup connu de la théorie des ouvertures.',
  imprecision: 'Il laisse filer une partie du léger avantage.',
  erreur: 'Il donne un avantage net à l’adversaire.',
  gaffe: 'Il compromet sérieusement la position.',
  coupManque: 'Une occasion plus forte existait dans la position.',
  force: 'C’était le seul coup légal : aucune décision à prendre.',
  inconnu: 'L’évaluation du moteur n’est pas encore disponible.',
}

const PIECE_NAMES: Record<string, string> = {
  p: 'pion',
  n: 'cavalier',
  b: 'fou',
  r: 'tour',
  q: 'dame',
  k: 'roi',
}

export function describeMoveFacts(facts: MoveExplanationFacts): string[] {
  const who = facts.mover === 'player' ? 'le joueur' : `le bot ${facts.botName}`
  const lines: string[] = [
    `Dernier coup : ${facts.san} (${CLASSIFICATION_LABELS[facts.classification ?? 'inconnu']}), joué par ${who} (${facts.moverColor === 'white' ? 'Blancs' : 'Noirs'}).`,
    `Coup numéro ${facts.ply} de la partie.`,
  ]
  if (facts.isCheck) lines.push('Le coup met le roi adverse en échec.')
  if (facts.isCapture) lines.push(`Le coup capture un ${PIECE_NAMES[facts.capturedPiece ?? ''] ?? 'pièce'}.`)
  if (facts.isCastle) lines.push('Le coup roi-tour (roque) met le roi à l’abri.')
  if (facts.opening) lines.push(`Ouverture reconnue : ${facts.opening}.`)
  if (facts.mateIn != null && facts.mateIn !== 0) {
    lines.push(`Mat forcé annoncé pour les ${facts.mateIn > 0 ? 'Blancs' : 'Noirs'} en ${Math.abs(facts.mateIn)}.`)
  } else if (facts.evalCp != null && Number.isFinite(facts.evalCp)) {
    const pawns = facts.evalCp / 100
    lines.push(`Évaluation du moteur (point de vue des Blancs) : ${pawns > 0 ? '+' : ''}${pawns.toFixed(1).replace('.', ',')}.`)
  }
  if (facts.fen) lines.push(`Position après le coup (FEN) : ${facts.fen}.`)
  lines.push(`Personnalité du bot : ${facts.personality}.`)
  return lines
}

/** Explication déterministe de repli (mini-IA locale), toujours disponible. */
export function buildMiniMoveExplanation(facts: MoveExplanationFacts): string {
  const cls = facts.classification ?? 'inconnu'
  const who = facts.mover === 'player' ? 'vous' : facts.botName
  const parts: string[] = [
    `Le dernier coup est ${facts.san}, joué par ${who} (${CLASSIFICATION_LABELS[cls]}).`,
    CLASSIFICATION_WHY[cls],
  ]
  if (facts.isCheck) parts.push('Il met le roi adverse en échec.')
  if (facts.isCapture) parts.push(`Il capture un ${PIECE_NAMES[facts.capturedPiece ?? ''] ?? 'pièce'}.`)
  if (facts.opening && facts.ply <= 12) parts.push(`La partie suit l’ouverture ${facts.opening}.`)
  const text = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (text.length <= MOVE_EXPLANATION_MAX_CHARS) return text
  const cut = text.slice(0, MOVE_EXPLANATION_MAX_CHARS - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > MOVE_EXPLANATION_MAX_CHARS * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.!?]+$/, '')}…`
}

/** Prompt strict pour le modèle local : explication courte et factuelle. */
export function buildMoveExplanationMessages(facts: MoveExplanationFacts): LLMMessage[] {
  const system = [
    'Tu es commentateur d’échecs dans l’application locale Chess Studio.',
    'Explique en français le dernier coup joué : deux à trois phrases, 300 caractères au maximum, sans titre ni liste.',
    'Utilise seulement les faits fournis ; n’invente aucun coup, aucune pièce, aucune évaluation, aucune variante.',
    'Ne propose pas de meilleur coup et n’utilise ni emoji, ni markdown.',
  ].join('\n')
  const user = [
    'Voici les faits du dernier coup :',
    ...describeMoveFacts(facts).map((line) => `- ${line}`),
    'Explique ce coup.',
  ].join('\n')
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]
}

export function cleanMoveExplanation(raw: string): string {
  return cleanLLMReply(raw, undefined, MOVE_EXPLANATION_MAX_CHARS)
}

export function isUsableMoveExplanation(raw: string): boolean {
  const text = cleanMoveExplanation(raw)
  return Boolean(text) && isUsableLLMReply(text, 25)
}
