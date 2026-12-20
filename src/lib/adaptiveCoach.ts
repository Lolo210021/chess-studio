/**
 * Coach adaptatif — indépendant des bots existants.
 *
 * Le coach observe les pertes d'évaluation du joueur coup après coup et
 * ajuste en continu :
 *  - son estimation du niveau du joueur (600 → 2400, type Elo),
 *  - sa propre force (profondeur/temps de Studio Engine) pour rester juste
 *    au-dessus du joueur : assez fort pour punir les erreurs, assez proche
 *    pour ne jamais écraser,
 *  - sa personnalité d'évaluation selon les faiblesses détectées :
 *      · pertes de matériel tactiques        → « tactique » (il chasse),
 *      · dégradation lente sans catastrophe   → « positionnel » (il étouffe),
 *      · roi exposé / attaques subies        → « agressif » (il punnit),
 *      · profil équilibré                    → « équilibré ».
 */
import type { Personality } from '../engine/studio/types'

export interface CoachParams {
  depth: number
  timeMs: number
  personality: Personality
  /** Estimation courante du niveau du joueur. */
  playerElo: number
  /** Probabilité de « relâcher » le coup (0 → toujours le meilleur). */
  slack: number
}

const DEFAULTS: CoachParams = { depth: 3, timeMs: 800, personality: 'equilibre', playerElo: 900, slack: 0.1 }

export class AdaptiveCoach {
  private playerElo = DEFAULTS.playerElo
  private losses: number[] = []
  private tacticalLosses = 0
  private positionalLosses = 0
  private kingExposures = 0
  private movesObserved = 0

  /** Enregistre la perte (cp) du joueur sur son dernier coup. */
  observe(lossCp: number, phase: 'opening' | 'middlegame' | 'endgame', kingAttacked: boolean): void {
    this.movesObserved++
    const loss = Math.max(0, lossCp)
    this.losses.push(loss)
    if (this.losses.length > 30) this.losses.shift()
    if (loss >= 300) this.tacticalLosses++
    else if (loss >= 80) this.positionalLosses++
    if (kingAttacked && loss > 0) this.kingExposures++

    // Ajustement type Elo : le coach « gagne » contre chaque erreur du joueur.
    const expected = 1 / (1 + Math.pow(10, (this.playerElo + 150 - this.playerElo) / 400)) // 0.62 approx
    void expected
    const delta = loss >= 300 ? -28 : loss >= 120 ? -14 : loss >= 40 ? -6 : +8
    this.playerElo = Math.max(600, Math.min(2400, this.playerElo + delta))
    void phase
  }

  /** Paramètres moteur courants du coach. */
  params(): CoachParams {
    const elo = this.playerElo
    // Force : on garde ~150 Elo d'avance sur le joueur, plafonnée par le
    // budget de calcul du navigateur.
    const depth = Math.max(2, Math.min(8, Math.round((elo - 400) / 260)))
    const timeMs = Math.max(400, Math.min(2200, 400 + Math.round((elo - 500) * 1.6)))
    const personality = this.suggestedPersonality()
    // Le coach relâche la pression quand le joueur prend cher.
    const avgLoss = this.avgLoss()
    const slack = Math.max(0, Math.min(0.35, avgLoss / 2500))
    return { depth, timeMs, personality, playerElo: Math.round(elo), slack }
  }

  /** Message de synthèse pour l'interface. */
  summary(): string {
    const p = this.params()
    const weak = this.suggestedPersonality()
    const labels: Record<Personality, string> = {
      tactique: 'votre principale faiblesse est la tactique : je vais chasser vos imprécisions',
      positionnel: 'vous perdez du terrain lentement : je vais jouer serré et construire',
      agressif: 'votre roi a souffert : je vais attaquer plus franchement',
      equilibre: 'votre jeu est solide : je monte d’un cran',
      defensif: 'je vais défendre et vous laisser venir',
      pragmatique: 'je resterai simple et concret',
      creatif: 'je vais varier les plans pour vous surprendre',
      romantique: 'je chercherai le sacrifice qui fait basculer la partie',
      scientifique: 'je jouerai la précision pure, sans concession',
      contre: 'je vous laisserai avancer pour mieux contre-attaquer',
    }
    return `Niveau estimé ≈ ${p.playerElo} · profondeur ${p.depth} · ${labels[weak]}`
  }

  private avgLoss(): number {
    if (!this.losses.length) return 0
    return this.losses.reduce((a, b) => a + b, 0) / this.losses.length
  }

  private suggestedPersonality(): Personality {
    const total = this.tacticalLosses + this.positionalLosses + this.kingExposures
    if (total < 2) return 'equilibre'
    if (this.tacticalLosses >= this.positionalLosses && this.tacticalLosses >= this.kingExposures) return 'tactique'
    if (this.kingExposures >= this.tacticalLosses && this.kingExposures >= this.positionalLosses) return 'agressif'
    return 'positionnel'
  }
}
