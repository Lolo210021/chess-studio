import type { Puzzle } from '../types'

/**
 * 206 problèmes générés et validés par chess.js
 * (scripts/generate-puzzles.mjs). Ne pas éditer à la main.
 */
export const GENERATED_PUZZLES: Puzzle[] = [
  {
    "id": "g001",
    "title": "Fourchette de cavalier 9",
    "fen": "5b2/4k1r1/8/8/3N4/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d4e6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le cavalier fourchette la tour en b7 et le fou en c8.",
    "source": "builtin"
  },
  {
    "id": "g002",
    "title": "Cavalier prend la dame (c5)",
    "fen": "7k/8/8/2q5/8/1N6/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "b3c5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g003",
    "title": "Mat arabe (tour a7)",
    "fen": "k7/7R/2N5/8/4K3/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "h7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g004",
    "title": "Mat au coin (dame c1)",
    "fen": "k7/pp6/8/8/8/8/8/2Q4K w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la 8e rangée : mat au coin.",
    "source": "builtin"
  },
  {
    "id": "g005",
    "title": "Mat du couloir (dame d1)",
    "fen": "1k6/ppp5/8/8/8/8/8/1K2Q3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la dernière rangée : mat du couloir.",
    "source": "builtin"
  },
  {
    "id": "g006",
    "title": "Mat du couloir (tour a1)",
    "fen": "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "a1a8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est bloqué par ses propres pions : la tour file et mate.",
    "source": "builtin"
  },
  {
    "id": "g007",
    "title": "Fourchette de cavalier 5",
    "fen": "3k1r2/8/8/2N5/8/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "c5e6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Échec + attaque de la tour en c8.",
    "source": "builtin"
  },
  {
    "id": "g008",
    "title": "Mat au bord (dame c7)",
    "fen": "k7/5Q2/1K6/8/8/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "f7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc protège la case h7 : la dame s’y installe et mate.",
    "source": "builtin"
  },
  {
    "id": "g009",
    "title": "Mat au coin (dame e1)",
    "fen": "7k/6pp/8/8/8/8/8/K2Q4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la 8e rangée : mat au coin.",
    "source": "builtin"
  },
  {
    "id": "g010",
    "title": "Mat arabe (tour e7)",
    "fen": "k7/3R4/2N5/8/4K3/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "d7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g011",
    "title": "Mat du couloir (tour a1)",
    "fen": "1k6/ppp5/8/8/8/8/8/1K5R w - - 0 1",
    "turn": "w",
    "solution": [
      "h1h8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est bloqué par ses propres pions : la tour file et mate.",
    "source": "builtin"
  },
  {
    "id": "g012",
    "title": "Dame contre dame (c6)",
    "fen": "7k/8/2q5/8/8/8/6K1/2Q5 w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Échange direct : la dame noire n’est pas défendue.",
    "source": "builtin"
  },
  {
    "id": "g013",
    "title": "Pièce en prise (pion contre cavalier)",
    "fen": "3k4/8/8/5n2/6P1/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "g4f5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g014",
    "title": "Fourchette de cavalier 8",
    "fen": "k3r3/8/8/3N4/8/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d5c7"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Échec au roi en a8 + attaque de la tour en e8.",
    "source": "builtin"
  },
  {
    "id": "g015",
    "title": "Pion prend la dame (f5)",
    "fen": "k7/8/8/2q5/3P4/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "d4c5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g016",
    "title": "Attaque du point f7 (mat du berger)",
    "fen": "r1bkqb1r/ppp1pppp/2n2n2/Q2p4/3P1B2/8/PPP1PPPP/RN1K1BNR w QKqk - 0 1",
    "turn": "w",
    "solution": [
      "a5c7"
    ],
    "theme": "attaque du roi",
    "difficulty": "moyen",
    "description": "f7 n’est défendu que par le roi, et le fou de c4 protège la dame.",
    "source": "builtin"
  },
  {
    "id": "g017",
    "title": "Mat du couloir (tour d1)",
    "fen": "6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est bloqué par ses propres pions : la tour file et mate.",
    "source": "builtin"
  },
  {
    "id": "g018",
    "title": "Mat étouffé (cavalier d6)",
    "fen": "kr6/pp6/4N3/8/8/8/8/6K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "e6c7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi noir est prisonnier de ses propres pièces : le cavalier achève.",
    "source": "builtin"
  },
  {
    "id": "g019",
    "title": "Cavalier prend la dame (c5)",
    "fen": "k7/8/8/5q2/8/6N1/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "g3f5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g020",
    "title": "Fourchette de pion miroir",
    "fen": "8/4k1r1/8/5P2/8/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "f5f6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le pion attaque le roi et la tour d’un coup.",
    "source": "builtin"
  },
  {
    "id": "g021",
    "title": "Fourchette de cavalier 1",
    "fen": "3k1q2/8/8/6N1/8/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "g5e6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le cavalier donne l’échec et fourchette la dame en c8.",
    "source": "builtin"
  },
  {
    "id": "g022",
    "title": "Mat étouffé (cavalier h6)",
    "fen": "6rk/6pp/7N/8/8/8/8/1K6 w - - 0 1",
    "turn": "w",
    "solution": [
      "h6f7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi noir est prisonnier de ses propres pièces : le cavalier achève.",
    "source": "builtin"
  },
  {
    "id": "g023",
    "title": "Échelle et couloir (c1/d2)",
    "fen": "6k1/5ppp/8/8/8/8/3R4/2R3K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La seconde tour protège la première : mat du couloir garanti.",
    "source": "builtin"
  },
  {
    "id": "g024",
    "title": "Pièce en prise (fou sur la grande diagonale)",
    "fen": "k7/8/8/8/3q4/8/1B6/6K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "b2d4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g025",
    "title": "Fou prend la dame (d5)",
    "fen": "k7/8/8/4q3/8/6B1/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "g3e5"
    ],
    "theme": "gain de matériel",
    "difficulty": "moyen",
    "description": "La dame noire est sur la diagonale du fou, sans défense : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g026",
    "title": "Mat arabe (tour c7)",
    "fen": "k7/5R2/2N5/8/4K3/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "f7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g027",
    "title": "Mat au bord (dame f7)",
    "fen": "7k/5Q2/6K1/8/8/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "f7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc protège la case h7 : la dame s’y installe et mate.",
    "source": "builtin"
  },
  {
    "id": "g028",
    "title": "Fourchette de pion miroir (roi/tour)",
    "fen": "8/r1k5/8/1P6/8/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "b5b6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le pion avance et attaque simultanément le roi et la tour.",
    "source": "builtin"
  },
  {
    "id": "g029",
    "title": "Fourchette de pion (roi/tour)",
    "fen": "8/4k1r1/8/5P2/8/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "f5f6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le pion donne l’échec et attaque la tour.",
    "source": "builtin"
  },
  {
    "id": "g030",
    "title": "Fourchette de pion (roi/tour)",
    "fen": "8/3k1r2/8/4P3/8/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e5e6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le pion donne l’échec au roi et attaque la tour en f7.",
    "source": "builtin"
  },
  {
    "id": "g031",
    "title": "Fourchette de cavalier 4",
    "fen": "3k1r2/8/8/6N1/8/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "g5e6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Échec + attaque de la tour en c8.",
    "source": "builtin"
  },
  {
    "id": "g032",
    "title": "Tour prend la dame (g4)",
    "fen": "k7/8/8/8/1q6/8/8/KR6 w - - 0 1",
    "turn": "w",
    "solution": [
      "b1b4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g033",
    "title": "Mat au coin (tour f1)",
    "fen": "7k/6pp/8/8/8/8/8/K1R5 w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.",
    "source": "builtin"
  },
  {
    "id": "g034",
    "title": "Mat au bord (dame e7)",
    "fen": "k7/3Q4/1K6/8/8/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "d7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc protège la case h7 : la dame s’y installe et mate.",
    "source": "builtin"
  },
  {
    "id": "g035",
    "title": "Tour prend la dame (f5)",
    "fen": "7k/8/8/5q2/8/8/8/5R1K w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g036",
    "title": "Tour prend la dame en travers (c6)",
    "fen": "7k/8/R1q5/8/8/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "a6c6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : la tour la cueille.",
    "source": "builtin"
  },
  {
    "id": "g037",
    "title": "Pion prend la dame (e5)",
    "fen": "k7/8/8/3q4/4P3/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "e4d5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g038",
    "title": "Tour prend la dame en travers (d4)",
    "fen": "7k/8/8/8/R2q4/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "a4d4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : la tour la cueille.",
    "source": "builtin"
  },
  {
    "id": "g039",
    "title": "Fourchette de cavalier 1",
    "fen": "2q1k3/8/8/1N6/8/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "b5d6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le cavalier donne l’échec et fourchette la dame en c8.",
    "source": "builtin"
  },
  {
    "id": "g040",
    "title": "Dame contre dame (d5)",
    "fen": "k7/8/8/4q3/8/8/1K6/4Q3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Échange direct : la dame noire n’est pas défendue.",
    "source": "builtin"
  },
  {
    "id": "g041",
    "title": "Mat étouffé (cavalier h6)",
    "fen": "kr6/pp6/N7/8/8/8/8/6K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "a6c7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi noir est prisonnier de ses propres pièces : le cavalier achève.",
    "source": "builtin"
  },
  {
    "id": "g042",
    "title": "Pièce en prise (fou sur la grande diagonale)",
    "fen": "7k/8/8/8/4q3/8/6B1/1K6 w - - 0 1",
    "turn": "w",
    "solution": [
      "g2e4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g043",
    "title": "Cavalier prend la dame (d6)",
    "fen": "k7/8/4q3/6N1/8/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "g5e6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g044",
    "title": "Mat arabe (tour b7)",
    "fen": "7k/1R6/5N2/8/3K4/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "b7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g045",
    "title": "Tour prend la dame en travers (b5)",
    "fen": "k7/8/8/6qR/8/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "h5g5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : la tour la cueille.",
    "source": "builtin"
  },
  {
    "id": "g046",
    "title": "Cavalier prend la dame (e5)",
    "fen": "k7/8/8/3q4/8/4N3/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "e3d5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g047",
    "title": "Mat arabe (tour a7)",
    "fen": "7k/R7/5N2/8/3K4/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "a7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g048",
    "title": "Fourchette de pion (roi/tour)",
    "fen": "8/2r1k3/8/3P4/8/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d5d6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le pion donne l’échec au roi et attaque la tour en f7.",
    "source": "builtin"
  },
  {
    "id": "g049",
    "title": "Fourchette de cavalier 7",
    "fen": "3k4/8/8/6q1/3N4/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d4e6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le cavalier attaque roi et dame.",
    "source": "builtin"
  },
  {
    "id": "g050",
    "title": "Mat étouffé (cavalier d6)",
    "fen": "6rk/6pp/3N4/8/8/8/8/1K6 w - - 0 1",
    "turn": "w",
    "solution": [
      "d6f7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi noir est prisonnier de ses propres pièces : le cavalier achève.",
    "source": "builtin"
  },
  {
    "id": "g051",
    "title": "Cavalier prend la dame (e5)",
    "fen": "7k/8/8/4q3/8/3N4/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "d3e5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g052",
    "title": "Fou prend la dame (c6)",
    "fen": "k7/8/5q2/8/7B/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "h4f6"
    ],
    "theme": "gain de matériel",
    "difficulty": "moyen",
    "description": "La dame noire est sur la diagonale du fou, sans défense : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g053",
    "title": "Fourchette de cavalier 5",
    "fen": "2r1k3/8/8/5N2/8/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "f5d6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Échec + attaque de la tour en c8.",
    "source": "builtin"
  },
  {
    "id": "g054",
    "title": "Fou prend la dame (e6)",
    "fen": "k7/8/3q4/8/5B2/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "f4d6"
    ],
    "theme": "gain de matériel",
    "difficulty": "moyen",
    "description": "La dame noire est sur la diagonale du fou, sans défense : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g055",
    "title": "Mat au coin (tour g1)",
    "fen": "7k/6pp/8/8/8/8/8/KR6 w - - 0 1",
    "turn": "w",
    "solution": [
      "b1b8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.",
    "source": "builtin"
  },
  {
    "id": "g056",
    "title": "Pièce en prise (le pion choisit le bon cavalier)",
    "fen": "3k4/8/8/3n1n2/4P3/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "e4f5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g057",
    "title": "Échelle et couloir (b1/c2)",
    "fen": "1k6/ppp5/8/8/8/8/5R2/1K4R1 w - - 0 1",
    "turn": "w",
    "solution": [
      "g1g8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La seconde tour protège la première : mat du couloir garanti.",
    "source": "builtin"
  },
  {
    "id": "g058",
    "title": "Pièce en prise (fou sur la diagonale)",
    "fen": "5k2/8/5q2/8/8/2B5/8/1K6 w - - 0 1",
    "turn": "w",
    "solution": [
      "c3f6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g059",
    "title": "Tour prend la dame (g4)",
    "fen": "7k/8/8/8/6q1/8/8/6RK w - - 0 1",
    "turn": "w",
    "solution": [
      "g1g4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g060",
    "title": "Mat étouffé (cavalier e5)",
    "fen": "kr6/pp6/8/3N4/8/8/8/6K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "d5c7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi noir est prisonnier de ses propres pièces : le cavalier achève.",
    "source": "builtin"
  },
  {
    "id": "g061",
    "title": "Mat au bord (dame c7)",
    "fen": "7k/2Q5/6K1/8/8/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "c7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc protège la case h7 : la dame s’y installe et mate.",
    "source": "builtin"
  },
  {
    "id": "g062",
    "title": "Échelle et couloir (b1/c2)",
    "fen": "6k1/5ppp/8/8/8/8/2R5/1R4K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "b1b8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La seconde tour protège la première : mat du couloir garanti.",
    "source": "builtin"
  },
  {
    "id": "g063",
    "title": "Couloir, roi couvre f7 (tour a1)",
    "fen": "1k6/1p6/1K6/8/8/8/8/7R w - - 0 1",
    "turn": "w",
    "solution": [
      "h1h8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc couvre f7 : la rangée 8 est fatale.",
    "source": "builtin"
  },
  {
    "id": "g064",
    "title": "Mat du couloir (tour e1)",
    "fen": "6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est bloqué par ses propres pions : la tour file et mate.",
    "source": "builtin"
  },
  {
    "id": "g065",
    "title": "Fourchette de cavalier 7",
    "fen": "4k3/8/8/1q6/4N3/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e4d6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le cavalier attaque roi et dame.",
    "source": "builtin"
  },
  {
    "id": "g066",
    "title": "Mat du couloir (tour c1)",
    "fen": "6k1/5ppp/8/8/8/8/8/2R3K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est bloqué par ses propres pions : la tour file et mate.",
    "source": "builtin"
  },
  {
    "id": "g067",
    "title": "Dame contre dame (b5)",
    "fen": "7k/8/8/1q6/8/8/6K1/1Q6 w - - 0 1",
    "turn": "w",
    "solution": [
      "b1b5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Échange direct : la dame noire n’est pas défendue.",
    "source": "builtin"
  },
  {
    "id": "g068",
    "title": "Mat au coin (tour d1)",
    "fen": "k7/pp6/8/8/8/8/8/3R3K w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.",
    "source": "builtin"
  },
  {
    "id": "g069",
    "title": "Échelle et couloir (c1/d2)",
    "fen": "1k6/ppp5/8/8/8/8/4R3/1K3R2 w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La seconde tour protège la première : mat du couloir garanti.",
    "source": "builtin"
  },
  {
    "id": "g070",
    "title": "Cavalier prend la dame (f6)",
    "fen": "k7/8/2q5/8/3N4/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "d4c6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g071",
    "title": "Mat arabe (tour c7)",
    "fen": "7k/2R5/5N2/8/3K4/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "c7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g072",
    "title": "Dame contre dame (d5)",
    "fen": "7k/8/8/3q4/8/8/6K1/3Q4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Échange direct : la dame noire n’est pas défendue.",
    "source": "builtin"
  },
  {
    "id": "g073",
    "title": "Mat du couloir (tour b1)",
    "fen": "1k6/ppp5/8/8/8/8/8/1K4R1 w - - 0 1",
    "turn": "w",
    "solution": [
      "g1g8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est bloqué par ses propres pions : la tour file et mate.",
    "source": "builtin"
  },
  {
    "id": "g074",
    "title": "Pièce en prise (pion contre cavalier miroir)",
    "fen": "4k3/8/8/1n6/P7/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "a4b5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g075",
    "title": "Mat au coin (tour d1)",
    "fen": "7k/6pp/8/8/8/8/8/K3R3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.",
    "source": "builtin"
  },
  {
    "id": "g076",
    "title": "Mat étouffé (cavalier g5)",
    "fen": "6rk/6pp/8/6N1/8/8/8/1K6 w - - 0 1",
    "turn": "w",
    "solution": [
      "g5f7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi noir est prisonnier de ses propres pièces : le cavalier achève.",
    "source": "builtin"
  },
  {
    "id": "g077",
    "title": "Couloir, roi couvre f7 (tour c1)",
    "fen": "1k6/1p6/1K6/8/8/8/8/5R2 w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc couvre f7 : la rangée 8 est fatale.",
    "source": "builtin"
  },
  {
    "id": "g078",
    "title": "Pièce en prise (tour prend sur la colonne)",
    "fen": "4k3/8/8/3q4/8/8/3R4/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d2d5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g079",
    "title": "Couloir, roi couvre f7 (tour b1)",
    "fen": "1k6/1p6/1K6/8/8/8/8/6R1 w - - 0 1",
    "turn": "w",
    "solution": [
      "g1g8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc couvre f7 : la rangée 8 est fatale.",
    "source": "builtin"
  },
  {
    "id": "g080",
    "title": "Mat arabe (tour b7)",
    "fen": "k7/6R1/2N5/8/4K3/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "g7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g081",
    "title": "Couloir, roi couvre f7 (tour c1)",
    "fen": "6k1/6p1/6K1/8/8/8/8/2R5 w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc couvre f7 : la rangée 8 est fatale.",
    "source": "builtin"
  },
  {
    "id": "g082",
    "title": "Fourchette de cavalier 6",
    "fen": "1r1k4/8/8/8/3N4/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "d4c6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Échec + attaque de la tour en b8.",
    "source": "builtin"
  },
  {
    "id": "g083",
    "title": "Tour prend la dame (f5)",
    "fen": "k7/8/8/2q5/8/8/8/K1R5 w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g084",
    "title": "Fourchette de cavalier 3",
    "fen": "3k4/q7/8/8/1N6/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "b4c6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le cavalier donne échec au roi et attaque la dame en h7.",
    "source": "builtin"
  },
  {
    "id": "g085",
    "title": "Fourchette de cavalier 3",
    "fen": "4k3/7q/8/8/6N1/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "g4f6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le cavalier donne échec au roi et attaque la dame en h7.",
    "source": "builtin"
  },
  {
    "id": "g086",
    "title": "Mat du couloir (dame e1)",
    "fen": "1k6/ppp5/8/8/8/8/8/1K1Q4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la dernière rangée : mat du couloir.",
    "source": "builtin"
  },
  {
    "id": "g087",
    "title": "Mat au bord (dame d7)",
    "fen": "7k/3Q4/6K1/8/8/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "d7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc protège la case h7 : la dame s’y installe et mate.",
    "source": "builtin"
  },
  {
    "id": "g088",
    "title": "Fourchette de cavalier 10",
    "fen": "4k1q1/8/8/3N4/8/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d5f6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Échec au roi d8 + dame en b8.",
    "source": "builtin"
  },
  {
    "id": "g089",
    "title": "Dame contre dame (f4)",
    "fen": "k7/8/8/8/2q5/8/1K6/2Q5 w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Échange direct : la dame noire n’est pas défendue.",
    "source": "builtin"
  },
  {
    "id": "g090",
    "title": "Fourchette de cavalier 4",
    "fen": "2r1k3/8/8/1N6/8/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "b5d6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Échec + attaque de la tour en c8.",
    "source": "builtin"
  },
  {
    "id": "g091",
    "title": "Mat du couloir (tour e1)",
    "fen": "1k6/ppp5/8/8/8/8/8/1K1R4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est bloqué par ses propres pions : la tour file et mate.",
    "source": "builtin"
  },
  {
    "id": "g092",
    "title": "Pièce en prise (tour prend le fou)",
    "fen": "3k4/8/8/7b/8/8/8/3K3R w - - 0 1",
    "turn": "w",
    "solution": [
      "h1h5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g093",
    "title": "Pièce en prise (tour contre dame isolée)",
    "fen": "5k2/8/8/5q2/8/8/8/5R1K w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g094",
    "title": "Mat arabe (tour g7)",
    "fen": "k7/1R6/2N5/8/4K3/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "b7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g095",
    "title": "Tour prend la dame en travers (d4)",
    "fen": "k7/8/8/8/4q2R/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "h4e4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : la tour la cueille.",
    "source": "builtin"
  },
  {
    "id": "g096",
    "title": "Couloir, roi couvre f7 (tour b1)",
    "fen": "6k1/6p1/6K1/8/8/8/8/1R6 w - - 0 1",
    "turn": "w",
    "solution": [
      "b1b8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc couvre f7 : la rangée 8 est fatale.",
    "source": "builtin"
  },
  {
    "id": "g097",
    "title": "Fourchette de cavalier 10",
    "fen": "1q1k4/8/8/4N3/8/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e5c6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Échec au roi d8 + dame en b8.",
    "source": "builtin"
  },
  {
    "id": "g098",
    "title": "Attaque du point f7 (sans cavalier f6)",
    "fen": "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1",
    "turn": "w",
    "solution": [
      "h5f7"
    ],
    "theme": "attaque du roi",
    "difficulty": "moyen",
    "description": "Le cavalier f6 n’est pas là pour bloquer : Qxf7#.",
    "source": "builtin"
  },
  {
    "id": "g099",
    "title": "Pion prend la dame (e6)",
    "fen": "7k/8/4q3/3P4/8/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "d5e6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g100",
    "title": "Fourchette de pion miroir",
    "fen": "8/1r1k4/8/2P5/8/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "c5c6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le pion attaque le roi et la tour d’un coup.",
    "source": "builtin"
  },
  {
    "id": "g101",
    "title": "Pièce en prise (pion contre cavalier miroir)",
    "fen": "3k4/8/8/6n1/7P/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "h4g5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g102",
    "title": "Couloir, roi couvre f7 (tour e1)",
    "fen": "1k6/1p6/1K6/8/8/8/8/3R4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc couvre f7 : la rangée 8 est fatale.",
    "source": "builtin"
  },
  {
    "id": "g103",
    "title": "Mat au coin (dame g1)",
    "fen": "k7/pp6/8/8/8/8/8/6QK w - - 0 1",
    "turn": "w",
    "solution": [
      "g1g8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la 8e rangée : mat au coin.",
    "source": "builtin"
  },
  {
    "id": "g104",
    "title": "Pièce en prise (pion contre cavalier)",
    "fen": "4k3/8/8/2n5/1P6/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "b4c5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g105",
    "title": "Tour prend la dame en travers (b5)",
    "fen": "7k/8/8/Rq6/8/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "a5b5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : la tour la cueille.",
    "source": "builtin"
  },
  {
    "id": "g106",
    "title": "Pièce en prise (la tour gagne le duel de colonne)",
    "fen": "4rk2/8/8/8/8/8/4R3/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e2e8"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g107",
    "title": "Mat du couloir (dame a1)",
    "fen": "6k1/5ppp/8/8/8/8/8/Q5K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "a1a8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la dernière rangée : mat du couloir.",
    "source": "builtin"
  },
  {
    "id": "g108",
    "title": "Mat au coin (tour e1)",
    "fen": "7k/6pp/8/8/8/8/8/K2R4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.",
    "source": "builtin"
  },
  {
    "id": "g109",
    "title": "Mat au coin (tour c1)",
    "fen": "k7/pp6/8/8/8/8/8/2R4K w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.",
    "source": "builtin"
  },
  {
    "id": "g110",
    "title": "Mat étouffé (cavalier g5)",
    "fen": "kr6/pp6/8/1N6/8/8/8/6K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "b5c7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi noir est prisonnier de ses propres pièces : le cavalier achève.",
    "source": "builtin"
  },
  {
    "id": "g111",
    "title": "Pion prend la dame (c5)",
    "fen": "k7/8/8/5q2/6P1/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "g4f5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g112",
    "title": "Cavalier prend la dame (d5)",
    "fen": "k7/8/8/4q3/8/5N2/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "f3e5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g113",
    "title": "Mat au coin (tour c1)",
    "fen": "7k/6pp/8/8/8/8/8/K4R2 w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.",
    "source": "builtin"
  },
  {
    "id": "g114",
    "title": "Tour prend la dame (c5)",
    "fen": "k7/8/8/5q2/8/8/8/K4R2 w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g115",
    "title": "Pièce en prise (le pion choisit le bon cavalier)",
    "fen": "4k3/8/8/2n1n3/3P4/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "d4c5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g116",
    "title": "Tour prend la dame (a5)",
    "fen": "7k/8/8/q7/8/8/8/R6K w - - 0 1",
    "turn": "w",
    "solution": [
      "a1a5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g117",
    "title": "Pièce en prise (cavalier cueille la dame)",
    "fen": "4k3/8/8/8/1q6/3N4/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "d3b4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g118",
    "title": "Mat au bord (dame e7)",
    "fen": "7k/4Q3/6K1/8/8/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "e7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc protège la case h7 : la dame s’y installe et mate.",
    "source": "builtin"
  },
  {
    "id": "g119",
    "title": "Fourchette de cavalier 2",
    "fen": "3k1r2/8/8/8/3N4/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d4e6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le cavalier donne l’échec et fourchette la tour en c8.",
    "source": "builtin"
  },
  {
    "id": "g120",
    "title": "Mat du couloir (dame e1)",
    "fen": "6k1/5ppp/8/8/8/8/8/4Q1K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la dernière rangée : mat du couloir.",
    "source": "builtin"
  },
  {
    "id": "g121",
    "title": "Mat arabe (tour d7)",
    "fen": "7k/3R4/5N2/8/3K4/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "d7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g122",
    "title": "Mat du couloir (tour d1)",
    "fen": "1k6/ppp5/8/8/8/8/8/1K2R3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est bloqué par ses propres pions : la tour file et mate.",
    "source": "builtin"
  },
  {
    "id": "g123",
    "title": "Mat au bord (dame b7)",
    "fen": "k7/6Q1/1K6/8/8/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "g7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc protège la case h7 : la dame s’y installe et mate.",
    "source": "builtin"
  },
  {
    "id": "g124",
    "title": "Mat au coin (dame f1)",
    "fen": "k7/pp6/8/8/8/8/8/5Q1K w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la 8e rangée : mat au coin.",
    "source": "builtin"
  },
  {
    "id": "g125",
    "title": "Mat au coin (tour e1)",
    "fen": "k7/pp6/8/8/8/8/8/4R2K w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.",
    "source": "builtin"
  },
  {
    "id": "g126",
    "title": "Tour prend la dame (a5)",
    "fen": "k7/8/8/7q/8/8/8/K6R w - - 0 1",
    "turn": "w",
    "solution": [
      "h1h5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g127",
    "title": "Attaque du point f7 (mat du berger)",
    "fen": "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1",
    "turn": "w",
    "solution": [
      "h5f7"
    ],
    "theme": "attaque du roi",
    "difficulty": "moyen",
    "description": "f7 n’est défendu que par le roi, et le fou de c4 protège la dame.",
    "source": "builtin"
  },
  {
    "id": "g128",
    "title": "Cavalier prend la dame (e4)",
    "fen": "k7/8/8/8/3q4/5N2/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "f3d4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g129",
    "title": "Tour prend la dame (d6)",
    "fen": "k7/8/4q3/8/8/8/8/K3R3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g130",
    "title": "Mat étouffé (cavalier e5)",
    "fen": "6rk/6pp/8/4N3/8/8/8/1K6 w - - 0 1",
    "turn": "w",
    "solution": [
      "e5f7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi noir est prisonnier de ses propres pièces : le cavalier achève.",
    "source": "builtin"
  },
  {
    "id": "g131",
    "title": "Couloir, roi couvre f7 (tour a1)",
    "fen": "6k1/6p1/6K1/8/8/8/8/R7 w - - 0 1",
    "turn": "w",
    "solution": [
      "a1a8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc couvre f7 : la rangée 8 est fatale.",
    "source": "builtin"
  },
  {
    "id": "g132",
    "title": "Pièce en prise (tour contre dame isolée)",
    "fen": "2k5/8/8/2q5/8/8/8/K1R5 w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g133",
    "title": "Cavalier prend la dame (d6)",
    "fen": "7k/8/3q4/1N6/8/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "b5d6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g134",
    "title": "Pièce en prise (fou sur la diagonale)",
    "fen": "2k5/8/2q5/8/8/5B2/8/6K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "f3c6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g135",
    "title": "Mat du couloir (dame b1)",
    "fen": "6k1/5ppp/8/8/8/8/8/1Q4K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "b1b8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la dernière rangée : mat du couloir.",
    "source": "builtin"
  },
  {
    "id": "g136",
    "title": "Mat au coin (dame e1)",
    "fen": "k7/pp6/8/8/8/8/8/4Q2K w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la 8e rangée : mat au coin.",
    "source": "builtin"
  },
  {
    "id": "g137",
    "title": "Échelle et couloir (a1/b2)",
    "fen": "1k6/ppp5/8/8/8/8/6R1/1K5R w - - 0 1",
    "turn": "w",
    "solution": [
      "h1h8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La seconde tour protège la première : mat du couloir garanti.",
    "source": "builtin"
  },
  {
    "id": "g138",
    "title": "Mat du couloir (tour b1)",
    "fen": "6k1/5ppp/8/8/8/8/8/1R4K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "b1b8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est bloqué par ses propres pions : la tour file et mate.",
    "source": "builtin"
  },
  {
    "id": "g139",
    "title": "Fou prend la dame (f5)",
    "fen": "k7/8/8/2q5/8/B7/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "a3c5"
    ],
    "theme": "gain de matériel",
    "difficulty": "moyen",
    "description": "La dame noire est sur la diagonale du fou, sans défense : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g140",
    "title": "Mat arabe (tour e7)",
    "fen": "7k/4R3/5N2/8/3K4/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "e7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g141",
    "title": "Mat au coin (dame c1)",
    "fen": "7k/6pp/8/8/8/8/8/K4Q2 w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la 8e rangée : mat au coin.",
    "source": "builtin"
  },
  {
    "id": "g142",
    "title": "Mat au coin (dame g1)",
    "fen": "7k/6pp/8/8/8/8/8/KQ6 w - - 0 1",
    "turn": "w",
    "solution": [
      "b1b8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la 8e rangée : mat au coin.",
    "source": "builtin"
  },
  {
    "id": "g143",
    "title": "Fourchette de cavalier 9",
    "fen": "2b5/1r1k4/8/8/4N3/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e4d6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le cavalier fourchette la tour en b7 et le fou en c8.",
    "source": "builtin"
  },
  {
    "id": "g144",
    "title": "Cavalier prend la dame (f6)",
    "fen": "7k/8/5q2/8/4N3/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "e4f6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g145",
    "title": "Mat au coin (dame f1)",
    "fen": "7k/6pp/8/8/8/8/8/K1Q5 w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la 8e rangée : mat au coin.",
    "source": "builtin"
  },
  {
    "id": "g146",
    "title": "Pièce en prise (tour prend sur la colonne)",
    "fen": "3k4/8/8/4q3/8/8/4R3/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e2e5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g147",
    "title": "Mat arabe (tour d7)",
    "fen": "k7/4R3/2N5/8/4K3/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "e7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g148",
    "title": "Échelle et couloir (d1/e2)",
    "fen": "6k1/5ppp/8/8/8/8/4R3/3R2K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La seconde tour protège la première : mat du couloir garanti.",
    "source": "builtin"
  },
  {
    "id": "g149",
    "title": "Fou prend la dame (e6)",
    "fen": "7k/8/4q3/8/2B5/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "c4e6"
    ],
    "theme": "gain de matériel",
    "difficulty": "moyen",
    "description": "La dame noire est sur la diagonale du fou, sans défense : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g150",
    "title": "Pion prend la dame (d5)",
    "fen": "k7/8/8/4q3/5P2/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "f4e5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g151",
    "title": "Mat au coin (tour g1)",
    "fen": "k7/pp6/8/8/8/8/8/6RK w - - 0 1",
    "turn": "w",
    "solution": [
      "g1g8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.",
    "source": "builtin"
  },
  {
    "id": "g152",
    "title": "Tour prend la dame (d6)",
    "fen": "7k/8/3q4/8/8/8/8/3R3K w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g153",
    "title": "Échelle et couloir (a1/b2)",
    "fen": "6k1/5ppp/8/8/8/8/1R6/R5K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "a1a8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La seconde tour protège la première : mat du couloir garanti.",
    "source": "builtin"
  },
  {
    "id": "g154",
    "title": "Mat arabe miroir (tour c7)",
    "fen": "k7/2R5/2N5/8/4K3/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "c7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Miroir du mat arabe : la tour arrive en a7, protégée par le cavalier c6.",
    "source": "builtin"
  },
  {
    "id": "g155",
    "title": "Fourchette de pion miroir (roi/tour)",
    "fen": "8/5k1r/8/6P1/8/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "g5g6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le pion avance et attaque simultanément le roi et la tour.",
    "source": "builtin"
  },
  {
    "id": "g156",
    "title": "Pion prend la dame (e6)",
    "fen": "k7/8/3q4/4P3/8/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "e5d6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g157",
    "title": "Dame contre dame (c6)",
    "fen": "k7/8/5q2/8/8/8/1K6/5Q2 w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Échange direct : la dame noire n’est pas défendue.",
    "source": "builtin"
  },
  {
    "id": "g158",
    "title": "Fou prend la dame (c6)",
    "fen": "7k/8/2q5/8/B7/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "a4c6"
    ],
    "theme": "gain de matériel",
    "difficulty": "moyen",
    "description": "La dame noire est sur la diagonale du fou, sans défense : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g159",
    "title": "Dame contre dame (b5)",
    "fen": "k7/8/8/6q1/8/8/1K6/6Q1 w - - 0 1",
    "turn": "w",
    "solution": [
      "g1g5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Échange direct : la dame noire n’est pas défendue.",
    "source": "builtin"
  },
  {
    "id": "g160",
    "title": "Couloir, roi couvre f7 (tour e1)",
    "fen": "6k1/6p1/6K1/8/8/8/8/4R3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc couvre f7 : la rangée 8 est fatale.",
    "source": "builtin"
  },
  {
    "id": "g161",
    "title": "Mat au bord (dame d7)",
    "fen": "k7/4Q3/1K6/8/8/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "e7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc protège la case h7 : la dame s’y installe et mate.",
    "source": "builtin"
  },
  {
    "id": "g162",
    "title": "Couloir, roi couvre f7 (tour d1)",
    "fen": "6k1/6p1/6K1/8/8/8/8/3R4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc couvre f7 : la rangée 8 est fatale.",
    "source": "builtin"
  },
  {
    "id": "g163",
    "title": "Fourchette de cavalier 8",
    "fen": "3r3k/8/8/4N3/8/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e5f7"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Échec au roi en a8 + attaque de la tour en e8.",
    "source": "builtin"
  },
  {
    "id": "g164",
    "title": "Couloir, roi couvre f7 (tour d1)",
    "fen": "1k6/1p6/1K6/8/8/8/8/4R3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc couvre f7 : la rangée 8 est fatale.",
    "source": "builtin"
  },
  {
    "id": "g165",
    "title": "Mat au bord (dame f7)",
    "fen": "k7/2Q5/1K6/8/8/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "c7a7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc protège la case h7 : la dame s’y installe et mate.",
    "source": "builtin"
  },
  {
    "id": "g166",
    "title": "Pièce en prise (le fou prend la tour en c5)",
    "fen": "4k3/8/8/5r2/4B3/8/8/1K6 w - - 0 1",
    "turn": "w",
    "solution": [
      "e4f5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g167",
    "title": "Mat du couloir (dame c1)",
    "fen": "6k1/5ppp/8/8/8/8/8/2Q3K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la dernière rangée : mat du couloir.",
    "source": "builtin"
  },
  {
    "id": "g168",
    "title": "Pièce en prise (la tour gagne le duel de colonne)",
    "fen": "2kr4/8/8/8/8/8/3R4/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d2d8"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g169",
    "title": "Mat du couloir (dame d1)",
    "fen": "6k1/5ppp/8/8/8/8/8/3Q2K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la dernière rangée : mat du couloir.",
    "source": "builtin"
  },
  {
    "id": "g170",
    "title": "Pion prend la dame (c5)",
    "fen": "7k/8/8/2q5/1P6/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "b4c5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g171",
    "title": "Attaque du point f7 (sans cavalier f6)",
    "fen": "rnbkqb1r/ppp1pppp/5n2/Q2p4/3P1B2/8/PPP1PPPP/RN1K1BNR w QKqk - 0 1",
    "turn": "w",
    "solution": [
      "a5c7"
    ],
    "theme": "attaque du roi",
    "difficulty": "moyen",
    "description": "Le cavalier f6 n’est pas là pour bloquer : Qxf7#.",
    "source": "builtin"
  },
  {
    "id": "g172",
    "title": "Mat au coin (tour f1)",
    "fen": "k7/pp6/8/8/8/8/8/5R1K w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est coincé au coin : la tour acheve sur la 8e rangée.",
    "source": "builtin"
  },
  {
    "id": "g173",
    "title": "Échelle et couloir (e1/f2)",
    "fen": "6k1/5ppp/8/8/8/8/5R2/4R1K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La seconde tour protège la première : mat du couloir garanti.",
    "source": "builtin"
  },
  {
    "id": "g174",
    "title": "Fou prend la dame (f5)",
    "fen": "7k/8/8/5q2/8/7B/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "h3f5"
    ],
    "theme": "gain de matériel",
    "difficulty": "moyen",
    "description": "La dame noire est sur la diagonale du fou, sans défense : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g175",
    "title": "Pion prend la dame (d5)",
    "fen": "7k/8/8/3q4/2P5/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "c4d5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g176",
    "title": "Fou prend la dame (d5)",
    "fen": "7k/8/8/3q4/8/1B6/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "b3d5"
    ],
    "theme": "gain de matériel",
    "difficulty": "moyen",
    "description": "La dame noire est sur la diagonale du fou, sans défense : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g177",
    "title": "Pièce en prise (le fou prend la tour en c5)",
    "fen": "3k4/8/8/2r5/3B4/8/8/6K1 w - - 0 1",
    "turn": "w",
    "solution": [
      "d4c5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g178",
    "title": "Mat du couloir (tour c1)",
    "fen": "1k6/ppp5/8/8/8/8/8/1K3R2 w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Le roi noir est bloqué par ses propres pions : la tour file et mate.",
    "source": "builtin"
  },
  {
    "id": "g179",
    "title": "Mat arabe (tour g7)",
    "fen": "7k/6R1/5N2/8/3K4/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "g7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "La tour rejoint h7, protégée par le cavalier f6 : mat du bord.",
    "source": "builtin"
  },
  {
    "id": "g180",
    "title": "Pion prend la dame (f5)",
    "fen": "7k/8/8/5q2/4P3/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "e4f5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g181",
    "title": "Pion prend la dame (e5)",
    "fen": "7k/8/8/4q3/3P4/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "d4e5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g182",
    "title": "Pion prend la dame (d6)",
    "fen": "7k/8/3q4/4P3/8/8/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "e5d6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g183",
    "title": "Dame contre dame (e5)",
    "fen": "k7/8/8/3q4/8/8/1K6/3Q4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Échange direct : la dame noire n’est pas défendue.",
    "source": "builtin"
  },
  {
    "id": "g184",
    "title": "Fourchette de cavalier 6",
    "fen": "4k1r1/8/8/8/4N3/8/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "e4f6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Échec + attaque de la tour en b8.",
    "source": "builtin"
  },
  {
    "id": "g185",
    "title": "Mat au coin (dame d1)",
    "fen": "7k/6pp/8/8/8/8/8/K3Q3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la 8e rangée : mat au coin.",
    "source": "builtin"
  },
  {
    "id": "g186",
    "title": "Pièce en prise (cavalier cueille la dame)",
    "fen": "3k4/8/8/8/6q1/4N3/8/3K4 w - - 0 1",
    "turn": "w",
    "solution": [
      "e3g4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g187",
    "title": "Cavalier prend la dame (d5)",
    "fen": "7k/8/8/3q4/8/2N5/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "c3d5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g188",
    "title": "Mat arabe miroir (tour c7)",
    "fen": "7k/5R2/5N2/8/3K4/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "f7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Miroir du mat arabe : la tour arrive en a7, protégée par le cavalier c6.",
    "source": "builtin"
  },
  {
    "id": "g189",
    "title": "Échelle et couloir (e1/f2)",
    "fen": "1k6/ppp5/8/8/8/8/2R5/1K1R4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La seconde tour protège la première : mat du couloir garanti.",
    "source": "builtin"
  },
  {
    "id": "g190",
    "title": "Tour prend la dame (c5)",
    "fen": "7k/8/8/2q5/8/8/8/2R4K w - - 0 1",
    "turn": "w",
    "solution": [
      "c1c5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g191",
    "title": "Échelle et couloir (d1/e2)",
    "fen": "1k6/ppp5/8/8/8/8/3R4/1K2R3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La seconde tour protège la première : mat du couloir garanti.",
    "source": "builtin"
  },
  {
    "id": "g192",
    "title": "Cavalier prend la dame (e4)",
    "fen": "7k/8/8/8/4q3/2N5/8/7K w - - 0 1",
    "turn": "w",
    "solution": [
      "c3e4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Un saut de cavalier et la dame non défendue tombe.",
    "source": "builtin"
  },
  {
    "id": "g193",
    "title": "Dame contre dame (e5)",
    "fen": "7k/8/8/4q3/8/8/6K1/4Q3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Échange direct : la dame noire n’est pas défendue.",
    "source": "builtin"
  },
  {
    "id": "g194",
    "title": "Dame contre dame (f4)",
    "fen": "7k/8/8/8/5q2/8/6K1/5Q2 w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Échange direct : la dame noire n’est pas défendue.",
    "source": "builtin"
  },
  {
    "id": "g195",
    "title": "Pion prend la dame (d6)",
    "fen": "k7/8/4q3/3P4/8/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "d5e6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Le petit pion cueille la dame imprudente.",
    "source": "builtin"
  },
  {
    "id": "g196",
    "title": "Mat du couloir (dame b1)",
    "fen": "1k6/ppp5/8/8/8/8/8/1K4Q1 w - - 0 1",
    "turn": "w",
    "solution": [
      "g1g8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la dernière rangée : mat du couloir.",
    "source": "builtin"
  },
  {
    "id": "g197",
    "title": "Tour prend la dame (e4)",
    "fen": "k7/8/8/8/3q4/8/8/K2R4 w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g198",
    "title": "Fourchette de cavalier 2",
    "fen": "2r1k3/8/8/8/4N3/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "e4d6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le cavalier donne l’échec et fourchette la tour en c8.",
    "source": "builtin"
  },
  {
    "id": "g199",
    "title": "Mat du couloir (dame c1)",
    "fen": "1k6/ppp5/8/8/8/8/8/1K3Q2 w - - 0 1",
    "turn": "w",
    "solution": [
      "f1f8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la dernière rangée : mat du couloir.",
    "source": "builtin"
  },
  {
    "id": "g200",
    "title": "Mat au bord (dame b7)",
    "fen": "7k/1Q6/6K1/8/8/8/8/8 w - - 0 1",
    "turn": "w",
    "solution": [
      "b7h7"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Le roi blanc protège la case h7 : la dame s’y installe et mate.",
    "source": "builtin"
  },
  {
    "id": "g201",
    "title": "Pièce en prise (tour prend le fou)",
    "fen": "4k3/8/8/b7/8/8/8/R3K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "a1a5"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "Une pièce adverse est insuffisamment défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g202",
    "title": "Tour prend la dame en travers (c6)",
    "fen": "k7/8/5q1R/8/8/8/8/K7 w - - 0 1",
    "turn": "w",
    "solution": [
      "h6f6"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : la tour la cueille.",
    "source": "builtin"
  },
  {
    "id": "g203",
    "title": "Fourchette de pion (roi/tour)",
    "fen": "8/1r1k4/8/2P5/8/8/8/4K3 w - - 0 1",
    "turn": "w",
    "solution": [
      "c5c6"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Le pion donne l’échec et attaque la tour.",
    "source": "builtin"
  },
  {
    "id": "g204",
    "title": "Mat du couloir (dame a1)",
    "fen": "1k6/ppp5/8/8/8/8/8/1K5Q w - - 0 1",
    "turn": "w",
    "solution": [
      "h1h8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la dernière rangée : mat du couloir.",
    "source": "builtin"
  },
  {
    "id": "g205",
    "title": "Tour prend la dame (e4)",
    "fen": "7k/8/8/8/4q3/8/8/4R2K w - - 0 1",
    "turn": "w",
    "solution": [
      "e1e4"
    ],
    "theme": "gain de matériel",
    "difficulty": "facile",
    "description": "La dame noire n’est pas défendue : prenez-la.",
    "source": "builtin"
  },
  {
    "id": "g206",
    "title": "Mat au coin (dame d1)",
    "fen": "k7/pp6/8/8/8/8/8/3Q3K w - - 0 1",
    "turn": "w",
    "solution": [
      "d1d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "La dame file sur la 8e rangée : mat au coin.",
    "source": "builtin"
  }
]
