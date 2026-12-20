/**
 * Studio Engine 4.1 — gestion du temps et de l'annulation.
 *
 * Deux limites distinctes :
 * - **limite souple** (`softDeadline`) : on n'ENTAME pas une itération
 *   d'approfondissement dont le coût estimé dépasse le budget restant
 *   (estimation ×3 du temps de l'itération précédente) ;
 * - **limite dure** (`hardDeadline`) : abort immédiat au cœur du negamax et
 *   de la quiescence dès qu'elle est franchie.
 *
 * L'annulation (`stop()` / `stopSignal`) est indépendante du temps : elle est
 * vérifiée dans la boucle de coups de chaque nœud, avant chaque appel enfant
 * et au début de la quiescence. Une recherche avortée ne publie que le
 * résultat d'une itération **terminée**.
 */
export class TimeManager {
  private startTime = 0
  private hardDeadline = Infinity
  private softDeadline = Infinity
  private aborted = false
  private stopRequested = false

  start(timeMs?: number): void {
    this.startTime = Date.now()
    this.hardDeadline = timeMs ? this.startTime + timeMs : Infinity
    this.softDeadline = this.hardDeadline
    this.aborted = false
    this.stopRequested = false
  }

  elapsed(): number {
    return Date.now() - this.startTime
  }

  /** Limite dure : abort immédiat de la recherche en cours. */
  hardExceeded(): boolean {
    return Date.now() >= this.hardDeadline
  }

  /**
   * Limite souple : faut-il ENTAMMER une nouvelle itération ?
   * `lastIterationMs` = durée de l'itération précédente (0 si première).
   */
  mayStartIteration(lastIterationMs: number): boolean {
    if (this.stopRequested) return false
    if (this.hardExceeded()) return false
    if (this.softDeadline === Infinity) return true
    const projected = this.elapsed() + Math.max(1, lastIterationMs) * 3
    return projected < this.softDeadline
  }

  /** Décision externe d'annulation (bouton stop, navigation, etc.). */
  requestStop(): void {
    this.stopRequested = true
    this.aborted = true
  }

  get isAborted(): boolean {
    return this.aborted
  }

  /** Abort observé au cœur de la recherche (limite dure atteinte). */
  markAborted(): void {
    this.aborted = true
  }

  /** Réinitialise le flag d'abort (nouvelle recherche). */
  reset(): void {
    this.aborted = false
    this.stopRequested = false
  }
}
