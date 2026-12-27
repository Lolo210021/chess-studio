import type { Language } from '../../types'
import { fr } from './fr'
import { en } from './en'

/**
 * Cœur i18n pur, sans React : dictionnaires + traduction.
 * Séparé du provider React (i18n.tsx) pour être importable par les libs pures
 * (chessUtils, premoves…) et testable sans DOM.
 */

export type Dict = Record<string, string>
export const DICTS: Record<Language, Dict> = { fr, en }

export type Vars = Record<string, string | number>

export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
}

/** Le français met le singulier à 0 et 1, l'anglais seulement à 1. */
export function pluralSuffix(lang: Language, count: number): 'one' | 'many' {
  if (lang === 'fr') return count <= 1 ? 'one' : 'many'
  return count === 1 ? 'one' : 'many'
}

/**
 * Traduction pure : repli sur le français si la clé manque dans la langue
 * courante, puis sur la clé brute si absente des deux dictionnaires.
 */
export function translate(lang: Language, key: string, vars?: Vars): string {
  const dict = DICTS[lang] ?? fr
  let template = dict[key]
  if (template == null && vars && typeof vars.count === 'number') {
    template = dict[`${key}.${pluralSuffix(lang, vars.count)}`]
  }
  if (template == null) template = fr[key]
  if (template == null) return key
  return interpolate(template, vars)
}
