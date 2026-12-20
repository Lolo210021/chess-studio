import type { Puzzle } from '../types'

/**
 * Collection intégrée de puzzles.
 * Chaque solution est une séquence UCI alternant coups du joueur / réponses du bot.
 * Validée automatiquement par le test `puzzles.test.ts`.
 */
export const BUILTIN_PUZZLES: Puzzle[] = [
  {
    id: 'p01', title: 'Mat de la dernière rangée', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', turn: 'w',
    solution: ['a1a8'], theme: 'mat en 1', difficulty: 'facile',
    description: 'Le roi noir est bloqué par ses propres pions : le mat de la dernière rangée est imparable.',
  },
  {
    id: 'p02', title: 'Mat à la g7', fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', turn: 'w',
    solution: ['f7g7'], theme: 'mat en 1', difficulty: 'facile',
    description: 'La dame s\'appuie sur son roi pour mater à la g7.',
  },
  {
    id: 'p03', title: 'Mat étouffé', fen: '6rk/6pp/8/6N1/8/8/8/K7 w - - 0 1', turn: 'w',
    solution: ['g5f7'], theme: 'mat en 1', difficulty: 'facile',
    description: 'Le cavalier mate un roi prisonnier de ses propres pièces.',
  },
  {
    id: 'p04', title: 'Fourchette royale', fen: 'r3k2r/8/4N3/8/8/8/8/4K3 w kq - 0 1', turn: 'w',
    solution: ['e6c7'], theme: 'fourchette', difficulty: 'moyen',
    description: 'Le cavalier saute en c7 : échec au roi e8, et la tour a8 est perdue au coup suivant.',
  },
  {
    id: 'p05', title: 'Clouage gagnant', fen: '5k2/8/8/5q2/8/8/8/5R1K w - - 0 1', turn: 'w',
    solution: ['f1f5'], theme: 'gain de matériel', difficulty: 'facile',
    description: 'La dame noire est en prise : capturez-la.',
  },
  {
    id: 'p06', title: 'Sacrifice à la dernière rangée', fen: '5rk1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1', turn: 'w',
    solution: ['d1d8', 'f8d8', 'e1e8'], theme: 'mat en 2', difficulty: 'difficile',
    description: 'Sacrifiez la tour pour dévier le défenseur, puis matez avec la seconde tour.',
  },
  {
    id: 'p07', title: 'Mat du berger accéléré', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1', turn: 'w',
    solution: ['h5f7'], theme: 'attaque du roi', difficulty: 'moyen',
    description: 'Le point faible f7 n\'est défendu que par le roi.',
  },
  {
    id: 'p08', title: 'Double attaque de dame', fen: '3k4/8/8/3q4/8/8/3R4/3K4 w - - 0 1', turn: 'w',
    solution: ['d2d5'], theme: 'gain de matériel', difficulty: 'moyen',
    description: 'La dame noire est en prise directe.',
  },
  {
    id: 'p09', title: 'Promotion décisive', fen: '8/1P6/8/8/8/8/7k/1K6 w - - 0 1', turn: 'w',
    solution: ['b7b8q'], theme: 'promotion', difficulty: 'facile',
    description: 'Poussez le pion et choisissez la promotion adaptée.',
  },
  {
    id: 'p10', title: 'Mat en diagonale', fen: '6k1/8/6K1/8/8/8/8/1Q6 w - - 0 1', turn: 'w',
    solution: ['b1b8'], theme: 'mat en 1', difficulty: 'moyen',
    description: 'La reine file en g7 : le roi est coincé par son propre... recherchez le coup qui mate.',
  },
  {
    id: 'p13', title: 'Deux tours : l\'échelle', fen: '7k/8/8/8/8/8/R7/1R5K w - - 0 1', turn: 'w',
    solution: ['a2a7', 'h8g8', 'b1b8'], theme: 'mat en 2', difficulty: 'difficile',
    description: 'Technique de l\'échelle : une tour coupe la 7e rangée, l\'autre mate.',
  },
  {
    id: 'p15', title: 'Cavalier en f7', fen: 'r1bqk2r/pppp1ppp/2n5/4N3/4P3/8/PPPP1PPP/RNBQKB1R w KQkq - 0 1', turn: 'w',
    solution: ['e5f7'], theme: 'attaque du roi', difficulty: 'difficile',
    description: 'Le saut du cavalier en f7 vise le roi et la dame.',
  },
  {
    id: 'p16', title: 'Promotion mat', fen: '7k/5P2/6K1/8/8/8/8/8 w - - 0 1', turn: 'w',
    solution: ['f7f8q'], theme: 'promotion', difficulty: 'moyen',
    description: 'La promotion en dame donne mat immédiatement.',
  },
  {
    id: 'p18', title: 'Zouzoula de dame', fen: '8/8/8/2k5/8/8/8/K2Q4 w - - 0 1', turn: 'w',
    solution: ['d1d5+'], theme: 'technique', difficulty: 'moyen',
    description: 'Approchez la dame pour confiner le roi.',
  },
  {
    id: 'p19', title: 'Fourchette du cavalier', fen: '4k3/7q/8/8/6N1/8/8/K7 w - - 0 1', turn: 'w',
    solution: ['g4f6'], theme: 'fourchette', difficulty: 'moyen',
    description: 'Le saut en f6 donne échec au roi e8 et attaque la dame en h7.',
  },
  {
    id: 'p20', title: 'La dame a la derniere rangee', fen: '6k1/5ppp/8/8/8/8/8/QR5K w - - 0 1', turn: 'w',
    solution: ['a1a8'], theme: 'mat en 1', difficulty: 'facile',
    description: 'La dame file en b8 : le roi est bloque par ses pions.',
  },
  {
    id: 'p21', title: 'Promotion avec capture', fen: '3r3k/4P1pp/8/8/8/8/8/K7 w - - 0 1', turn: 'w',
    solution: ['e7d8q'], theme: 'promotion', difficulty: 'moyen',
    description: 'Capturez en promouvant : le mat suit immediatement.',
  },
  {
    id: 'p22', title: 'Deflection gagnante', fen: 'r5k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', turn: 'w',
    solution: ['a1a8'], theme: 'gain de matériel', difficulty: 'facile',
    description: 'La tour noire de a8 est en prise : profitez-en.',
  },
  {
    id: 'p23', title: 'Exploiter le clouage', fen: 'r3k3/8/4n3/8/8/8/4R3/4K3 w - - 0 1', turn: 'w',
    solution: ['e2e6'], theme: 'clouage', difficulty: 'moyen',
    description: 'Le cavalier est cloue sur la colonne e : capturez-le.',
  },
  {
    id: 'p24', title: 'Double attaque de pion', fen: 'k7/8/2n1n3/8/3P4/8/8/K7 w - - 0 1', turn: 'w',
    solution: ['d4d5'], theme: 'fourchette', difficulty: 'moyen',
    description: 'L’avance d4-d5 attaque les deux cavaliers à la fois.',
  },
  {
    id: 'p25', title: 'Mat des noirs', fen: '4k3/r7/8/8/8/8/5PPP/6K1 b - - 0 1', turn: 'b',
    solution: ['a7a1'], theme: 'mat en 1', difficulty: 'facile',
    description: 'La tour noire descend en a1 : mat de la derniere rangee.',
  },
  {
    id: 'p26', title: 'Dame pendante', fen: '8/8/8/q7/8/8/8/R3K2k w - - 0 1', turn: 'w',
    solution: ['a1a5'], theme: 'gain de matériel', difficulty: 'facile',
    description: 'La dame noire est sans defense sur la colonne a.',
  },
  {
    id: 'p27', title: 'Mat appuyé par le roi', fen: '6k1/8/6K1/8/8/8/8/R7 w - - 0 1', turn: 'w',
    solution: ['a1a8'], theme: 'mat en 1', difficulty: 'moyen',
    description: 'Le roi blanc couvre la 7e rangee : la tour achève en a8.',
  },
  {
    id: 'p29', title: 'Éviter le pat : choisissez bien !', fen: 'k7/2P5/1K6/8/8/8/8/8 w - - 0 1', turn: 'w',
    solution: ['c7c8r'], theme: 'technique', difficulty: 'difficile',
    description: 'Attention : la dame ici donnerait pat ! Choisissez la bonne promotion.',
  },
  {
    id: 'p30', title: 'Prise en diagonale', fen: 'k7/8/8/8/3q4/8/1B6/6K1 w - - 0 1', turn: 'w',
    solution: ['b2d4'], theme: 'gain de matériel', difficulty: 'facile',
    description: 'La dame noire se trouve sur la grande diagonale du fou.',
  },
  {
    id: 'p31', title: 'Mat du fou de cases blanches', fen: '6k1/5ppp/8/8/8/8/8/1Q4BK w - - 0 1', turn: 'w',
    solution: ['b1b8'], theme: 'mat en 1', difficulty: 'moyen',
    description: 'Le fou en g1 verrouille la diagonale : la dame termine au coin.',
  },
  {
    id: 'p32', title: 'Fourchette du cavalier royal', fen: '2r1k3/8/8/1N6/8/8/8/4K3 w - - 0 1', turn: 'w',
    solution: ['b5d6'], theme: 'fourchette', difficulty: 'moyen',
    description: 'Un saut de cavalier qui donne echec et attaque la tour en c8.',
  },
  {
    id: 'p33', title: 'La dame appuyee par le fou', fen: '7k/8/8/8/4Q3/8/2B5/6K1 w - - 0 1', turn: 'w',
    solution: ['e4h7'], theme: 'mat en 1', difficulty: 'moyen',
    description: 'La dame rejoint h7 en diagonale, protegee par le fou en c2.',
  },
  {
    id: 'p36', title: 'Le mat du portail', fen: '7k/7p/5P2/8/8/8/8/6QK w - - 0 1', turn: 'w',
    solution: ['g1g7'], theme: 'mat en 1', difficulty: 'moyen',
    description: 'La dame file en g7, protegee par le pion de f6 : le roi est pris au piege.',
  },
  {
    id: 'p37', title: 'L’échelle des tours', fen: 'k7/8/8/8/8/8/7R/K5R1 w - - 0 1', turn: 'w',
    solution: ['g1g7', 'a8b8', 'h2h8'], theme: 'mat en 2', difficulty: 'moyen',
    description: 'Première tour : elle coupe la 7e rangée. Le roi fuit sur la 8e, la seconde tour mate.',
  },
  {
    id: 'p39', title: 'Fourchette au centre', fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', turn: 'w',
    solution: ['d5c7'], theme: 'fourchette', difficulty: 'moyen',
    description: 'Le cavalier attaque le roi et la tour d’un coup : la tour tombe au coup suivant.',
  },
]
