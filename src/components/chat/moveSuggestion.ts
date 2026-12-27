/**
 * Suggestions de coup pour le chat de partie.
 *
 * Le petit modèle local ne calcule pas de variantes : quand le joueur demande
 * un coup ou un conseil, l'interface fait calculer un coup **légal** par le
 * moteur (`analyzeFast`), le transmet au prompt système, puis vérifie que la
 * réponse affichée cite bien ce coup. Si le modèle l'oublie, le coup réel est
 * ajouté ; si le moteur n'a rien rendu d'exploitable, un coup légal de secours
 * est choisi. Ce module est pur (hors chess.js pour la légalité) et testable
 * sans React ni modèle.
 */
import { Chess } from 'chess.js'
import type { EngineAnalysis } from '../../types'

/** Coup légal retenu pour une suggestion de chat. */
export interface MoveSuggestion {
  /** Coup au format UCI (« e2e4 », « e7e8q »). */
  uci: string
  /** Coup au format SAN (« e4 », « e8=Q+ »). */
  san: string
}

/** Longueur maximale par défaut d'une réponse de chat (caractères). */
export const SUGGESTION_MAX_REPLY_CHARS = 400

// Demande explicite d'aide ou de conseil (« Un conseil ? », « aide-moi »…).
const EXPLICIT_REQUEST = /\b(?:conseil|conseils|suggestion|suggestions|indice|astuce|aide|aidez|aider|hint)\b/i
// Question portant sur un coup (« Quel est le meilleur coup ? »…).
const COUP_QUESTION = /\b(?:quel|quelle|quels|quelles|quoi|que|comment|meilleur|meilleure|bon|bonne)\b[^.!?\n]{0,32}\b(?:coup|coups|jouer)\b/i
// Demande personnelle (« je dois jouer quoi », « tu proposes quoi »…).
const PERSONAL_REQUEST = /\b(?:je|on|tu|il|elle)\s+(?:joue|joues|jouer|dois|doit|peux|peut|pourrais|pourrait|conseilles|conseille|proposes|propose)\b[^.!?\n]{0,24}\b(?:quoi|coup|coups|jouer)\b/i
// Impératif (« donne-moi un coup », « proposez une idée »…).
const IMPERATIVE_REQUEST = /\b(?:donne|donnez|propose|proposez|sugg[eè]re|sugg[eè]rez|dis|dites)\b[^.!?\n]{0,28}\b(?:coup|coups|id[eé]e|[àa]\s+jouer)\b/i
// Formules courtes sans sujet (« Que jouer ? », « comment gagner »…).
const SHORT_REQUEST = /\b(?:que\s+jouer|quoi\s+jouer|je\s+joue\s+quoi|coup\s+[àa]\s+jouer|comment\s+(?:gagner|battre|mieux\s+jouer))\b/i

/**
 * Vrai quand le message du joueur demande un coup, un conseil ou une idée.
 * Les simples salutations et remarques sur la partie ne déclenchent rien.
 */
export function isMoveSuggestionRequest(text: string): boolean {
  const value = text.replace(/\s+/g, ' ').trim()
  if (!value) return false
  return (
    EXPLICIT_REQUEST.test(value)
    || COUP_QUESTION.test(value)
    || PERSONAL_REQUEST.test(value)
    || IMPERATIVE_REQUEST.test(value)
    || SHORT_REQUEST.test(value)
  )
}

/** Forme canonique d'un SAN : roque unifié, marques finales retirées. */
function canonicalSan(raw: string): string {
  let value = raw.replace(/\s+/g, '').replace(/^[«"'“”]+|[»"'“”]+$/g, '')
  if (/^0-0-0$/.test(value)) value = 'O-O-O'
  else if (/^0-0$/.test(value)) value = 'O-O'
  value = value.replace(/^o-o-o$/i, 'O-O-O').replace(/^o-o$/i, 'O-O')
  return value.replace(/[+#!?]+$/g, '')
}

function sanKey(san: string): string {
  return canonicalSan(san).toLowerCase()
}

function mentionsToken(lowerText: string, token: string): boolean {
  if (!token) return false
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Un tiret avant le token signalerait la seconde moitié de « O-O-O » :
  // ne pas prendre « O-O » pour le coup suggéré dans « O-O-O ».
  const before = token.startsWith('o-') || token.startsWith('0-') ? '(?:^|[^a-z0-9-])' : '(?:^|[^a-z0-9])'
  const after = token === 'o-o' || token === '0-0' ? '(?=$|[^a-z0-9-])' : '(?=$|[^a-z0-9])'
  return new RegExp(`${before}${escaped}${after}`).test(lowerText)
}

/** Vrai quand la réponse cite déjà le coup suggéré (SAN ou UCI). */
export function replyMentionsSuggestion(reply: string, suggestion: MoveSuggestion | null | undefined): boolean {
  if (!suggestion) return false
  const lower = reply.replace(/\s+/g, ' ').trim().toLowerCase()
  if (!lower) return false
  const tokens = new Set<string>()
  const san = sanKey(suggestion.san || '')
  if (san) tokens.add(san)
  const uci = suggestion.uci?.trim().toLowerCase()
  if (uci) tokens.add(uci)
  for (const token of tokens) {
    if (mentionsToken(lower, token)) return true
  }
  if (tokens.has('o-o') && mentionsToken(lower, '0-0')) return true
  if (tokens.has('o-o-o') && mentionsToken(lower, '0-0-0')) return true
  return false
}

/**
 * Garantit que la réponse contient le coup réel et ne cite aucun autre coup.
 * Si le modèle a oublié le coup, ajoute « Coup suggéré : … » en respectant la
 * borne de longueur. Les mentions d'autres coups (SAN/UCI/roque) sont retirées
 * pour ne pas laisser le modèle contredire le moteur.
 */
export function ensureSuggestionInReply(
  reply: string,
  suggestion: MoveSuggestion | null | undefined,
  maxChars: number = SUGGESTION_MAX_REPLY_CHARS,
): string {
  const text = reply.replace(/\s+/g, ' ').trim()
  if (!suggestion) return text
  const display = suggestion.san?.trim() || suggestion.uci?.trim() || ''
  if (!display) return text
  const allowed = new Set([sanKey(display), (suggestion.san || '').toLowerCase(), (suggestion.uci || '').toLowerCase()])
  const movePattern = /\b(?:[0O]-[0O](?:-[0O])?|[KQRBN]?[a-h][1-8]x?[a-h]?[1-8]?[+#]?|[a-h][1-8][a-h][1-8])\b/gi
  let foreignMove = false
  const cleaned = text.replace(movePattern, (match) => {
    const key = sanitizeMoveToken(match)
    if (allowed.has(key)) return match
    foreignMove = true
    return ''
  }).replace(/\s+/g, ' ').trim()
  const suffix = `Coup suggéré : ${display}.`
  // Un autre coup cité contredit le moteur : on ne garde que le coup validé.
  if (foreignMove) return suffix.slice(0, Math.max(20, maxChars))
  if (replyMentionsSuggestion(cleaned, suggestion)) return cleaned
  const limit = Math.max(20, maxChars)
  const full = cleaned ? `${cleaned} ${suffix}` : suffix
  if (full.length <= limit) return full
  const room = limit - suffix.length - 1
  if (room <= 0) return suffix.slice(0, limit)
  const cut = cleaned.slice(0, room)
  const lastSpace = cut.lastIndexOf(' ')
  const head = lastSpace > room * 0.5 ? cut.slice(0, lastSpace) : cut
  const trimmed = head.replace(/[\s,;:.!?]+$/, '')
  return trimmed ? `${trimmed} ${suffix}` : suffix
}

function sanitizeMoveToken(value: string): string {
  return canonicalSan(value).replace(/[+#!?]+$/g, '').toLowerCase()
}

/**
 * Extrait un coup légal de l'analyse rapide du moteur. Le coup retenu est
 * toujours revérifié avec chess.js : un UCI ou un SAN invalide est écarté.
 */
export function suggestionFromAnalysis(fen: string, analysis: EngineAnalysis | null | undefined): MoveSuggestion | null {
  if (!analysis) return null
  let game: Chess
  try {
    game = new Chess(fen)
  } catch {
    return null
  }
  const legal = game.moves({ verbose: true })
  if (legal.length === 0) return null
  const fromUci = (uci: string | null | undefined): MoveSuggestion | null => {
    const value = uci?.trim().toLowerCase()
    if (!value) return null
    const move = legal.find(
      (m) => m.lan.toLowerCase() === value || `${m.from}${m.to}${m.promotion ?? ''}`.toLowerCase() === value,
    )
    return move ? { uci: move.lan, san: move.san } : null
  }
  const byUci = fromUci(analysis.bestMoveUci)
  if (byUci) return byUci
  const pvSan = (analysis.pvSan?.[0] ?? '').trim()
  if (pvSan) {
    const key = sanKey(pvSan)
    const bySan = legal.find((m) => sanKey(m.san) === key)
    if (bySan) return { uci: bySan.lan, san: bySan.san }
  }
  return null
}

/**
 * Coup légal de secours quand le moteur n'a rien rendu d'exploitable :
 * mat, échec, capture, sinon premier coup légal. Jamais un coup illégal.
 */
export function fallbackLegalSuggestion(fen: string): MoveSuggestion | null {
  let game: Chess
  try {
    game = new Chess(fen)
  } catch {
    return null
  }
  const legal = game.moves({ verbose: true })
  if (legal.length === 0) return null
  const move = legal.find((m) => m.san.includes('#'))
    ?? legal.find((m) => m.san.includes('+'))
    ?? legal.find((m) => Boolean(m.captured))
    ?? legal[0]
  return { uci: move.lan, san: move.san }
}

/** Suggestion fiable : coup du moteur validé, sinon repli légal. */
export function resolveMoveSuggestion(fen: string, analysis: EngineAnalysis | null | undefined): MoveSuggestion | null {
  return suggestionFromAnalysis(fen, analysis) ?? fallbackLegalSuggestion(fen)
}
