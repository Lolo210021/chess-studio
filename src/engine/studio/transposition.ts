/**
 * Studio Engine 4.1 — table de transposition dédiée.
 * Capacité plafonnée avec vieillissement : jamais de croissance mémoire
 * non bornée dans le navigateur. Les scores de mat sont stockés « bruts »
 * et ajustés par ply à la lecture, pour rester valides quelle que soit
 * la distance au mat au moment de la réutilisation.
 */

export type TTFlag = 'exact' | 'lower' | 'upper'

export interface TTEntry {
  depth: number
  /** Score depuis le point de vue du camp au trait de la position clé. */
  score: number
  flag: TTFlag
  best: string | null
  /** Génération de la recherche : permet de vieillir les entrées anciennes. */
  generation: number
}

/** Journal des seules entrées modifiées pendant une itération. */
export interface TranspositionSnapshot {
  changes: Map<string, TTEntry | undefined>
  generation: number
}

/** Seuil de mat (doit rester cohérent avec searchCore). */
export const MATE_SCORE = 100000
/** Un score de mat est « proche » s'il dépasse ce seuil. */
export const MATE_THRESHOLD = MATE_SCORE - 1000

/** Ajuste un score de mat au ply courant (les mats se rapprochent avec le ply). */
export function adjustMateScore(score: number, plyDelta: number): number {
  if (score > MATE_THRESHOLD) return score - plyDelta
  if (score < -MATE_THRESHOLD) return score + plyDelta
  return score
}

/**
 * Normalise un score de mat pour le stockage : la distance est exprimée depuis
 * la racine (indépendante du ply du nœud). Sans cela, la relecture ajustait une
 * seconde fois le score et annonçait des mats plus proches qu'ils ne le sont.
 */
export function normalizeMateScore(score: number, ply: number): number {
  if (score > MATE_THRESHOLD) return score + ply
  if (score < -MATE_THRESHOLD) return score - ply
  return score
}

export class TranspositionTable {
  private map = new Map<string, TTEntry>()
  private generation = 0
  private activeSnapshot: TranspositionSnapshot | null = null
  readonly capacity: number

  constructor(capacity = 160_000) {
    this.capacity = capacity
  }

  clear(): void {
    if (this.activeSnapshot) {
      for (const key of this.map.keys()) this.recordChange(key)
    }
    this.map.clear()
    this.generation++
  }

  get size(): number {
    return this.map.size
  }

  /** Commence un journal léger avant le début d'une itération. */
  snapshot(): TranspositionSnapshot {
    const snapshot: TranspositionSnapshot = { changes: new Map(), generation: this.generation }
    this.activeSnapshot = snapshot
    return snapshot
  }

  /** Valide le journal d'une itération complète sans la restaurer. */
  commit(snapshot: TranspositionSnapshot): void {
    if (this.activeSnapshot === snapshot) this.activeSnapshot = null
  }

  /** Annule uniquement les modifications journalisées de l'itération. */
  restore(snapshot: TranspositionSnapshot): void {
    for (const [key, entry] of snapshot.changes) {
      if (entry) this.map.set(key, entry)
      else this.map.delete(key)
    }
    this.generation = snapshot.generation
    if (this.activeSnapshot === snapshot) this.activeSnapshot = null
  }

  /** Mémorise la valeur présente avant la première modification d'une case. */
  private recordChange(key: string): void {
    const snapshot = this.activeSnapshot
    if (!snapshot || snapshot.changes.has(key)) return
    snapshot.changes.set(key, this.map.get(key))
  }

  /** Écriture refusée après abort : la recherche vérifie avant d'appeler. */
  store(key: string, depth: number, score: number, flag: TTFlag, best: string | null): void {
    // Une borne non finie n'entre jamais dans la TT : relue comme un score
    // exact, elle annoncerait un mat adverse dans toute la suite de la recherche.
    if (!Number.isFinite(score)) return
    const existing = this.map.get(key)
    // Remplacement si plus profond, même profondeur mais nouvelle génération,
    // ou si l'entrée existante provient d'une génération plus ancienne.
    if (
      !existing ||
      existing.depth <= depth ||
      existing.generation !== this.generation
    ) {
      this.recordChange(key)
      if (this.map.size >= this.capacity) this.evict()
      this.map.set(key, { depth, score, flag, best, generation: this.generation })
    }
  }

  probe(key: string): TTEntry | undefined {
    const e = this.map.get(key)
    if (e && e.generation === this.generation) return e
    return undefined
  }

  /** Vieillissement : purge les entrées de la génération précédente. */
  private evict(): void {
    for (const [k, e] of this.map) {
      if (e.generation !== this.generation) {
        this.recordChange(k)
        this.map.delete(k)
      }
    }
    // Filet de sécurité : si toujours plein, on vide tout.
    if (this.map.size >= this.capacity) {
      if (this.activeSnapshot) {
        for (const key of this.map.keys()) this.recordChange(key)
      }
      this.map.clear()
    }
  }
}
