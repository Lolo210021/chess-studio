import { Chess } from 'chess.js'

/**
 * Premoves (coups pré-enregistrés) — logique pure, sans UI.
 *
 * Un premove est saisi pendant que c'est le tour de l'adversaire : il ne peut
 * pas être validé tout de suite (la position changera). On le mémorise avec la
 * FEN de saisie, puis on le résout après le coup adverse :
 *  - légal dans la nouvelle position → il est joué (et consommé) ;
 *  - illégal → il est annulé et signalé.
 *
 * L'UI (bouton, file d'attente visuelle) n'est pas couverte ici : ce module
 * expose la logique testable que l'UI pourra brancher plus tard.
 */

export interface Premove {
  /** Coup en UCI (ex. e2e4, e7e8q pour une promotion). */
  uci: string
  /** FEN au moment de la saisie (trait à l'adversaire). */
  fen: string
}

const UCI_RE = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/

/** Format UCI basique : deux cases distinctes + suffixe de promotion optionnel. */
export function isValidUci(uci: string): boolean {
  const m = UCI_RE.exec(uci)
  return Boolean(m && m[1] !== m[2])
}

/** Le coup UCI est-il légal dans la position donnée ? (promotions incluses) */
export function premoveLegalInFen(fen: string, uci: string): boolean {
  if (!isValidUci(uci)) return false
  try {
    const game = new Chess(fen)
    return game.moves({ square: uci.slice(0, 2) as never, verbose: true }).some((m) => m.lan === uci)
  } catch {
    return false
  }
}

export type PremoveSetResult = { ok: true } | { ok: false; error: string }
export type PremoveResolveResult = { play: string } | { cancelled: string }

/**
 * Parse le paramètre d'URL `?premove=` (saisie par code, sans UI).
 * Renvoie l'UCI si valide, null sinon ou si absent.
 */
export function parsePremoveParam(param: string | null): string | null {
  if (!param) return null
  const uci = param.trim()
  return isValidUci(uci) ? uci : null
}

/** File à un seul premove ; une position ou un undo invalide appelle clear(). */
export class PremoveQueue {
  private premove: Premove | null = null

  get current(): Premove | null {
    return this.premove
  }

  /**
   * Enregistre un premove depuis la position courante (trait adverse).
   * Seul le format UCI est validé tout de suite ; la légalité sera vérifiée
   * après le coup adverse via resolveAfterOpponentMove.
   */
  set(fen: string, uci: string): PremoveSetResult {
    if (!isValidUci(uci)) return { ok: false, error: `Format UCI invalide : ${uci}` }
    this.premove = { uci, fen }
    return { ok: true }
  }

  /** Annule le premove courant (undo, nouvelle partie, coup adverse annulé…). */
  clear(): void {
    this.premove = null
  }

  /**
   * À appeler après le coup adverse, avec la FEN resultante.
   * - premove légal → { play: uci } et la file est vidée (consommé) ;
   * - premove illégal → { cancelled: uci } et la file est vidée ;
   * - aucun premove → null.
   */
  resolveAfterOpponentMove(newFen: string): PremoveResolveResult | null {
    if (!this.premove) return null
    const { uci } = this.premove
    this.premove = null
    if (premoveLegalInFen(newFen, uci)) return { play: uci }
    return { cancelled: uci }
  }
}
