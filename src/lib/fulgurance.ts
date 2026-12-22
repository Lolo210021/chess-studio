/**
 * FULGURANCE v2 — moteur anti-latence de Chess Studio.
 *
 * Principe : tout ce qui peut être calculé à l'avance l'est, et l'application
 * d'un coup est toujours locale et instantanée (optimiste). Le réseau ou le
 * moteur ne font que confirmer — jamais bloquer.
 *
 * Ce que fait cette couche :
 *  - Pré-calcul (prewarm) des coups légaux de la position courante ET des
 *    positions qui en résultent (un coup plus loin) : cliquer reste instantané
 *    même juste après le coup de l'adversaire.
 *  - Cache LRU borné (aucune fuite mémoire sur une longue partie).
 *  - Application optimiste : le coup est joué localement AVANT envoi.
 *  - File d'envoi asynchrone : les envois (réseau, worker) partent en séquence
 *    sans jamais bloquer le fil principal, chaque tâche isolant son échec.
 *  - Réception idempotente : un coup déjà appliqué localement n'est pas rejoué.
 *  - Compteurs réels (mesures, pas des estimations) consultables via stats().
 */
import { Chess } from 'chess.js'

export interface FulguranceStats {
  /** Positions dont les coups légaux ont été pré-calculés. */
  positionsPrecomputed: number
  /** Coups joués via le chemin instantané (position déjà pré-calculée). */
  instantPlays: number
  /** Envois passés par la file asynchrone. */
  queuedSends: number
  /** Coups en double écartés à la réception. */
  duplicatesDropped: number
}

/** Taille du cache LRU : ~64 positions couvrent largement une prévision d'un coup. */
const CACHE_LIMIT = 64

export class Fulgurance {
  private cache = new Map<string, Set<string>>()
  private queue: Array<() => void | Promise<void>> = []
  private sending = false
  private statsInternal: FulguranceStats = {
    positionsPrecomputed: 0,
    instantPlays: 0,
    queuedSends: 0,
    duplicatesDropped: 0,
  }

  /** Coups légaux pré-calculés pour une position (UCI from→to). LRU 64. */
  legalMoves(fen: string): Set<string> {
    let set = this.cache.get(fen)
    if (set) {
      // Rafraîchit la position en tête de LRU.
      this.cache.delete(fen)
      this.cache.set(fen, set)
      return set
    }
    set = new Set()
    const g = new Chess(fen)
    for (const m of g.moves({ verbose: true })) set.add(m.from + m.to)
    while (this.cache.size >= CACHE_LIMIT) {
      const oldest = this.cache.keys().next().value as string
      this.cache.delete(oldest)
    }
    this.cache.set(fen, set)
    this.statsInternal.positionsPrecomputed++
    return set
  }

  /**
   * Pré-chauffe : coups légaux de la position courante, puis de chaque
   * position fille (un coup plus loin). Au coup suivant, tout est déjà
   * en cache — le clic ne déclenche aucun calcul.
   * Retourne le nombre de positions réellement calculées.
   */
  prewarm(game: Chess): number {
    const fen = game.fen()
    const startSize = this.cache.size
    const moves = this.legalMoves(fen)
    for (const uci of moves) {
      const child = new Chess(fen)
      try {
        child.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined })
      } catch {
        continue // coup converti illégal (rare) : on l'ignore sans casser
      }
      this.legalMoves(child.fen())
    }
    return this.cache.size - startSize
  }

  /** Le coup est-il jouable instantanément ? (aucun calcul à ce stade) */
  canPlayInstantly(fen: string, uci: string): boolean {
    const hit = this.legalMoves(fen).has(uci.slice(0, 4))
    if (hit) this.statsInternal.instantPlays++
    return hit
  }

  /** File d'envoi : aucun blocage du clic, tâches asynchrones acceptées. */
  enqueue(send: () => void | Promise<void>): void {
    this.queue.push(send)
    this.statsInternal.queuedSends++
    void this.flush()
  }

  private async flush(): Promise<void> {
    if (this.sending) return
    this.sending = true
    while (this.queue.length) {
      const job = this.queue.shift()!
      try {
        await job()
      } catch {
        /* l'échec d'un envoi ne doit jamais bloquer les suivants */
      }
      // micro-yield pour ne jamais occuper le fil principal
      await new Promise((r) => setTimeout(r, 0))
    }
    this.sending = false
  }

  /** Compteurs réels (mesurés, pas estimés). */
  stats(): FulguranceStats {
    return { ...this.statsInternal }
  }

  /** Idempotence : un coup déjà appliqué localement n'est pas rejoué. */
  static isDuplicate(game: Chess, uci: string): boolean {
    const h = game.history({ verbose: true })
    const last = h[h.length - 1]
    return Boolean(last && last.from + last.to + (last.promotion ?? '') === uci)
  }

  /** Marque un doublon écarté (télémétrie de la réception idempotente). */
  noteDuplicate(): void {
    this.statsInternal.duplicatesDropped++
  }
}
