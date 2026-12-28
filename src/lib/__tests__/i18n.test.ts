import { describe, expect, it } from 'vitest'
import { translate } from '../i18n'
import { fr } from '../i18n/fr'
import { en } from '../i18n/en'

// Contrats de l'i18n :
//  - l'interpolation remplace {var} ;
//  - les pluriels suivent la règle de la langue (français : singulier à 0 et 1,
//    anglais : singulier seulement à 1) ;
//  - une clé absente de la langue courante replie sur le français, puis sur la clé ;
//  - les dictionnaires fr et en ont exactement les mêmes clés.

describe('translate — interpolation et repli', () => {
  it('interpole les variables', () => {
    expect(translate('fr', 'app.footer', { version: '1.0' })).toBe('Autonomy Chess v1.0 · 100 % local')
    expect(translate('en', 'app.footer', { version: '1.0' })).toBe('Autonomy Chess v1.0 · 100% local')
  })

  it('laisse les variables inconnues telles quelles', () => {
    expect(translate('fr', 'app.footer', {})).toBe('Autonomy Chess v{version} · 100 % local')
  })

  it('replie sur le français si la clé manque en anglais', () => {
    const key = 'library.opp.vs'
    expect(translate('en', key, { name: 'Ada' })).toBe('vs Ada')
  })

  it('renvoie la clé brute si absente des deux dictionnaires', () => {
    expect(translate('fr', 'cle.inexistante')).toBe('cle.inexistante')
  })
})

describe('translate — pluriels', () => {
  it('français : singulier à 0 et 1, pluriel dès 2', () => {
    expect(translate('fr', 'library.count', { count: 0 })).toBe('0 partie')
    expect(translate('fr', 'library.count', { count: 1 })).toBe('1 partie')
    expect(translate('fr', 'library.count', { count: 2 })).toBe('2 parties')
  })

  it('anglais : singulier seulement à 1', () => {
    expect(translate('en', 'library.count', { count: 0 })).toBe('0 games')
    expect(translate('en', 'library.count', { count: 1 })).toBe('1 game')
    expect(translate('en', 'library.count', { count: 2 })).toBe('2 games')
  })
})

describe('dictionnaires — parité fr/en', () => {
  it('ont exactement les mêmes clés', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort())
  })

  it('aucune valeur vide', () => {
    for (const dict of [fr, en]) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim().length > 0, key).toBe(true)
      }
    }
  })
})
