import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AdvancedAIControl,
  IDLE_LLM_VIEW,
  LOCAL_LLM_WEIGHT_MB,
  type LocalLLMView,
} from '../chat/AdvancedAIControl'
import {
  LLM_MAX_REPLY_CHARS,
  buildPersonaMessages,
  buildPersonaSystemPrompt,
  cleanLLMReply,
  describeGameContext,
  formatEval,
  type ChatEntry,
  type PersonaContext,
} from '../chat/llmPersona'
import { modelLabelOf, normalizeLocalLLMStatus } from '../chat/llmStatus'

// Contrats de comportement du contrôle d'activation de l'IA avancée et du
// prompt de personnalité : aucune dépendance au rendu visuel ni au modèle réel.

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function render(element: Parameters<Root['render']>[0]) {
  await act(async () => {
    root.render(element)
    await sleep(20)
  })
}

async function click(el: Element | null) {
  expect(el).toBeTruthy()
  await act(async () => {
    ;(el as HTMLElement).click()
    await sleep(0)
  })
}

function mountControl(view: LocalLLMView, handlers?: Partial<{ onActivate: () => void; onRetry: () => void; onDisable: () => void }>) {
  const onActivate = handlers?.onActivate ?? vi.fn()
  const onRetry = handlers?.onRetry ?? vi.fn()
  const onDisable = handlers?.onDisable ?? vi.fn()
  return {
    onActivate,
    onRetry,
    onDisable,
    element: createElement(AdvancedAIControl, {
      view,
      modelLabel: 'Qwen 0.5B',
      onActivate,
      onRetry,
      onDisable,
    }),
  }
}

const byText = (label: string) =>
  Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined

describe('AdvancedAIControl — activation explicite', () => {
  it('reste inactif et n’appelle rien sans clic, en expliquant le poids et le cache', async () => {
    const { element, onActivate, onRetry, onDisable } = mountControl(IDLE_LLM_VIEW)
    await render(element)

    expect(onActivate).not.toHaveBeenCalled()
    expect(onRetry).not.toHaveBeenCalled()
    expect(onDisable).not.toHaveBeenCalled()

    const button = byText('Activer le modèle de synthèse')!
    expect(button).toBeTruthy()
    expect(button.disabled).toBe(false)
    expect(host.textContent).toContain('Modèle de synthèse')
    expect(host.textContent).toContain(`${LOCAL_LLM_WEIGHT_MB} Mo`)
    expect(host.textContent).toMatch(/une seule fois/i)
    expect(host.textContent).toMatch(/cache/i)
    expect(host.textContent).toMatch(/Rien n'est téléchargé avant votre clic/i)
    expect(host.textContent).toMatch(/résumé de fin de partie/i)
    expect(host.textContent).toMatch(/explication du dernier coup/i)
    // Le chat de partie n'est jamais mentionné comme utilisant le modèle local.
    expect(host.textContent).not.toMatch(/chat de partie.*enrichis/i)
    // Aucun bouton de repli n'est proposé tant qu'aucune erreur n'existe.
    expect(byText('Réessayer')).toBeUndefined()
    expect(byText('Désactiver')).toBeUndefined()
  })

  it('déclenche onActivate une seule fois au clic', async () => {
    const { element, onActivate } = mountControl(IDLE_LLM_VIEW)
    await render(element)
    await click(byText('Activer le modèle de synthèse') ?? null)
    expect(onActivate).toHaveBeenCalledTimes(1)
  })

  it('affiche la progression du téléchargement sans bouton d’action', async () => {
    const { element, onActivate } = mountControl({ phase: 'downloading', progress: 0.42, error: null })
    await render(element)

    const bar = host.querySelector('[role="progressbar"]')
    expect(bar).not.toBeNull()
    expect(bar!.getAttribute('aria-valuenow')).toBe('42')
    expect(host.textContent).toContain('Téléchargement 42 %')
    expect(host.textContent).toMatch(/unique/i)
    expect(host.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(byText('Activer le modèle de synthèse')).toBeUndefined()
    expect(byText('Réessayer')).toBeUndefined()
    await click(host.querySelector('[role="progressbar"]'))
    expect(onActivate).not.toHaveBeenCalled()
  })

  it('annonce le chargement en mémoire quand le poids est déjà en cache', async () => {
    const { element } = mountControl({ phase: 'loading', progress: null, error: null })
    await render(element)

    const bar = host.querySelector('[role="progressbar"]')
    expect(bar).not.toBeNull()
    expect(bar!.getAttribute('aria-valuenow')).toBeNull()
    expect(host.textContent).toContain('Chargement…')
    expect(host.textContent).toMatch(/aucun nouveau téléchargement/i)
  })

  it('affiche l’état prêt et permet de désactiver le modèle', async () => {
    const { element, onDisable, onActivate } = mountControl({ phase: 'ready', progress: null, error: null })
    await render(element)

    expect(host.textContent).toContain('Prête')
    expect(host.querySelector('[role="status"]')!.textContent).toMatch(/enrichis sur votre appareil/i)
    expect(host.querySelector('[role="status"]')!.textContent).toMatch(/Le chat de partie reste assuré par la mini-IA/i)
    expect(byText('Activer le modèle de synthèse')).toBeUndefined()
    await click(byText('Désactiver') ?? null)
    expect(onDisable).toHaveBeenCalledTimes(1)
    expect(onActivate).not.toHaveBeenCalled()
  })

  it('montre l’erreur et propose de réessayer, avec le repli mini-IA annoncé', async () => {
    const { element, onRetry } = mountControl({ phase: 'error', progress: null, error: 'réseau indisponible' })
    await render(element)

    const alert = host.querySelector('[role="alert"]')
    expect(alert).not.toBeNull()
    expect(alert!.textContent).toContain('réseau indisponible')
    expect(host.textContent).toMatch(/mini-IA locale répond/i)
    await click(byText('Réessayer') ?? null)
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})

const botContext: PersonaContext = {
  mode: 'bot',
  personaName: 'Ada',
  personality: 'tactique',
  opening: 'Défense française',
  lastSan: 'exd5',
  classification: 'erreur',
  evalCp: 320,
  botColor: 'black',
  outcome: null,
  history: ['e4', 'e6', 'd4', 'd5', 'exd5'],
}

describe('llmPersona — prompt de personnalité et contexte', () => {
  it('décrit le contexte de partie en français, évaluation signée et virgule décimale', () => {
    expect(formatEval(320)).toBe('+3,2')
    expect(formatEval(-210)).toBe('-2,1')
    expect(formatEval(0)).toBe('0,0')
    const lines = describeGameContext(botContext)
    expect(lines.join(' ')).toContain('Défense française')
    expect(lines.join(' ')).toContain('exd5 (erreur)')
    expect(lines.join(' ')).toContain('+3,2')
    expect(lines.join(' ')).toContain('Noirs')
    expect(lines.join(' ')).toContain('exd5.')
  })

  it('construit un prompt système à la personnalité du bot, borné et en français', () => {
    const prompt = buildPersonaSystemPrompt(botContext)
    expect(prompt).toContain('Ada')
    expect(prompt).toContain('adversaire')
    expect(prompt).toMatch(/Ton :.*combinaisons/)
    expect(prompt).toMatch(/français/)
    expect(prompt).toContain('Défense française')
    expect(prompt).toContain('exd5 (erreur)')
    expect(prompt).not.toContain('undefined')
    for (const personality of ['agressif', 'positionnel', 'defensif', 'creatif', 'romantique', 'scientifique', 'contre'] as const) {
      const p = buildPersonaSystemPrompt({ ...botContext, personality })
      expect(p.length).toBeLessThan(1200)
    }
    // Le ton change réellement avec la personnalité.
    expect(buildPersonaSystemPrompt({ ...botContext, personality: 'agressif' }))
      .not.toBe(buildPersonaSystemPrompt({ ...botContext, personality: 'defensif' }))
  })

  it('adopte la voix du coach en mode coach ou duo', () => {
    const prompt = buildPersonaSystemPrompt({
      ...botContext,
      mode: 'coach',
      personaName: 'Maestro',
      personality: 'positionnel',
      coachStyle: 'positionnel',
      coachTagline: 'La structure avant tout',
    })
    expect(prompt).toContain('coach')
    expect(prompt).toContain('La structure avant tout')
    expect(prompt).toMatch(/pédagogique|progresser/)
  })

  it('assemble system + historique borné + message du joueur', () => {
    const history: ChatEntry[] = [
      { who: 'player', text: 'Bonjour' },
      { who: 'bot', text: 'Bonne partie !' },
      { who: 'player', text: 'x'.repeat(500) },
      { who: 'bot', text: '   ' },
      { who: 'coach', text: 'Concentre-toi.' },
      { who: 'bot', text: 'Un' },
      { who: 'player', text: 'Deux' },
      { who: 'bot', text: 'Trois' },
    ]
    const messages = buildPersonaMessages(botContext, history, 'Qui a l’avantage ?')
    expect(messages[0].role).toBe('system')
    expect(messages[0].content).toContain('Ada')
    const rest = messages.slice(1)
    expect(rest).toHaveLength(6)
    expect(rest[rest.length - 1]).toEqual({ role: 'user', content: 'Qui a l’avantage ?' })
    expect(rest.every((m) => m.content.length <= 300 && m.content.trim().length > 0)).toBe(true)
    expect(rest[0].content).toMatch(/^x+…$/)
    // Le message vide est ignoré ; coach et bot parlent avec la même voix.
    expect(rest.slice(0, -1).map((m) => m.role)).toEqual(['user', 'assistant', 'assistant', 'user', 'assistant'])
    // Sans message joueur, aucun tour « user » vide n'est ajouté.
    expect(buildPersonaMessages(botContext, history, '   ').slice(-1)[0].role).not.toBe('user')
  })

  it('nettoie la sortie brute du modèle et retombe sur vide si inexploitable', () => {
    expect(cleanLLMReply('  Ada : Belle attaque !  ', 'Ada')).toBe('Belle attaque !')
    expect(cleanLLMReply('« Bonne chance pour la suite. »')).toBe('Bonne chance pour la suite.')
    expect(cleanLLMReply('*sourire* Tu joues bien.')).toBe('Tu joues bien.')
    expect(cleanLLMReply('   ')).toBe('')
    expect(cleanLLMReply('***')).toBe('')
    const long = cleanLLMReply(`${'mot '.repeat(150)}fin`)
    expect(long.length).toBeLessThanOrEqual(LLM_MAX_REPLY_CHARS)
    expect(long.endsWith('…')).toBe(true)
    expect(long.endsWith(' …')).toBe(false)
  })

  it('épingle le FEN et les consignes strictes dans le prompt système', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    const prompt = buildPersonaSystemPrompt({ ...botContext, fen })
    expect(prompt).toContain(`Position (FEN) : ${fen}.`)
    expect(prompt).toContain('Utilise seulement les faits fournis (FEN, dernier coup, évaluation, coup suggéré)')
    expect(prompt).toContain('Ne propose jamais d’autre coup que le coup suggéré par le moteur')
    expect(prompt).toContain('sans suggestion, ne donne aucun coup précis')
    expect(prompt).toContain('Ne réponds jamais par un seul mot')
    expect(prompt).toContain('Reste strictement sur les échecs et la partie en cours')
    // Sans suggestion, aucune ligne n'autorise le modèle à inventer un coup.
    expect(prompt).not.toContain('Le moteur a validé')
    expect(prompt).not.toContain('Coup suggéré par le moteur')
  })

  it('injecte le coup suggéré validé et impose de le citer sans en proposer d’autre', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const prompt = buildPersonaSystemPrompt({
      ...botContext,
      fen,
      suggestion: { uci: 'g1f3', san: 'Nf3' },
    })
    expect(prompt).toContain('Coup suggéré par le moteur : Nf3.')
    expect(prompt).toContain('Le moteur a validé le coup légal Nf3 pour la position actuelle')
    expect(prompt).toContain('cite ce coup dans ta réponse et ne propose aucun autre coup')
    expect(prompt).toContain(`Position (FEN) : ${fen}.`)

    // Repli sur l'UCI quand le SAN est absent.
    const uciOnly = buildPersonaSystemPrompt({
      ...botContext,
      suggestion: { uci: 'e2e4', san: '' },
    })
    expect(uciOnly).toContain('Coup suggéré par le moteur : e2e4.')
    expect(uciOnly).toContain('Le moteur a validé le coup légal e2e4')
  })

  it('transmet FEN, suggestion et consignes strictes dans les messages du prompt', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const messages = buildPersonaMessages(
      { ...botContext, fen, suggestion: { uci: 'e2e4', san: 'e4' } },
      [],
      'Un conseil ?',
    )
    expect(messages[0].role).toBe('system')
    expect(messages[0].content).toContain(`Position (FEN) : ${fen}.`)
    expect(messages[0].content).toContain('Coup suggéré par le moteur : e4.')
    expect(messages[0].content).toContain('Le moteur a validé le coup légal e4')
    expect(messages[0].content).toContain('Ne propose jamais d’autre coup que le coup suggéré par le moteur')
    expect(messages[messages.length - 1]).toEqual({ role: 'user', content: 'Un conseil ?' })
  })
})

describe('llmStatus — état réel de localLLM vers la vue de l’interface', () => {
  it('distingue téléchargement (progression < 1) et chargement en mémoire', () => {
    expect(normalizeLocalLLMStatus({ status: 'loading', progress: 0.4, file: 'onnx/model_q4f16.onnx', device: null, error: null }))
      .toEqual({ phase: 'downloading', progress: 0.4, error: null })
    expect(normalizeLocalLLMStatus({ status: 'loading', progress: 0, file: null, device: null, error: null }))
      .toEqual({ phase: 'downloading', progress: 0, error: null })
    expect(normalizeLocalLLMStatus({ status: 'loading', progress: 1, file: null, device: null, error: null }))
      .toEqual({ phase: 'loading', progress: null, error: null })
    expect(normalizeLocalLLMStatus({ status: 'loading', progress: null, file: null, device: null, error: null }))
      .toEqual({ phase: 'loading', progress: null, error: null })
  })

  it('mappe ready, idle, error et unsupported sans jamais annoncer prêt par défaut', () => {
    expect(normalizeLocalLLMStatus({ status: 'ready', progress: 1, file: null, device: 'webgpu', error: null }))
      .toEqual({ phase: 'ready', progress: null, error: null })
    expect(normalizeLocalLLMStatus({ status: 'idle', progress: null, file: null, device: null, error: null }))
      .toEqual(IDLE_LLM_VIEW)
    expect(normalizeLocalLLMStatus({ status: 'error', progress: null, file: null, device: null, error: 'Quota insuffisant.' }))
      .toEqual({ phase: 'error', progress: null, error: 'Quota insuffisant.' })
    expect(normalizeLocalLLMStatus({ status: 'unsupported', progress: null, file: null, device: null, error: 'WebAssembly indisponible.' }))
      .toEqual({ phase: 'error', progress: null, error: 'WebAssembly indisponible.' })
    expect(normalizeLocalLLMStatus(undefined)).toEqual(IDLE_LLM_VIEW)
    expect(normalizeLocalLLMStatus('inconnu')).toEqual(IDLE_LLM_VIEW)
    expect(normalizeLocalLLMStatus({ status: 'ready', error: new Error('x') })).toMatchObject({ phase: 'ready', error: null })
    // Erreur sans statut explicite : traitée comme une erreur, jamais comme prête.
    expect(normalizeLocalLLMStatus({ error: 'panne' })).toMatchObject({ phase: 'error', error: 'panne' })
  })

  it('produit un libellé de modèle lisible depuis l’identifiant du dépôt', () => {
    expect(modelLabelOf('onnx-community/Qwen2.5-0.5B-Instruct')).toBe('Qwen2.5 0.5B Instruct')
    expect(modelLabelOf({ id: 'modele-local' })).toBe('modele local')
    expect(modelLabelOf(null)).toBeNull()
    expect(modelLabelOf({ label: 'x'.repeat(200) })).toBeNull()
  })
})
