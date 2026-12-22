/**
 * Conversation des bots : chaque bot commente les coups et discute avec le
 * joueur, dans le ton de sa personnalité. Texte uniquement, 100 % local —
 * aucune IA distante : des répliques écrites, choisies selon le contexte
 * (classification du coup, phase de partie, événements).
 */
import type { Personality } from '../engine/studio/types'
import type { MoveClassification } from '../types'
import { miniChatReply, type MiniChatContext } from './miniChat'

export type ChatEvent = 'greeting' | 'brillant' | 'excellent' | 'gaffe' | 'erreur' | 'imprecision' | 'theorie'
  | 'bon' | 'meilleur' | 'coupManque' | 'playerBlunder' | 'playerBrilliant' | 'check' | 'capture' | 'win' | 'lose' | 'draw' | 'thinking'

const OPENERS: Partial<Record<Personality, string[]>> = {
  agressif: ['J’attaque. Préparez-vous.', 'Pas de répit aujourd’hui.', 'Votre roi me regarde fixement. Erreur.'],
  positionnel: ['Nous construisons lentement. C’est ainsi qu’on gagne.', 'Les pions décident de tout, regardez-les.', 'Patience. La position parlera.'],
  defensif: ['Je me tiens prêt. Montrez-moi vos plans.', 'Ma position est un mur. Essayez.', 'Je ne brise pas facilement.'],
  tactique: ['Chaque position cache une combinaison. La trouvée ? Moi.', 'Attention aux fourchettes…', 'Je calcule plus vite que vous. Démonstration.'],
  pragmatique: ['Simple et efficace. Toujours.', 'Pas de risques inutiles.', 'Le meilleur coup est souvent le plus banal.'],
  creatif: ['Et si nous jouions quelque chose d’inattendu ?', 'Les livres d’ouverture sont fatigants, non ?', 'J’aime les positions que personne ne comprend.'],
  equilibre: ['Bonne partie ! Que le meilleur gagne.', 'Je m’adapte à votre rythme.', 'Jouons proprement, les deux.'],
  romantique: ['Un sacrifice bien placé vaut mille coups prudents.', 'Jouons pour la beauté du geste.', 'Le roi adverse est une invitation.'],
  scientifique: ['Chaque coup doit être justifié. Commençons.', 'Je préfère la précision à l’éclat.', 'Mesurons, calculons, puis concluons.'],
  contre: ['Avancez. Je vous attends.', 'Votre attaque sera ma contre-attaque.', 'Je laisse venir, puis je punis.'],
}

const REACTIONS: Record<Exclude<MoveClassification, 'inconnu'>, Partial<Record<Personality, string[]>>> = {
  brillant: {
    agressif: ['…Admis. C’était tranchant.', 'Joli. Je n’aurais pas osé.'],
    positionnel: ['Solide et profond. Je note.', 'Une vraie idée de plan. Respect.'],
    defensif: ['Là, je dois dire : bravo.', 'Magnifique. Je reste sur mes gardes.'],
    tactique: ['Touché. Belle séquence.', 'Calcul impeccable. Je m’incline sur ce coup.'],
    pragmatique: ['Efficace. C’est le meilleur choix.', 'Concret. J’aime.'],
    creatif: ['Oh ! Original ET bon. Rare.', 'Quelle idée ! Je la retiens.'],
    equilibre: ['Très bon coup. Chapeau.', 'Bien vu — c’était le meilleur.'],
  },
  excellent: {
    agressif: ['Correct. Mais sans morsure.', 'Correct. Je continue la pression.'],
    positionnel: ['Bon choix structurel.', 'Lucide.'],
    defensif: ['Prudent. Bien.', 'Rien à attaquer, pour l’instant.'],
    tactique: ['Presque parfait. Presque.', 'Il y avait plus tranchant…'],
    pragmatique: ['Bon. Simple. Bon.', 'Choix raisonnable.'],
    creatif: ['Intéressant… mais prévisible.', 'Une variation plus folle existait.'],
    equilibre: ['Excellent coup.', 'Très solide.'],
  },
  bon: {
    agressif: ['Passable. Mais l’initiative me reste.', 'Hmm. Jouable.'],
    positionnel: ['Rien à redire. Presque rien à applaudir.', 'Neutre.'],
    defensif: ['OK. Je garde mes lignes.', 'Vous ne m’ouvrez rien. Bien.'],
    tactique: ['Aucune tactique là-dedans… mais correct.', 'Correct.'],
    pragmatique: ['Bon coup.', 'Raisonnable.'],
    creatif: ['D’accord. Sans surprise.', 'Mmh. Conventionnel.'],
    equilibre: ['Bon coup.', 'Propre.'],
  },
  imprecision: {
    agressif: ['Loose. Je m’en vais en profiter.', 'Une micro-faute… j’engrève.'],
    positionnel: ['Cela affaiblit une case. Je la prends.', 'Légère entaille dans votre structure.'],
    defensif: ['Pas grave. Mais je note.', 'Une imprécision. Sans conséquence… encore.'],
    tactique: ['Il y avait mieux. Je vérifie… oui, mieux.', 'Presque.'],
    pragmatique: ['Bof. Jouable.', 'Mmh.'],
    creatif: ['Curieux choix…', 'Je ne l’aurais pas fait.'],
    equilibre: ['Petite imprécision.', 'Légèrement douteux.'],
  },
  erreur: {
    agressif: ['Erreur ! J’attaque immédiatement.', 'Vous venez d’ouvrir la porte. J’entre.'],
    positionnel: ['Erreur : votre structure vient de craquer.', 'Cela va peser sur toute la partie.'],
    defensif: ['Erreur. Heureusement pour vous, je défends ma position aussi bien que la vôtre.', 'C’était évitable.'],
    tactique: ['Erreur tactique ! Punition en cours…', 'La combinaison existe désormais.'],
    pragmatique: ['Erreur concrète. Je prends le matériel.', 'J’encaisse, merci.'],
    creatif: ['Erreur… inattendue, pour le coup.', 'Ah. Voilà qui ouvre des possibilités.'],
    equilibre: ['Erreur. Je vais l’exploiter.', 'Oups. Votre position en souffre.'],
  },
  gaffe: {
    agressif: ['Gaffe énorme ! Fin de la discussion.', 'Même ma grand-mère punirait ça.'],
    positionnel: ['Gaffe. La colonne est perdue, le pion aussi.', 'C’est structurellement catastrophique.'],
    defensif: ['Gaffe ! Je n’ai même pas besoin d’attaquer.', 'Le matériel parle : je prends.'],
    tactique: ['Gaffe totale. Voyez-vous pourquoi ?', 'C’était défendable. Vous ne l’avez pas défendu.'],
    pragmatique: ['Gaffe. Je prends. Rien de personnel.', 'Cadeau reçu.'],
    creatif: ['Gaffe… audacieuse, mais gaffe.', 'C’est le genre de coup qui inspire des légendes. Tragiques.'],
    equilibre: ['Gaffe. C’était le pire coup de la position.', 'Aïe. Franchement, aïe.'],
  },
  meilleur: {
    agressif: ['Le meilleur coup. Je dois répondre précisément.', 'Exact. Rien à redire.'],
    positionnel: ['Le meilleur coup de la position. Solide.', 'Impeccable, techniquement.'],
    defensif: ['Meilleur coup. Ma défense doit tenir.', 'Rien à exploiter ici.'],
    tactique: ['Le meilleur coup… je vérifie. Oui.', 'Parfaitement calculé.'],
    pragmatique: ['Le meilleur. Efficace.', 'C’est exactement ça.'],
    creatif: ['Le meilleur coup, et sans imagination. Impressionnant.', 'Juste.'],
    equilibre: ['Meilleur coup.', 'Très juste.'],
  },
  theorie: {
    agressif: ['Un coup de livre. Je connais la suite.', 'L’ouverture classique. Continuons.'],
    positionnel: ['Théorie connue. La structure compte.', 'On suit le livre, pour l’instant.'],
    defensif: ['Ouverture solide. J’aime ça.', 'Un coup théorique, sans risque.'],
    tactique: ['Théorie… mais les tactiques viendront.', 'Le livre s’arrête bientôt.'],
    pragmatique: ['Coup de livre. Simple.', 'Classique. Ça me va.'],
    creatif: ['La théorie, encore elle. On verra plus tard.', 'Convenu… pour l’instant.'],
    equilibre: ['Coup théorique.', 'On suit l’ouverture.'],
  },
  coupManque: {
    agressif: ['Vous aviez un gain forcé. J’en réchappe.', 'Oublié le mat ? Tant mieux pour moi.'],
    positionnel: ['Une occasion nette manquée.', 'La position vous offrait mieux.'],
    defensif: ['Vous aviez de quoi forcer. Je respire.', 'Occasion manquée — je consolide.'],
    tactique: ['Mat manqué ! C’est rare.', 'Le gain était là, vous l’avez laissé.'],
    pragmatique: ['Occasion manquée. Je prends note.', 'Vous aviez mieux.'],
    creatif: ['Le destin du gain… manqué.', 'Une occasion s’est envolée.'],
    equilibre: ['Vous avez manqué un gain.', 'Occasion manquée.'],
  },
  force: {
    agressif: ['Forcé. Aucun mérite.', 'Le seul coup, on ne va pas féliciter.'],
    positionnel: ['Coup forcé — la position décide, pas vous.'],
    defensif: ['Forcé. Je connais la chanson.'],
    tactique: ['Le seul coup légal. Pas de génie là-dedans.'],
    pragmatique: ['Forcé. Je note rien.'],
    creatif: ['La nécessité parle, pas l’inspiration.'],
    equilibre: ['C’était forcé, évidemment.'],
  },
}

const SPONTANEOUS: Partial<Record<ChatEvent, Partial<Record<Personality, string[]>>>> = {
  greeting: OPENERS,
  playerBlunder: REACTIONS.gaffe,
  meilleur: REACTIONS.meilleur,
  theorie: REACTIONS.theorie,
  coupManque: REACTIONS.coupManque,
  playerBrilliant: REACTIONS.brillant,
  check: {
    agressif: ['Échec ! Le début de la fin.', 'Je cours après votre roi.'],
    positionnel: ['Échec. Une distraction en apparence, un plan en réalité.', 'Échec — regardez la structure.'],
    defensif: ['Échec. Un point de pression de plus.', 'Je titille.'],
    tactique: ['Échec ! Et ce n’est que le premier coup.', 'Échec — la suite est plus amusante.'],
    pragmatique: ['Échec.', 'Échec. Rien de plus.'],
    creatif: ['Échec ! J’adore cette géométrie.', 'Échec — et un plan derrière.'],
    equilibre: ['Échec.', 'Échec à vous.'],
  },
  capture: {
    agressif: ['Je prends. Toujours.', 'Une pièce de moins, une menace de plus.'],
    positionnel: ['Échange utile pour ma structure.', 'Cet échange m’arrange.'],
    defensif: ['Je prends — et je consolide.', 'Récupération.'],
    tactique: ['Prise calculée, trois coups d’avance.', 'C’était écrit.'],
    pragmatique: ['Je prends. C’est gagnant à l’échange.', 'Matériel : +1 pour moi.'],
    creatif: ['Je prends… mais l’histoire continue.', 'Prise ! Et une idée derrière.'],
    equilibre: ['Échange acceptable.', 'Je prends.'],
  },
  win: {
    agressif: ['Victoire. Comme annoncé.', 'Votre roi a rendu l’âme. Bien joué… moi.'],
    positionnel: ['La position a parlé. Merci à vous.', 'Gagné lentement, gagné sûrement.'],
    defensif: ['J’ai tenu. Puis j’ai frappé.', 'Défense solide, contre-attaque décisive.'],
    tactique: ['La combinaison finale était belle, non ?', 'Calcul : 1, vous : 0.'],
    pragmatique: ['Gagné proprement. Bien joué à vous.', 'Rien de spectaculaire : juste meilleur.'],
    creatif: ['Une victoire… à ma manière.', 'Quel final ! (Moi. C’était moi.)'],
    equilibre: ['Belle partie. J’ai gagné cette fois.', 'GG. Revanche ?'],
  },
  lose: {
    agressif: ['Vous avez gagné… je veux la revanche, maintenant.', 'Battu ! Mais quelle partie.'],
    positionnel: ['Vous avez mieux construit que moi. Respect.', 'Solide. Très solide.'],
    defensif: ['Impossible à percer. Bien joué.', 'Mon mur a cédé. Bravo.'],
    tactique: ['Vos combinaisons étaient meilleures.', 'Vous avez calculé plus loin. Chapeau.'],
    pragmatique: ['Vous avez été plus concret que moi. Bien joué.', 'Simple et fort : vous.'],
    creatif: ['Quelle partie ! Votre imagination a gagné.', 'Magnifique. J’ai adoré perdre.'],
    equilibre: ['Belle victoire. Vous l’avez méritée.', 'GG ! Belle progression.'],
  },
  draw: {
    agressif: ['Nulle ? Nous avons raté un massacre, tous les deux.', 'Égalité. Frustrant.'],
    positionnel: ['Nulle logique : rien à rompre.', 'Les structures s’annulent. Normal.'],
    defensif: ['Nous avons tenu, tous les deux. Fair-play.', 'Solide contre solide : nulle.'],
    tactique: ['Aucune combinaison n’a percé. Nulle.', 'Nous nous sommes annulés.'],
    pragmatique: ['Nulle équitable.', 'Ni l’un ni l’autre. Bien.'],
    creatif: ['Une nulle, mais quelle histoire.', 'Le spectacle s’est terminé en : nulle.'],
    equilibre: ['Nulle. Belle partie équilibrée.', 'Fair-play !'],
  },
  thinking: {
    agressif: ['Vous êtes à ma merci… regardez bien vos cases faibles.', 'Attendez… la pression monte.'],
    positionnel: ['Vos cases faibles ne disparaîtront pas toutes seules…', 'Je travaille la structure, patiemment.'],
    defensif: ['Je resserre mes lignes avant de respirer…', 'Rien ne passe, croyez-moi.'],
    tactique: ['Une idée circule… vous allez voir.', 'Je compare deux variantes, une est mauvaise pour vous.'],
    pragmatique: ['Le coup le plus sain arrive…', 'Pas de fantaisie ici. Une décision solide.'],
    creatif: ['Et si on rendait cette position mémorable…', 'Il y a un coup que vous ne verrez pas venir.'],
    equilibre: ['Prenez le temps de respirer, je prends le mien.', 'Un bon café se déguste lentement — ce coup aussi.'],
  },
}

function pick(arr: string[]): string {
  return arr[Math.floor(Math.random() * arr.length)]
}

/** Hash FNV-1a 32 bits pour un repli déterministe (même entrée ⇒ même choix). */
function fnv1a32(input: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** Choisit une réplique de façon stable, en évitant la dernière réponse connue. */
function pickStable(lines: readonly string[], key: string, avoid: string | null): string {
  if (lines.length === 0) return ''
  const start = fnv1a32(key) % lines.length
  let chosen = lines[start]
  for (let i = 0; i < lines.length; i++) {
    const candidate = lines[(start + i) % lines.length]
    if (!avoid || candidate !== avoid) {
      chosen = candidate
      break
    }
  }
  const clean = chosen.replace(/\s+/g, ' ').trim()
  return clean.length <= 200 ? clean : `${clean.slice(0, 199)}…`
}

/** Dernière réponse du bot dans la mémoire légère, si elle est exploitable. */
function lastReplyOf(ctx: MiniChatContext | undefined): string | null {
  if (!ctx || !Array.isArray(ctx.conversation)) return null
  for (let i = ctx.conversation.length - 1; i >= 0; i--) {
    const entry = ctx.conversation[i]
    if (entry && typeof entry === 'object' && typeof entry.reply === 'string') {
      const reply = entry.reply.trim()
      if (reply) return reply
    }
  }
  return null
}

export function botLine(event: ChatEvent, personality: Personality): string {
  const table = SPONTANEOUS[event] ?? SPONTANEOUS.greeting ?? {}
  const fallback = Object.values(table).find((v): v is string[] => Array.isArray(v) && v.length > 0)
  const line = table[personality] ?? table.equilibre ?? fallback ?? ['']
  return pick(line)
}

/** Réponse du bot au coup du joueur, d'après sa classification. */
export function botReact(kind: MoveClassification, personality: Personality): string {
  if (kind === 'inconnu') return pick(['Je ne suis pas sûr de ce coup…', 'À voir.'])
  const table = REACTIONS[kind] ?? REACTIONS.bon
  const fallback = Object.values(table).find((v): v is string[] => Array.isArray(v) && v.length > 0)
  const line = table[personality] ?? table.equilibre ?? fallback ?? ['']
  return pick(line)
}

/**
 * Réponses courtes aux messages du joueur.
 * La mini-IA locale (`miniChat.ts`) répond en priorité, conditionnée par la
 * personnalité, le contexte de partie (`ctx`) et sa mémoire légère (`fen`,
 * `suggestion`, `conversation`, `lastIntent`) ; si elle ne produit rien
 * (message vide, hors vocabulaire, trop ambigu ou trop long), on retombe sur
 * les répliques historiques par mots-clés ci-dessous, choisies de façon
 * déterministe avec la graine et sans répéter la dernière réponse connue.
 */
export function botReplyTo(text: string, personality: Personality, ctx?: MiniChatContext): string {
  const reply = miniChatReply(text, { ...ctx, personality })
  if (reply) return reply
  const seed = typeof ctx?.seed === 'number' && Number.isFinite(ctx.seed) ? Math.trunc(ctx.seed) : 0
  return legacyBotReply(text, personality, `${text}|${personality}|${seed}`, lastReplyOf(ctx))
}

/** Ancien générateur par mots-clés, conservé comme repli déterministe. */
function legacyBotReply(
  text: string,
  personality: Personality,
  key: string,
  avoid: string | null,
): string {
  const choose = (lines: string[]): string => pickStable(lines, key, avoid)
  const t = typeof text === 'string' ? text.toLowerCase() : ''
  if (/(bonjour|salut|hello|hey)/.test(t)) return choose(['Bonjour ! À nous de jouer.', 'Salutations. Votre premier coup décidera de mon humeur.', 'Bonjour ! Blancs ou noirs, la lutte sera belle.'])
  if (/(bravo|bien joué|gg|beau)/.test(t)) return choose(['Merci ! Vous aussi, belle partie.', 'De rien. Continuez, vous progressez.', 'Un merci ? Je le garde pour la fin de partie.'])
  if (/(difficile|dur|trop fort|perd)/.test(t)) return choose(['Rien n’est perdu avant le mat. Vérifiez vos pions.', 'Difficile ? Oui. Désespéré ? Jamais.', 'Respirez. Cherchez le coup simple.'])
  if (/(facile|trop faible|trop facile)/.test(t)) return choose(['Je vais monter d’un cran, alors.', 'Facile ? Le prochain coup le prouvera.', 'Sous-estimez-moi à vos risques et périls.'])
  if (/(merci|thanks)/.test(t)) return choose(['Avec plaisir.', 'C’est mon métier.'])
  if (/(revanche|again|encore)/.test(t)) return choose(['Avec joie !', 'Nouvelle partie ? Je suis prêt.'])
  if (/(conseil|aide|hint)/.test(t)) return choose(['Cherchez la pièce non défendue.', 'Demandez-vous : que menace mon adversaire ?', 'Vos pions racontent votre plan. Écoutez-les.'])
  const generic: Partial<Record<Personality, string[]>> = {
    agressif: ['Moins de bavardage, plus d’attaques !', 'Je joue mieux quand on me provoque.'],
    positionnel: ['Discutons en fin de partie. La position exige de l’attention.', 'Concentrez-vous sur vos pions.'],
    defensif: ['Chut — j’écoute vos menaces.', 'Prudence d’abord.'],
    tactique: ['Regardez l’échiquier, pas mes mots !', 'Il y a une combinaison ici. Trouvez-la.'],
    pragmatique: ['Ok. Le prochain coup sera décisif.', 'Concentrons-nous.'],
    creatif: ['Les mots aussi peuvent être des sacrifices.', 'Et si vous jouiez quelque chose d’inattendu ?'],
    equilibre: ['Bonne chance pour la suite !', 'Continuez, c’est serré.'],
    romantique: ['Osez ! Les plus belles parties naissent d’un risque.', 'Un sacrifice, et l’histoire bascule.'],
    scientifique: ['Vérifiez les variantes avant de jouer.', 'La précision paie toujours.'],
    contre: ['Patientez : l’occasion viendra.', 'Laissez-le s’étirer, puis frappez.'],
  }
  return choose(generic[personality] ?? generic.equilibre ?? [''])
}
