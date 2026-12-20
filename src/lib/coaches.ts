import type { Personality } from '../engine/studio/types'
import type { IconName } from '../components/ui/Icon'

/**
 * Coachs de Chess Studio.
 *
 * Chaque coach a une personnalité de jeu (qui pilote le moteur en mode coach)
 * et une manière d'expliquer très différente. Le joueur peut changer de coach
 * en cours de partie : les explications, les conseils et le style de jeu
 * changent immédiatement.
 */

export type CoachStyle = 'offensif' | 'positionnel' | 'defensif' | 'tactique' | 'pedagogue'

export interface CoachProfile {
  id: string
  name: string
  tagline: string
  description: string
  style: CoachStyle
  styleLabel: string
  personality: Personality
  icon: IconName
  /** Couleur d'accent propre au coach (identité visuelle). */
  color: string
  greeting: string
}

export interface CoachContext {
  san: string
  isPlayerMove: boolean
  isCheck: boolean
  isCapture: boolean
  isBook: boolean
  opening: string | null
  /** Perte estimée du joueur sur ce coup, en centipawns. */
  lossCp: number | null
  /** Évaluation après le coup, du point de vue du joueur (cp). */
  evalForPlayer: number | null
  /** Pièces du joueur attaquées et non défendues. */
  hanging: { name: string; square: string }[]
  /** Meilleur coup suggéré par le moteur (SAN si connu). */
  bestSan: string | null
}

export const COACHES: CoachProfile[] = [
  {
    id: 'maestro',
    name: 'Maestro',
    tagline: 'La structure avant tout',
    description: 'Positionnel et patient : cases faibles, pions, développement. Il vous apprend à construire avant d’attaquer.',
    style: 'positionnel',
    styleLabel: 'Positionnel',
    personality: 'positionnel',
    icon: 'compass',
    color: '#82a9dc',
    greeting: 'Bonjour. Commençons par les fondations : le centre, les pièces, la structure. Je vous expliquerai chaque coup.',
  },
  {
    id: 'fulgor',
    name: 'Fulgor',
    tagline: 'L’initiative ne se négocie pas',
    description: 'Offensif : tempo, échecs, sacrifices calculés. Il vous pousse à jouer vers le roi adverse.',
    style: 'offensif',
    styleLabel: 'Offensif',
    personality: 'agressif',
    icon: 'swords',
    color: '#e08b32',
    greeting: 'La meilleure défense, c’est l’attaque. Je vais vous montrer où frapper — et quand.',
  },
  {
    id: 'bastion',
    name: 'Bastion',
    tagline: 'Ne rien concéder',
    description: 'Défensif : sécurité du roi, menaces, prophylaxie. Il vous apprend à rester solide et à punir les excès.',
    style: 'defensif',
    styleLabel: 'Défensif',
    personality: 'defensif',
    icon: 'shield',
    color: '#6fc3a4',
    greeting: 'Un roi en sécurité, aucune faiblesse : voilà le programme. Nous allons défendre, puis contre-attaquer.',
  },
  {
    id: 'pixel',
    name: 'Pixel',
    tagline: 'Cherche la fourchette',
    description: 'Tactique : calcul concret, menaces immédiates, combinaisons. Il vous fait voir les coups forcing.',
    style: 'tactique',
    styleLabel: 'Tactique',
    personality: 'tactique',
    icon: 'target',
    color: '#b79bdd',
    greeting: 'Chaque position contient une tactique. On va la trouver ensemble, coup après coup.',
  },
  {
    id: 'socrate',
    name: 'Socrate',
    tagline: 'Comprendre, pas réciter',
    description: 'Pédagogue : il pose des questions, relie chaque coup à un principe et adapte ses explications à votre niveau.',
    style: 'pedagogue',
    styleLabel: 'Pédagogue',
    personality: 'equilibre',
    icon: 'bulb',
    color: '#c9a86a',
    greeting: 'Et si on comprenait le pourquoi de chaque coup ? Je vous poserai une question à chaque fois.',
  },
]

export const DEFAULT_COACH = 'maestro'

export function getCoach(id: string | undefined): CoachProfile {
  return COACHES.find((c) => c.id === id) ?? COACHES[0]
}

function threatSentence(ctx: CoachContext): string {
  if (ctx.hanging.length === 0) return ''
  const list = ctx.hanging.map((h) => `${h.name} en ${h.square}`).join(' et ')
  return `Attention : ${list} ${ctx.hanging.length > 1 ? 'sont attaqués' : 'est attaqué'}.`
}

function moveSentence(ctx: CoachContext): string {
  if (ctx.isBook) return ctx.opening ? `${ctx.san} est un coup théorique de ${ctx.opening}.` : `${ctx.san} est un coup de livre.`
  if (ctx.isCheck) return `${ctx.san} donne échec : le roi adverse doit répondre immédiatement.`
  if (ctx.isCapture) return `${ctx.san} capture du matériel — vérifions toujours ce que l’adversaire récupère.`
  return `${ctx.san} est un coup de développement.`
}

const STYLE_OPENERS: Record<CoachStyle, string[]> = {
  offensif: ['Cherche le roi, pas le pion.', 'Le tempo avant le matériel.', 'Chaque coup doit menacer quelque chose.'],
  positionnel: ['Améliore ta pire pièce.', 'Contrôle le centre avant d’attaquer.', 'La structure décide du plan.'],
  defensif: ['Vérifie toutes les menaces.', 'Un roi sûr vaut une pièce.', 'Ne concède rien sans contrepartie.'],
  tactique: ['Cherche les coups forcing.', 'Une fourchette se prépare deux coups avant.', 'Calcule les captures jusqu’au bout.'],
  pedagogue: ['Que menace ce coup ?', 'Quelle pièce est la plus mal placée ?', 'Quel est le plan derrière ce coup ?'],
}

const STYLE_LOSS: Record<CoachStyle, (loss: number, best: string | null) => string> = {
  offensif: (loss, best) => best
    ? `Ce coup ralentit l’attaque (${(loss / 100).toFixed(1)} pawn de trop). Plus direct : ${best}.`
    : `Ce coup ralentit l’attaque (${(loss / 100).toFixed(1)} pawn perdu). Cherchez plus de tempo.`,
  positionnel: (loss, best) => best
    ? `La structure y perd ${(loss / 100).toFixed(1)} pawn. Le coup propre était ${best}.`
    : `La structure y perd ${(loss / 100).toFixed(1)} pawn. Reconsidérez les cases faibles.`,
  defensif: (loss, best) => best
    ? `Votre roi est moins sûr (${(loss / 100).toFixed(1)} pawn). ${best} sécurisait mieux.`
    : `Votre roi est moins sûr (${(loss / 100).toFixed(1)} pawn). Vérifiez les menaces.`,
  tactique: (loss, best) => best
    ? `Tu as laissé passer ${best} (${(loss / 100).toFixed(1)} pawn). Recompte les captures.`
    : `Une tactique t’échappe (${(loss / 100).toFixed(1)} pawn). Cherche les coups forcing.`,
  pedagogue: (loss, best) => best
    ? `Demande-toi pourquoi ${best} était meilleur : la perte est de ${(loss / 100).toFixed(1)} pawn.`
    : `Ce coup coûte ${(loss / 100).toFixed(1)} pawn. Quel principe a été oublié ?`,
}

/**
 * Explication du dernier coup, dans la voix du coach choisi.
 * Les faits (menaces, perte, théorie) sont réels ; seule la pédagogie change.
 */
export function explainMove(coach: CoachProfile, ctx: CoachContext): string {
  const opener = STYLE_OPENERS[coach.style][Math.floor(Math.random() * STYLE_OPENERS[coach.style].length)]
  const threat = threatSentence(ctx)
  const loss = ctx.lossCp != null && ctx.lossCp >= 35 ? STYLE_LOSS[coach.style](ctx.lossCp, ctx.bestSan) : ''

  if (coach.style === 'pedagogue') {
    const question = ctx.lossCp != null && ctx.lossCp >= 70
      ? `Pourquoi ce coup perd-il ${(ctx.lossCp / 100).toFixed(1)} pawn ?`
      : ctx.isCheck ? 'Pourquoi cet échec est-il (ou non) utile ?' : 'Quel est le plan derrière ce coup ?'
    return [moveSentence(ctx), threat, question, loss].filter(Boolean).join(' ')
  }
  if (coach.style === 'offensif') {
    return [opener, moveSentence(ctx), threat, loss, ctx.isCheck ? 'Continuez à harceler le roi.' : 'Cherchez le prochain coup forcing.'].filter(Boolean).join(' ')
  }
  if (coach.style === 'defensif') {
    return [opener, threat || 'Aucune menace immédiate : consolidez.', moveSentence(ctx), loss].filter(Boolean).join(' ')
  }
  if (coach.style === 'tactique') {
    return [opener, moveSentence(ctx), threat, loss, ctx.bestSan ? `Vérifiez ${ctx.bestSan} avant de conclure.` : ''].filter(Boolean).join(' ')
  }
  return [opener, moveSentence(ctx), threat, loss].filter(Boolean).join(' ')
}

/** Réponse du coach à un message libre du joueur. */
export function coachReply(coach: CoachProfile, text: string): string {
  const t = text.toLowerCase()
  if (/(merci|bravo)/.test(t)) return coach.style === 'pedagogue' ? 'Avec plaisir. La prochaine question est pour vous.' : 'Avec plaisir. Continuons.'
  if (/(conseil|aide|hint|coup)/.test(t)) {
    switch (coach.style) {
      case 'offensif': return 'Cherchez le coup qui menace le roi ou gagne un tempo — pas le plus confortable.'
      case 'positionnel': return 'Améliorez votre pièce la plus mal placée, puis regardez les cases faibles.'
      case 'defensif': return 'Lister les menaces adverses avant de choisir : la sécurité d’abord.'
      case 'tactique': return 'Cherchez les captures, les échecs et les fourchettes, dans cet ordre.'
      default: return 'Quel est le coup le plus forcing ? Et que menace-t-il ?'
    }
  }
  if (/(difficile|dur|perd)/.test(t)) return coach.style === 'defensif' ? 'Respirez : défendez d’abord, l’occasion viendra.' : 'Chaque position a une ressource. Cherchez les coups forcing.'
  return `${coach.tagline}. ${coach.style === 'pedagogue' ? 'Que remarquez-vous sur l’échiquier ?' : 'Concentrez-vous sur le prochain coup.'}`
}
