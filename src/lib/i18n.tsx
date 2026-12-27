import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { Language } from '../types'
import { translate, type Vars } from './i18n/core'

/**
 * Provider React i18n. La logique pure vit dans ./i18n/core (sans React) ;
 * ce module ne fait que binder la langue courante au contexte.
 *
 * - Repli français : sans provider (tests, rendu isolé), t() renvoie le français.
 * - Interpolation : {nom}. Pluriels : clés .one/.many selon la langue.
 */

export { translate } from './i18n/core'
export type { Vars } from './i18n/core'

export const LANGUAGES: { id: Language; label: string }[] = [
  { id: 'fr', label: 'Français' },
  { id: 'en', label: 'English' },
]

interface I18nValue {
  lang: Language
  t: (key: string, vars?: Vars) => string
}

/** Valeur par défaut : français, pour les rendus sans provider. */
const I18nContext = createContext<I18nValue>({
  lang: 'fr',
  t: (key, vars) => translate('fr', key, vars),
})

export function I18nProvider({ lang, children }: { lang: Language; children?: ReactNode }) {
  const value = useMemo<I18nValue>(() => ({
    lang,
    t: (key, vars) => translate(lang, key, vars),
  }), [lang])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  return useContext(I18nContext)
}
