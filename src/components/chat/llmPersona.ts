/**
 * Persona et prompt système pour le chat de partie quand l'IA avancée (LLM
 * local) est activée. Fonctions pures, sans dépendance à `localLLM` : elles
 * transforment le contexte de partie déjà calculé par `Play.tsx` en messages
 * (system / user / assistant) compacts, adaptés à un petit modèle local.
 *
 * Le repli (mini-IA statistique `miniChat.ts`, répliques de `botChat.ts`,
 * `coachReply`) reste entièrement dans `Play.tsx` : ce module ne décide jamais
 * d'appeler le modèle, il ne fait que préparer et nettoyer le texte.
 */
import type { Personality } from '../../engine/studio/types'
import type { MoveClassification } from '../../types'
import type { MiniChatOutcome } from '../../lib/miniChat'
import type { CoachStyle } from '../../lib/coaches'
import type { MoveSuggestion } from './moveSuggestion'

/** Longueur maximale affichée d'une réponse du LLM (caractères). */
export const LLM_MAX_REPLY_CHARS = 400
/** Longueur maximale d'un message d'historique renvoyé au modèle. */
export const LLM_MAX_HISTORY_MESSAGE_CHARS = 300
/** Nombre de messages de conversation (hors système) joints au prompt. */
export const LLM_HISTORY_TURNS = 6
/** Longueur maximale d'une réaction spontanée brève (caractères). */
export const LLM_REACTION_MAX_CHARS = 160
/** Cadence des réactions LLM spontanées du bot, en demi-coups. */
export const LLM_REACTION_EVERY_PLIES = 6

/** Rôle d'un message de conversation pour le modèle. */
export type LLMRole = 'system' | 'user' | 'assistant'

/** Message au format attendu par `localLLM.generate(messages, options)`. */
export interface LLMMessage {
  role: LLMRole
  content: string
}

  /** Contexte de partie minimal pour construire le prompt système. */
export interface PersonaContext {
  /** 'bot' : adversaire ; 'coach' ou 'duo' : le coach tient la conversation. */
  mode: 'bot' | 'duo' | 'coach'
  /** Nom affiché du locuteur (nom du bot ou du coach). */
  personaName: string
  /** Consignes personnelles de l'utilisateur (bornées avant injection). */
  customInstructions?: string
  /** Personnalité de jeu (ton de voix) du locuteur. */
  personality: Personality
  /** Style pédagogique du coach (modes coach/duo). */
  coachStyle?: CoachStyle
  /** Accroche du coach (modes coach/duo). */
  coachTagline?: string
  /** Ouverture reconnue par le livre local. */
  opening?: string | null
  /** Dernier coup joué au format SAN. */
  lastSan?: string | null
  /** Classification du dernier coup. */
  classification?: MoveClassification | null
  /** Évaluation en centipawns, point de vue des blancs. */
  evalCp?: number | null
  /** Mat annoncé : > 0 les blancs matent, < 0 les noirs. */
  mateIn?: number | null
  /** Couleur du bot. */
  botColor?: 'white' | 'black'
  /** Position actuelle au format FEN (fait strict pour le modèle). */
  fen?: string | null
  /** Bilan de la partie du point de vue du bot. */
  outcome?: MiniChatOutcome | null
  /** Historique SAN récent (du plus ancien au plus récent). */
  history?: readonly string[] | null
  /** Coup légal calculé par le moteur quand le joueur demande un coup. */
  suggestion?: MoveSuggestion | null
  /** Réplique spontanée brève (réaction occasionnelle du bot). */
  brief?: boolean
}

/** Message du fil de chat tel que stocké par `Play.tsx`. */
export interface ChatEntry {
  who: 'bot' | 'player' | 'coach'
  text: string
}

/** Ton de voix par personnalité, en une formule courte pour le prompt. */
export const PERSONALITY_TONES: Record<Personality, string> = {
  agressif: 'direct et provocateur, tu pousses à l’attaque',
  positionnel: 'calme et structuré, tu parles de pions, de cases faibles et de plans',
  defensif: 'prudent et méfiant, tu insistes sur la sécurité et les menaces',
  tactique: 'vif et précis, tu penses en combinaisons et en calculs',
  pragmatique: 'simple et concret, sans fioritures',
  creatif: 'imaginatif et joueur, tu aimes les idées inattendues',
  equilibre: 'fair-play, mesuré et encourageant',
  romantique: 'lyrique, amateur de sacrifices et de belles idées',
  scientifique: 'précis et factuel, tu parles variantes et chiffres',
  contre: 'patient, tu attends l’erreur pour contre-attaquer',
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

const COACH_STYLE_LABELS: Record<CoachStyle, string> = {
  offensif: 'offensif',
  positionnel: 'positionnel',
  defensif: 'défensif',
  tactique: 'tactique',
  pedagogue: 'pédagogue',
}

const OUTCOME_LABELS: Record<MiniChatOutcome, string> = {
  victoire: 'victoire du bot',
  defaite: 'défaite du bot',
  nulle: 'partie nulle',
}

/** Arrondit une évaluation en pions, virgule française (« +1,2 »). */
export function formatEval(evalCp: number): string {
  const pawns = evalCp / 100
  const rounded = Math.abs(pawns).toFixed(1).replace('.', ',')
  if (rounded === '0,0') return '0,0'
  return `${pawns > 0 ? '+' : '-'}${rounded}`
}

/** Décrit l'état de la partie en lignes courtes (vide si rien de connu). */
export function describeGameContext(ctx: PersonaContext): string[] {
  const lines: string[] = []
  if (ctx.fen) lines.push(`Position (FEN) : ${ctx.fen}.`)
  if (ctx.opening) lines.push(`Ouverture : ${ctx.opening}.`)
  if (ctx.lastSan) {
    const label = ctx.classification && ctx.classification !== 'inconnu'
      ? ` (${CLASSIFICATION_LABELS[ctx.classification]})`
      : ''
    lines.push(`Dernier coup joué : ${ctx.lastSan}${label}.`)
  }
  if (ctx.mateIn != null && ctx.mateIn !== 0) {
    const side = ctx.mateIn > 0 ? 'les Blancs' : 'les Noirs'
    lines.push(`Mat forcé annoncé pour ${side} en ${Math.abs(ctx.mateIn)}.`)
  } else if (ctx.evalCp != null && Number.isFinite(ctx.evalCp)) {
    const side = ctx.evalCp > 40 ? 'les Blancs dominent' : ctx.evalCp < -40 ? 'les Noirs dominent' : 'la position est équilibrée'
    lines.push(`Évaluation (point de vue des Blancs) : ${formatEval(ctx.evalCp)}, ${side}.`)
  }
  if (ctx.botColor) lines.push(`Tu joues les ${ctx.botColor === 'white' ? 'Blancs' : 'Noirs'}.`)
  if (ctx.outcome) lines.push(`Résultat : ${OUTCOME_LABELS[ctx.outcome]}.`)
  if (ctx.history && ctx.history.length > 0) {
    lines.push(`Derniers coups : ${ctx.history.slice(-8).join(' ')}.`)
  }
  if (ctx.suggestion) {
    const san = ctx.suggestion.san?.trim() || ctx.suggestion.uci?.trim()
    if (san) lines.push(`Coup suggéré par le moteur : ${san}.`)
  }
  return lines
}

/** Prompt système : identité, ton, consignes de format, contexte de partie. */
export function buildPersonaSystemPrompt(ctx: PersonaContext): string {
  const tone = PERSONALITY_TONES[ctx.personality] ?? PERSONALITY_TONES.equilibre
  const name = ctx.personaName.trim() || 'Bot'
  const isCoach = ctx.mode === 'coach' || ctx.mode === 'duo'
  const intro = isCoach
    ? `Tu es ${name}, coach d’échecs dans l’application locale Chess Studio (style ${ctx.coachStyle ? COACH_STYLE_LABELS[ctx.coachStyle] : 'pédagogue'}${ctx.coachTagline ? `, « ${ctx.coachTagline} »` : ''}). Tu discutes avec le joueur pendant sa partie et tu l’aides à progresser.`
    : `Tu es ${name}, adversaire d’échecs dans l’application locale Chess Studio. Tu discutes avec le joueur pendant la partie.`
  const suggestionSan = ctx.suggestion?.san?.trim() || ctx.suggestion?.uci?.trim() || ''
  const rules = ctx.brief
    ? [
      `Ton : ${tone}. Reste toujours dans ce personnage.`,
      `Réagis au coup qui vient d’être joué en une seule phrase très courte (${LLM_REACTION_MAX_CHARS - 40} caractères au maximum), sans liste ni titre.`,
      'Utilise seulement les faits fournis (FEN, dernier coup, évaluation) ; n’invente aucun coup, aucune pièce, aucune évaluation, aucune variante.',
      'Reste strictement sur les échecs et la partie en cours ; refuse toute demande hors sujet.',
      'N’utilise ni emoji, ni markdown, ni didascalies entre astérisques.',
    ]
    : [
      `Ton : ${tone}. Reste toujours dans ce personnage.`,
      'Réponds en français, en une à deux phrases courtes (200 caractères au maximum), sans liste ni titre.',
      'Utilise seulement les faits fournis (FEN, dernier coup, évaluation, coup suggéré) ; n’invente aucun coup, aucune pièce, aucune évaluation, aucune variante.',
      'Ne propose jamais d’autre coup que le coup suggéré par le moteur ; sans suggestion, ne donne aucun coup précis.',
      'Reste strictement sur les échecs et la partie en cours ; refuse toute demande hors sujet.',
      'Ne réponds jamais par un seul mot ni par le seul nom d’un coup : fais une phrase complète qui explique brièvement pourquoi.',
      'Ne recopie pas la question et ne commence pas par « Jouer maintenant ».',
      'N’utilise ni emoji, ni markdown, ni didascalies entre astérisques.',
      ...(suggestionSan
        ? [`Le moteur a validé le coup légal ${suggestionSan} pour la position actuelle : cite ce coup dans ta réponse et ne propose aucun autre coup.`]
        : []),
    ]
  const context = describeGameContext(ctx)
  const custom = (ctx.customInstructions || '').replace(/\s+/g, ' ').trim().slice(0, 240)
  return [
    intro,
    ...rules,
    ...(custom
      ? [`Consignes personnelles du joueur (à respecter si elles ne contredisent pas les faits de la position) : ${custom}`]
      : []),
    ...(context.length > 0 ? ['Contexte de la partie :', ...context.map((l) => `- ${l}`)] : []),
  ].join('\n')
}

/**
 * Messages envoyés au modèle : system prompt, derniers échanges (bornés et
 * tronqués), puis le message du joueur. Le fil ne contient que des messages
 * déjà affichés : aucune génération précédente incomplète.
 */
export function buildPersonaMessages(
  ctx: PersonaContext,
  history: readonly ChatEntry[],
  userText: string,
): LLMMessage[] {
  const turns: LLMMessage[] = []
  for (const entry of history.slice(-LLM_HISTORY_TURNS)) {
    const text = entry.text.replace(/\s+/g, ' ').trim()
    if (!text) continue
    const clipped = text.length > LLM_MAX_HISTORY_MESSAGE_CHARS
      ? `${text.slice(0, LLM_MAX_HISTORY_MESSAGE_CHARS - 1)}…`
      : text
    turns.push({ role: entry.who === 'player' ? 'user' : 'assistant', content: clipped })
  }
  const question = userText.trim()
  if (question) turns.push({ role: 'user', content: question })
  return [{ role: 'system', content: buildPersonaSystemPrompt(ctx) }, ...turns]
}

/**
 * Vrai tous les `LLM_REACTION_EVERY_PLIES` demi-coups, quand le modèle est
 * prêt, qu'aucune réaction n'est déjà en vol et que ce demi-coup n'a pas déjà
 * été commenté. Les autres coups gardent les répliques bon marché.
 */
export function shouldUseLLMOccasionalReaction(
  ply: number,
  ready: boolean,
  alreadyReacted: boolean,
): boolean {
  return ready
    && !alreadyReacted
    && Number.isInteger(ply)
    && ply > 0
    && ply % LLM_REACTION_EVERY_PLIES === 0
}

/** Consigne courte donnée au modèle pour une réaction spontanée. */
export function buildReactionCue(input: {
  lastSan?: string | null
  classification?: MoveClassification | null
  isPlayerMove?: boolean
  isCheck?: boolean
  isCapture?: boolean
}): string {
  const san = input.lastSan?.trim() || 'le dernier coup'
  const who = input.isPlayerMove === false ? 'Tu viens de jouer' : 'Le joueur vient de jouer'
  const marks: string[] = []
  if (input.isCheck) marks.push('échec')
  if (input.isCapture) marks.push('capture')
  if (input.classification) marks.push(CLASSIFICATION_LABELS[input.classification])
  const detail = marks.length > 0 ? ` (${marks.join(', ')})` : ''
  return `${who} ${san}${detail}. Réagis en une seule phrase brève.`
}

/** Messages d'une réaction spontanée brève du bot (prompt système + consigne). */
export function buildReactionMessages(ctx: PersonaContext, cue: string): LLMMessage[] {
  const briefCtx: PersonaContext = { ...ctx, brief: true }
  return [
    { role: 'system', content: buildPersonaSystemPrompt(briefCtx) },
    { role: 'user', content: cue.trim() },
  ]
}

/**
 * Réponse trop pauvre ou polluée : on préfère le repli local.
 */
export function isUsableLLMReply(raw: string, minChars = 20): boolean {
  const text = raw.trim()
  if (text.length < Math.max(1, minChars)) return false
  if (/<\/?(?:tool_call|tool|function|assistant|system|user)\b/i.test(text)) return false
  let foreign = 0
  for (const ch of text) {
    if (/[\u0000-\u007f\u00c0-\u024f\u2010-\u2027\u2030-\u205e]/.test(ch)) continue
    if (/\s/.test(ch)) continue
    foreign += 1
  }
  return foreign <= Math.max(2, Math.floor(text.length * 0.02))
}

/** Mots-clés qui gardent une réponse ancrée dans les échecs. */
const CHESS_TOPIC = /\b(?:échecs?|chess|coups?|pièces?|pions?|cavalier|fou|tour|dame|roi|échec|mat|position|case|échiquier|ouverture|défense|attaque|centre|aile|colonne|diagonale|roque|développement|sacrifice|tempo|tactique|stratégie|avantage|matériel|promotion|zugzwang|pression|menace|partie|joueur|jouer|jeu|initiative|progress|progrès|bravo|bien joué|belle|bonne|excellent|continue)\b/i

/**
 * Filtre les sorties qui parlent de tout sauf de la partie. Un petit modèle
 * local répond parfois « Oui, il est déjà présenté. » : la mini-IA est alors
 * plus utile qu'une phrase hors sujet.
 */
export function isChessTopicReply(reply: string): boolean {
  return CHESS_TOPIC.test(reply)
}

/**
 * Nettoie la sortie brute du modèle pour l'affichage dans le fil : retire les
 * préfixes « Nom : », les guillemets englobants, les didascalies, compacte les
 * espaces et borne la longueur à `LLM_MAX_REPLY_CHARS` sur une frontière de mot.
 * Renvoie `''` si rien d'exploitable ne reste (l'appelant retombe alors sur le
 * repli statistique).
 */
export function cleanLLMReply(raw: string, personaName?: string, maxChars: number = LLM_MAX_REPLY_CHARS): string {
  let text = raw.replace(/\r/g, '').replace(/\s+/g, ' ').trim()
  // Le modèle imite parfois le format du fil : « Ada : … ».
  if (personaName) {
    const escaped = personaName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    text = text.replace(new RegExp(`^${escaped}\\s*:\\s*`, 'i'), '')
  }
  text = text.replace(/^\*\*([^*]+)\*\*\s*:\s*/, '$1 : ')
  // Conserver le contenu du gras/italique, retirer seulement les marqueurs.
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1')
  text = text.replace(/^\*([^*]+)\*\s*:?\s*/, '')
  text = text.replace(/\*([^*]+)\*/g, '$1')
  text = text.replace(/\*/g, '').replace(/\s+/g, ' ').trim()
  text = text.replace(/^[«"“”']+|[»"”']+$/g, '').trim()
  if (!text) return ''
  const limit = Math.max(20, maxChars)
  if (text.length <= limit) return text
  const cut = text.slice(0, limit - 1)
  const lastSpace = cut.lastIndexOf(' ')
  const head = lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut
  return `${head.replace(/[\s,;:.!?]+$/, '')}…`
}
