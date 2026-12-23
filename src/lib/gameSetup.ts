import type { GameRecord } from '../types'

/**
 * Décision pure : le choix d'un bot est-il requis pour démarrer une partie ?
 * - mode 'bot' → oui ;
 * - mode 'duo' → non (deux humains).
 * Utilisé par l'écran de configuration (Play.tsx) et testé ici.
 */
export type GameMode = 'bot' | 'duo'

export function requiresBotSelection(mode: GameMode): boolean {
  return mode === 'bot'
}

type GameIdentity = Pick<GameRecord, 'mode' | 'botId' | 'botName'>

/**
 * Mode réel d'une partie enregistrée. Les parties récentes portent `mode` ;
 * les anciennes sont reconnues par leur identifiant/nom d'adversaire.
 * Les parties « Coach » historiques (mode retiré) sont traitées comme des
 * parties contre un bot : l'adversaire a toujours été un moteur local.
 */
export function gameModeOf(game: GameIdentity): GameMode {
  if (game.mode === 'bot' || game.mode === 'duo') return game.mode
  const legacyMode = game.mode as string | undefined
  if (legacyMode === 'coach' || game.botId === 'coach' || game.botId.startsWith('coach-')) return 'bot'
  if (game.botId === 'duo' || game.botName === 'Joueur 2') return 'duo'
  return 'bot'
}

/** Libellé court de l'adversaire pour les listes (bibliothèque, analyse…). */
export function gameOpponentShort(game: GameIdentity): string {
  const mode = gameModeOf(game)
  if (mode === 'duo') return 'Deux joueurs'
  return `vs ${game.botName}`
}

/** Libellé complet utilisé dans les confirmations de suppression. */
export function gameOpponentDescription(game: GameIdentity): string {
  const mode = gameModeOf(game)
  if (mode === 'duo') return 'la partie à deux joueurs (Duo)'
  return `la partie vs ${game.botName}`
}

/** Vrai si la partie se joue contre un bot (victoire/défaite personnelles). */
export function isVersusBot(game: GameIdentity): boolean {
  return gameModeOf(game) === 'bot'
}
