/**
 * FULGURANCE — couche anti-latence du jeu en ligne Chess Studio.
 *
 * Principe : tout ce qui peut être calculé à l'avance l'est, et l'application
 * d'un coup est toujours locale et instantanée (optimiste). Le réseau ne fait
 * que confirmer — jamais bloquer.
 *  - Pré-calcul des coups légaux pour la position courante (cliquable sans délai)
 *  - Application optimiste : le coup est joué localement AVANT envoi
 *  - File d'envoi asynchrone (aucun `await` sur le chemin du clic)
 *  - Réception idempotente : un coup déjà appliqué localement n'est pas rejoué
 */
import { Chess } from 'chess.js'

export class Fulgurance {
  private cache = new Map<string, Set<string>>()
  private queue: Array<() => void> = []
  private sending = false

  /** Coups légaux pré-calculés pour une position (UCI from→to). */
  legalMoves(fen: string): Set<string> {
    let set = this.cache.get(fen)
    if (!set) {
      set = new Set()
      const g = new Chess(fen)
      for (const m of g.moves({ verbose: true })) set.add(m.from + m.to)
      // Garde-fou mémoire : on ne garde que 32 positions pré-calculées.
      if (this.cache.size > 32) this.cache.delete(this.cache.keys().next().value as string)
      this.cache.set(fen, set)
    }
    return set
  }

  /** Le coup est-il jouable instantanément ? (aucun calcul à ce stade) */
  canPlayInstantly(fen: string, uci: string): boolean {
    return this.legalMoves(fen).has(uci.slice(0, 4))
  }

  /** File d'envoi : aucun blocage du clic. */
  enqueue(send: () => void): void {
    this.queue.push(send)
    void this.flush()
  }

  private async flush(): Promise<void> {
    if (this.sending) return
    this.sending = true
    while (this.queue.length) {
      const job = this.queue.shift()!
      try { job() } catch { /* reprise au prochain coup */ }
      // micro-yield pour ne jamais occuper le fil principal
      await new Promise((r) => setTimeout(r, 0))
    }
    this.sending = false
  }

  /** Idempotence : un coup déjà appliqué localement n'est pas rejoué. */
  static isDuplicate(game: Chess, uci: string): boolean {
    const h = game.history({ verbose: true })
    const last = h[h.length - 1]
    return Boolean(last && last.from + last.to + (last.promotion ?? '') === uci)
  }
}
