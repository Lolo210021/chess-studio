import { useSyncExternalStore } from 'react'
import { ACCENTS, DEFAULT_ACCENT } from '../../../src/lib/accents'

/**
 * Réglages du site, mêmes options que l'application (Paramètres) :
 * accent et vitesse des animations de pièces.
 * Persistés dans le navigateur ; l'accent colore tout le site.
 */

export type AnimSpeed = 'douce' | 'normale' | 'rapide' | 'aucune'

export const ANIM_SPEEDS: Record<AnimSpeed, { label: string; ms: number }> = {
  douce: { label: 'Douce', ms: 620 },
  normale: { label: 'Normale', ms: 380 },
  rapide: { label: 'Rapide', ms: 160 },
  aucune: { label: 'Aucune', ms: 0 },
}

export interface SiteSettings {
  accentId: string
  animSpeed: AnimSpeed
}

const KEY = 'chess-studio-site-v1'
const DEFAULTS: SiteSettings = { accentId: DEFAULT_ACCENT, animSpeed: 'normale' }

function load(): SiteSettings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SiteSettings>) }
  } catch {
    return DEFAULTS
  }
}

let state: SiteSettings = load()
const listeners = new Set<() => void>()

export function getSiteSettings(): SiteSettings {
  return state
}

export function setSiteSettings(patch: Partial<SiteSettings>): void {
  state = { ...state, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* stockage indisponible : réglage conservé pour la session */
  }
  applyToDocument(state)
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useSiteSettings(): [SiteSettings, (patch: Partial<SiteSettings>) => void] {
  const s = useSyncExternalStore(subscribe, getSiteSettings, getSiteSettings)
  return [s, setSiteSettings]
}

export function accentFor(id: string) {
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]
}

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

/** Applique l'accent et la vitesse aux variables CSS de la page. */
export function applyToDocument(s: SiteSettings): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const acc = accentFor(s.accentId)
  const [r, g, b] = hexToRgb(acc.dark.accent)
  const darker = (v: number) => Math.round(v * 0.6)
  root.style.setProperty('--brass', acc.dark.accent)
  root.style.setProperty('--brass-hi', acc.dark.hover)
  root.style.setProperty('--brass-lo', `rgb(${darker(r)}, ${darker(g)}, ${darker(b)})`)
  root.style.setProperty('--brass-rgb', `${r}, ${g}, ${b}`)
  root.style.setProperty('--move-ms', `${ANIM_SPEEDS[s.animSpeed].ms}ms`)
}
