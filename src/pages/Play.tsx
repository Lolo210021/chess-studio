import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Board, type BoardArrow, type BoardMark } from '../components/board/Board'
import { MoveHistory } from '../components/game/MoveHistory'
import { Clock } from '../components/game/Clock'
import { GameEndModal } from '../components/game/GameEndModal'
import { GameReviewModal } from '../components/game/GameReviewModal'
import { useI18n } from '../lib/i18n'
import { PremoveQueue, parsePremoveParam } from '../lib/premoves'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/Toast'
import { useStore } from '../store/useStore'
import { BOTS, BOTS_BY_DIFFICULTY, DIFFICULTY_ORDER, DIFFICULTY_LABELS, DIFFICULTY_DESCRIPTIONS, DIFFICULTY_ICONS, difficultyForLevel, difficultyOfBot, chooseBotMove, type BotDifficulty } from '../engine'
import { PERSONALITY_LABELS } from '../engine/studio/types'
import { Icon, PERSONALITY_ICONS, type IconName } from '../components/ui/Icon'
import { evaluate } from '../engine/simpleEngine'
import { analyzeFast } from '../engine'
import { playSound } from '../lib/sounds'
import { EvalBar } from '../components/analysis/EvalBar'
import { gameStatus, newId, uciToMove, replaySan, materialBalance, materialScore } from '../lib/chessUtils'
import { parseSharedFen, shareUrlForFen } from '../lib/sharing'
import { formatMoveSeconds } from '../lib/moveTiming'
import { PIECE_VALUES } from '../engine/simpleEngineAnalysis'
import { isBookMove, openingName, bookAt } from '../lib/openings'
import { evalToWhiteCp, classifyMove as classifyMoveDecision, isSacrifice, winPercentFromCp } from '../lib/gameReview'
import { isKeyMoment } from '../lib/keyMoments'
import { Fulgurance, type FulguranceStats } from '../lib/fulgurance'
import { requiresBotSelection, gameModeOf, gameOpponentShort } from '../lib/gameSetup'
import { botLine, botReplyTo, botReact } from '../lib/botChat'
import type { MiniChatContext } from '../lib/miniChat'
import { MoveBadge } from '../components/analysis/MoveBadge'
import { MaterialDiff } from '../components/game/MaterialDiff'
import type { BotProfile, Color, GameRecord, MoveClassification, TimeControl } from '../types'
import { useEngineStatus } from '../hooks/useEngineStatus'
import { PageHeader } from '../components/ui/PageHeader'
import { useLocalLLM } from '../components/chat/useLocalLLM'
import {
  ensureSuggestionInReply,
  isMoveSuggestionRequest,
  resolveMoveSuggestion,
  type MoveSuggestion,
} from '../components/chat/moveSuggestion'
import type { LLMMessage } from '../components/chat/llmPersona'
import {
  buildGameSummaryMessages,
  buildMiniGameSummary,
  cleanGameSummary,
  isUsableGameSummary,
  type GameSummaryFacts,
} from '../components/chat/gameSummary'
import {
  buildMiniMoveExplanation,
  buildMoveExplanationMessages,
  cleanMoveExplanation,
  isUsableMoveExplanation,
  type MoveExplanationFacts,
} from '../components/chat/moveExplanation'

/** Au-delà de ce délai, la génération LLM est abandonnée au profit du repli. */
const LLM_REPLY_TIMEOUT_MS = 25_000

function withReplyTimeout<T>(promise: Promise<T>, ms: number, onTimeout?: () => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      onTimeout?.()
      reject(new Error('délai de génération dépassé'))
    }, ms)
    promise.then(
      (value) => { window.clearTimeout(timer); resolve(value) },
      (err) => { window.clearTimeout(timer); reject(err) },
    )
  })
}

/** Contexte étendu : la mini-IA accepte aussi suggestion et conversation (optionnels). */
type MiniChatContextWithExtras = MiniChatContext & {
  suggestion?: MoveSuggestion | null
  conversation?: ReadonlyArray<{ who: 'bot' | 'player'; text: string }>
}

/** Ajoute les consignes personnelles au message système du modèle de synthèse. */
function withCustomInstructions(messages: LLMMessage[], raw: string): LLMMessage[] {
  const instructions = raw.trim()
  if (!instructions) return messages
  return messages.map((message, index) => (
    index === 0 && message.role === 'system'
      ? { ...message, content: `${message.content}\nConsignes de l’utilisateur : ${instructions}` }
      : message
  ))
}

const TIME_CONTROLS: (TimeControl & { labelKey: string })[] = [
  { id: 'none', label: 'Sans horloge', labelKey: 'play.tc.none', baseSeconds: null, incrementSeconds: 0 },
  { id: 'blitz5', label: 'Blitz 5+0', labelKey: 'play.tc.blitz5', baseSeconds: 300, incrementSeconds: 0 },
  { id: 'rapid10', label: 'Rapide 10+0', labelKey: 'play.tc.rapid10', baseSeconds: 600, incrementSeconds: 0 },
  { id: 'custom', label: 'Personnalisée', labelKey: 'play.tc.custom', baseSeconds: 180, incrementSeconds: 2 },
]

type Mode = 'bot' | 'duo'

/** Codes de raison de fin de partie → clés de traduction (repli : texte brut). */
const REASON_KEYS: Record<string, string> = {
  mat: 'play.reason.mat',
  nulle: 'play.reason.nulle',
  pat: 'play.reason.pat',
  répétition: 'play.reason.repetition',
  'matériel insuffisant': 'play.reason.materiel',
  'règle des 50 coups': 'play.reason.cinquantieme',
  'temps écoulé (blancs)': 'play.reason.timeWhite',
  'temps écoulé (noirs)': 'play.reason.timeBlack',
  abandon: 'play.reason.abandon',
  'nulle acceptée par le bot': 'play.reason.drawBot',
}

/** Couleurs proposées pour les flèches et cercles d'annotation. */
const ANNOTATE_COLORS = ['#e05252', '#e6bd3c', '#6f9fd8', '#8fbf5a']

/** Clés de libellé des types de moments clés pour les alertes en direct. */
const KEY_MOMENT_LABELS: Partial<Record<MoveClassification, string>> = {
  brillant: 'play.keyMoment.brillant',
  excellent: 'play.keyMoment.excellent',
  meilleur: 'play.keyMoment.meilleur',
  erreur: 'play.keyMoment.erreur',
  gaffe: 'play.keyMoment.gaffe',
  imprecision: 'play.keyMoment.imprecision',
  coupManque: 'play.keyMoment.coupManque',
}

/** Lit `?mode=bot|duo` ; toute autre valeur est ignorée. */
function parseModeQuery(value: string | null): Mode | null {
  const raw = value?.trim().toLowerCase()
  return raw === 'bot' || raw === 'duo' ? raw : null
}

/** Fins de partie proposées à l'entraînement. */
const STARTS: { id: string; label: string; labelKey: string; fen: string }[] = [
  { id: 'start', label: 'Position initiale', labelKey: 'play.start.start', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
  { id: 'kqk', label: 'Finale : dame contre roi', labelKey: 'play.start.kqk', fen: '4k3/8/8/8/8/8/8/Q3K3 w - - 0 1' },
  { id: 'krk', label: 'Finale : tour contre roi', labelKey: 'play.start.krk', fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1' },
  { id: 'kpk', label: 'Finale : pion contre roi', labelKey: 'play.start.kpk', fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1' },
  { id: 'rrk', label: 'Finale : deux tours', labelKey: 'play.start.rrk', fen: '4k3/8/8/8/8/8/8/R3K2R w K - 0 1' },
  { id: 'italienne', label: 'Ouverture : partie italienne', labelKey: 'play.start.italienne', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 1' },
]

type Phase = 'setup' | 'playing' | 'over'

interface ClockState { whiteMs: number | null; blackMs: number | null }

/** Choisit un bot correspondant au niveau par défaut des paramètres. */
function botForDefaultLevel(level: number): BotProfile {
  const clamped = Math.max(1, Math.min(9, Math.round(level) || 2))
  const exact = BOTS.find((b) => b.level === clamped)
  if (exact) return exact
  return BOTS.reduce((best, b) => (
    Math.abs(b.level - clamped) < Math.abs(best.level - clamped) ? b : best
  ), BOTS[0])
}

export default function PlayPage() {
  // `translate` (et non `t`) pour éviter toute ombre avec les variables `t` des map.
  const { t: translate } = useI18n()
  const navigate = useNavigate()
  const { notify } = useToast()
  const settings = useStore((s) => s.settings)
  const games = useStore((s) => s.games)
  const addGame = useStore((s) => s.addGame)
  const recordGameResult = useStore((s) => s.recordGameResult)
  const setCurrentGame = useStore((s) => s.setCurrentGame)
  const setSetting = useStore((s) => s.setSetting)
  const savedCurrent = useStore((s) => s.currentGame)
  const engineStatus = useEngineStatus()
  const [zen, setZen] = useState(false)
  const [blindfold, setBlindfold] = useState(false)

  const [phase, setPhase] = useState<Phase>('setup')
  const [searchParams] = useSearchParams()
  const [mode, setMode] = useState<Mode>(() => parseModeQuery(searchParams.get('mode')) ?? 'bot')
  // Correspondance par échange de PGN (mode duo) : l'adversaire est distant,
  // on exporte le PGN après son coup et il l'importe de son côté.
  const [correspondence, setCorrespondence] = useState(false)
  useEffect(() => {
    if (phase !== 'setup') return
    const requested = parseModeQuery(searchParams.get('mode'))
    if (requested) setMode(requested)
  }, [searchParams, phase])
  // Position partagée : `#/jouer?fen=<FEN>` préremplit « Position de départ ».
  useEffect(() => {
    if (phase !== 'setup') return
    const res = parseSharedFen(searchParams.get('fen'))
    if (!res) return
    if (!res.ok) {
      notify(translate('play.toast.sharedInvalid', { error: res.error }), 'error')
      return
    }
    const entry = { id: 'partage', label: 'Position partagée', fen: res.fen }
    setSharedStart(entry)
    setStartId('partage')
    notify(translate('play.toast.sharedLoaded'), 'success')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])
  const initialBot = botForDefaultLevel(settings.defaultBotLevel)
  const [botId, setBotId] = useState(initialBot.id)
  const [difficulty, setDifficulty] = useState<BotDifficulty>(() => difficultyForLevel(initialBot.level))
  // La difficulté affichée suit le bot sélectionné (restauration de partie
  // incluse) — via sa catégorie explicite s'il en a une (CX → « humain »),
  // sinon via son niveau. Sans la catégorie, cliquer l'onglet « Humain »
  // rebondait immédiatement vers la difficulté du niveau du bot CX.
  useEffect(() => {
    const b = BOTS.find((x) => x.id === botId)
    if (b) setDifficulty(difficultyOfBot(b))
  }, [botId])
  const [colorChoice, setColorChoice] = useState<'white' | 'black' | 'random'>('white')
  const [tcId, setTcId] = useState('none')
  const [customBase, setCustomBase] = useState(3)
  const [customInc, setCustomInc] = useState(2)
  const [startId, setStartId] = useState('start')
  const [panelTab, setPanelTab] = useState<'coups' | 'options'>('coups')
  /** Position reçue par lien partagé (`#/jouer?fen=…`). */
  const [sharedStart, setSharedStart] = useState<{ id: string; label: string; fen: string } | null>(null)

  const gameRef = useRef(new Chess())
  /** File de premove (logique pure) ; résolue après le coup du bot. */
  const premoveRef = useRef(new PremoveQueue())
  /** FULGURANCE : moteur anti-latence (coups légaux pré-calculés). */
  const fulguranceRef = useRef(new Fulgurance())
  /** Expérimental : télémétrie FULGURANCE affichée dans la partie. */
  const [fulguranceStats, setFulguranceStats] = useState<FulguranceStats | null>(null)
  /** Expérimental : temps réel écoulé entre deux coups consécutifs. */
  const [lastMoveMs, setLastMoveMs] = useState<number | null>(null)
  const lastPositionTsRef = useRef<number>(0)
  const [fen, setFen] = useState(gameRef.current.fen())
  const [moves, setMoves] = useState<string[]>([])
  const [viewPly, setViewPly] = useState(0)
  const [orientation, setOrientation] = useState<Color>(settings.defaultOrientation)
  const [playerColor, setPlayerColor] = useState<Color>('white')
  const [clocks, setClocks] = useState<ClockState>({ whiteMs: null, blackMs: null })
  const [paused, setPaused] = useState(false)
  const [thinking, setThinking] = useState(false)
  /** Une réplique « réflexion » vient d'être annoncée : jamais deux de suite. */
  const announcedThinkingRef = useRef(false)
  /** Liste des bots : remontée en haut à chaque changement de difficulté. */
  const botListRef = useRef<HTMLDivElement | null>(null)
  const [endInfo, setEndInfo] = useState<{ title: string; detail: string; result: 'white' | 'black' | 'draw' } | null>(null)
  // La modale de fin peut être fermée sans effacer le résultat : le statut de
  // la partie reste « terminée » et les actions de jeu restent désactivées.
  const [endModalOpen, setEndModalOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  // Annotations du plateau (flèches, cercles) — session de la partie en cours.
  const [annotateTool, setAnnotateTool] = useState<'fleche' | 'cercle' | null>(null)
  const [annotateColor, setAnnotateColor] = useState('#e05252')
  const [arrows, setArrows] = useState<BoardArrow[]>([])
  const [marks, setMarks] = useState<BoardMark[]>([])
  const [confirmAction, setConfirmAction] = useState<'abandon' | 'newgame' | null>(null)
  const [confirmRestore, setConfirmRestore] = useState(false)
  const [botHint, setBotHint] = useState<string | null>(null)
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null)
  const [liveEval, setLiveEval] = useState<import('../types').EngineAnalysis | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  // Conversation textuelle avec le bot (botChat : 100 % local, par personnalité).
  // En duo, le fil sert simplement d'échange entre les deux joueurs.
  const [chat, setChat] = useState<Array<{ who: 'bot' | 'player'; text: string; ts: number }>>([])
  const [chatInput, setChatInput] = useState('')
  const chatScrollRef = useRef<HTMLDivElement | null>(null)
  // Jeton de conversation : une nouvelle partie invalide les réponses mini-IA
  // encore différées pour qu'elles ne se glissent pas dans le fil.
  const chatEpochRef = useRef(0)
  // Résumé de fin de partie (fonction expérimentale, bots uniquement) et
  // explication du dernier coup à la demande (panneau de jeu). Les deux
  // s'affichent immédiatement via la mini-IA puis sont enrichis par le modèle
  // de synthèse local s'il est activé et prêt, sans jamais bloquer la partie
  // ni sa fin. Le chat de partie, lui, ne passe jamais par ce modèle.
  type PostGameSummaryState = {
    status: 'loading' | 'ready'
    text: string
    source: 'llm' | 'mini'
    gameId: string
  }
  type MoveExplanationState = {
    status: 'loading' | 'ready'
    text: string
    source: 'llm' | 'mini'
    ply: number
  }
  const [postGameSummary, setPostGameSummary] = useState<PostGameSummaryState | null>(null)
  const [moveExplanation, setMoveExplanation] = useState<MoveExplanationState | null>(null)
  const summaryControllerRef = useRef<AbortController | null>(null)
  const summaryGameRef = useRef<string | null>(null)
  const moveExplanationControllerRef = useRef<AbortController | null>(null)
  const openingRef = useRef(opening)
  openingRef.current = opening
  const liveEvalRef = useRef(liveEval)
  liveEvalRef.current = liveEval
  const summaryEnabledRef = useRef(settings.advancedAIPostGameSummary)
  summaryEnabledRef.current = settings.advancedAIPostGameSummary
  const moveExplanationEnabledRef = useRef(settings.advancedAIMoveExplanation)
  moveExplanationEnabledRef.current = settings.advancedAIMoveExplanation
  // Modèle de synthèse : réservé au résumé de fin de partie et à l'explication
  // du dernier coup, en mode bot uniquement. Il n'est chargé que si l'une de
  // ces deux fonctions est activée ; le chat de partie reste toujours assuré
  // par la mini-IA locale.
  const synthesisEnabled = settings.advancedAIPostGameSummary || settings.advancedAIMoveExplanation
  const advancedAI = useLocalLLM({
    modelId: settings.advancedAIModel,
    // On attend aussi le démarrage effectif de la partie pour ne pas charger
    // depuis l'écran de configuration, et le mode bot uniquement.
    enabled: settings.advancedAIEnabled && synthesisEnabled && mode === 'bot' && phase !== 'setup',
  })
  const advancedAIRef = useRef(advancedAI)
  advancedAIRef.current = advancedAI
  const advancedEnabledRef = useRef(settings.advancedAIEnabled)
  advancedEnabledRef.current = settings.advancedAIEnabled
  const customInstructionsRef = useRef(settings.advancedAICustomInstructions)
  customInstructionsRef.current = settings.advancedAICustomInstructions
  // Réactions de coup : un demi-coup n'est commenté qu'une fois.
  const reactionPliesRef = useRef<Set<number>>(new Set())
  const cancelPendingReplies = useCallback(() => {
    chatEpochRef.current += 1
  }, [])
  useEffect(() => () => {
    chatEpochRef.current += 1
    try { summaryControllerRef.current?.abort() } catch { /* déjà annulée */ }
    try { moveExplanationControllerRef.current?.abort() } catch { /* déjà annulée */ }
  }, [])
  const resetPostGameSummary = useCallback(() => {
    summaryGameRef.current = null
    const controller = summaryControllerRef.current
    summaryControllerRef.current = null
    if (controller) { try { controller.abort() } catch { /* déjà annulée */ } }
    setPostGameSummary(null)
  }, [])
  const resetMoveExplanation = useCallback(() => {
    const controller = moveExplanationControllerRef.current
    moveExplanationControllerRef.current = null
    if (controller) { try { controller.abort() } catch { /* déjà annulée */ } }
    setMoveExplanation(null)
  }, [])
  /**
   * Résumé de fin de partie : mini-IA affichée immédiatement (non bloquant),
   * enrichie par le modèle de synthèse local s'il est activé et prêt, en mode bot uniquement.
   * Un seul résumé par partie (identifiant `gameId`) : un nouvel appel remplace
   * le précédent au lieu de l'ajouter.
   */
  const launchPostGameSummary = useCallback((facts: GameSummaryFacts, gameId: string) => {
    const mini = buildMiniGameSummary(facts)
    const previous = summaryControllerRef.current
    summaryControllerRef.current = null
    if (previous) { try { previous.abort() } catch { /* déjà annulée */ } }
    summaryGameRef.current = gameId
    const ai = advancedAIRef.current
    const canLLM = modeRef.current === 'bot' && advancedEnabledRef.current && ai.ready
    if (!canLLM) {
      setPostGameSummary({ status: 'ready', text: mini, source: 'mini', gameId })
      return
    }
    const controller = new AbortController()
    summaryControllerRef.current = controller
    setPostGameSummary({ status: 'loading', text: mini, source: 'mini', gameId })
    const isCurrent = () => summaryGameRef.current === gameId && summaryControllerRef.current === controller
    withReplyTimeout(
      ai.generate(withCustomInstructions(buildGameSummaryMessages(facts), customInstructionsRef.current), { signal: controller.signal }),
      LLM_REPLY_TIMEOUT_MS,
      () => { try { controller.abort() } catch { /* déjà annulée */ } },
    )
      .then((raw) => {
        if (!isCurrent()) return
        const clean = cleanGameSummary(raw)
        if (isUsableGameSummary(clean)) {
          setPostGameSummary({ status: 'ready', text: clean, source: 'llm', gameId })
        } else {
          setPostGameSummary({ status: 'ready', text: mini, source: 'mini', gameId })
        }
      })
      .catch(() => {
        if (!isCurrent()) return
        setPostGameSummary({ status: 'ready', text: mini, source: 'mini', gameId })
      })
      .finally(() => {
        if (summaryControllerRef.current === controller) summaryControllerRef.current = null
      })
  }, [])
  const addBotMsg = useCallback((text: string) => {
    setChat((c) => [...c.slice(-40), { who: 'bot' as const, text, ts: Date.now() }])
  }, [])
  /**
   * Message du joueur : en bot, la réponse est toujours produite localement par
   * la mini-IA (botChat/miniChat), jamais par un modèle de langage. Une demande
   * de coup garde toujours le coup réel calculé par le moteur. En duo, le fil
   * sert d'échange entre les deux joueurs : aucun adversaire ne répond.
   */
  const addPlayerMsg = (text: string) => {
    setChat((c) => [...c.slice(-40), { who: 'player' as const, text, ts: Date.now() }])
    if (modeRef.current === 'duo') return
    const personality = botRef.current.personality ?? 'equilibre'
    const lastPly = moves.length
    // Contexte de partie pour la mini-IA locale (src/lib/miniChat.ts) : dernier
    // coup classé, évaluation et livre.
    const ctx: MiniChatContextWithExtras = {
      personality,
      lastSan: moves[lastPly - 1] ?? null,
      classification: playBadges.get(lastPly) ?? null,
      opening,
      evalCp: liveEval?.scoreCp ?? null,
      mateIn: liveEval?.mateIn ?? null,
      botColor: playerColor === 'white' ? 'black' : 'white',
      outcome: endInfo
        ? endInfo.result === 'draw' ? 'nulle' : endInfo.result === playerColor ? 'defaite' : 'victoire'
        : null,
      history: moves.slice(-6),
      seed: Date.now(),
    }
    // Délai de réponse historique (600 ms) : la mini-IA répond vite, on garde
    // un tempo naturel sans bloquer la partie.
    const delay = 600
    const startedAt = Date.now()
    const epoch = chatEpochRef.current
    const deliver = (reply: string) => {
      if (chatEpochRef.current !== epoch) return
      const wait = Math.max(0, delay - (Date.now() - startedAt))
      window.setTimeout(() => {
        if (chatEpochRef.current !== epoch) return
        addBotMsg(reply)
      }, wait)
    }
    const run = async () => {
      // Suggestion de coup : le moteur calcule un coup légal pour la position
      // où la question est posée ; la réponse mini-IA est contrôlée pour le
      // citer réellement.
      let suggestion: MoveSuggestion | null = null
      if (isMoveSuggestionRequest(text)) {
        const askedFen = gameRef.current.fen()
        try {
          const analyses = await analyzeFast(askedFen, 300)
          if (chatEpochRef.current !== epoch) return
          const currentFen = gameRef.current.fen()
          suggestion = currentFen === askedFen
            ? resolveMoveSuggestion(askedFen, analyses[0] ?? null)
            : resolveMoveSuggestion(currentFen, null)
        } catch {
          suggestion = resolveMoveSuggestion(gameRef.current.fen(), null)
        }
      }
      let reply = ''
      const miniCtx: MiniChatContextWithExtras = {
        ...ctx,
        suggestion,
        conversation: chat.slice(-6),
      }
      try {
        reply = botReplyTo(text, personality, miniCtx)
      } catch {
        reply = ''
      }
      if (!reply.trim()) reply = botLine('greeting', personality)
      deliver(suggestion ? ensureSuggestionInReply(reply, suggestion) : reply)
    }
    void run()
  }
  /**
   * Réplique après un coup (théorie, classification, échec, capture), toujours
   * rédigée par la mini-IA locale. Un demi-coup n'est commenté qu'une fois.
   */
  const announceMoveReaction = useCallback((ply: number, miniReply: string) => {
    if (reactionPliesRef.current.has(ply)) return
    reactionPliesRef.current.add(ply)
    if (miniReply.trim()) addBotMsg(miniReply)
  }, [addBotMsg])
  // Défilement du fil limité à son conteneur : `scrollIntoView` remontait
  // aussi la page et sortait la barre du joueur de l'écran en mobile.
  // On n'agrippe le fil que si le lecteur est déjà en bas.
  useEffect(() => {
    const el = chatScrollRef.current
    if (!el) return
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 48) el.scrollTop = el.scrollHeight
  }, [chat])
  // Un nouveau coup ou un changement de mode invalide l'explication du coup
  // précédent (fonction expérimentale, à la demande).
  useEffect(() => {
    resetMoveExplanation()
  }, [moves.length, mode, resetMoveExplanation])
  const [hintLoading, setHintLoading] = useState(false)
  /** Badges d'évaluation calculés en temps réel pour chaque coup joué. */
  const [playBadges, setPlayBadges] = useState<Map<number, import('../types').MoveEvaluation['classification']>>(new Map())
  const playBadgesRef = useRef(playBadges)
  playBadgesRef.current = playBadges
  const analysisTokenRef = useRef(0)
  const fenBeforeRef = useRef(gameRef.current.fen())
  const tcRef = useRef<TimeControl>(TIME_CONTROLS[0])
  const startFenRef = useRef<string | null>(null)
  const botRef = useRef<BotProfile>(BOTS[2])
  const modeRef = useRef<Mode>('bot')
  const prevEvalRef = useRef(0)
  const recordedRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const bot = useMemo(() => BOTS.find((b) => b.id === botId) ?? BOTS[2], [botId])
  const status = useMemo(() => gameStatus(gameRef.current), [fen])
  const material = useMemo(() => materialBalance(gameRef.current.history({ verbose: true })), [moves.length, fen])
  const boardMaterial = useMemo(() => materialScore(fen), [fen])
  const duo = mode === 'duo'
  const playerSide = playerColor === 'white' ? 'w' : 'b'
  // Annulable = au moins un coup du joueur à retirer, et partie encore en jeu.
  // En bot, une ouverture du bot (joueur Noir) ne doit pas activer
  // « Annuler » tant que le joueur n'a pas joué.
  const canUndo = phase === 'playing' && !endInfo && !gameRef.current.isGameOver()
    && (duo ? moves.length > 0 : gameRef.current.history({ verbose: true }).some((m) => m.color === playerSide))
  // Historique consulté : le plateau affiche une position passée et aucun camp
  // ne doit pouvoir jouer tant qu'on n'est pas revenu au direct.
  const atLive = viewPly === moves.length
  const interactiveSides = useMemo(() => {
    if (phase !== 'playing' || paused || endInfo) return []
    if (!atLive) return []
    if (duo) return ['w', 'b'] as ('w' | 'b')[]
    return [playerColor === 'white' ? 'w' : 'b'] as ('w' | 'b')[]
  }, [phase, paused, endInfo, duo, playerColor, atLive])

  // Restauration de la partie sauvegardée
  useEffect(() => {
    if (savedCurrent && phase === 'setup') setConfirmRestore(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Premove saisi par code via l'URL (?premove=e2e4) — aucune UI ajoutée.
  useEffect(() => {
    const uci = parsePremoveParam(searchParams.get('premove'))
    if (uci) premoveRef.current.set(gameRef.current.fen(), uci)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const restoreSaved = () => {
    if (!savedCurrent) return
    const g = new Chess()
    try {
      g.loadPgn(savedCurrent.pgn, { strict: false })
    } catch {
      notify(translate('play.toast.restoreInvalid'), 'error')
      setConfirmRestore(false)
      return
    }
    gameRef.current = g
    startFenRef.current = savedCurrent.startFen ?? null
    tcRef.current = savedCurrent.timeControl
    const restoredMode: Mode = gameModeOf(savedCurrent)
    if (restoredMode === 'bot') {
      botRef.current = BOTS.find((b) => b.id === savedCurrent.botId) ?? BOTS[2]
      setBotId(savedCurrent.botId)
    } else {
      botRef.current = bot
    }
    setPlayerColor(savedCurrent.playerColor)
    setOrientation(savedCurrent.playerColor)
    setCorrespondence(savedCurrent.botId === 'correspondance')
    setMoves(g.history())
    setPlayBadges(new Map())
    reactionPliesRef.current.clear()
    setLiveEval(null)
    setOpening(openingName(g.fen()))
    setMode(restoredMode)
    modeRef.current = restoredMode
    setPaused(false)
    setEndInfo(null)
    setEndModalOpen(false)
    recordedRef.current = false
    premoveRef.current.clear()
    resetPostGameSummary()
    resetMoveExplanation()
    setFen(g.fen())
    setViewPly(g.history().length)
    if (savedCurrent.timeControl.baseSeconds != null) {
      setClocks({ whiteMs: savedCurrent.timeControl.baseSeconds * 1000, blackMs: savedCurrent.timeControl.baseSeconds * 1000 })
    }
    setPhase('playing')
    setPanelTab('coups')
    setConfirmRestore(false)
  }

  /** Démarrage d’une nouvelle partie. */
  const startGame = () => {
    const color: Color = colorChoice === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : colorChoice
    const tc = TIME_CONTROLS.find((t) => t.id === tcId) ?? TIME_CONTROLS[0]
    const effectiveTc: TimeControl =
      tc.id === 'custom' ? { id: 'custom', label: `Perso ${customBase}+${customInc}`, baseSeconds: customBase * 60, incrementSeconds: customInc } : tc
    const start = (startId === 'partage' && sharedStart) ? sharedStart : (STARTS.find((s) => s.id === startId) ?? STARTS[0])
    startFenRef.current = start.fen === STARTS[0].fen ? null : start.fen
    gameRef.current = new Chess(start.fen)
    tcRef.current = effectiveTc
    botRef.current = bot
    modeRef.current = mode
    recordedRef.current = false
    premoveRef.current.clear()
    prevEvalRef.current = 0
    setPlayerColor(color)
    // Le plateau suit la couleur choisie dans tous les modes : le camp « vous »
    // reste en bas, y compris pour les Noirs et après une restauration.
    setOrientation(color)
    setMoves([])
    setPlayBadges(new Map())
    setArrows([])
    setMarks([])
    setAnnotateTool(null)
    reactionPliesRef.current.clear()
    setLiveEval(null)
    setOpening(null)
    setFen(gameRef.current.fen())
    setViewPly(0)
    setClocks({
      whiteMs: effectiveTc.baseSeconds != null ? effectiveTc.baseSeconds * 1000 : null,
      blackMs: effectiveTc.baseSeconds != null ? effectiveTc.baseSeconds * 1000 : null,
    })
    setPaused(false)
    setEndInfo(null)
    setEndModalOpen(false)
    setThinking(false)
    setBotHint(null)
    setConfirmRestore(false)
    setChat([])
    cancelPendingReplies()
    resetPostGameSummary()
    resetMoveExplanation()
    if (mode === 'bot') addBotMsg(botLine('greeting', (botRef.current.personality ?? 'equilibre')))
    setPanelTab('coups')
    setPhase('playing')
    const rec: GameRecord = {
      id: newId(), startedAt: Date.now(), finishedAt: null,
      playerColor: color,
      botId: mode === 'duo' ? (correspondence ? 'correspondance' : 'duo') : bot.id,
      botName: mode === 'duo' ? (correspondence ? 'Correspondance' : 'Joueur 2') : bot.name,
      timeControl: effectiveTc, pgn: '', finalFen: gameRef.current.fen(), result: 'unfinished', endReason: '',
      moves: [], playerMoves: 0, startFen: start.fen === STARTS[0].fen ? undefined : start.fen,
      mode,
    }
    setCurrentGame(rec)
    notify(translate('play.toast.newGame', { mode: correspondence && mode === 'duo' ? translate('play.corrMode') : mode === 'duo' ? translate('play.duoMode') : bot.name }), 'success')
  }

  /** Sauvegarde automatique de la partie en cours. */
  const persistCurrent = useCallback((g: Chess) => {
    const cur = useStore.getState().currentGame
    if (!cur) return
    let pgn = ''
    try { pgn = g.pgn() } catch { pgn = cur.pgn }
    setCurrentGame({ ...cur, pgn, finalFen: g.fen(), moves: g.history(), playerMoves: Math.ceil(g.history().length / 2) })
  }, [setCurrentGame])

  /** Fin de partie : enregistrement. */
  const finishGame = useCallback(
    (result: 'white' | 'black' | 'draw', reason: string) => {
      if (recordedRef.current) return
      recordedRef.current = true
      const g = gameRef.current
      const cur = useStore.getState().currentGame
      const finishedMode = modeRef.current
      const opponentId = finishedMode === 'duo' ? (correspondence ? 'correspondance' : 'duo') : botRef.current.id
      const opponentName = finishedMode === 'duo' ? (correspondence ? 'Correspondance' : 'Joueur 2') : botRef.current.name
      let pgn = ''
      try { pgn = g.pgn() } catch { pgn = '' }
      const rec: GameRecord = {
        id: cur?.id ?? newId(), startedAt: cur?.startedAt ?? Date.now(), finishedAt: Date.now(),
        playerColor, botId: opponentId, botName: opponentName, timeControl: tcRef.current,
        pgn, finalFen: g.fen(), result, endReason: reason, moves: g.history(), playerMoves: Math.ceil(g.history().length / 2),
        startFen: startFenRef.current ?? undefined,
        mode: finishedMode,
      }
      addGame(rec)
      let eloDetail = ''
      if (finishedMode !== 'duo') {
        const prevRating = useStore.getState().stats.rating
        recordGameResult(result, playerColor, botRef.current.level, botRef.current.elo)
        const delta = useStore.getState().stats.rating - prevRating
        eloDetail = ` · Elo ${delta >= 0 ? '+' : ''}${delta}`
        const soundSettings = useStore.getState().settings
        playSound(result === playerColor ? 'win' : result === 'draw' ? 'solve' : 'lose', soundSettings.sounds, soundSettings.soundTheme)
      }
      setCurrentGame(null)
      const title = finishedMode === 'duo'
        ? (result === 'draw' ? translate('library.result.draw') : result === 'white' ? translate('library.result.white') : translate('library.result.black'))
        : result === 'draw' ? translate('library.result.draw') : result === playerColor ? translate('play.win') : translate('library.result.defaite')
      const reasonLabel = REASON_KEYS[reason] ? translate(REASON_KEYS[reason]) : reason
      setEndInfo({ title, detail: translate('play.endDetail', { reason: reasonLabel, elo: eloDetail }), result })
      setEndModalOpen(true)
      setPhase('over')
      if (modeRef.current !== 'duo') {
        addBotMsg(botLine(result === 'draw' ? 'draw' : result === playerColor ? 'lose' : 'win', (botRef.current.personality ?? 'equilibre')))
      }
      // Résumé de fin de partie (expérimental) : jamais en duo, jamais
      // bloquant pour l'enregistrement ou la modale de fin.
      if (modeRef.current === 'bot' && summaryEnabledRef.current) {
        const counts: GameSummaryFacts['counts'] = {}
        const playerPliesOdd = playerColor === 'white'
        for (const [ply, cls] of playBadgesRef.current.entries()) {
          if (ply <= 0 || cls === 'inconnu') continue
          if ((ply % 2 === 1) !== playerPliesOdd) continue
          counts[cls] = (counts[cls] ?? 0) + 1
        }
        const facts: GameSummaryFacts = {
          botName: botRef.current.name,
          personality: botRef.current.personality ?? 'equilibre',
          opening: openingRef.current ?? openingName(g.fen()),
          moves: rec.moves,
          result,
          playerColor,
          reason,
          counts,
          lastEvalCp: liveEvalRef.current?.scoreCp ?? null,
        }
        launchPostGameSummary(facts, rec.id)
      }
    },
    [addGame, playerColor, recordGameResult, setCurrentGame, addBotMsg, launchPostGameSummary, correspondence, translate],
  )

  // Détection de fin automatique
  useEffect(() => {
    if (phase !== 'playing') return
    const st = gameStatus(gameRef.current)
    if (st.over && st.result) finishGame(st.result, st.reason)
  }, [fen, phase, finishGame])

  // Horloge : décrémente le camp au trait à partir du temps réel écoulé.
  // Un setInterval ne garantit pas 250 ms (onglet caché, charge CPU) : on
  // soustrait la durée réellement mesurée par Date.now().
  const lastTickRef = useRef(Date.now())
  useEffect(() => {
    if (phase !== 'playing' || paused || endInfo) return
    if (clocks.whiteMs == null) return
    lastTickRef.current = Date.now()
    timerRef.current = setInterval(() => {
      const now = Date.now()
      const delta = Math.max(0, now - lastTickRef.current)
      lastTickRef.current = now
      if (delta === 0) return
      setClocks((c) => {
        if (c.whiteMs == null || c.blackMs == null) return c
        const turn = gameRef.current.turn()
        const next = { ...c }
        if (turn === 'w') next.whiteMs = Math.max(0, c.whiteMs - delta)
        else next.blackMs = Math.max(0, c.blackMs - delta)
        return next
      })
    }, 250)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, endInfo, clocks.whiteMs == null])

  // La fin au temps est déclenchée hors du updater de state.
  useEffect(() => {
    if (phase !== 'playing') return
    if (clocks.whiteMs === 0) finishGame('black', 'temps écoulé (blancs)')
    else if (clocks.blackMs === 0) finishGame('white', 'temps écoulé (noirs)')
  }, [clocks.whiteMs, clocks.blackMs, phase, finishGame])

  const addIncrement = () => {
    if (tcRef.current.baseSeconds == null) return
    const inc = tcRef.current.incrementSeconds * 1000
    setClocks((c) => {
      const mover = gameRef.current.turn() === 'w' ? 'w' : 'b'
      const justPlayed = mover === 'w' ? 'blackMs' : 'whiteMs'
      return { ...c, [justPlayed]: (c[justPlayed] ?? 0) + inc } as ClockState
    })
  }

  /** Applique un coup (joueur ou bot). */
  const applyMove = useCallback(
    (uci: string) => {
      const g = gameRef.current
      fenBeforeRef.current = g.fen()
      const moveStartTs = performance.now()
      let mv: ReturnType<Chess['move']>
      try {
        mv = g.move(uciToMove(uci))
      } catch {
        playSound('error', settings.sounds, settings.soundTheme)
        notify(translate('play.toast.illegal'), 'error')
        return false
      }
      if (!mv) {
        playSound('error', settings.sounds, settings.soundTheme)
        notify(translate('play.toast.illegal'), 'error')
        return false
      }
      if (mv.san.includes('#')) playSound('check', settings.sounds, settings.soundTheme)
      else if (mv.san.includes('+')) playSound('check', settings.sounds, settings.soundTheme)
      else if (mv.flags.includes('k') || mv.flags.includes('q')) playSound('castle', settings.sounds, settings.soundTheme)
      else if (mv.promotion) playSound('promote', settings.sounds, settings.soundTheme)
      else if (mv.captured) playSound('capture', settings.sounds, settings.soundTheme)
      else playSound('move', settings.sounds, settings.soundTheme)
      setMoves(g.history())
      setFen(g.fen())
      setViewPly(g.history().length)
      // Chronométrage par coup (expérimental) : temps réel entre le coup
      // précédent et celui-ci. Au premier coup, on pose seulement la base.
      if (g.history().length === 1) {
        lastPositionTsRef.current = moveStartTs
        setLastMoveMs(null)
      } else if (lastPositionTsRef.current > 0) {
        setLastMoveMs(moveStartTs - lastPositionTsRef.current)
        lastPositionTsRef.current = moveStartTs
      }
      if (modeRef.current === 'duo' && settings.autoFlip) setOrientation(g.turn() === 'w' ? 'white' : 'black')
      setBotHint(null)
      addIncrement()
      persistCurrent(g)
      // Évaluation temps réel du coup qui vient d'être joué (asynchrone, annulable).
      const token = ++analysisTokenRef.current
      const ply = g.history().length
      const fenBefore = fenBeforeRef.current
      const moverWhite = mv.color === 'w'
      const moverValue = PIECE_VALUES[mv.piece] ?? 0
      const capturedValue = mv.captured ? (PIECE_VALUES[mv.captured] ?? 0) : 0
      // Sacrifice « en prise » : pièce ≥ cavalier offrite (même mesure que la revue).
      const sacrifice = isSacrifice(g.fen(), mv.to, moverValue, capturedValue)
      // Difficile à trouver : sacrifice SILENCIEUX (ni échec ni prise), pièce entière offerte.
      const hardToFind = !mv.san.includes('+') && !mv.san.includes('#') && !mv.captured && moverValue >= 300
      // Coup forcé : un seul coup légal dans la position avant.
      const forced = new Chess(fenBefore).moves().length === 1
      // Coup théorique : reconnu par le livre, sans dépendre du moteur.
      const theory = isBookMove(fenBefore, uci)
      const afterFen = g.fen()
      setOpening(openingName(afterFen))
      if (theory) {
        setPlayBadges((prev) => new Map(prev).set(ply, 'theorie'))
        if (modeRef.current !== 'duo') {
          const isPlayerMove = mv.color === (playerColor === 'white' ? 'w' : 'b')
          const personality = botRef.current.personality ?? 'equilibre'
          announceMoveReaction(
            ply,
            isPlayerMove ? botReact('theorie', personality) : '',
          )
        }
      }
      // Analyse en direct : Stockfish rapide (WASM 360 Ko, ~250 ms), une
      // analyse par position ; repli Studio Engine si indisponible.
      Promise.all([
        analyzeFast(fenBefore, 260),
        analyzeFast(afterFen, 260),
      ]).then(([before, after]) => {
        if (token !== analysisTokenRef.current) return
        const first = after[0]
        if (first) {
          setLiveEval(first)
        }
        if (theory) return
        const wB = evalToWhiteCp(before[0] ?? null, fenBefore)
        const wA = evalToWhiteCp(after[0] ?? null, afterFen)
        if (wB == null || wA == null) return
        const loss = Math.max(0, moverWhite ? wB - wA : wA - wB)
        const isBest = before[0]?.bestMoveUci === uci
        // Classification partagée avec la revue (sémantique : brillant =
        // sacrifice intelligent ET difficile à trouver, gaffe = rend perdant,
        // forcé = un seul coup légal, etc.).
        const mateMover = (a: typeof first, white: boolean) =>
          a?.mateIn != null ? (white ? a.mateIn > 0 : a.mateIn < 0) : false
        const cls = classifyMoveDecision({
          loss,
          book: theory,
          forced,
          best: isBest,
          sacrifice,
          hardToFind,
          mateBefore: mateMover(before[0] ?? null, moverWhite),
          mateAfter: mateMover(after[0] ?? null, moverWhite),
          evalBeforeMover: moverWhite ? wB : -wB,
          evalAfterMover: moverWhite ? wA : -wA,
        })
        setPlayBadges((prev) => new Map(prev).set(ply, cls))
        if (cls === 'brillant') playSound('brilliant', settings.sounds, settings.soundTheme)
        // Alertes de moments clés en direct (réglage expérimental) : chute de
        // chances de victoire calculée du point de vue du joueur qui vient de
        // jouer, puis toast clair avec le SAN et le type de moment.
        if (settings.keyMomentsAlerts) {
          const winBefore = winPercentFromCp(moverWhite ? wB : -wB)
          const winAfter = winPercentFromCp(moverWhite ? wA : -wA)
          const winDrop = winBefore - winAfter
          if (isKeyMoment(cls, winDrop)) {
            notify(
              translate('play.toast.keyMoment', {
                san: mv.san,
                type: translate(KEY_MOMENT_LABELS[cls] ?? 'play.keyMoment.default'),
              }),
              'info',
            )
          }
        }
        // Conversation : le bot commente les coups (joueur et siens) avec la
        // mini-IA locale uniquement.
        if (modeRef.current !== 'duo') {
          const isPlayerMove = mv.color === (playerColor === 'white' ? 'w' : 'b')
          const personality = (botRef.current.personality ?? 'equilibre')
          if (isPlayerMove) {
            const kind = cls as Exclude<import('../types').MoveEvaluation['classification'], 'inconnu'>
            announceMoveReaction(ply, botReact(kind, personality))
          } else {
            const line = g.isCheck()
              ? botLine('check', personality)
              : mv.captured ? botLine('capture', personality) : ''
            announceMoveReaction(ply, line)
          }
        }
      }).catch(() => { /* évaluation indisponible : pas de badge */ })
      return true
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notify, persistCurrent, settings.sounds, settings.soundTheme, settings.autoFlip, settings.keyMomentsAlerts, announceMoveReaction, translate],
  )

  // Mode zen : masque la coque de l'application (sidebar, header, footer).
  useEffect(() => {
    document.body.classList.toggle('zen-mode', zen)
    return () => document.body.classList.remove('zen-mode')
  }, [zen])

  // Mode focus (expérimental) : masque la coque de navigation pendant la
  // partie sans replier le panneau de discussion ni le résumé de fin de partie.
  useEffect(() => {
    const active = settings.focusMode && phase === 'playing'
    document.body.classList.toggle('focus-mode', active)
    return () => document.body.classList.remove('focus-mode')
  }, [settings.focusMode, phase])

  // Tic-tac d'horloge dans les dix dernières secondes (si activé).
  const lowTimeTickRef = useRef(0)
  useEffect(() => {
    if (!settings.clockSound || !settings.sounds || phase !== 'playing' || paused || endInfo) {
      lowTimeTickRef.current = 0
      return
    }
    if (clocks.whiteMs == null) return
    const turn = gameRef.current.turn()
    const remaining = turn === 'w' ? clocks.whiteMs : clocks.blackMs
    if (remaining == null || remaining <= 0 || remaining > 10_000) {
      lowTimeTickRef.current = 0
      return
    }
    const second = Math.ceil(remaining / 1000)
    if (second !== lowTimeTickRef.current) {
      lowTimeTickRef.current = second
      playSound('lowTime', settings.sounds, settings.soundTheme)
    }
  }, [clocks, phase, paused, endInfo, settings.clockSound, settings.sounds, settings.soundTheme])

  /** Indice moteur (tous les modes). */
  const askHint = () => {
    setHintLoading(true)
    analyzeFast(gameRef.current.fen(), 350).then((res) => {
      const best = res[0]
      if (best?.bestMoveUci) {
        setBotHint(best.bestMoveUci)
        const san = best.pvSan[0] ?? best.bestMoveUci
        notify(translate('play.toast.hint', { san }), 'info')
      }
    }).finally(() => setHintLoading(false))
  }

  /** Annule le dernier coup joueur (et la réponse du bot en mode bot). */
  const takeback = () => {
    if (phase !== 'playing' || endInfo || gameRef.current.isGameOver()) {
      notify(translate('play.toast.gameOver'), 'error')
      return
    }
    const g = gameRef.current
    const history = g.history({ verbose: true })
    if (history.length === 0) {
      notify(translate('play.toast.noUndo'), 'info')
      return
    }
    if (duo) {
      g.undo()
    } else {
      const playerSide = playerColor === 'white' ? 'w' : 'b'
      // On remonte jusqu'au dernier coup du joueur : si le bot a déjà répondu,
      // on retire aussi sa réponse ; s'il réfléchit encore, on ne retire que
      // le coup du joueur. L'ancien count=2 effaçait deux coups joueur quand
      // le bot n'avait pas encore répondu.
      let remove = 1
      let seenPlayer = false
      for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].color === playerSide) {
          seenPlayer = true
          break
        }
        remove += 1
      }
      if (!seenPlayer) {
        notify(translate('play.toast.noPlayerUndo'), 'info')
        return
      }
      for (let i = 0; i < remove && g.history().length > 0; i++) g.undo()
    }
    // Un premove ne survit pas à une position annulée.
    premoveRef.current.clear()
    // Toute analyse lancée sur la position annulée doit être invalidée.
    analysisTokenRef.current += 1
    setThinking(false)
    setLiveEval(null)
    const nextMoves = g.history()
    const restoredEval = evaluate(g)
    prevEvalRef.current = playerColor === 'white' ? restoredEval : -restoredEval
    fenBeforeRef.current = g.fen()
    setMoves(nextMoves)
    setFen(g.fen())
    setViewPly(nextMoves.length)
    setPlayBadges((prev) => new Map([...prev].filter(([ply]) => ply <= nextMoves.length)))
    for (const ply of [...reactionPliesRef.current]) {
      if (ply > nextMoves.length) reactionPliesRef.current.delete(ply)
    }
    setBotHint(null)
    setPendingPromotion(null)
    persistCurrent(g)
    setOpening(openingName(g.fen()))
    notify(translate('play.toast.undone'), 'info')
  }
  // Le raccourci clavier appelle toujours le takeback courant sans ré-abonner
  // l'écouteur à chaque rendu (l'horloge en déclenche un toutes les 250 ms).
  const takebackRef = useRef(takeback)
  takebackRef.current = takeback

  /** Exporte la partie en cours en PGN. */
  const exportCurrentPgn = () => {
    const g = gameRef.current
    if (g.history().length === 0) {
      notify(translate('play.toast.nothingExport'), 'error')
      return
    }
    const blob = new Blob([g.pgn()], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `chess-studio-${new Date().toISOString().slice(0, 10)}.pgn`
    a.click()
    URL.revokeObjectURL(url)
    notify(translate('play.toast.pgnExported'), 'success')
  }

  /** Copie un texte (presse-papiers moderne, repli textarea). */
  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      notify(label, 'success')
    } catch {
      const area = document.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      try {
        document.execCommand('copy')
        notify(label, 'success')
      } catch {
        notify(translate('play.toast.copyFailed'), 'error')
      } finally {
        document.body.removeChild(area)
      }
    }
  }

  const copyFen = () => copyText(gameRef.current.fen(), translate('play.toast.fenCopied'))
  /** Partage : un lien URL contenant le FEN, rouvrable dans la page Jouer. */
  const sharePosition = () =>
    copyText(shareUrlForFen(gameRef.current.fen()), translate('play.toast.shareCopied'))
  const copyPgn = () => {
    if (gameRef.current.history().length === 0) {
      notify(translate('play.toast.nothingCopy'), 'error')
      return
    }
    copyText(gameRef.current.pgn(), translate('play.toast.pgnCopied'))
  }

  // FULGURANCE : dès que la position change, les coups légaux de la position
  // courante et de chaque position fille sont pré-calculés — le clic du
  // joueur ne déclenche jamais de calcul de légalité.
  useEffect(() => {
    if (phase !== 'playing' || paused || endInfo) return
    fulguranceRef.current.prewarm(gameRef.current)
    if (settings.fulguranceTelemetry) setFulguranceStats({ ...fulguranceRef.current.stats() })
  }, [fen, phase, paused, endInfo, settings.fulguranceTelemetry])

  // Coup du bot (mode bot)
  useEffect(() => {
    if (phase !== 'playing' || paused || endInfo) return
    if (duo) return
    const g = gameRef.current
    if (g.isGameOver()) return
    const turn = g.turn()
    const botTurn = (playerColor === 'white' && turn === 'b') || (playerColor === 'black' && turn === 'w')
    if (!botTurn) return
    let cancelled = false
    setThinking(true)
    // Un bot n'annonce pas sa réflexion à chaque coup : une réplique de
    // temps en temps seulement, jamais deux coups de suite.
    if (!announcedThinkingRef.current && Math.random() < 0.25) {
      announcedThinkingRef.current = true
      addBotMsg(botLine('thinking', (botRef.current.personality ?? 'equilibre')))
    }
    chooseBotMove(g.fen(), botRef.current)
      .then((res) => {
        if (cancelled) return
        if (res.bestMoveUci) {
          applyMove(res.bestMoveUci)
          // Premove : après le coup du bot, jouer le premove s’il est légal
          // dans la position resultante ; annulé silencieusement sinon.
          const resolved = premoveRef.current.resolveAfterOpponentMove(gameRef.current.fen())
          if (resolved && 'play' in resolved) applyMove(resolved.play)
        }
      })
      .catch(() => {
        if (!cancelled) notify(translate('play.toast.botFailed'), 'error')
      })
      .finally(() => {
        if (!cancelled) setThinking(false)
      })
    return () => { cancelled = true }
  }, [fen, phase, paused, endInfo, playerColor, duo, applyMove, notify, addBotMsg])

  const handlePlayerMove = (uci: string) => {
    // Deuxième verrou (le premier est `interactiveSides`) : un clic sur le
    // plateau pendant la consultation de l'historique ne joue jamais sur la
    // partie réelle.
    if (!atLive) {
      notify(translate('play.toast.reviewHistory'), 'info')
      return
    }
    // Le bot peut à nouveau « penser à voix » au prochain coup.
    announcedThinkingRef.current = false
    // FULGURANCE : la légalité est déjà pré-calculée pour cette position —
    // un coup illégal est refusé sans passer par le chemin d'exception.
    if (!fulguranceRef.current.canPlayInstantly(gameRef.current.fen(), uci)) {
      playSound('error', settings.sounds, settings.soundTheme)
      notify(translate('play.toast.illegal'), 'error')
      return
    }
    applyMove(uci)
  }
  const handlePromotionNeeded = (from: string, to: string) => setPendingPromotion({ from, to })
  const handlePromotionChoice = (p: 'q' | 'r' | 'b' | 'n') => {
    if (!pendingPromotion) return
    const uci = pendingPromotion.from + pendingPromotion.to + p
    setPendingPromotion(null)
    handlePlayerMove(uci)
  }

  // Raccourcis clavier : ←/→ historique, F retourner, P pause
  useEffect(() => {
    if (phase !== 'playing') return
    // Une modale ouverte (confirmation, fin de partie, promotion) capte
    // ses propres touches : les raccourcis de partie restent suspendus.
    const modalOpen = Boolean(confirmAction || confirmRestore || endInfo || pendingPromotion)
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return
      if (e.target instanceof HTMLElement && e.target.isContentEditable) return
      if (modalOpen) return
      // Annuler le dernier coup : Ctrl/Cmd+Z (jamais Shift+Z, réservé au rétablir)
      // ou la touche U seule. Traité avant « z » pour ne pas basculer en zen.
      const accel = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey
      if (accel && (e.key === 'z' || e.key === 'Z')) {
        if (canUndo) {
          if (!e.repeat) e.preventDefault()
          if (!e.repeat) takebackRef.current()
        }
        return
      }
      if ((e.key === 'u' || e.key === 'U') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        if (canUndo && !e.repeat) takebackRef.current()
        return
      }
      // Les autres raccourcis de partie ne doivent jamais intercepter un
      // accélérateur navigateur (Ctrl+F, Ctrl+P, Ctrl+B, Ctrl+Shift+Z…).
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'ArrowLeft') nav(viewPly - 1)
      else if (e.key === 'ArrowRight') nav(viewPly + 1)
      else if (e.key === 'f' || e.key === 'F') setOrientation((o) => (o === 'white' ? 'black' : 'white'))
      else if (e.key === 'p' || e.key === 'P') setPaused((p) => !p)
      else if ((e.key === 'z' || e.key === 'Z') && !e.shiftKey) setZen((z) => !z)
      else if (e.key === 'b' || e.key === 'B') setBlindfold((b) => !b)
      else if (e.key === 'Escape') setZen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, viewPly, moves.length, canUndo, confirmAction, confirmRestore, endInfo, pendingPromotion])

  const nav = (ply: number) => {
    const clamped = Math.max(0, Math.min(ply, moves.length))
    setViewPly(clamped)
    // Rejouer depuis la FEN de départ réelle (finales, positions composées,
    // parties restaurées), pas depuis la position initiale standard.
    const { game: g } = replaySan(startFenRef.current, moves.slice(0, clamped))
    setFen(g.fen())
    setBotHint(null)
  }

  // Mémoïsés : sans cela, chaque tick d'horloge (250 ms) rejouait toute la
  // partie deux fois pour reconstruire la position et le dernier coup.
  const shownFen = useMemo(
    () => viewFen(moves, viewPly, fen, atLive, startFenRef.current),
    [moves, viewPly, fen, atLive],
  )
  const lastMoveUci = useMemo(() => {
    if (viewPly <= 0) return null
    try {
      const h = replaySan(startFenRef.current, moves.slice(0, viewPly)).game.history({ verbose: true })
      return h.length ? h[h.length - 1].lan : null
    } catch {
      return null
    }
  }, [moves, viewPly])

  const abandon = () => {
    setConfirmAction(null)
    finishGame(playerColor === 'white' ? 'black' : 'white', 'abandon')
  }

  /** Abandon : demande confirmation sauf si le réglage la désactive. */
  const requestAbandon = () => {
    if (settings.confirmResign) setConfirmAction('abandon')
    else abandon()
  }

  const offerDraw = () => {
    const accepted = Math.random() < (botRef.current.level <= 3 ? 0.5 : 0.15)
    if (accepted) finishGame('draw', 'nulle acceptée par le bot')
    else notify(translate('play.toast.drawRefused'), 'info')
  }

  /**
   * Explication du dernier coup à la demande (fonction expérimentale) :
   * réservée aux parties contre les bots, affichage immédiat par la mini-IA
   * puis enrichissement par le modèle de synthèse local s'il est activé et prêt. Un nouveau
   * clic remplace l'explication (aucun doublon).
   */
  const explainLastMove = () => {
    if (modeRef.current !== 'bot' || !moveExplanationEnabledRef.current) return
    const previous = moveExplanationControllerRef.current
    moveExplanationControllerRef.current = null
    if (previous) { try { previous.abort() } catch { /* déjà annulée */ } }
    const g = gameRef.current
    const history = g.history({ verbose: true })
    if (history.length === 0) {
      setMoveExplanation(null)
      notify(translate('play.toast.nothingExplain'), 'info')
      return
    }
    const last = history[history.length - 1]
    const ply = history.length
    const playerWentWhite = playerColor === 'white'
    const facts: MoveExplanationFacts = {
      san: last.san,
      mover: (last.color === 'w') === playerWentWhite ? 'player' : 'bot',
      moverColor: last.color === 'w' ? 'white' : 'black',
      ply,
      classification: playBadgesRef.current.get(ply) ?? null,
      isCheck: g.isCheck(),
      isCapture: Boolean(last.captured),
      isCastle: last.flags.includes('k') || last.flags.includes('q'),
      capturedPiece: last.captured ?? null,
      opening: openingRef.current ?? openingName(g.fen()),
      evalCp: liveEvalRef.current?.scoreCp ?? null,
      mateIn: liveEvalRef.current?.mateIn ?? null,
      fen: g.fen(),
      botName: botRef.current.name,
      personality: botRef.current.personality ?? 'equilibre',
    }
    const mini = buildMiniMoveExplanation(facts)
    const ai = advancedAIRef.current
    const canLLM = advancedEnabledRef.current && ai.ready
    if (!canLLM) {
      setMoveExplanation({ status: 'ready', text: mini, source: 'mini', ply })
      return
    }
    const controller = new AbortController()
    moveExplanationControllerRef.current = controller
    setMoveExplanation({ status: 'loading', text: mini, source: 'mini', ply })
    const isCurrent = () => moveExplanationControllerRef.current === controller
    withReplyTimeout(
      ai.generate(withCustomInstructions(buildMoveExplanationMessages(facts), customInstructionsRef.current), { signal: controller.signal }),
      LLM_REPLY_TIMEOUT_MS,
      () => { try { controller.abort() } catch { /* déjà annulée */ } },
    )
      .then((raw) => {
        if (!isCurrent()) return
        const clean = cleanMoveExplanation(raw)
        if (isUsableMoveExplanation(clean)) {
          setMoveExplanation({ status: 'ready', text: clean, source: 'llm', ply })
        } else {
          setMoveExplanation({ status: 'ready', text: mini, source: 'mini', ply })
        }
      })
      .catch(() => {
        if (isCurrent()) setMoveExplanation({ status: 'ready', text: mini, source: 'mini', ply })
      })
      .finally(() => {
        if (isCurrent()) moveExplanationControllerRef.current = null
      })
  }

  if (phase === 'setup') {
    const showBots = requiresBotSelection(mode)
    const selectedBotIsExternal = bot.engine === 'stockfish'
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={translate('play.newGame')}
          title={translate('app.nav.jouer')}
          subtitle={translate('play.subtitle')}
        />

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-4">
            <section className="card">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <h2 className="text-[14px] font-semibold">{translate('play.mode')}</h2>
                <div className="segmented" role="group" aria-label={translate('play.mode')}>
                  {([
                    { id: 'bot', labelKey: 'play.bot', icon: 'swords' },
                    { id: 'duo', labelKey: 'play.duo', icon: 'handshake' },
                  ] as const).map((m) => (
                    <button key={m.id} onClick={() => setMode(m.id)} aria-pressed={mode === m.id}>
                      <span className="inline-flex items-center gap-1.5"><Icon name={m.icon} size={13} /> {translate(m.labelKey)}</span>
                    </button>
                  ))}
                </div>
              </div>
              {mode === 'duo' && (
                <div>
                  <p className="text-[12.5px] leading-relaxed text-[var(--text-soft)]">
                    {translate('play.duoDesc')}
                  </p>
                  <label className="mt-2 flex items-start gap-2 text-[12.5px] leading-relaxed text-[var(--text-soft)]">
                    <input
                      type="checkbox"
                      checked={correspondence}
                      onChange={(e) => setCorrespondence(e.target.checked)}
                      className="mt-0.5 accent-[var(--accent)]"
                    />
                    <span>
                      {translate('play.corrLabel')}
                      <span className="mt-0.5 block text-[11.5px] text-[var(--text-dim)]">
                        {translate('play.corrSub')}
                      </span>
                    </span>
                  </label>
                </div>
              )}
            </section>

            {showBots && (
              <section className="card">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-[14px] font-semibold">{translate('play.opponent')}</h2>
                  <div className="segmented" role="group" aria-label={translate('play.difficulty')}>
                    {DIFFICULTY_ORDER.map((d) => (
                      <button
                        key={d}
                        aria-pressed={difficulty === d}
                        onClick={() => {
                          setDifficulty(d)
                          const group = BOTS_BY_DIFFICULTY[d]
                          // Si le bot courant n'appartient pas au groupe, on
                          // prend le premier du groupe (ordre par force) et on
                          // remonte la liste : navigation fluide, sans saut.
                          if (group.length && !group.some((b) => b.id === botId)) {
                            setBotId(group[0].id)
                            requestAnimationFrame(() => {
                              if (botListRef.current) botListRef.current.scrollTop = 0
                            })
                          }
                        }}
                      >
                        {translate(`puzzles.diff.${d}`)}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="mb-3 text-[12px] text-[var(--text-dim)]">{translate(`play.diffDesc.${difficulty}`)}</p>

                <div ref={botListRef} className="max-h-[300px] overflow-y-auto pr-1" role="listbox" aria-label={translate('play.chooseBot')}>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {BOTS_BY_DIFFICULTY[difficulty].map((b) => {
                      const active = b.id === botId
                      return (
                        <button
                          key={b.id}
                          role="option"
                          aria-selected={active}
                          onClick={() => setBotId(b.id)}
                          className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-left transition-colors"
                          style={{
                            background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                            boxShadow: active ? 'inset 0 0 0 1px var(--accent-line)' : 'inset 0 0 0 1px transparent',
                          }}
                        >
                          <span
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
                            style={{ background: active ? 'var(--accent)' : 'var(--surface-3)', color: active ? 'var(--accent-contrast)' : 'var(--text-soft)' }}
                            aria-hidden
                          >
                            <Icon name={PERSONALITY_ICONS[b.personality ?? 'equilibre']} size={15} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline gap-1.5">
                              <span className="truncate text-[13px] font-semibold">{b.name}</span>
                              <span className="mono ml-auto text-[10px] text-[var(--text-dim)]">≈{b.elo}</span>
                            </span>
                            <span className="block truncate text-[11px] text-[var(--text-dim)]">{PERSONALITY_LABELS[b.personality ?? 'equilibre']} · {translate('play.level', { level: b.level })}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </section>
            )}

            <section className="card grid gap-5 sm:grid-cols-2">
              <div>
                <h2 className="mb-2 text-[14px] font-semibold">{translate('play.yourColor')}</h2>
                <div className="segmented w-full" role="group" aria-label={translate('play.yourColor')}>
                  {(['white', 'black', 'random'] as const).map((c) => (
                    <button key={c} className="flex-1" aria-pressed={colorChoice === c} onClick={() => setColorChoice(c)}>
                      {c === 'white' ? translate('play.white') : c === 'black' ? translate('play.black') : translate('play.random')}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h2 className="mb-2 text-[14px] font-semibold">{translate('play.timeControl')}</h2>
                <div className="segmented w-full" role="group" aria-label={translate('play.timeControl')}>
                  {TIME_CONTROLS.map((tc) => (
                    <button key={tc.id} className="flex-1" aria-pressed={tcId === tc.id} onClick={() => setTcId(tc.id)}>
                      {translate(tc.labelKey)}
                    </button>
                  ))}
                </div>
                {tcId === 'custom' && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-soft)]">
                    <input aria-label={translate('play.minutes')} type="number" min={1} max={120} className="input w-16 py-1.5" value={customBase} onChange={(e) => setCustomBase(Number(e.target.value) || 1)} />
                    <span>{translate('play.min')}</span>
                    <input aria-label={translate('play.increment')} type="number" min={0} max={60} className="input w-16 py-1.5" value={customInc} onChange={(e) => setCustomInc(Math.max(0, Number(e.target.value) || 0))} />
                    <span>{translate('play.secPerMove')}</span>
                  </div>
                )}
              </div>
              <div className="sm:col-span-2">
                <h2 className="mb-2 text-[14px] font-semibold">{translate('play.startPosition')}</h2>
                <select className="input max-w-sm" value={startId} onChange={(e) => setStartId(e.target.value)} aria-label={translate('play.startPosition')}>
                  {STARTS.map((s) => <option key={s.id} value={s.id}>{translate(s.labelKey)}</option>)}
                  {sharedStart && <option key={sharedStart.id} value={sharedStart.id}>{sharedStart.label}</option>}
                </select>
              </div>
            </section>

            {savedCurrent && confirmRestore && (
              <section className="card flex flex-wrap items-center gap-3" style={{ background: 'var(--accent-soft)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' }}>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px]" style={{ background: 'var(--surface)', color: 'var(--accent)' }} aria-hidden>
                  <Icon name="hourglass" size={17} />
                </span>
                <p className="min-w-0 flex-1 text-[13px]">
                  {translate('play.restoreSaved', { count: savedCurrent.moves.length, opponent: gameModeOf(savedCurrent) === 'duo' ? translate('play.twoPlayers') : translate('play.vs', { name: savedCurrent.botName }) })}
                </p>
                <div className="flex gap-2">
                  <Button variant="primary" onClick={restoreSaved}>{translate('play.resume')}</Button>
                  <Button onClick={() => setConfirmRestore(false)}>{translate('play.ignore')}</Button>
                </div>
              </section>
            )}
          </div>

          <aside className="space-y-3 lg:sticky lg:top-6 lg:self-start">
            <div className="card">
              <p className="label mb-3">{translate('play.yourOpponent')}</p>
              <div className="flex items-center gap-3">
                <span
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                  aria-hidden
                >
                  <Icon name={mode === 'duo' ? 'handshake' : 'knight'} size={21} />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-[17px] font-semibold leading-tight">
                    {mode === 'duo' ? translate('play.twoPlayers') : bot.name}
                  </p>
                  <p className="text-[11.5px] text-[var(--text-dim)]">
                    {mode === 'duo' ? translate('play.sameScreen') : translate('play.botMeta', { difficulty: translate(`puzzles.diff.${difficulty}`), level: bot.level, elo: bot.elo })}
                  </p>
                </div>
              </div>
              {mode !== 'duo' && (
                <p className="mt-3 text-[12px] leading-relaxed text-[var(--text-soft)]">
                  {bot.description}
                </p>
              )}
              {mode !== 'duo' && bot.personality && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-[var(--text-soft)]">
                  <Icon name={PERSONALITY_ICONS[bot.personality]} size={12} />
                  {PERSONALITY_LABELS[bot.personality]}
                </p>
              )}
            </div>

            <div className="card space-y-1.5 text-[12.5px]">
              <div className="flex justify-between gap-3"><span className="text-[var(--text-dim)]">{translate('play.modeLabel')}</span><span>{mode === 'bot' ? translate('play.vsBot') : translate('play.duo')}</span></div>
              <div className="flex justify-between gap-3"><span className="text-[var(--text-dim)]">{translate('play.color')}</span><span>{colorChoice === 'white' ? translate('play.white') : colorChoice === 'black' ? translate('play.black') : translate('play.random')}</span></div>
              <div className="flex justify-between gap-3"><span className="text-[var(--text-dim)]">{translate('play.timeControl')}</span><span className="text-right">{tcId === 'custom' ? `${customBase}+${customInc}` : translate(TIME_CONTROLS.find((tc) => tc.id === tcId)?.labelKey ?? 'play.tc.none')}</span></div>
              <div className="flex justify-between gap-3"><span className="text-[var(--text-dim)]">{translate('play.departure')}</span><span className="max-w-[60%] truncate text-right">{translate(STARTS.find((s) => s.id === startId)?.labelKey ?? 'play.start.start')}</span></div>
              <div className="flex justify-between gap-3 border-t border-[var(--border)] pt-1.5"><span className="text-[var(--text-dim)]">{translate('play.engine')}</span><span className="max-w-[62%] truncate text-right">{engineStatus.checking ? translate('play.detecting') : engineStatus.displayName}</span></div>
            </div>

            <button className="btn-primary w-full py-2.5" onClick={startGame}>
              <Icon name="play" size={15} /> {translate('play.start')}
            </button>
            {selectedBotIsExternal && (
              <p className="px-1 text-[10.5px] leading-relaxed text-[var(--text-dim)]">
                {translate('play.externalNote')}
              </p>
            )}
          </aside>
        </div>
      </div>
    )
  }


  const topColor: Color = playerColor === 'white' ? 'black' : 'white'
  const topLabel = duo ? translate('play.player2') : bot.name
  const visibleChat = chat
  const bottomLabel = duo ? translate('play.player1') : translate('play.you')
  const clockActive = (side: 'w' | 'b') => phase === 'playing' && !paused && !endInfo && gameRef.current.turn() === side
  const sideName = (color: Color) => (color === 'white' ? translate('play.blancs') : translate('play.noirs'))
  const capturedFor = (color: Color) => (color === 'white' ? material.byWhite : material.byBlack)
  const capturedColorFor = (color: Color): 'w' | 'b' => (color === 'white' ? 'b' : 'w')
  const materialAdvantage = (color: Color) => Math.max(0, color === 'white' ? boardMaterial : -boardMaterial)
  const theory = bookAt(fen)
  const canPlayTheory = (duo || gameRef.current.turn() === (playerColor === 'white' ? 'w' : 'b')) && atLive
  const moveNumber = Math.ceil(moves.length / 2)
  // Le chat de partie passe toujours par la mini-IA locale : aucun modèle de
  // langage n'est interrogé dans le fil de discussion.
  const aiStatus = {
    text: translate('play.aiStatus'),
    color: 'var(--ok)',
    tip: translate('play.aiTip'),
  }

  return (
    <div className="play-layout grid gap-3 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_336px]">
      <div className="min-w-0">
        <div className="mx-auto flex w-full max-w-[560px] flex-col gap-1.5 sm:gap-2">
          {/* Barre du haut */}
          <div className={`player-bar ${clockActive(topColor === 'white' ? 'w' : 'b') ? 'active' : ''}`}>
            <span className="avatar" aria-hidden>
              <Icon name={duo ? 'user' : 'knight'} size={15} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold leading-tight sm:text-[13px]">{topLabel}</span>
              <span className="block text-[10px] text-[var(--text-dim)] sm:text-[10.5px]">{sideName(topColor)}{!duo ? ` · ≈${bot.elo}` : ''}</span>
            </span>
            {thinking && (
              <span className="hidden items-center gap-1.5 text-[10.5px] text-[var(--accent)] sm:flex" role="status">
                <span className="pulse-dot" aria-hidden /> {translate('play.thinking')}
              </span>
            )}
            <MaterialDiff captured={capturedFor(topColor)} advantage={materialAdvantage(topColor)} capturedColor={capturedColorFor(topColor)} compact />
            <Clock remainingMs={topColor === 'white' ? clocks.whiteMs : clocks.blackMs} active={clockActive(topColor === 'white' ? 'w' : 'b')} label="haut" />
          </div>

          {/* Échiquier */}
          {!atLive && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] px-2.5 py-1.5 text-[11.5px]"
              style={{ background: 'var(--accent-soft)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' }}
              role="status"
            >
              <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--accent)' }}>
                <Icon name="book" size={12} /> {translate('play.history', { ply: viewPly, total: moves.length })}
              </span>
              <button className="chip chip-accent" onClick={() => nav(moves.length)}>
                <Icon name="last" size={11} /> {translate('play.backToLive')}
              </button>
            </div>
          )}
          <div className={`flex items-stretch gap-2 ${atLive ? '' : 'is-reviewing'}`}>
            {settings.showEvalBar && (
              <EvalBar scoreCp={liveEval?.scoreCp ?? null} mateIn={liveEval?.mateIn ?? null} />
            )}
            <Board
              fen={shownFen}
              orientation={orientation}
              showCoordinates={settings.showCoordinates}
              showLegalMoves={settings.showLegalMoves}
              interactiveSides={interactiveSides}
              onMove={handlePlayerMove}
              lastMove={lastMoveUci}
              highlightMove={botHint}
              pendingPromotion={pendingPromotion}
              onPromotionNeeded={handlePromotionNeeded}
              onPromotionChoice={handlePromotionChoice}
              onPromotionCancel={() => setPendingPromotion(null)}
              blindfold={blindfold}
              arrows={arrows}
              marks={marks}
              annotateTool={annotateTool}
              onAnnotateArrow={(from, to) => setArrows((prev) => [...prev, { from, to, color: annotateColor }])}
              onAnnotateMark={(square) => setMarks((prev) => (
                prev.some((m) => m.square === square)
                  ? prev.filter((m) => m.square !== square)
                  : [...prev, { square, color: annotateColor }]
              ))}
            />
          </div>

          {/* Barre du bas */}
          <div className={`player-bar ${clockActive(playerColor === 'white' ? 'w' : 'b') ? 'active' : ''}`}>
            <span className="avatar" aria-hidden>
              <Icon name="user" size={15} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold leading-tight sm:text-[13px]">{bottomLabel}</span>
              <span className="block text-[10px] text-[var(--text-dim)] sm:text-[10.5px]">{sideName(playerColor)}</span>
            </span>
            {playBadges.size > 0 && (
              <span className="hidden items-center gap-1 text-[10.5px] text-[var(--text-dim)] sm:flex">
                {translate('play.lastMoveBadge')} <MoveBadge classification={Array.from(playBadges.values()).slice(-1)[0]} size="sm" />
              </span>
            )}
            <MaterialDiff captured={capturedFor(playerColor)} advantage={materialAdvantage(playerColor)} capturedColor={capturedColorFor(playerColor)} compact />
            <Clock remainingMs={playerColor === 'white' ? clocks.whiteMs : clocks.blackMs} active={clockActive(playerColor === 'white' ? 'w' : 'b')} label="bas" />
          </div>

          {/* Statut + navigation */}
          <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5 px-1 sm:gap-2 sm:px-2">
            <p className="flex items-center gap-2 text-[12.5px] text-[var(--text-soft)]" role="status">
              <span className="pulse-dot" aria-hidden style={{ background: paused || endInfo ? 'var(--text-dim)' : 'var(--ok)' }} />
              {endInfo ? endInfo.title : status.text || translate(gameRef.current.turn() === 'w' ? 'play.turnWhite' : 'play.turnBlack')}
              <span className="text-[var(--text-dim)]">{translate('play.moveNumber', { n: moveNumber })}</span>
              {opening && <span className="chip chip-accent hidden sm:inline-flex">{opening}</span>}
              {correspondence && mode === 'duo' && <span className="chip hidden sm:inline-flex">{translate('play.corrChip')}</span>}
              {settings.focusMode && <span className="chip hidden sm:inline-flex">{translate('play.focusMode')}</span>}
              {settings.moveTiming && lastMoveMs != null && (
                <span
                  className="chip hidden sm:inline-flex"
                  title={translate('play.moveTimingTip')}
                >
                  <Icon name="clock" size={12} /> {formatMoveSeconds(lastMoveMs)}
                </span>
              )}
              {settings.fulguranceTelemetry && fulguranceStats && (
                <span
                  className="chip hidden sm:inline-flex"
                  title={translate('play.fulguranceTip')}
                >
                  {translate('play.fulgurance', { positions: fulguranceStats.positionsPrecomputed, instant: fulguranceStats.instantPlays })}
                </span>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-1" role="navigation" aria-label={translate('play.navAria')}>
              <button
                type="button"
                className="undo-btn mr-0.5"
                onClick={takeback}
                disabled={!canUndo}
                aria-label={translate('play.undoAria')}
                data-tip={translate('play.undoTip')}
              >
                <Icon name="undo" size={14} /> <span className="hidden sm:inline">{translate('play.undo')}</span>
              </button>
              <button className="icon-btn hidden sm:inline-flex" onClick={() => nav(0)} aria-label={translate('play.firstMove')}><Icon name="first" size={15} /></button>
              <button className="icon-btn" onClick={() => nav(viewPly - 1)} aria-label={translate('play.prevMove')}><Icon name="left" size={15} /></button>
              <button className="icon-btn" onClick={() => nav(viewPly + 1)} aria-label={translate('play.nextMove')}><Icon name="right" size={15} /></button>
              <button className="icon-btn hidden sm:inline-flex" onClick={() => nav(moves.length)} aria-label={translate('play.lastMoveAria')}><Icon name="last" size={15} /></button>
              <span className="mx-1 hidden h-4 w-px bg-[var(--border)] sm:block" aria-hidden />
              <button className="icon-btn hidden sm:inline-flex" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))} aria-label={translate('play.flipAria')} data-tip={translate('play.flipTip')}><Icon name="flip" size={15} /></button>
              <button className="icon-btn hidden sm:inline-flex" aria-pressed={blindfold} onClick={() => setBlindfold((b) => !b)} aria-label={translate('play.blindAria')} data-tip={translate('play.blindTip')}><Icon name={blindfold ? 'eyeOff' : 'eye'} size={15} /></button>
              {/* Zen visible aussi sur mobile : en mode zen la coque (barre
                  d'onglets, en-tête, panneau latéral) est masquée, ce bouton
                  de la barre de partie est le seul moyen de sortir. */}
              <button className="icon-btn" aria-pressed={zen} onClick={() => setZen((z) => !z)} aria-label={translate('play.zenAria')} data-tip={translate('play.zenTip')}><Icon name="monitor" size={15} /></button>
              {/* Sortie du mode focus : la coque est masquée pendant la partie,
                  ce contrôle reste visible (aussi sur mobile) pour désactiver
                  le réglage sans attendre la fin de partie. */}
              {settings.focusMode && phase === 'playing' && (
                <button
                  type="button"
                  className="icon-btn"
                  aria-pressed
                  onClick={() => setSetting('focusMode', false)}
                  aria-label={translate('play.quitFocus')}
                  data-tip={translate('play.quitFocus')}
                >
                  <Icon name="compass" size={15} />
                </button>
              )}
              <button className="icon-btn" aria-pressed={paused} onClick={() => setPaused((p) => !p)} aria-label={paused ? translate('play.resume') : translate('play.pause')}><Icon name={paused ? 'play' : 'pause'} size={15} /></button>
              <span className="mx-1 h-4 w-px bg-[var(--border)]" aria-hidden />
              <button
                type="button"
                className="icon-btn"
                aria-pressed={annotateTool === 'fleche'}
                onClick={() => setAnnotateTool((t) => (t === 'fleche' ? null : 'fleche'))}
                aria-label={translate('play.arrowTool')}
                data-tip={translate('play.arrowTip')}
              >
                <Icon name="pen" size={15} />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-pressed={annotateTool === 'cercle'}
                onClick={() => setAnnotateTool((t) => (t === 'cercle' ? null : 'cercle'))}
                aria-label={translate('play.circleTool')}
                data-tip={translate('play.circleTip')}
              >
                <Icon name="circle" size={15} />
              </button>
              {annotateTool && (
                <>
                  {ANNOTATE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className="h-4 w-4 shrink-0 rounded-full"
                      style={{ background: c, boxShadow: annotateColor === c ? '0 0 0 2px var(--bg), 0 0 0 4px var(--accent)' : 'none' }}
                      aria-label={translate('play.colorAria', { color: c })}
                      aria-pressed={annotateColor === c}
                      onClick={() => setAnnotateColor(c)}
                    />
                  ))}
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => { setArrows([]); setMarks([]) }}
                    aria-label={translate('play.clearAnnotations')}
                    data-tip={translate('play.clearAnnotations')}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </>
              )}
            </div>
          </div>

        </div>
      </div>

      <aside className="play-aside card flex flex-col gap-3 lg:sticky lg:top-6 lg:self-start">
        <div
          className="segmented w-full"
          role="tablist"
          aria-label={translate('play.panelAria')}
          onKeyDown={(e) => {
            // Pattern ARIA des onglets : flèches (avec bouclage), Home/End.
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return
            e.preventDefault()
            const next: 'coups' | 'options' =
              e.key === 'Home' ? 'coups'
              : e.key === 'End' ? 'options'
              : panelTab === 'coups' ? 'options' : 'coups'
            setPanelTab(next)
            document.getElementById(`play-tab-${next}`)?.focus()
          }}
        >
          <button id="play-tab-coups" className="flex-1" role="tab" aria-selected={panelTab === 'coups'} aria-controls="play-panel-coups" tabIndex={panelTab === 'coups' ? 0 : -1} onClick={() => setPanelTab('coups')}>
            <span className="inline-flex items-center gap-1.5"><Icon name="book" size={13} /> {translate('play.moves')}</span>
          </button>
          <button id="play-tab-options" className="flex-1" role="tab" aria-selected={panelTab === 'options'} aria-controls="play-panel-options" tabIndex={panelTab === 'options' ? 0 : -1} onClick={() => setPanelTab('options')}>
            <span className="inline-flex items-center gap-1.5"><Icon name="gear" size={13} /> {translate('play.options')}</span>
          </button>
        </div>

        {panelTab === 'coups' && (
          <div role="tabpanel" id="play-panel-coups" aria-labelledby="play-tab-coups" className="min-h-0">
            <div className="mb-1.5 flex items-center justify-between">
              <p className="label">{translate('play.currentGame')}</p>
              <span className="chip">{tcRef.current.label}</span>
            </div>
            {theory.moves.length > 0 && (
              <div className="mb-2 rounded-[10px] px-2.5 py-2" style={{ background: 'var(--accent-soft)' }}>
                <p className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold" style={{ color: 'var(--accent)' }}>
                  <span>{translate('play.theory')}{theory.name ? ` · ${theory.name}` : ''}</span>
                  <span className="font-normal opacity-70">{translate('play.localBook')}</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {theory.moves.map((m) => (
                    <button
                      key={m.uci}
                      className="chip chip-accent"
                      disabled={!canPlayTheory}
                      onClick={() => handlePlayerMove(m.uci)}
                      title={canPlayTheory ? translate('play.playMove', { san: m.san }) : translate('play.waitTurn')}
                    >
                      {m.san}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <MoveHistory moves={moves} currentPly={viewPly} onSelect={nav} badges={playBadges} />
            <div className="mt-3 hidden items-center justify-between border-t border-[var(--border)] pt-2.5 text-[10.5px] text-[var(--text-dim)] sm:flex">
              <span>{translate('play.shortcuts')}</span>
            </div>
          </div>
        )}

        {panelTab === 'options' && (
          <div role="tabpanel" id="play-panel-options" aria-labelledby="play-tab-options" className="space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}><Icon name="flip" size={14} /> {translate('play.flip')}</Button>
              <Button onClick={() => setPaused((p) => !p)}><Icon name={paused ? 'play' : 'pause'} size={14} /> {paused ? translate('play.resume') : translate('play.pause')}</Button>
              {!duo && <Button onClick={offerDraw}><Icon name="handshake" size={14} /> {translate('play.offerDraw')}</Button>}
              <Button onClick={askHint} loading={hintLoading}><Icon name="bulb" size={14} /> {translate('play.hint')}</Button>
              {settings.advancedAIMoveExplanation && modeRef.current === 'bot' && (
                <Button
                  onClick={explainLastMove}
                  disabled={moves.length === 0}
                  loading={moveExplanation?.status === 'loading'}
                >
                  <Icon name="bulb" size={14} /> {translate('play.explainLast')}
                </Button>
              )}
              <Button onClick={takeback} disabled={!canUndo}><Icon name="undo" size={14} /> {translate('play.undoMove')}</Button>
              <Button onClick={exportCurrentPgn}><Icon name="download" size={14} /> {translate('play.exportPgn')}</Button>
              <Button onClick={copyFen}><Icon name="copy" size={14} /> {translate('play.copyFen')}</Button>
              <Button onClick={sharePosition}><Icon name="link" size={14} /> {translate('play.sharePosition')}</Button>
              <Button onClick={copyPgn}><Icon name="copy" size={14} /> {translate('play.copyPgn')}</Button>
            </div>
            {settings.advancedAIMoveExplanation && modeRef.current === 'bot' && moveExplanation && (
              <div
                className="rounded-[10px] px-2.5 py-2 text-[11.5px] leading-relaxed"
                style={{ background: 'var(--surface-2)', boxShadow: 'inset 0 0 0 1px var(--border)' }}
                role="region"
                aria-label={translate('play.explanationAria')}
              >
                <p className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-semibold" style={{ color: 'var(--accent)' }}>
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="bulb" size={11} /> {translate('play.lastMoveIs', { san: moves[moveExplanation.ply - 1] ?? '' })}
                  </span>
                  <span className="font-normal text-[var(--text-dim)]">
                    {moveExplanation.status === 'loading'
                      ? translate('play.miniEnrich')
                      : moveExplanation.source === 'llm' ? translate('play.synthesisModel') : translate('play.localMini')}
                  </span>
                </p>
                <p className="text-[var(--text-soft)]">{moveExplanation.text}</p>
                {moveExplanation.status === 'loading' && (
                  <p role="status" className="mt-1 text-[10.5px] italic text-[var(--text-dim)]">
                    {translate('play.aiRefinesExplanation')}
                  </p>
                )}
              </div>
            )}
            <div className="grid grid-cols-1 gap-2 border-t border-[var(--border)] pt-3 sm:grid-cols-2">
              <Button onClick={() => setZen((z) => !z)} aria-pressed={zen}>
                <Icon name="monitor" size={14} /> {zen ? translate('play.quitZen') : translate('play.zenAria')}
              </Button>
              <Button onClick={() => setBlindfold((b) => !b)} aria-pressed={blindfold}>
                <Icon name={blindfold ? 'eyeOff' : 'eye'} size={14} /> {blindfold ? translate('play.showPieces') : translate('play.blindAria')}
              </Button>
            </div>
            <div className="border-t border-[var(--border)] pt-3">
              <div className="grid gap-2">
                <Button onClick={() => setConfirmAction('newgame')}><Icon name="refresh" size={14} /> {translate('play.newGameBtn')}</Button>
                <Button variant="danger" onClick={requestAbandon} disabled={Boolean(endInfo) || phase !== 'playing'}><Icon name="flag" size={14} /> {translate('play.resign')}</Button>
              </div>
            </div>
            {savedCurrent && (
              <p className="text-[10.5px] leading-relaxed text-[var(--text-dim)]">{translate('play.autosave')}</p>
            )}
          </div>
        )}

        {/* Chat toujours visible, quel que soit le mode. */}
        <div className="border-t border-[var(--border)] pt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Icon name="chat" size={14} />
              <span className="text-[12px] font-semibold">
                {duo ? translate('play.discussion') : botRef.current.name}
              </span>
            </div>
          </div>
          <p
            className="mb-1.5 inline-flex items-center gap-1.5 text-[10.5px] text-[var(--text-dim)]"
            title={aiStatus.tip}
            role="status"
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: aiStatus.color }}
              aria-hidden
            />
            {aiStatus.text}
          </p>
          {postGameSummary && (
            <div
              className="mb-2 rounded-[10px] px-2.5 py-2 text-[11.5px] leading-relaxed"
              style={{ background: 'var(--accent-soft)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' }}
              role="region"
              aria-label={translate('play.summaryAria')}
            >
              <p className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-semibold" style={{ color: 'var(--accent)' }}>
                <span className="inline-flex items-center gap-1.5"><Icon name="sparkles" size={11} /> {translate('play.summaryTitle')}</span>
                <span className="font-normal text-[var(--text-dim)]">
                  {postGameSummary.status === 'loading'
                    ? translate('play.miniEnrich')
                    : postGameSummary.source === 'llm' ? translate('play.synthesisModel') : translate('play.localMini')}
                </span>
              </p>
              <p className="text-[var(--text-soft)]">{postGameSummary.text}</p>
              {postGameSummary.status === 'loading' && (
                <p role="status" className="mt-1 text-[10.5px] italic text-[var(--text-dim)]">
                  {translate('play.aiRefinesSummary')}
                </p>
              )}
            </div>
          )}
          <div ref={chatScrollRef} className="max-h-48 space-y-1.5 overflow-y-auto pr-1 text-[12.5px]" aria-live="polite">
            {visibleChat.length === 0 && (
              <p className="py-1 text-[12px] text-[var(--text-dim)]">
                {duo ? translate('play.chatDuoEmpty') : translate('play.chatBotEmpty')}
              </p>
            )}
            {visibleChat.map((m, i) => {
              const speaker = m.who === 'player' ? translate('play.you') : botRef.current.name
              const color = m.who === 'player' ? 'var(--accent)' : 'var(--text)'
              return (
                <p key={m.ts + '-' + i} className="leading-snug">
                  <span className="font-semibold" style={{ color }}>{speaker}</span>{' '}
                  <span className="text-[var(--text-soft)]">{m.text}</span>
                </p>
              )
            })}
          </div>
          <form
            className="mt-2 flex gap-1.5"
            onSubmit={(e) => { e.preventDefault(); const t = chatInput.trim(); if (!t) return; addPlayerMsg(t); setChatInput('') }}
          >
            <input
              className="input flex-1"
              value={chatInput}
              placeholder={duo ? translate('play.writeMessage') : translate('play.writeTo', { name: botRef.current.name })}
              aria-label={translate('play.messageAria')}
              onChange={(e) => setChatInput(e.target.value)}
            />
            <Button type="submit" aria-label={translate('play.send')}><Icon name="right" size={14} /></Button>
          </form>
        </div>
      </aside>

      <ConfirmDialog
        open={confirmAction === 'abandon'}
        title={translate('play.resignConfirmTitle')}
        message={translate('play.resignConfirmMsg')}
        confirmLabel={translate('play.resignConfirmLabel')}
        onConfirm={abandon}
        onCancel={() => setConfirmAction(null)}
      />
      <ConfirmDialog
        open={confirmAction === 'newgame'}
        title={translate('play.newGameConfirmTitle')}
        message={translate('play.newGameConfirmMsg')}
        confirmLabel={translate('play.continue')}
        onConfirm={() => { setConfirmAction(null); setCurrentGame(null); resetPostGameSummary(); resetMoveExplanation(); setEndInfo(null); setEndModalOpen(false); setPhase('setup') }}
        onCancel={() => setConfirmAction(null)}
      />

      <GameEndModal
        open={endModalOpen && Boolean(endInfo)}
        title={endInfo?.title ?? ''}
        detail={endInfo?.detail ?? ''}
        moveCount={moves.length}
        onReplay={() => { setEndInfo(null); setEndModalOpen(false); resetPostGameSummary(); resetMoveExplanation(); setPhase('setup') }}
        onClose={() => setEndModalOpen(false)}
        onReview={() => { setEndModalOpen(false); setReviewOpen(true) }}
      />
      <GameReviewModal
        open={reviewOpen}
        moves={moves}
        startFen={startFenRef.current ?? undefined}
        analyze={async (fen) => {
          try {
            return await analyzeFast(fen, 200)
          } catch {
            return null
          }
        }}
        onSelectMove={(ply) => { setReviewOpen(false); nav(ply) }}
        onClose={() => setReviewOpen(false)}
      />
    </div>
  )
}


function viewFen(moves: string[], ply: number, liveFen: string, atLive: boolean, startFen: string | null): string {
  if (atLive) return liveFen
  const g = startFen ? new Chess(startFen) : new Chess()
  for (let i = 0; i < ply; i++) {
    try { g.move(moves[i]) } catch { break }
  }
  return g.fen()
}
