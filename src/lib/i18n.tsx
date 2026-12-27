import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { Language } from '../types'
import { fr } from './i18n/fr'
import { en } from './i18n/en'

/**
 * i18n léger 100 % local : contexte React + dictionnaires TS, aucune dépendance.
 *
 * - Repli français : sans provider (tests, rendu isolé), t() renvoie le français.
 * - Interpolation : {nom} dans les dictionnaires.
 * - Pluriels : clé `.one` / `.many` choisis selon la langue (le français met le
 *   singulier à 0 et 1, l'anglais seulement à 1) ; repli sur la clé brute.
 * - Repli de dictionnaire : français si la clé manque dans la langue courante,
 *   puis la clé brute si absente partout.
 */

export const LANGUAGES: { id: Language; label: string }[] = [
  { id: 'fr', label: 'Français' },
  { id: 'en', label: 'English' },
]

type Dict = Record<string, string>
const DICTS: Record<Language, Dict> = { fr, en }

export type Vars = Record<string, string | number>

function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
}

function pluralSuffix(lang: Language, count: number): 'one' | 'many' {
  if (lang === 'fr') return count <= 1 ? 'one' : 'many'
  return count === 1 ? 'one' : 'many'
}

/** Traduction pure, testable sans React. */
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

interface I18nValue {
  lang: Language
  t: (key: string, vars?: Vars) => string
}

/** Valeur par défaut : français, pour les rendus sans provider. */
const I18nContext = createContext<I18nValue>({
  lang: 'fr',
  t: (key, vars) => translate('fr', key, vars),
})

export function I18nProvider({ lang, children }: { lang: Language; children: ReactNode }) {
  const value = useMemo<I18nValue>(() => ({
    lang,
    t: (key, vars) => translate(lang, key, vars),
  }), [lang])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  return useContext(I18nContext)
}
