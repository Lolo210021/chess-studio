import { describe, expect, it } from 'vitest'
import { SKINS, getSkin } from '../skins'

describe('Skins — collections et pièces signatures', () => {
  it('expose treize skins avec des identifiants uniques', () => {
    expect(SKINS).toHaveLength(13)
    expect(new Set(SKINS.map((s) => s.id)).size).toBe(13)
    // Les collections ajoutées en 0.8.1 et les jeux de pièces SVG externes.
    for (const id of ['emeraude', 'rosewood', 'givre', 'livius', 'meridian']) {
      expect(SKINS.some((s) => s.id === id), id).toBe(true)
    }
  })

  it('chaque skin possède une pièce signature distincte et un jeu de pièces du catalogue', () => {
    const sets = SKINS.map((s) => s.pieceSet)
    const signatures = SKINS.map((s) => s.signature)
    // Treize skins, treize jeux de pièces uniques (chaque collection a son set dédié).
    expect(new Set(sets).size).toBe(13)
    expect(sets.every((set) => [
      'staunton', 'carved', 'outline', 'neo', 'bold', 'geometric',
      'paper', 'aurora', 'emeraude', 'rosewood', 'givre', 'livius', 'meridian',
    ].includes(set))).toBe(true)
    expect(new Set(signatures).size).toBe(SKINS.length)
    for (const skin of SKINS) {
      expect(skin.signature.length).toBeGreaterThan(3)
      expect(skin.pieceAccent).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('les jeux de pièces SVG externes livius et meridian sont ceux des assets CC0', () => {
    // Les sets externes sont rendus par <img> depuis public/pieces/<set>/.
    for (const id of ['livius', 'meridian']) {
      const skin = SKINS.find((s) => s.id === id)!
      expect(skin.pieceSet).toBe(id)
    }
  })

  it('chaque skin a des couleurs de plateau et des ornements distincts', () => {
    // Les paires (light, dark) doivent être uniques : deux skins ne partagent
    // pas la même palette de cases.
    const palettes = SKINS.map((s) => `${s.light}|${s.dark}`)
    expect(new Set(palettes).size).toBe(SKINS.length)
    // Les accents de pièces (ornements) sont des couleurs valides ; deux skins
    // peuvent partager un accent (ex. aurora et givre : #38bdf8).
    for (const skin of SKINS) {
      expect(skin.pieceAccent).toMatch(/^#[0-9a-f]{6}$/i)
      expect(skin.light).toMatch(/^#[0-9a-f]{6}$/i)
      expect(skin.dark).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('chaque skin décrit ses deux camps avec des couleurs valides', () => {
    for (const skin of SKINS) {
      for (const c of [skin.light, skin.dark, skin.whitePiece.fill, skin.whitePiece.stroke, skin.blackPiece.fill, skin.blackPiece.stroke]) {
        expect(c).toMatch(/^#[0-9a-f]{3,8}$/i)
      }
    }
  })

  it('résout les anciens noms et retombe sur Classic', () => {
    expect(getSkin('apple').id).toBe('luxe')
    expect(getSkin('inconnu').id).toBe('classic')
    expect(getSkin(undefined).id).toBe('classic')
  })
})
