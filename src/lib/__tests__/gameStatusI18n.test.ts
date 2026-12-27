import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { gameStatus } from '../chessUtils'

// Contrats de gameStatus i18n (lib pure, sans UI) :
//  - sans langue, les chaînes françaises sont strictement inchangées ;
//  - avec lang='en', les textes sont traduits, y compris la raison de nulle ;
//  - le code reason renvoyé reste brut dans les deux langues (donnée stable).

function mateGame(): Chess {
  const g = new Chess('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')
  g.move('a1a8')
  return g
}

describe('gameStatus — français par défaut inchangé', () => {
  it('mat', () => {
    const st = gameStatus(mateGame())
    expect(st.text).toBe('Échec et mat — les blancs gagnent')
    expect(st.reason).toBe('mat')
  })

  it('pat', () => {
    const st = gameStatus(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))
    expect(st.text).toBe('Partie nulle (pat)')
    expect(st.reason).toBe('pat')
  })

  it('échec', () => {
    const st = gameStatus(new Chess('4k3/8/8/8/8/8/4R3/4K3 b - - 0 1'))
    expect(st.text).toBe('Échec !')
    expect(st.over).toBe(false)
  })
})

describe('gameStatus — anglais', () => {
  it('mat', () => {
    const st = gameStatus(mateGame(), 'en')
    expect(st.text).toBe('Checkmate — White wins')
    expect(st.reason).toBe('mat') // code brut inchangé
  })

  it('pat avec raison traduite dans le texte', () => {
    const st = gameStatus(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'), 'en')
    expect(st.text).toBe('Draw (stalemate)')
    expect(st.reason).toBe('pat')
  })

  it('échec', () => {
    const st = gameStatus(new Chess('4k3/8/8/8/8/8/4R3/4K3 b - - 0 1'), 'en')
    expect(st.text).toBe('Check!')
  })
})
