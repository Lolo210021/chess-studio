import { describe, expect, it } from 'vitest'
import { isKeyMoment, KEY_MOMENT_DROP_THRESHOLD } from '../keyMoments'
import type { MoveClassification } from '../../types'

// Contrats des moments clés (0.9.3B) :
//  - les classifications brillant / erreur / gaffe / coupManque sont TOUJOURS
//    des moments clés, quelle que soit la chute de chances de victoire ;
//  - tout autre coup devient un moment clé dès que la chute de chances de
//    victoire atteint le seuil de 20 points, quel que soit son classement
//    (bon, théorie, etc.) ;
//  - en dessous du seuil, pas d'alerte.

describe('keyMoments — seuil et isKeyMoment', () => {
  it('le seuil de chute est de 20 points de pourcentage', () => {
    expect(KEY_MOMENT_DROP_THRESHOLD).toBe(20)
  })

  it.each<[MoveClassification]>([
    ['brillant'],
    ['erreur'],
    ['gaffe'],
    ['coupManque'],
  ])('est toujours un moment clé pour « %s », même sans chute de chances de victoire', (classification) => {
    expect(isKeyMoment(classification, 0)).toBe(true)
    expect(isKeyMoment(classification, 5)).toBe(true)
    // Et même avec une chute négative (chances de victoire en hausse).
    expect(isKeyMoment(classification, -30)).toBe(true)
  })

  it.each<[MoveClassification]>([
    ['bon'],
    ['theorie'],
    ['excellent'],
    ['meilleur'],
    ['imprecision'],
    ['force'],
    ['inconnu'],
  ])('dépend de la chute de chances de victoire pour « %s »', (classification) => {
    expect(isKeyMoment(classification, KEY_MOMENT_DROP_THRESHOLD)).toBe(true)
    expect(isKeyMoment(classification, KEY_MOMENT_DROP_THRESHOLD - 1)).toBe(false)
  })

  it('seuil exact : chute de 20 points = moment clé, 19 = non', () => {
    expect(isKeyMoment('bon', 20)).toBe(true)
    expect(isKeyMoment('bon', 19)).toBe(false)
    expect(isKeyMoment('theorie', 20)).toBe(true)
    expect(isKeyMoment('theorie', 19.99)).toBe(false)
  })

  it('une chute forte reste un moment clé même pour un bon coup ou du livre', () => {
    // Ex. du doc : un coup « bon » qui fait passer de +80 % à +55 % (chute 25).
    expect(isKeyMoment('bon', 25)).toBe(true)
    expect(isKeyMoment('theorie', 40)).toBe(true)
  })

  it('aucune chute ni classification forte = pas de moment clé', () => {
    expect(isKeyMoment('bon', 0)).toBe(false)
    expect(isKeyMoment('theorie', 0)).toBe(false)
    expect(isKeyMoment('inconnu', 10)).toBe(false)
    expect(isKeyMoment('force', 19)).toBe(false)
  })
})
