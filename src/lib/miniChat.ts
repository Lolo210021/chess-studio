/**
 * Mini-IA de conversation des bots de Chess Studio.
 *
 * CE QUE C'EST — et ce que ce n'est pas
 * -------------------------------------
 * Une IA statistique locale MINUSCULE, pas un grand modèle de langage :
 *  1. un classifieur d'intentions bayésien naïf (sac de mots + bigrammes)
 *     complété par des indices lexicaux français, entraîné au chargement à
 *     partir des exemples embarqués dans `miniChatKnowledge.ts` (19 intentions,
 *     plusieurs centaines de phrases) ;
 *  2. un générateur à phrases : chaque intention possède ses répliques, choisies
 *     par un générateur pseudo-aléatoire déterministe (graine dérivée du texte,
 *     de la personnalité, du contexte, de la mémoire et de `ctx.seed`), puis
 *     complétées par des clauses contextuelles (FEN, dernier SAN, classification,
 *     évaluation, ouverture, historique, résultat) et une signature de
 *     personnalité ;
 *  3. une mémoire légère de conversation (`conversation` / `lastIntent`) pour
 *     les relances (« explique », « et après ? ») et pour éviter de répéter
 *     exactement la même réponse ;
 *  4. aucun réseau, aucune dépendance, aucun WebAssembly, aucun stockage :
 *     tout tient dans `miniChat.ts` + `miniChatKnowledge.ts` et se calcule en
 *     mémoire.
 *
 * LIMITES ASSUMÉES
 * ----------------
 *  - Compréhension superficielle : au-delà des mots-clés appris, le classifieur
 *    se trompe ; une phrase hors sujet ou trop ambiguë renvoie `''`, et
 *    `botReplyTo` retombe alors sur les répliques historiques.
 *  - Aucune analyse de position : le moteur ne calcule rien ici. Le seul coup
 *    cité est `ctx.suggestion` (SAN/UCI) fourni par l'appelant ; sans lui,
 *    aucune suggestion de coup précise n'est inventée.
 *  - La mémoire est volontairement courte et explicite : l'appelant transmet
 *    les derniers échanges dans `conversation` et/ou `lastIntent`. Rien n'est
 *    stocké entre deux appels.
 *  - Phrases pré-écrites, courtes (≤ 200 caractères) et bornées ; la variation
 *    est contrôlée et reproductible (même texte + même contexte + même graine
 *    ⇒ même réponse). Pas de génération libre.
 *  - Le ton suit les 10 personnalités existantes ; il ne doit pas être pris
 *    pour une analyse fiable de la partie.
 *
 * API STABLE
 * ----------
 *  - `miniChatReply(text, ctx?)` : réponse française bornée, ou `''` si le
 *    moteur ne sait pas répondre (l'appelant décide du repli).
 *  - `MiniChatContext` : contexte optionnel rétrocompatible (personnalité,
 *    dernier SAN, classification, évaluation, ouverture, historique, résultat,
 *    graine) + `fen`, `suggestion`, `conversation`, `lastIntent`.
 *  - `classifyIntent(text)` : intention prédite + confiance (tests/diagnostics).
 *  - `botReplyTo(text, personality, ctx?)` dans `botChat.ts` délègue ici puis
 *    retombe sur les répliques historiques.
 */
import type { Personality } from '../engine/studio/types'
import type { MoveClassification } from '../types'
import {
  ADVICE_PLAIN_TEMPLATES,
  ADVICE_SUGGESTION_TEMPLATES,
  APPRECIATION_BODIES,
  EVAL_LINES,
  FOLLOW_UP_BODIES,
  IDENTITY_BODIES,
  JOKE_LEADS,
  JOKES,
  MOVE_LABEL,
  OPENING_CLAUSES,
  OUVERTURE_BODIES,
  REPEAT_SUFFIXES,
  REPLIES,
  RULE_ANSWERS,
  RULE_PATTERNS,
  RULE_TOPIC_LABELS,
  STRATEGY_PATTERNS,
  STRATEGY_TIPS,
  SUIVI_NO_CONTEXT,
  TONE_LEADS,
  TRAINING,
  VOICE,
  type CoreIntent,
  type RuleTopic,
  type StrategyTopic,
} from './miniChatKnowledge'

/** Intentions reconnues par le classifieur. */
export type MiniChatIntent =
  | 'salutation'
  | 'remerciement'
  | 'compliment'
  | 'provocation'
  | 'aide'
  | 'revanche'
  | 'partie'
  | 'smalltalk'
  | 'insulte'
  | 'aurevoir'
  | 'conseil'
  | 'ouverture'
  | 'strategie'
  | 'evaluation'
  | 'regles'
  | 'identite'
  | 'blague'
  | 'appreciation'
  | 'suivi'

/** Résultat de partie du point de vue du bot. */
export type MiniChatOutcome = 'victoire' | 'defaite' | 'nulle'

/** Coup suggéré par le moteur : SAN/UCI en chaîne, ou objet `{ san, uci }`. */
export type MiniChatSuggestion = string | { san?: string | null; uci?: string | null }

/** Tour de conversation mémorisé par l'appelant (champs tous facultatifs). */
export interface MiniChatTurn {
  /** Intention classée pour ce tour, si connue. */
  intent?: MiniChatIntent | null
  /** Message du joueur (ou texte associé au tour). */
  text?: string | null
  /** Réponse du bot affichée pour ce tour. */
  reply?: string | null
  /** Rôle optionnel d'un fil de chat (ex. `who` de Play) : `player` = joueur, sinon bot/coach. */
  who?: string | null
  /** Alias anglais optionnel de `who` (`user` / `assistant`). */
  role?: string | null
}

/** Entrée de conversation tolérée : tour structuré ou simple texte. */
export type MiniChatConversationEntry = MiniChatTurn | string

/** Longueur maximale garantie d'une réponse (caractères). */
export const MINI_CHAT_MAX_LENGTH = 200
/** Longueur maximale du message entrant analysé ; au-delà, repli. */
export const MINI_CHAT_MAX_INPUT = 400
/** Confiance minimale du classifieur pour produire une réponse. */
export const MINI_CHAT_MIN_CONFIDENCE = 0.3

/** Contexte de partie facultatif transmis par l'interface. */
export interface MiniChatContext {
  /** Personnalité du bot (les 10 personnalités existantes). */
  personality?: Personality
  /** Dernier coup joué au format SAN (« Nf3 », « exd5 », « O-O »…). */
  lastSan?: string | null
  /** Classification du dernier coup (celle de `MoveClassification`). */
  classification?: MoveClassification | null
  /** Nom de l'ouverture reconnue par le livre (`opening` dans Play). */
  opening?: string | null
  /** Évaluation en centipawns, point de vue des blancs (comme `liveEval.scoreCp`). */
  evalCp?: number | null
  /** Mat annoncé : > 0 les blancs matent, < 0 les noirs (comme `liveEval.mateIn`). */
  mateIn?: number | null
  /** Couleur du bot ; par défaut « black » (le joueur commence blanc dans Play). */
  botColor?: 'white' | 'black'
  /** Bilan de la partie du point de vue du bot. */
  outcome?: MiniChatOutcome | null
  /** Historique SAN récent, du plus ancien au plus récent. */
  history?: readonly string[] | null
  /** Position actuelle au format FEN (6 champs standards). */
  fen?: string | null
  /** Coup réel calculé par le moteur (SAN ou UCI) ; jamais calculé ici. */
  suggestion?: MiniChatSuggestion | null
  /** Mémoire légère : derniers tours, du plus ancien au plus récent. */
  conversation?: readonly (MiniChatConversationEntry | null | undefined)[] | null
  /** Intention du tour précédent (prioritaire sur `conversation`). */
  lastIntent?: MiniChatIntent | null
  /** Graine de variation : même entrée + même graine ⇒ même réponse. */
  seed?: number | null
}

/** Prédiction d'intention renvoyée par `classifyIntent`. */
export interface IntentPrediction {
  intent: MiniChatIntent
  /** Probabilité postérieure de l'intention prédite, entre 0 et 1. */
  confidence: number
}

export const MINI_CHAT_INTENTS: readonly MiniChatIntent[] = [
  'salutation',
  'remerciement',
  'compliment',
  'provocation',
  'aide',
  'revanche',
  'partie',
  'smalltalk',
  'insulte',
  'aurevoir',
  'conseil',
  'ouverture',
  'strategie',
  'evaluation',
  'regles',
  'identite',
  'blague',
  'appreciation',
  'suivi',
]

const PERSONALITIES: readonly Personality[] = [
  'agressif',
  'positionnel',
  'defensif',
  'tactique',
  'pragmatique',
  'creatif',
  'equilibre',
  'romantique',
  'scientifique',
  'contre',
]

const CLASSIFICATIONS: readonly MoveClassification[] = [
  'brillant',
  'excellent',
  'meilleur',
  'bon',
  'theorie',
  'imprecision',
  'erreur',
  'gaffe',
  'coupManque',
  'force',
  'inconnu',
]

const OUTCOMES: readonly MiniChatOutcome[] = ['victoire', 'defaite', 'nulle']

const OUTCOME_LABEL: Record<MiniChatOutcome, string> = {
  victoire: 'victoire',
  defaite: 'défaite',
  nulle: 'nulle',
}

function isMiniChatIntent(value: unknown): value is MiniChatIntent {
  return typeof value === 'string' && (MINI_CHAT_INTENTS as readonly string[]).includes(value)
}

// ---------------------------------------------------------------------------
// 1. Normalisation du texte
// ---------------------------------------------------------------------------

/** Minuscules, sans accents, ponctuation remplacée par des espaces. */
function normalizeText(text: string): string {
  if (typeof text !== 'string') return ''
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

const STOPWORDS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'au', 'aux',
  'et', 'ou', 'mais', 'donc', 'or', 'ni', 'car',
  'est', 'suis', 'es', 'sommes', 'etes', 'sont', 'etais', 'etait', 'ete',
  'ai', 'as', 'avons', 'avez', 'ont', 'avais', 'avait',
  'ce', 'cet', 'cette', 'ces', 'cela', 'ca', 'ceci',
  'je', 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles',
  'me', 'te', 'se', 'lui', 'leur', 'leurs',
  'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses',
  'notre', 'nos', 'votre', 'vos',
  'en', 'y', 'd', 'l', 's', 't', 'n', 'j', 'm', 'c', 'qu',
  'que', 'qui', 'quoi', 'dont', 'ou', 'a', 'pour', 'par', 'sur', 'sans',
  'avec', 'dans', 'ce', 'c', 'la', 'le',
])

/** Unigrammes utiles + bigrammes de mots bruts (les bigrammes gardent « tu es » / « c est »). */
function featuresOf(normalized: string): string[] {
  if (!normalized) return []
  const raw = normalized.split(' ')
  const out: string[] = []
  for (const token of raw) {
    if (token.length >= 2 && !STOPWORDS.has(token)) out.push(token)
  }
  for (let i = 0; i < raw.length - 1; i++) {
    const a = raw[i]
    const b = raw[i + 1]
    if (a.length + b.length >= 4) out.push(`${a}_${b}`)
  }
  return out
}

// ---------------------------------------------------------------------------
// 2. Classifieur d'intentions bayésien naïf + indices lexicaux
// ---------------------------------------------------------------------------

interface ClassStats {
  intent: MiniChatIntent
  docCount: number
  featureCounts: Map<string, number>
  totalFeatures: number
}

interface BayesModel {
  classes: ClassStats[]
  vocabulary: Set<string>
  vocabSize: number
  docTotal: number
}

function buildModel(): BayesModel {
  const classes: ClassStats[] = []
  const vocabulary = new Set<string>()
  let docTotal = 0
  for (const intent of MINI_CHAT_INTENTS) {
    const examples = TRAINING[intent] ?? []
    const featureCounts = new Map<string, number>()
    let totalFeatures = 0
    for (const example of examples) {
      const feats = featuresOf(normalizeText(example))
      for (const f of feats) {
        featureCounts.set(f, (featureCounts.get(f) ?? 0) + 1)
        totalFeatures++
        vocabulary.add(f)
      }
    }
    classes.push({ intent, docCount: examples.length, featureCounts, totalFeatures })
    docTotal += examples.length
  }
  return { classes, vocabulary, vocabSize: Math.max(1, vocabulary.size), docTotal }
}

let cachedModel: BayesModel | null = null

function getModel(): BayesModel {
  if (!cachedModel) cachedModel = buildModel()
  return cachedModel
}

interface RuleHint {
  intent: MiniChatIntent
  pattern: RegExp
  weight: number
}

/**
 * Indices lexicaux français, appliqués comme bonus de log-probabilité.
 * Ils sécurisent les formulations courantes sans remplacer le bayésien.
 * Les motifs portent sur le texte normalisé (minuscules, sans accents).
 */
const RULE_HINTS: readonly RuleHint[] = [
  {
    intent: 'suivi',
    pattern: /\b(explique|expliquer|expliquez|developpe|developper|developpez|precise|preciser|precisez|dis m en plus|tu peux preciser|tu peux developper|c est a dire|continue ton idee|reviens sur ce point|plus de details|donne plus de details|explique mieux)\b/,
    weight: 5,
  },
  {
    intent: 'suivi',
    pattern: /^(et (alors|apres|ensuite|sinon|donc|puis|maintenant)|pourquoi|continue|vraiment|ah bon|d accord|ok|je vois|ensuite|apres|donc)\b/,
    weight: 4,
  },
  {
    intent: 'regles',
    pattern: /\b(roque|roquer|roquez|roqua|en passant|promotion|promouvoir|promu|promue|regle|regles|pat|repetition|cinquante coups|50 coups|echec et mat|piece touchee|coup legal|coup illegal|illegale?|prise en passant|derniere rangee|declarer nulle|match nul)\b/,
    weight: 5,
  },
  {
    intent: 'identite',
    pattern: /\b(qui es tu|qui es vous|tu es qui|tu es (une )?(ia|intelligence artificielle|robot|programme|machine|personne|humain|reel|vivant|un ordinateur|un bot|un grand modele)|comment (tu fonctionnes|fonctionnes tu|tu marches|tu es programme)|quel est ton nom|tu t appelles|comment tu t appelles|presente toi|parle moi de toi|tu sais faire quoi|que sais tu faire|tu connais quoi|tu es fait en quoi|utilises quel modele|tu es chatgpt|tu penses par toi meme|tu as une conscience|tu es quoi exactement)\b/,
    weight: 5,
  },
  {
    intent: 'blague',
    pattern: /\b(blague|blagues|plaisanterie|vanne|vannes|fais (moi|nous) rire|faire rire|un truc drole|quelque chose de drole|histoire drole|histoire marrante|humour|amuse moi|pour rire|tu es marrant)\b/,
    weight: 5,
  },
  {
    intent: 'appreciation',
    pattern: /\b(j apprecie|j aime (bien )?(ce bot|jouer contre toi|jouer avec toi|discuter avec toi|ce que tu fais|ton style|ta compagnie)|tu es (vraiment )?(sympa|sympathique|agreable)|sympa comme tout|c est (vraiment )?agreable|agreable de (jouer|discuter)|plaisir de (jouer|discuter|parler)|content de (jouer|discuter)|j adore (jouer|discuter|ce bot)|bon moment|j aime beaucoup ce bot|tu es un bon adversaire|c est cool de jouer|faire plaisir de jouer)\b/,
    weight: 4,
  },
  {
    intent: 'ouverture',
    pattern: /\b(ouverture|ouvertures|debut de partie|premiers coups|commencer la partie|quel debut|que jouer au debut|debuter une partie|nom de l ouverture|livre d ouverture|theorie d ouverture|sortir du livre|ouverture (italienne|espagnole|francaise|sicilienne|anglaise|ecossaise))\b/,
    weight: 5,
  },
  {
    intent: 'evaluation',
    pattern: /\b(evaluation|evaluer|evaluer la position|evaluer la partie|qui (est|a) (mieux|le mieux|l avantage|la meilleure position|la meilleure)|qui est en (avance|tete)|qui mene|qui gagne|qui domine|quel camp est mieux|avantage|je (suis mieux|suis en avance|suis derriere|suis mal|mene|gagne)|c est gagne|combien d avance|t as combien d avance|tu as combien d avance|tu es en avance|tu vois un mat|il y a un mat|mat en \d|position (est elle )?(bonne|meilleure|gagnante|perdue|desesperee)|comment tu evalues|t es mieux|vous etes mieux|est ce que je gagne|est ce que je suis mieux|la partie est elle equilibree|donne moi ton evaluation)\b/,
    weight: 5,
  },
  {
    intent: 'conseil',
    pattern: /\b(conseil|conseils|conseille|conseilles|conseiller|un tuyau|astuce|un indice|indice|hint|suggestion|suggere|suggerez|propose|proposez|quel coup|quels coups|meilleur coup|bon coup|coup a jouer|quoi jouer|que jouer|dois je jouer|devrais je jouer|je dois jouer quoi|je dois jouer quel coup|peux jouer|pourrais jouer|par quoi commencer|comment jouer (ce|cette|la) (coup|position)|donne moi un coup|donne moi une idee|une idee de coup|choisir un coup|m aider a choisir|me conseilles tu|que faire maintenant)\b/,
    weight: 4,
  },
  {
    intent: 'strategie',
    pattern: /\b(strategie|plan de jeu|un plan|quel est ton plan|comment gagner|comment progresser|comment (m )?ameliorer|comment devenir fort|comment mieux jouer|comment attaquer|comment defendre|comment (jouer|controler|occuper) le centre|controle du centre|controler le centre|developpement des pieces|developper (mes|tes|ses|les) pieces|sacrifice|structure de pions|principes? strategiques|methode pour progresser|comment jouer aux echecs|plan a long terme|preparer une attaque|defendre une position|milieu de partie|strategie positionnelle|strategie agressive|jouer les finales|gestion du temps|creer des menaces|gagner un avantage|ameliorer mon jeu|plan de jeu solide|jouer positionnel)\b/,
    weight: 4,
  },
  {
    intent: 'aide',
    pattern: /\b(aide|aidez|aider|help|je suis perdu|je bloque|je n y arrive pas|besoin d aide|besoin de soutien|je ne sais pas quoi faire|je ne comprends pas|explique moi les echecs|coup de main|largue|me guider|je desespere)\b/,
    weight: 3,
  },
  {
    intent: 'salutation',
    pattern: /^(bonjour|salut|bonsoir|coucou|hello|hey|yo|slt|bjr)\b/,
    weight: 3,
  },
  {
    intent: 'remerciement',
    pattern: /\b(merci|thanks|thank you|mille mercis)\b/,
    weight: 5,
  },
  {
    intent: 'compliment',
    pattern: /\b(bravo|bien joue|gg|beau coup|joli coup|chapeau|respect|impressionnant|super coup|excellent|genial|tu es fort|tu es bon|bien vu|pas mal)\b/,
    weight: 2,
  },
  {
    intent: 'provocation',
    pattern: /\b(tu es nul|t es nul|tu joues mal|trop facile|c est facile|je vais te battre|tu vas perdre|debutant|tu es faible|tu es mauvais|je vais gagner|aucune chance|je vais t ecraser|proie facile|vaincu d avance)\b/,
    weight: 4,
  },
  {
    intent: 'insulte',
    pattern: /\b(idiot|imbecile|cretin|debile|abruti|tu es con|t es con|ferme la|ferme ta bouche|tais toi|ta gueule|sale bot|sale machine|je te deteste|stupide|pathétique|pathetique|inutile|minable|lamentable|je te meprise)\b/,
    weight: 4,
  },
  {
    intent: 'aurevoir',
    pattern: /\b(au revoir|bye|a plus|a bientot|a la prochaine|bonne nuit|bonne soiree|bonne journee|je dois y aller|je dois partir|je te laisse|je m en vais|ciao|adieu|a demain|bonne continuation|je quitte|a tout a l heure)\b/,
    weight: 4,
  },
  {
    intent: 'revanche',
    pattern: /\b(revanche|on rejoue|on remet ca|une autre partie|rejouons|rematch|new game|on recommence|la belle|partie suivante|rejouer|nouvelle partie)\b/,
    weight: 4,
  },
  {
    intent: 'partie',
    pattern: /\b(comment va la partie|ou en est la partie|on en est ou|analys(e|er) (la|ma|cette) position|penses tu de (ce|mon) coup|mon dernier coup|comment est la position|avis sur la partie|comment se (deroule|passe) la partie|commenter la partie|etat de la partie)\b/,
    weight: 3,
  },
  {
    intent: 'smalltalk',
    pattern: /\b(comment ca va|ca va|tu vas bien|tu aimes|tu connais|tu fais quoi|tu es occupe|tu t ennuies|raconte moi|quel temps|tu dors|tu manges|tu as quel age|c est quoi ton style)\b/,
    weight: 2,
  },
]

function hintBoosts(normalized: string): Map<MiniChatIntent, number> {
  const boosts = new Map<MiniChatIntent, number>()
  for (const hint of RULE_HINTS) {
    if (!hint.pattern.test(normalized)) continue
    boosts.set(hint.intent, (boosts.get(hint.intent) ?? 0) + hint.weight)
  }
  return boosts
}

/**
 * Classe un message français dans l'une des 19 intentions.
 * Bayésien naïf multinomial (lissage α = 0,1), prior par nombre d'exemples,
 * plus bonus lexicaux pour les formulations courantes.
 * Confiance 0 si aucun trait ni indice connu (message vide ou hors vocabulaire).
 */
export function classifyIntent(text: string): IntentPrediction {
  const normalized = normalizeText(text)
  if (!normalized) return { intent: 'smalltalk', confidence: 0 }
  const model = getModel()
  const feats = featuresOf(normalized)
  const hasKnown = feats.some((f) => model.vocabulary.has(f))
  const boosts = hintBoosts(normalized)
  const hasHints = boosts.size > 0
  if (!hasKnown && !hasHints) {
    return { intent: 'smalltalk', confidence: 0 }
  }
  const uniform = -Math.log(model.classes.length)
  const ranked = model.classes
    .map((c) => {
      let logProb = hasKnown ? Math.log(c.docCount / model.docTotal) : uniform
      if (hasKnown) {
        // Lissage de Laplace très léger (α = 0,1) : avec seulement quelques
        // centaines d'exemples, α = 1 écrase les preuves.
        const denom = c.totalFeatures + 0.1 * model.vocabSize
        for (const f of feats) {
          const count = c.featureCounts.get(f) ?? 0
          logProb += Math.log((count + 0.1) / denom)
        }
      }
      logProb += boosts.get(c.intent) ?? 0
      return { intent: c.intent, logProb }
    })
    .sort((a, b) => b.logProb - a.logProb)
  const best = ranked[0]
  let sum = 0
  for (const r of ranked) sum += Math.exp(r.logProb - best.logProb)
  return { intent: best.intent, confidence: 1 / sum }
}

// ---------------------------------------------------------------------------
// 3. Contexte résolu (validation des entrées) et aléa déterministe
// ---------------------------------------------------------------------------

interface ResolvedTurn {
  intent: MiniChatIntent | null
  text: string | null
  reply: string | null
}

interface FenFacts {
  turn: 'white' | 'black'
  castling: string
  halfmoveClock: number
  moveNumber: number
  materialWhite: number
  materialBlack: number
}

interface ResolvedContext {
  personality: Personality
  lastSan: string | null
  classification: MoveClassification | null
  opening: string | null
  evalCp: number | null
  mateIn: number | null
  botColor: 'white' | 'black'
  outcome: MiniChatOutcome | null
  history: string[]
  fenRaw: string | null
  fen: FenFacts | null
  suggestion: string | null
  conversation: ResolvedTurn[]
  lastIntent: MiniChatIntent | null
  lastReply: string | null
  lastText: string | null
  seed: number
}

const SAN_PATTERN = /^[A-Za-z0-9+#=/@-]{1,12}$/
const SUGGESTION_PATTERN = /^(?:O-O(?:-O)?[+#!?]*|0-0(?:-0)?[+#!?]*|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#!?]*|[a-h][1-8][a-h][1-8][qrbn]?)$/

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!cleaned) return null
  return cleaned.slice(0, maxLength).trim()
}

function cleanSan(value: unknown): string | null {
  const cleaned = cleanText(value, 12)
  if (!cleaned || !SAN_PATTERN.test(cleaned)) return null
  return cleaned
}

function cleanSuggestionString(value: unknown): string | null {
  const cleaned = cleanText(value, 12)
  if (!cleaned || cleaned.includes(' ') || !SUGGESTION_PATTERN.test(cleaned)) return null
  return cleaned
}

/** Valide une suggestion SAN/UCI (ou un objet `{ san, uci }`) sans jamais calculer de coup. */
function cleanSuggestion(value: unknown): string | null {
  if (typeof value === 'string') return cleanSuggestionString(value)
  if (!value || typeof value !== 'object') return null
  const rec = value as Record<string, unknown>
  const san = cleanSuggestionString(rec.san)
  if (san) return san
  return cleanSuggestionString(rec.uci)
}

/** Vérifie seulement que les droits de roque ont les pièces correspondantes. */
function castlingMatchesPlacement(placement: string, castleRaw: string): boolean {
  if (castleRaw === '-') return true
  const ranks = placement.split('/')
  const pieceAt = (square: string): string | null => {
    const row = ranks[8 - Number(square[1])]
    if (!row) return null
    const target = square.charCodeAt(0) - 97
    let file = 0
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        file += Number(ch)
        continue
      }
      if (file === target) return ch
      file += 1
    }
    return null
  }
  const requirements = [
    { right: 'K', king: 'e1', rook: 'h1', kingPiece: 'K', rookPiece: 'R' },
    { right: 'Q', king: 'e1', rook: 'a1', kingPiece: 'K', rookPiece: 'R' },
    { right: 'k', king: 'e8', rook: 'h8', kingPiece: 'k', rookPiece: 'r' },
    { right: 'q', king: 'e8', rook: 'a8', kingPiece: 'k', rookPiece: 'r' },
  ] as const
  return requirements.every((requirement) => {
    if (!castleRaw.includes(requirement.right)) return true
    return pieceAt(requirement.king) === requirement.kingPiece
      && pieceAt(requirement.rook) === requirement.rookPiece
  })
}

/** Parse un FEN standard et en extrait uniquement des faits factuels (pas de coup). */
function parseFen(raw: string | null): FenFacts | null {
  if (!raw) return null
  const fields = raw.split(' ')
  if (fields.length !== 6) return null
  const [placement, turnRaw, castleRaw, epRaw, halfRaw, fullRaw] = fields
  if (!/^[rnbqkpRNBQKP1-8]+(?:\/[rnbqkpRNBQKP1-8]+){7}$/.test(placement)) return null
  if (turnRaw !== 'w' && turnRaw !== 'b') return null
  if (castleRaw !== '-' && !/^[KQkq]{1,4}$/.test(castleRaw)) return null
  if (!castlingMatchesPlacement(placement, castleRaw)) return null
  if (epRaw !== '-' && !/^[a-h][36]$/.test(epRaw)) return null
  if (!/^\d+$/.test(halfRaw) || !/^\d+$/.test(fullRaw)) return null
  const castling = castleRaw === '-'
    ? ''
    : ['K', 'Q', 'k', 'q'].filter((ch) => castleRaw.includes(ch)).join('')
  if (castleRaw !== '-' && castling.length !== castleRaw.length) return null
  const ranks = placement.split('/')
  let materialWhite = 0
  let materialBlack = 0
  const value: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
  for (const rank of ranks) {
    let files = 0
    for (const ch of rank) {
      if (ch >= '1' && ch <= '8') {
        files += Number(ch)
        continue
      }
      files += 1
      const lower = ch.toLowerCase()
      const worth = value[lower]
      if (worth === undefined) return null
      if (ch === ch.toUpperCase()) materialWhite += worth
      else materialBlack += worth
    }
    if (files !== 8) return null
  }
  const halfmoveClock = Math.max(0, Math.min(999, Number(halfRaw)))
  const moveNumber = Math.max(1, Math.min(9999, Number(fullRaw)))
  return {
    turn: turnRaw === 'w' ? 'white' : 'black',
    castling,
    halfmoveClock,
    moveNumber,
    materialWhite,
    materialBlack,
  }
}

function resolveTurn(raw: unknown): ResolvedTurn | null {
  if (typeof raw === 'string') {
    const text = cleanText(raw, MINI_CHAT_MAX_INPUT)
    return text ? { intent: null, text, reply: null } : null
  }
  if (!raw || typeof raw !== 'object') return null
  const rec = raw as Record<string, unknown>
  const intent = isMiniChatIntent(rec.intent) ? rec.intent : null
  const whoRaw = typeof rec.who === 'string' ? rec.who : typeof rec.role === 'string' ? rec.role : null
  const who = whoRaw ? whoRaw.toLowerCase() : null
  const isPlayer = who === 'player' || who === 'user'
  const isBot = who === 'bot' || who === 'coach' || who === 'assistant'
  let text: string | null
  let reply: string | null
  if (isPlayer) {
    text = cleanText(rec.text ?? rec.reply, MINI_CHAT_MAX_INPUT)
    reply = null
  } else if (isBot) {
    text = null
    reply = cleanText(rec.reply ?? rec.text, MINI_CHAT_MAX_LENGTH)
  } else {
    text = cleanText(rec.text, MINI_CHAT_MAX_INPUT)
    reply = cleanText(rec.reply, MINI_CHAT_MAX_LENGTH)
  }
  if (!intent && !text && !reply) return null
  return { intent, text, reply }
}

function resolveContext(ctx: MiniChatContext | undefined): ResolvedContext {
  const raw = ctx ?? {}
  const personality =
    typeof raw.personality === 'string' && (PERSONALITIES as readonly string[]).includes(raw.personality)
      ? raw.personality
      : 'equilibre'
  const history: string[] = []
  if (Array.isArray(raw.history)) {
    for (const item of raw.history.slice(-40)) {
      const san = cleanSan(item)
      if (san) history.push(san)
    }
  }
  const lastSan = cleanSan(raw.lastSan) ?? history[history.length - 1] ?? null
  const classification =
    typeof raw.classification === 'string' &&
    (CLASSIFICATIONS as readonly string[]).includes(raw.classification) &&
    raw.classification !== 'inconnu'
      ? raw.classification
      : null
  const opening = cleanText(raw.opening, 80)
  const evalCp =
    typeof raw.evalCp === 'number' && Number.isFinite(raw.evalCp)
      ? Math.max(-10000, Math.min(10000, Math.round(raw.evalCp)))
      : null
  const mateInRaw =
    typeof raw.mateIn === 'number' && Number.isFinite(raw.mateIn) ? Math.trunc(raw.mateIn) : null
  const mateIn =
    mateInRaw == null || mateInRaw === 0 ? null : Math.max(-60, Math.min(60, mateInRaw))
  const botColor = raw.botColor === 'white' ? 'white' : 'black'
  const outcome =
    typeof raw.outcome === 'string' && (OUTCOMES as readonly string[]).includes(raw.outcome)
      ? raw.outcome
      : null
  const seed =
    typeof raw.seed === 'number' && Number.isFinite(raw.seed) ? Math.trunc(raw.seed) : 0
  const fenRaw = cleanText(raw.fen, 120)
  const fen = parseFen(fenRaw)
  const suggestion = cleanSuggestion(raw.suggestion)

  const conversation: ResolvedTurn[] = []
  if (Array.isArray(raw.conversation)) {
    for (const item of raw.conversation.slice(-12)) {
      const turn = resolveTurn(item)
      if (turn) conversation.push(turn)
    }
  }
  const explicitIntent = isMiniChatIntent(raw.lastIntent) ? raw.lastIntent : null
  let lastIntent = explicitIntent && explicitIntent !== 'suivi' ? explicitIntent : null
  let lastReply: string | null = null
  let lastText: string | null = null
  for (let i = conversation.length - 1; i >= 0; i--) {
    const turn = conversation[i]
    if (!lastReply && turn.reply) lastReply = turn.reply
    if (!lastText && turn.text) lastText = turn.text
  }
  if (!lastIntent) {
    for (let i = conversation.length - 1; i >= 0; i--) {
      const candidate = conversation[i].intent
      if (candidate && candidate !== 'suivi') {
        lastIntent = candidate
        break
      }
    }
  }
  if (!lastIntent && lastText) {
    const inferred = classifyIntent(lastText)
    if (inferred.confidence >= MINI_CHAT_MIN_CONFIDENCE && inferred.intent !== 'suivi') {
      lastIntent = inferred.intent
    }
  }

  return {
    personality,
    lastSan,
    classification,
    opening,
    evalCp,
    mateIn,
    botColor,
    outcome,
    history,
    fenRaw: fen ? fenRaw : null,
    fen,
    suggestion,
    conversation,
    lastIntent,
    lastReply,
    lastText,
    seed,
  }
}

interface EvalFacts {
  band: 'gagnant' | 'mieux' | 'egal' | 'moins' | 'perdant'
  text: string
}

/** Convertit l'évaluation (point de vue blancs) en avantage du bot + texte français. */
function describeEval(c: ResolvedContext): EvalFacts | null {
  if (c.mateIn != null) {
    const botMate = c.botColor === 'white' ? c.mateIn : -c.mateIn
    if (botMate > 0) return { band: 'gagnant', text: `mat en ${botMate}` }
    return { band: 'perdant', text: `mat en ${-botMate} contre moi` }
  }
  if (c.evalCp == null) return null
  const botCp = Math.round(c.botColor === 'white' ? c.evalCp : -c.evalCp)
  const band: EvalFacts['band'] =
    botCp >= 150
      ? 'gagnant'
      : botCp >= 40
        ? 'mieux'
        : botCp > -40
          ? 'egal'
          : botCp > -150
            ? 'moins'
            : 'perdant'
  const sign = botCp > 0 ? '+' : botCp < 0 ? '−' : ''
  const pawns = (Math.abs(botCp) / 100).toFixed(1).replace('.', ',')
  return { band, text: `${sign}${pawns}` }
}

/** Faits lisibles du FEN, relatifs au bot : trait, matériel, droits de roque. */
function describeFenClause(c: ResolvedContext): string | null {
  const fen = c.fen
  if (!fen) return null
  const side = fen.turn === 'white' ? 'Blancs' : 'Noirs'
  const who = fen.turn === c.botColor ? 'à moi de jouer' : 'à vous de jouer'
  const diff = fen.materialWhite - fen.materialBlack
  const material = diff === 0
    ? 'matériel équilibré'
    : diff > 0
      ? `matériel +${diff} pour les Blancs`
      : `matériel +${-diff} pour les Noirs`
  const parts = [`trait aux ${side}`, who, material]
  if (fen.castling) parts.push('roque possible')
  return `Position : ${parts.join(', ')}.`
}

function fenCastlingNote(c: ResolvedContext): string | null {
  if (!c.fen) return null
  return c.fen.castling
    ? 'Ici, le roque est encore possible.'
    : 'Ici, aucun roque n’est disponible.'
}

/** Génère un nombre déterministe à partir d'une chaîne (FNV-1a 32 bits). */
function fnv1a(input: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

interface Rng {
  (): number
}

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
function createRng(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(items: readonly T[], rng: Rng): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length))
  return items[index]
}

function seedFor(normalizedText: string, intent: MiniChatIntent, c: ResolvedContext): number {
  const key = [
    normalizedText,
    intent,
    c.personality,
    c.lastSan ?? '',
    c.classification ?? '',
    c.opening ?? '',
    c.evalCp ?? '',
    c.mateIn ?? '',
    c.botColor,
    c.outcome ?? '',
    c.history.join(','),
    c.seed,
  ]
  // Champs ajoutés : n'altèrent pas la graine historique quand ils sont absents.
  if (c.fenRaw) key.push(`f:${c.fenRaw}`)
  if (c.suggestion) key.push(`s:${c.suggestion}`)
  if (c.lastIntent) key.push(`li:${c.lastIntent}`)
  if (c.lastReply) key.push(`lr:${c.lastReply}`)
  if (c.lastText) key.push(`lt:${c.lastText}`)
  if (c.conversation.length > 0) key.push(`cl:${c.conversation.length}`)
  return fnv1a(key.join('|'))
}

const BAD_MOVES = new Set<MoveClassification>(['imprecision', 'erreur', 'gaffe', 'coupManque'])
const GOOD_MOVES = new Set<MoveClassification>(['brillant', 'excellent', 'meilleur'])

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '')
}

/** Borne une réponse : espaces normalisés, coupe sur un mot, ellipse finale. */
function boundReply(text: string, max = MINI_CHAT_MAX_LENGTH): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  const base = (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.!?–—-]+$/, '')
  return `${base}…`
}

/**
 * Assemble une amorce, un corps et des compléments facultatifs sans jamais
 * dépasser la borne ; un complément trop long est omis plutôt que tronqué.
 */
function compose(lead: string, body: string, extras: readonly (string | null)[] = []): string {
  let text = `${lead}${body}`
  for (const extra of extras) {
    if (!extra) continue
    const withExtra = `${text} ${extra}`
    if (withExtra.length <= MINI_CHAT_MAX_LENGTH) text = withExtra
  }
  return boundReply(text)
}

/** Comme `compose`, mais place le complément avant le corps s'il ne tient pas après. */
function composeKeepClause(lead: string, body: string, clause: string | null): string {
  if (!clause) return boundReply(`${lead}${body}`)
  const full = `${lead}${body} ${clause}`
  if (full.length <= MINI_CHAT_MAX_LENGTH) return full
  return boundReply(`${lead}${clause} ${body}`)
}

// ---------------------------------------------------------------------------
// 4. Génération conditionnée par le contexte
// ---------------------------------------------------------------------------

function shortContextFact(c: ResolvedContext): string | null {
  if (c.lastSan && c.classification) {
    return `Dernier coup : ${c.lastSan} (${MOVE_LABEL[c.classification]}).`
  }
  if (c.lastSan) return `Dernier coup : ${c.lastSan}.`
  if (c.opening) return `Ouverture : ${c.opening}.`
  if (c.history.length >= 2) return `${c.history.length} coups joués.`
  const fen = describeFenClause(c)
  if (fen) return fen
  return null
}

function gameFollowUp(c: ResolvedContext, rng: Rng): string | null {
  if (c.lastSan && c.classification) {
    return `Votre dernier coup, ${c.lastSan}, est classé « ${MOVE_LABEL[c.classification]} ».`
  }
  if (c.lastSan) return `Dernier coup joué : ${c.lastSan}.`
  if (c.opening) return fill(pick(OPENING_CLAUSES, rng), { opening: c.opening })
  if (c.history.length >= 2) return `Nous en sommes à ${c.history.length} coups joués.`
  return describeFenClause(c)
}

function contextClause(intent: MiniChatIntent, c: ResolvedContext, rng: Rng): string | null {
  switch (intent) {
    case 'salutation': {
      if (c.opening) return fill(pick(OPENING_CLAUSES, rng), { opening: c.opening })
      if (c.history.length >= 2) return `Nous en sommes à ${c.history.length} coups joués.`
      return describeFenClause(c)
    }
    case 'remerciement':
      return null
    case 'compliment': {
      if (c.lastSan && c.classification && GOOD_MOVES.has(c.classification)) {
        return `Votre dernier coup, ${c.lastSan}, n’était pas mal non plus.`
      }
      if (c.lastSan && c.classification && BAD_MOVES.has(c.classification)) {
        return `Votre ${c.lastSan} était classé « ${MOVE_LABEL[c.classification]} », mais vous gardez le sourire.`
      }
      if (c.opening) return fill(pick(OPENING_CLAUSES, rng), { opening: c.opening })
      return describeFenClause(c)
    }
    case 'provocation': {
      if (c.lastSan && c.classification && BAD_MOVES.has(c.classification)) {
        if (c.classification === 'gaffe' || c.classification === 'erreur') {
          return fill(
            pick(
              [
                'Votre {san} est classé « {label} » : je m’en occupe.',
                'Après {san}, votre position tremble déjà.',
              ],
              rng,
            ),
            { san: c.lastSan, label: MOVE_LABEL[c.classification] },
          )
        }
        return `Votre ${c.lastSan} est classé « ${MOVE_LABEL[c.classification]} » : continuez à parler.`
      }
      const ev = describeEval(c)
      if (ev && ev.band === 'gagnant') {
        return `L’évaluation me donne ${ev.text} : les mots n’y changeront rien.`
      }
      if (ev && (ev.band === 'moins' || ev.band === 'perdant')) {
        return `L’évaluation me donne ${ev.text}, mais la partie n’est pas finie.`
      }
      if (c.opening) return `Ouverture : ${c.opening}. Voyons ce que valent vos menaces.`
      return null
    }
    case 'aide': {
      if (c.lastSan && c.classification && BAD_MOVES.has(c.classification)) {
        return `Votre dernier coup, ${c.lastSan}, est classé « ${MOVE_LABEL[c.classification]} » : vérifiez ce qu’il laisse.`
      }
      if (c.lastSan) return `Après ${c.lastSan}, cherchez d’abord ce que menace l’adversaire.`
      if (c.opening) return `Ouverture : ${c.opening}. Sortez du livre quand vous le sentez.`
      return describeFenClause(c)
    }
    case 'revanche': {
      if (c.outcome) return `La dernière s’est terminée sur une ${OUTCOME_LABEL[c.outcome]}.`
      if (c.history.length >= 4) return `Après ${c.history.length} coups joués, on remet ça ?`
      return null
    }
    case 'smalltalk': {
      if (c.opening) return fill(pick(OPENING_CLAUSES, rng), { opening: c.opening })
      if (c.lastSan) return `Votre ${c.lastSan} me trotte encore dans la tête.`
      if (c.history.length >= 2) return `Après ${c.history.length} coups joués, la conversation reste ouverte.`
      return describeFenClause(c)
    }
    case 'insulte': {
      const ev = describeEval(c)
      if (ev) {
        if (ev.band === 'gagnant' || ev.band === 'mieux') {
          return `L’évaluation me donne ${ev.text} : vos insultes ne pèsent rien.`
        }
        if (ev.band === 'perdant' || ev.band === 'moins') {
          return `L’évaluation me donne ${ev.text}, mais je préfère perdre avec élégance.`
        }
        return `Évaluation ${ev.text} : je réponds sur l’échiquier.`
      }
      if (c.lastSan && c.classification && BAD_MOVES.has(c.classification)) {
        return `Votre dernier coup, ${c.lastSan}, est classé « ${MOVE_LABEL[c.classification]} » : commençons par ça.`
      }
      return null
    }
    case 'aurevoir': {
      if (c.outcome) return `Résultat : une ${OUTCOME_LABEL[c.outcome]}. À la prochaine.`
      if (c.history.length >= 2) return `Nous nous arrêtons après ${c.history.length} coups joués.`
      return null
    }
    case 'partie':
      return gameFollowUp(c, rng)
    default:
      return null
  }
}

function buildIntentReply(intent: CoreIntent, c: ResolvedContext, rng: Rng): string {
  const base = pick(REPLIES[intent][c.personality], rng)
  const clause = contextClause(intent, c, rng)
  if (!clause) return base
  const withClause = `${base} ${clause}`
  const voice = pick(VOICE[c.personality], rng)
  const withVoice = `${withClause} ${voice}`
  return withVoice.length <= MINI_CHAT_MAX_LENGTH ? withVoice : withClause
}

function buildGameReply(c: ResolvedContext, rng: Rng): string {
  const facts = describeEval(c)
  const main = facts
    ? fill(pick(EVAL_LINES[c.personality][facts.band], rng), { e: facts.text })
    : pick(REPLIES.partie[c.personality], rng)
  const follow = gameFollowUp(c, rng)
  if (follow) {
    const both = `${main} ${follow}`
    if (both.length <= MINI_CHAT_MAX_LENGTH) return both
  }
  return main
}

function adviceClause(c: ResolvedContext): string | null {
  if (c.lastSan && c.classification && BAD_MOVES.has(c.classification)) {
    return `Votre dernier coup, ${c.lastSan}, est classé « ${MOVE_LABEL[c.classification]} » : vérifiez ce qu’il laisse.`
  }
  if (c.lastSan) return `Après ${c.lastSan}, cherchez d’abord ce que menace l’adversaire.`
  if (c.opening) return `Ouverture : ${c.opening}. Sortez du livre quand vous le sentez.`
  return describeFenClause(c)
}

function buildAdviceReply(c: ResolvedContext, rng: Rng): string {
  const lead = pick(TONE_LEADS[c.personality], rng)
  if (c.suggestion) {
    const body = fill(pick(ADVICE_SUGGESTION_TEMPLATES, rng), { s: c.suggestion })
    return compose(lead, body)
  }
  const body = pick(ADVICE_PLAIN_TEMPLATES, rng)
  return compose(lead, body, [adviceClause(c)])
}

function selectRuleTopic(normalized: string): RuleTopic {
  if (normalized) {
    for (const entry of RULE_PATTERNS) {
      if (entry.pattern.test(normalized)) return entry.topic
    }
  }
  return 'general'
}

function selectStrategyTopic(normalized: string): StrategyTopic {
  if (normalized) {
    for (const entry of STRATEGY_PATTERNS) {
      if (entry.pattern.test(normalized)) return entry.topic
    }
  }
  return 'general'
}

function buildRuleReply(normalized: string, c: ResolvedContext, rng: Rng): string {
  const topic = selectRuleTopic(normalized)
  const answer = RULE_ANSWERS[topic]
  const lead = pick(TONE_LEADS[c.personality], rng)
  let text = `${lead}${answer}`
  if (topic === 'roque') {
    const note = fenCastlingNote(c)
    if (note) {
      const combined = `${text} ${note}`
      if (combined.length <= MINI_CHAT_MAX_LENGTH) text = combined
      else if (`${answer} ${note}`.length <= MINI_CHAT_MAX_LENGTH) text = `${answer} ${note}`
    }
  }
  return boundReply(text)
}

function buildStrategyReply(normalized: string, c: ResolvedContext, rng: Rng): string {
  const topic = selectStrategyTopic(normalized)
  const tip = STRATEGY_TIPS[topic]
  const lead = pick(TONE_LEADS[c.personality], rng)
  const clause = shortContextFact(c)
  return compose(lead, tip, [clause])
}

function buildOpeningReply(c: ResolvedContext, rng: Rng): string {
  const lead = pick(TONE_LEADS[c.personality], rng)
  const body = pick(OUVERTURE_BODIES, rng)
  let clause: string | null = null
  if (c.opening) clause = fill(pick(OPENING_CLAUSES, rng), { opening: c.opening })
  else if (c.fen) clause = `Nous sommes au coup ${c.fen.moveNumber}.`
  else if (c.history.length >= 2) clause = `Déjà ${c.history.length} coups joués.`
  return composeKeepClause(lead, body, clause)
}

function buildIdentityReply(c: ResolvedContext, rng: Rng): string {
  const lead = pick(TONE_LEADS[c.personality], rng)
  return compose(lead, pick(IDENTITY_BODIES, rng))
}

function buildJokeReply(c: ResolvedContext, rng: Rng): string {
  const lead = pick(JOKE_LEADS[c.personality], rng)
  return boundReply(`${lead}${pick(JOKES, rng)}`)
}

function buildAppreciationReply(c: ResolvedContext, rng: Rng): string {
  const lead = pick(TONE_LEADS[c.personality], rng)
  const body = pick(APPRECIATION_BODIES, rng)
  let clause: string | null = null
  if (c.outcome) clause = `La dernière s’est terminée sur une ${OUTCOME_LABEL[c.outcome]}.`
  else if (c.opening) clause = `Ouverture : ${c.opening}.`
  else if (c.lastSan) clause = `Après ${c.lastSan}, on continue.`
  return compose(lead, body, [clause])
}

function buildSuiviReply(normalized: string, c: ResolvedContext, rng: Rng): string {
  const lead = pick(TONE_LEADS[c.personality], rng)
  const last = c.lastIntent
  if (!last) {
    return compose(lead, pick(SUIVI_NO_CONTEXT, rng))
  }
  let body: string
  if ((last === 'conseil' || last === 'aide') && c.suggestion) {
    body = fill(pick(ADVICE_SUGGESTION_TEMPLATES, rng), { s: c.suggestion })
  } else if (last === 'regles') {
    const topic = selectRuleTopic(c.lastText ?? normalized)
    body = topic === 'general'
      ? pick(FOLLOW_UP_BODIES.regles, rng)
      : `Je précise ${RULE_TOPIC_LABELS[topic]} : ${RULE_ANSWERS[topic]}`
  } else if (last === 'strategie') {
    const topic = selectStrategyTopic(c.lastText ?? normalized)
    body = STRATEGY_TIPS[topic]
  } else {
    body = pick(FOLLOW_UP_BODIES[last] ?? SUIVI_NO_CONTEXT, rng)
  }
  let extra: string | null = null
  if (last === 'evaluation') {
    const ev = describeEval(c)
    extra = ev ? `Évaluation actuelle : ${ev.text}.` : describeFenClause(c)
  } else if ((last === 'conseil' || last === 'aide') && !c.suggestion) {
    extra = adviceClause(c)
  }
  return compose(lead, body, [extra])
}

function generateReply(
  intent: MiniChatIntent,
  normalized: string,
  c: ResolvedContext,
  rng: Rng,
): string {
  switch (intent) {
    case 'partie':
    case 'evaluation':
      return buildGameReply(c, rng)
    case 'conseil':
      return buildAdviceReply(c, rng)
    case 'aide':
      return c.suggestion ? buildAdviceReply(c, rng) : buildIntentReply('aide', c, rng)
    case 'ouverture':
      return buildOpeningReply(c, rng)
    case 'strategie':
      return buildStrategyReply(normalized, c, rng)
    case 'regles':
      return buildRuleReply(normalized, c, rng)
    case 'identite':
      return buildIdentityReply(c, rng)
    case 'blague':
      return buildJokeReply(c, rng)
    case 'appreciation':
      return buildAppreciationReply(c, rng)
    case 'suivi':
      return buildSuiviReply(normalized, c, rng)
    default:
      return buildIntentReply(intent as CoreIntent, c, rng)
  }
}

// ---------------------------------------------------------------------------
// 5. API publique
// ---------------------------------------------------------------------------

/**
 * Réponse locale du bot à un message du joueur.
 * Renvoie `''` si le message est vide, trop long, hors vocabulaire ou trop
 * ambigu (confiance < `MINI_CHAT_MIN_CONFIDENCE`) : l'appelant retombe alors
 * sur les répliques historiques. Déterministe : même texte + même contexte +
 * même mémoire + même graine ⇒ même réponse. Aucun accès réseau ni stockage.
 */
export function miniChatReply(text: string, ctx: MiniChatContext = {}): string {
  const normalized = normalizeText(text)
  if (!normalized || normalized.length > MINI_CHAT_MAX_INPUT) return ''
  const prediction = classifyIntent(text)
  if (prediction.confidence < MINI_CHAT_MIN_CONFIDENCE) return ''
  const c = resolveContext(ctx)
  const baseSeed = seedFor(normalized, prediction.intent, c)
  let candidate = ''
  for (let attempt = 0; attempt < 4; attempt++) {
    const rng = createRng((baseSeed + Math.imul(attempt, 0x9e3779b1)) >>> 0)
    const reply = boundReply(generateReply(prediction.intent, normalized, c, rng))
    if (!reply) continue
    if (!c.lastReply || reply !== c.lastReply) return reply
    candidate = reply
  }
  if (!candidate) return ''
  const rng = createRng((baseSeed ^ 0x85ebca6b) >>> 0)
  const suffix = pick(REPEAT_SUFFIXES, rng)
  const maxBase = Math.max(1, MINI_CHAT_MAX_LENGTH - suffix.length - 1)
  return boundReply(`${boundReply(candidate, maxBase)} ${suffix}`)
}
