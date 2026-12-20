import type { GameRecord } from '../types'

/**
 * Décision pure : le choix d'un bot est-il requis pour démarrer une partie ?
 * - mode 'bot'   → oui ;
 * - mode 'coach' → NON : le Coach est découplé des profils de bots, il analyse
 *   la position avec le moteur directement et adapte ses conseils ;
 * - mode 'duo'   → non (deux humains).
 * Utilisé par l'écran de configuration (Play.tsx) et testé ici.
 */
export type GameMode = 'bot' | 'coach' | 'duo'

export function requiresBotSelection(mode: GameMode): boolean {
  return mode === 'bot'
}

type GameIdentity = Pick<GameRecord, 'mode' | 'botId' | 'botName'>

/**
 * Mode réel d'une partie enregistrée. Les parties récentes portent `mode` ;
 * les anciennes sont reconnues par leur identifiant/nom d'adversaire (les
 * parties Coach historiques utilisaient `coach-<id>`).
 */
export function gameModeOf(game: GameIdentity): GameMode {
  if (game.mode === 'bot' || game.mode === 'coach' || game.mode === 'duo') return game.mode
  if (game.botId === 'coach' || game.botId.startsWith('coach-')) return 'coach'
  if (game.botId === 'duo' || game.botName === 'Joueur 2') return 'duo'
  return 'bot'
}

/** Libellé court de l'adversaire pour les listes (bibliothèque, analyse…). */
export function gameOpponentShort(game: GameIdentity): string {
  const mode = gameModeOf(game)
  if (mode === 'duo') return 'Deux joueurs'
  if (mode === 'coach') return `Coach ${game.botName}`
  return `vs ${game.botName}`
}

/** Libellé complet utilisé dans les confirmations de suppression. */
export function gameOpponentDescription(game: GameIdentity): string {
  const mode = gameModeOf(game)
  if (mode === 'duo') return 'la partie à deux joueurs (Duo)'
  if (mode === 'coach') return `la partie avec le coach ${game.botName}`
  return `la partie vs ${game.botName}`
}

/** Vrai si la partie se joue contre un bot (victoire/défaite personnelles). */
export function isVersusBot(game: GameIdentity): boolean {
  return gameModeOf(game) === 'bot'
}
