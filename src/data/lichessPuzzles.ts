import type { Puzzle } from '../types'

/**
 * Puzzle issu du dataset Lichess CC0, avec provenance typée.
 *
 * `source` reste « custom » car le type Puzzle (src/types/index.ts) ne
 * connaît que 'builtin' | 'custom' ; la provenance Lichess est portée par
 * les champs lichess* ci-dessous.
 */
export interface LichessPuzzle extends Puzzle {
  /** Identifiant du puzzle dans le dataset Lichess/chess-puzzles. */
  lichessId: string
  /** Rating Lichess du puzzle (533–2875 sur l'échantillon importé). */
  lichessRating: number
  /** Thèmes Lichess d'origine (anglais, ex. « fork », « mateIn1 »). */
  lichessThemes: string[]
  /** Identifiant de la partie Lichess d'origine (ex. « game/787zsVup/black#48 »). */
  lichessGameId: string
  /** URL de la partie Lichess d'origine (analyse directement rejouable). */
  lichessUrl: string
}

/**
 * 80 puzzles importés du dataset Lichess CC0
 * via Hugging Face (https://huggingface.co/datasets/Lichess/chess-puzzles).
 * Licence : CC0 (domaine public).
 * Généré automatiquement par scripts/import-lichess-puzzles.mjs
 */
export const LICHESS_PUZZLES: LichessPuzzle[] = [
  {
    "id": "l00008",
    "title": "Pièce en prise",
    "fen": "r6k/pp2r2p/4Rp1Q/3p4/8/1N1P2b1/PqP3PP/7K w - - 0 25",
    "turn": "w",
    "solution": [
      "e6e7",
      "b2b1",
      "b3c1",
      "b1c1",
      "h6c1"
    ],
    "theme": "pièce en prise",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 1866) — Thèmes : écrasement, pièce en prise, long, milieu de partie. Difficulté : difficile. Source : https://lichess.org/787zsVup/black",
    "source": "custom",
    "lichessId": "00008",
    "lichessRating": 1866,
    "lichessThemes": [
      "crushing",
      "hangingPiece",
      "long",
      "middlegame"
    ],
    "lichessGameId": "game/787zsVup/black#48",
    "lichessUrl": "https://lichess.org/787zsVup/black#48"
  },
  {
    "id": "l0000d",
    "title": "Conversion gagnante",
    "fen": "5rk1/1p3ppp/pq1Q1b2/8/8/1P3N2/P4PPP/3R2K1 b - - 3 27",
    "turn": "b",
    "solution": [
      "f8d8",
      "d6d8",
      "f6d8"
    ],
    "theme": "avantage",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1460) — Thèmes : avantage, finale, court. Difficulté : moyen. Source : https://lichess.org/F8M8OS71",
    "source": "custom",
    "lichessId": "0000D",
    "lichessRating": 1460,
    "lichessThemes": [
      "advantage",
      "endgame",
      "short"
    ],
    "lichessGameId": "game/F8M8OS71#53",
    "lichessUrl": "https://lichess.org/F8M8OS71#53"
  },
  {
    "id": "l0000h",
    "title": "Mat en un coup",
    "fen": "r4rk1/pp3ppp/8/2bqp2Q/3N4/P2Bn2P/1PPN1P2/R1B2RK1 b - - 0 15",
    "turn": "b",
    "solution": [
      "d5g2"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 916) — Thèmes : mat, mat en 1, milieu de partie, un coup. Difficulté : facile. Source : https://lichess.org/EwHRkfas",
    "source": "custom",
    "lichessId": "0000H",
    "lichessRating": 916,
    "lichessThemes": [
      "mate",
      "mateIn1",
      "middlegame",
      "oneMove"
    ],
    "lichessGameId": "game/EwHRkfas#29",
    "lichessUrl": "https://lichess.org/EwHRkfas#29"
  },
  {
    "id": "l0008q",
    "title": "Conversion gagnante",
    "fen": "8/5R2/1p2P3/p4r2/P6p/1P3Pk1/4K3/8 b - - 2 64",
    "turn": "b",
    "solution": [
      "f5e5",
      "e2f1",
      "e5e6"
    ],
    "theme": "avantage",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1393) — Thèmes : avantage, finale, final de tours, court. Difficulté : facile. Source : https://lichess.org/MQSyb3KW",
    "source": "custom",
    "lichessId": "0008Q",
    "lichessRating": 1393,
    "lichessThemes": [
      "advantage",
      "endgame",
      "rookEndgame",
      "short"
    ],
    "lichessGameId": "game/MQSyb3KW#127",
    "lichessUrl": "https://lichess.org/MQSyb3KW#127"
  },
  {
    "id": "l0009b",
    "title": "Conversion gagnante",
    "fen": "r2qr1k1/b1p2ppp/p5n1/P1p1p3/4P1n1/B2P2Pb/3NBP1P/RN1QR1K1 w - - 0 17",
    "turn": "w",
    "solution": [
      "e2g4",
      "h3g4",
      "d1g4"
    ],
    "theme": "avantage",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1058) — Thèmes : avantage, milieu de partie, court. Difficulté : facile. Source : https://lichess.org/4MWQCxQ6/black",
    "source": "custom",
    "lichessId": "0009B",
    "lichessRating": 1058,
    "lichessThemes": [
      "advantage",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/4MWQCxQ6/black#32",
    "lichessUrl": "https://lichess.org/4MWQCxQ6/black#32"
  },
  {
    "id": "l000pw",
    "title": "Fourchette tactique",
    "fen": "6k1/5p1p/4p3/4q3/3n4/2Q3P1/PP1N1P1P/6K1 b - - 3 37",
    "turn": "b",
    "solution": [
      "d4e2",
      "g1f1",
      "e2c3"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1540) — Thèmes : écrasement, finale, fourchette, court. Difficulté : moyen. Source : https://lichess.org/au2lCK5o",
    "source": "custom",
    "lichessId": "000Pw",
    "lichessRating": 1540,
    "lichessThemes": [
      "crushing",
      "endgame",
      "fork",
      "short"
    ],
    "lichessGameId": "game/au2lCK5o#73",
    "lichessUrl": "https://lichess.org/au2lCK5o#73"
  },
  {
    "id": "l000sa",
    "title": "Conversion gagnante",
    "fen": "2Q2bk1/5p1p/p5p1/2p3P1/4B3/7P/qPr2P2/2K4R w - - 0 33",
    "turn": "w",
    "solution": [
      "e4c2",
      "a2a1",
      "c2b1"
    ],
    "theme": "avantage",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1563) — Thèmes : avantage, finale, court. Difficulté : moyen. Source : https://lichess.org/lTTa9lwd/black",
    "source": "custom",
    "lichessId": "000Sa",
    "lichessRating": 1563,
    "lichessThemes": [
      "advantage",
      "endgame",
      "short"
    ],
    "lichessGameId": "game/lTTa9lwd/black#64",
    "lichessUrl": "https://lichess.org/lTTa9lwd/black#64"
  },
  {
    "id": "l000vw",
    "title": "Attaque écrasante",
    "fen": "r4r2/1p3pkp/p7/3R1p1Q/3P4/8/P1q2P2/3R2K1 w - - 0 26",
    "turn": "w",
    "solution": [
      "d5c5",
      "c2e4",
      "h5g5",
      "g7h8",
      "g5f6"
    ],
    "theme": "écrasement",
    "difficulty": "expert",
    "description": "Puzzle Lichess (rating 2875) — Thèmes : écrasement, finale, long. Difficulté : expert. Source : https://lichess.org/e9AY2m5j/black",
    "source": "custom",
    "lichessId": "000VW",
    "lichessRating": 2875,
    "lichessThemes": [
      "crushing",
      "endgame",
      "long"
    ],
    "lichessGameId": "game/e9AY2m5j/black#50",
    "lichessUrl": "https://lichess.org/e9AY2m5j/black#50"
  },
  {
    "id": "l000vc",
    "title": "Attaque écrasante",
    "fen": "8/8/4k1p1/2KpP2P/5P2/8/8/8 b - - 0 53",
    "turn": "b",
    "solution": [
      "g6h5",
      "f4f5",
      "e6e5",
      "f5f6",
      "e5f6"
    ],
    "theme": "écrasement",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1569) — Thèmes : écrasement, finale, long, final de pions. Difficulté : moyen. Source : https://lichess.org/l6AejDMO",
    "source": "custom",
    "lichessId": "000Vc",
    "lichessRating": 1569,
    "lichessThemes": [
      "crushing",
      "endgame",
      "long",
      "pawnEndgame"
    ],
    "lichessGameId": "game/l6AejDMO#105",
    "lichessUrl": "https://lichess.org/l6AejDMO#105"
  },
  {
    "id": "l000zo",
    "title": "Mat en deux coups",
    "fen": "4r3/1k6/pp3P2/1b5p/3R1p2/P1R2P2/1P4PP/6K1 b - - 0 35",
    "turn": "b",
    "solution": [
      "e8e1",
      "g1f2",
      "e1f1"
    ],
    "theme": "mat en 2",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1350) — Thèmes : finale, mat, mat en 2, operaMate, court. Difficulté : facile. Source : https://lichess.org/n8Ff742v",
    "source": "custom",
    "lichessId": "000Zo",
    "lichessRating": 1350,
    "lichessThemes": [
      "endgame",
      "mate",
      "mateIn2",
      "operaMate",
      "short"
    ],
    "lichessGameId": "game/n8Ff742v#69",
    "lichessUrl": "https://lichess.org/n8Ff742v#69"
  },
  {
    "id": "l000ay",
    "title": "Conversion gagnante",
    "fen": "r4rk1/pp2Bppp/2n1b3/q1pp4/8/P1Q2NP1/1PP1PP1P/2KR3R b - - 1 15",
    "turn": "b",
    "solution": [
      "a5c3",
      "b2c3",
      "c6e7"
    ],
    "theme": "avantage",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1412) — Thèmes : avantage, maître, milieu de partie, court. Difficulté : moyen. Source : https://lichess.org/iihZGl6t",
    "source": "custom",
    "lichessId": "000aY",
    "lichessRating": 1412,
    "lichessThemes": [
      "advantage",
      "master",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/iihZGl6t#29",
    "lichessUrl": "https://lichess.org/iihZGl6t#29"
  },
  {
    "id": "l000c8",
    "title": "Attaque écrasante",
    "fen": "6k1/Bp3pp1/p3p3/2NpPn1p/5P1q/P2Q1R1P/1P4PK/2r5 b - - 1 28",
    "turn": "b",
    "solution": [
      "h4e1",
      "f3f1",
      "e1f1",
      "d3f1",
      "c1f1"
    ],
    "theme": "écrasement",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1575) — Thèmes : écrasement, long, milieu de partie. Difficulté : moyen. Source : https://lichess.org/YXBq0z8X",
    "source": "custom",
    "lichessId": "000c8",
    "lichessRating": 1575,
    "lichessThemes": [
      "crushing",
      "long",
      "middlegame"
    ],
    "lichessGameId": "game/YXBq0z8X#55",
    "lichessUrl": "https://lichess.org/YXBq0z8X#55"
  },
  {
    "id": "l000h0",
    "title": "Conversion gagnante",
    "fen": "5rk1/p5p1/3bRr1p/1Pp4q/3p4/1P1Q1N2/P4PPP/4R1K1 b - - 0 22",
    "turn": "b",
    "solution": [
      "f6f3",
      "g2f3",
      "h5h2",
      "g1f1",
      "h2h3",
      "f1e2",
      "h3e6"
    ],
    "theme": "avantage",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 2094) — Thèmes : avantage, interference, kingsideAttack, milieu de partie, très long. Difficulté : difficile. Source : https://lichess.org/OWe6M5dF",
    "source": "custom",
    "lichessId": "000h0",
    "lichessRating": 2094,
    "lichessThemes": [
      "advantage",
      "interference",
      "kingsideAttack",
      "middlegame",
      "veryLong"
    ],
    "lichessGameId": "game/OWe6M5dF#43",
    "lichessUrl": "https://lichess.org/OWe6M5dF#43"
  },
  {
    "id": "l000hf",
    "title": "Mat en deux coups",
    "fen": "r1bq3r/pp1nbkp1/2p1p2p/8/2BP4/1PN3P1/P3QP1P/3R1RK1 w - - 0 20",
    "turn": "w",
    "solution": [
      "e2e6",
      "f7f8",
      "e6f7"
    ],
    "theme": "mat en 2",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1386) — Thèmes : mat, mat en 2, milieu de partie, court. Difficulté : facile. Source : https://lichess.org/71ygsFeE/black",
    "source": "custom",
    "lichessId": "000hf",
    "lichessRating": 1386,
    "lichessThemes": [
      "mate",
      "mateIn2",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/71ygsFeE/black#38",
    "lichessUrl": "https://lichess.org/71ygsFeE/black#38"
  },
  {
    "id": "l000jr",
    "title": "Attaque écrasante",
    "fen": "6k1/1p4pp/p5n1/5Q2/3BpP2/1P2PP1K/P1q4P/7r w - - 2 34",
    "turn": "w",
    "solution": [
      "f5d5",
      "g8f8",
      "d4c5",
      "c2c5",
      "d5c5"
    ],
    "theme": "écrasement",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 2152) — Thèmes : écrasement, finale, long. Difficulté : difficile. Source : https://lichess.org/JgxFj109/black",
    "source": "custom",
    "lichessId": "000jr",
    "lichessRating": 2152,
    "lichessThemes": [
      "crushing",
      "endgame",
      "long"
    ],
    "lichessGameId": "game/JgxFj109/black#66",
    "lichessUrl": "https://lichess.org/JgxFj109/black#66"
  },
  {
    "id": "l000lc",
    "title": "Pièce en prise",
    "fen": "3r3r/pQNk1ppp/1qnR1n2/1B6/8/8/PPP3PP/5R1K b - - 0 19",
    "turn": "b",
    "solution": [
      "d7d6",
      "b7b6",
      "a7b6"
    ],
    "theme": "pièce en prise",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1304) — Thèmes : avantage, pièce en prise, milieu de partie, court. Difficulté : facile. Source : https://lichess.org/vaqz2bx6",
    "source": "custom",
    "lichessId": "000lC",
    "lichessRating": 1304,
    "lichessThemes": [
      "advantage",
      "hangingPiece",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/vaqz2bx6#37",
    "lichessUrl": "https://lichess.org/vaqz2bx6#37"
  },
  {
    "id": "l000mr",
    "title": "Attaque écrasante",
    "fen": "5r1k/5rp1/p7/1b2B2p/1P1P1Pq1/2R3Q1/P3p1P1/2R3K1 b - - 1 41",
    "turn": "b",
    "solution": [
      "f7f4",
      "e5f4",
      "f8f4"
    ],
    "theme": "écrasement",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 1943) — Thèmes : écrasement, milieu de partie, court. Difficulté : difficile. Source : https://lichess.org/8sVpuwso",
    "source": "custom",
    "lichessId": "000mr",
    "lichessRating": 1943,
    "lichessThemes": [
      "crushing",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/8sVpuwso#81",
    "lichessUrl": "https://lichess.org/8sVpuwso#81"
  },
  {
    "id": "l000o3",
    "title": "Attaque écrasante",
    "fen": "8/2p5/3k2p1/1p1P1p2/1P3P2/3K2Pp/7P/8 w - - 2 44",
    "turn": "w",
    "solution": [
      "d3d4",
      "g6g5",
      "f4g5"
    ],
    "theme": "écrasement",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 959) — Thèmes : écrasement, finale, final de pions, court, zugzwang. Difficulté : facile. Source : https://lichess.org/BAY91mF3/black",
    "source": "custom",
    "lichessId": "000o3",
    "lichessRating": 959,
    "lichessThemes": [
      "crushing",
      "endgame",
      "pawnEndgame",
      "short",
      "zugzwang"
    ],
    "lichessGameId": "game/BAY91mF3/black#86",
    "lichessUrl": "https://lichess.org/BAY91mF3/black#86"
  },
  {
    "id": "l000pa",
    "title": "Mat en un coup",
    "fen": "5rk1/5pp1/7p/3p4/1KpPn3/4PPP1/1P2N1P1/r4R1R b - - 0 24",
    "turn": "b",
    "solution": [
      "f8b8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 975) — Thèmes : finale, mat, mat en 1, un coup. Difficulté : facile. Source : https://lichess.org/3dA5upN3",
    "source": "custom",
    "lichessId": "000pA",
    "lichessRating": 975,
    "lichessThemes": [
      "endgame",
      "mate",
      "mateIn1",
      "oneMove"
    ],
    "lichessGameId": "game/3dA5upN3#47",
    "lichessUrl": "https://lichess.org/3dA5upN3#47"
  },
  {
    "id": "l000qp",
    "title": "Pique royale",
    "fen": "8/7R/8/5p2/4bk1P/8/2r5/5KR1 b - - 8 51",
    "turn": "b",
    "solution": [
      "f4f3",
      "f1e1",
      "c2c1",
      "e1d2",
      "c1g1"
    ],
    "theme": "pique",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 2087) — Thèmes : écrasement, finale, exposedKing, long, pique. Difficulté : difficile. Source : https://lichess.org/r4xUR6fC",
    "source": "custom",
    "lichessId": "000qP",
    "lichessRating": 2087,
    "lichessThemes": [
      "crushing",
      "endgame",
      "exposedKing",
      "long",
      "skewer"
    ],
    "lichessGameId": "game/r4xUR6fC#101",
    "lichessUrl": "https://lichess.org/r4xUR6fC#101"
  },
  {
    "id": "l000ro",
    "title": "Fourchette tactique",
    "fen": "3R4/8/8/KB2b3/1p6/1P2k3/3p4/8 b - - 0 58",
    "turn": "b",
    "solution": [
      "e5c7",
      "a5b4",
      "c7d8"
    ],
    "theme": "fourchette",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1110) — Thèmes : écrasement, finale, fourchette, maître, court. Difficulté : facile. Source : https://lichess.org/tzeeBEc2",
    "source": "custom",
    "lichessId": "000rO",
    "lichessRating": 1110,
    "lichessThemes": [
      "crushing",
      "endgame",
      "fork",
      "master",
      "short"
    ],
    "lichessGameId": "game/tzeeBEc2#115",
    "lichessUrl": "https://lichess.org/tzeeBEc2#115"
  },
  {
    "id": "l000rz",
    "title": "Mat en un coup",
    "fen": "2kr1b1r/p1p2pp1/2pqN3/7p/6n1/2NPB3/PPP2PPP/R2Q1RK1 b - - 0 13",
    "turn": "b",
    "solution": [
      "d6h2"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 697) — Thèmes : kingsideAttack, mat, mat en 1, un coup, ouverture. Difficulté : facile. Source : https://lichess.org/seIMDWkD",
    "source": "custom",
    "lichessId": "000rZ",
    "lichessRating": 697,
    "lichessThemes": [
      "kingsideAttack",
      "mate",
      "mateIn1",
      "oneMove",
      "opening"
    ],
    "lichessGameId": "game/seIMDWkD#25",
    "lichessUrl": "https://lichess.org/seIMDWkD#25"
  },
  {
    "id": "l00143",
    "title": "Conversion gagnante",
    "fen": "r4rk1/5ppp/1np2q2/p1b5/2p1B3/P7/1P3PPP/R1BQ1RK1 w - - 2 18",
    "turn": "w",
    "solution": [
      "d1h5",
      "h7h6",
      "h5c5"
    ],
    "theme": "avantage",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 1829) — Thèmes : avantage, milieu de partie, court. Difficulté : difficile. Source : https://lichess.org/jcuxlI63/black",
    "source": "custom",
    "lichessId": "00143",
    "lichessRating": 1829,
    "lichessThemes": [
      "advantage",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/jcuxlI63/black#34",
    "lichessUrl": "https://lichess.org/jcuxlI63/black#34"
  },
  {
    "id": "l0017r",
    "title": "Fourchette tactique",
    "fen": "r2qk2r/pp2ppbp/1n1p2p1/3P4/2n5/2NBBP1P/PP3P2/R2QK2R w KQkq - 0 13",
    "turn": "w",
    "solution": [
      "d3c4",
      "b6c4",
      "d1a4",
      "d8d7",
      "a4c4"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1652) — Thèmes : avantage, fourchette, long, milieu de partie. Difficulté : moyen. Source : https://lichess.org/ol84k0z4/black",
    "source": "custom",
    "lichessId": "0017R",
    "lichessRating": 1652,
    "lichessThemes": [
      "advantage",
      "fork",
      "long",
      "middlegame"
    ],
    "lichessGameId": "game/ol84k0z4/black#24",
    "lichessUrl": "https://lichess.org/ol84k0z4/black#24"
  },
  {
    "id": "l0018p",
    "title": "Attaque écrasante",
    "fen": "5R2/1p6/p1p1k3/2P1r3/2K3p1/2P1p1P1/1P5P/8 w - - 2 45",
    "turn": "w",
    "solution": [
      "f8e8",
      "e6f5",
      "e8e5",
      "f5e5",
      "c4d3",
      "e5d5",
      "d3e3",
      "a6a5",
      "e3f4",
      "d5c4",
      "f4g4"
    ],
    "theme": "écrasement",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 1890) — Thèmes : écrasement, finale, exposedKing, final de tours, très long. Difficulté : difficile. Source : https://lichess.org/Xg1Gtfjr/black",
    "source": "custom",
    "lichessId": "0018P",
    "lichessRating": 1890,
    "lichessThemes": [
      "crushing",
      "endgame",
      "exposedKing",
      "rookEndgame",
      "veryLong"
    ],
    "lichessGameId": "game/Xg1Gtfjr/black#88",
    "lichessUrl": "https://lichess.org/Xg1Gtfjr/black#88"
  },
  {
    "id": "l0018s",
    "title": "Clouage gagnant",
    "fen": "2kr3r/p4p2/1p2p2p/1N1p2p1/3Q4/1P1P4/2q2PPP/5RK1 w - - 0 21",
    "turn": "w",
    "solution": [
      "d4a1",
      "a7a5",
      "f1c1"
    ],
    "theme": "clouage",
    "difficulty": "expert",
    "description": "Puzzle Lichess (rating 2627) — Thèmes : avantage, finale, clouage, court. Difficulté : expert. Source : https://lichess.org/H1ARO2GL/black",
    "source": "custom",
    "lichessId": "0018S",
    "lichessRating": 2627,
    "lichessThemes": [
      "advantage",
      "endgame",
      "pin",
      "short"
    ],
    "lichessGameId": "game/H1ARO2GL/black#40",
    "lichessUrl": "https://lichess.org/H1ARO2GL/black#40"
  },
  {
    "id": "l001fg",
    "title": "Conversion gagnante",
    "fen": "5r1k/pQR3pp/5rp1/3B4/q2n4/7P/P4PP1/5RK1 b - - 4 30",
    "turn": "b",
    "solution": [
      "d4e2",
      "g1h2",
      "a4f4",
      "h2h1",
      "e2g3",
      "f2g3",
      "f4f1"
    ],
    "theme": "avantage",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1279) — Thèmes : avantage, milieu de partie, très long. Difficulté : facile. Source : https://lichess.org/y0QalMAw",
    "source": "custom",
    "lichessId": "001Fg",
    "lichessRating": 1279,
    "lichessThemes": [
      "advantage",
      "middlegame",
      "veryLong"
    ],
    "lichessGameId": "game/y0QalMAw#59",
    "lichessUrl": "https://lichess.org/y0QalMAw#59"
  },
  {
    "id": "l001hi",
    "title": "Clouage gagnant",
    "fen": "6k1/pp1r1pp1/2p1p2p/4P2P/3q1Q2/1P4R1/P1Pr1PP1/R5K1 w - - 5 24",
    "turn": "w",
    "solution": [
      "f4f6",
      "d4f2",
      "f6f2",
      "d2f2",
      "g1f2"
    ],
    "theme": "clouage",
    "difficulty": "expert",
    "description": "Puzzle Lichess (rating 2391) — Thèmes : avantage, finale, long, clouage. Difficulté : expert. Source : https://lichess.org/tUkE0z1z/black",
    "source": "custom",
    "lichessId": "001Hi",
    "lichessRating": 2391,
    "lichessThemes": [
      "advantage",
      "endgame",
      "long",
      "pin"
    ],
    "lichessGameId": "game/tUkE0z1z/black#46",
    "lichessUrl": "https://lichess.org/tUkE0z1z/black#46"
  },
  {
    "id": "l001kr",
    "title": "Mat en un coup",
    "fen": "6k1/p1p3pp/4N3/1p6/2q1r1n1/2B5/PP4PP/3R1R1K w - - 0 29",
    "turn": "w",
    "solution": [
      "f1f8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 533) — Thèmes : mat, mat en 1, milieu de partie, un coup. Difficulté : facile. Source : https://lichess.org/TaT1Zl7z/black",
    "source": "custom",
    "lichessId": "001KR",
    "lichessRating": 533,
    "lichessThemes": [
      "mate",
      "mateIn1",
      "middlegame",
      "oneMove"
    ],
    "lichessGameId": "game/TaT1Zl7z/black#56",
    "lichessUrl": "https://lichess.org/TaT1Zl7z/black#56"
  },
  {
    "id": "l001oo",
    "title": "Attaque écrasante",
    "fen": "6k1/4p1bp/6p1/1p1pP3/qPpPp3/2P1P3/Q2B1KPP/8 w - - 3 24",
    "turn": "w",
    "solution": [
      "a2a4",
      "b5a4",
      "b4b5",
      "g8f7",
      "b5b6"
    ],
    "theme": "écrasement",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 2078) — Thèmes : écrasement, finale, long, quietMove. Difficulté : difficile. Source : https://lichess.org/8IKs77O9/black",
    "source": "custom",
    "lichessId": "001Oo",
    "lichessRating": 2078,
    "lichessThemes": [
      "crushing",
      "endgame",
      "long",
      "quietMove"
    ],
    "lichessGameId": "game/8IKs77O9/black#46",
    "lichessUrl": "https://lichess.org/8IKs77O9/black#46"
  },
  {
    "id": "l001wz",
    "title": "Mat en deux coups",
    "fen": "6k1/5ppp/r1p5/p1n1rP2/8/2P2N1P/2P3P1/3R2K1 w - - 0 22",
    "turn": "w",
    "solution": [
      "d1d8",
      "e5e8",
      "d8e8"
    ],
    "theme": "mat en 2",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1134) — Thèmes : backRankMate, finale, mat, mat en 2, court. Difficulté : facile. Source : https://lichess.org/84RH3LaP/black",
    "source": "custom",
    "lichessId": "001Wz",
    "lichessRating": 1134,
    "lichessThemes": [
      "backRankMate",
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ],
    "lichessGameId": "game/84RH3LaP/black#42",
    "lichessUrl": "https://lichess.org/84RH3LaP/black#42"
  },
  {
    "id": "l001xa",
    "title": "Attaque écrasante",
    "fen": "2r2rk1/pbq1bppp/8/8/2p1N3/P1Bn2P1/2Q2PBP/1R3RK1 w - - 4 24",
    "turn": "w",
    "solution": [
      "b1b7",
      "c7b7",
      "e4f6",
      "e7f6",
      "g2b7"
    ],
    "theme": "écrasement",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1774) — Thèmes : écrasement, discoveredAttack, long, maître, milieu de partie, sacrifice. Difficulté : moyen. Source : https://lichess.org/KZRiN695/black",
    "source": "custom",
    "lichessId": "001XA",
    "lichessRating": 1774,
    "lichessThemes": [
      "crushing",
      "discoveredAttack",
      "long",
      "master",
      "middlegame",
      "sacrifice"
    ],
    "lichessGameId": "game/KZRiN695/black#46",
    "lichessUrl": "https://lichess.org/KZRiN695/black#46"
  },
  {
    "id": "l001ak",
    "title": "Pièce en prise",
    "fen": "6k1/5p2/4p3/P1B5/2P4P/4Pnp1/Rb2r3/5K2 w - - 0 34",
    "turn": "w",
    "solution": [
      "f1e2",
      "g3g2",
      "e3e4",
      "f3d4",
      "e2f2"
    ],
    "theme": "pièce en prise",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 1974) — Thèmes : écrasement, finale, pièce en prise, long, quietMove. Difficulté : difficile. Source : https://lichess.org/Epr0AiEh/black",
    "source": "custom",
    "lichessId": "001aK",
    "lichessRating": 1974,
    "lichessThemes": [
      "crushing",
      "endgame",
      "hangingPiece",
      "long",
      "quietMove"
    ],
    "lichessGameId": "game/Epr0AiEh/black#66",
    "lichessUrl": "https://lichess.org/Epr0AiEh/black#66"
  },
  {
    "id": "l001cr",
    "title": "Mat en un coup",
    "fen": "8/3B2pp/p5k1/6P1/1ppp1K2/8/1P6/8 w - - 0 39",
    "turn": "w",
    "solution": [
      "d7e8"
    ],
    "theme": "mat en 1",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1559) — Thèmes : final de fous, finale, mat, mat en 1, un coup. Difficulté : moyen. Source : https://lichess.org/7FFNwibw/black",
    "source": "custom",
    "lichessId": "001cr",
    "lichessRating": 1559,
    "lichessThemes": [
      "bishopEndgame",
      "endgame",
      "mate",
      "mateIn1",
      "oneMove"
    ],
    "lichessGameId": "game/7FFNwibw/black#76",
    "lichessUrl": "https://lichess.org/7FFNwibw/black#76"
  },
  {
    "id": "l001gi",
    "title": "Mat en un coup",
    "fen": "N6r/1p1k1ppp/2np4/b3p3/4P1b1/N1Q5/P4PPP/R3KB1R b KQ - 0 18",
    "turn": "b",
    "solution": [
      "a5c3"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 782) — Thèmes : bodenMate, pièce en prise, mat, mat en 1, milieu de partie, un coup. Difficulté : facile. Source : https://lichess.org/1sV2Hr22",
    "source": "custom",
    "lichessId": "001gi",
    "lichessRating": 782,
    "lichessThemes": [
      "bodenMate",
      "hangingPiece",
      "mate",
      "mateIn1",
      "middlegame",
      "oneMove"
    ],
    "lichessGameId": "game/1sV2Hr22#35",
    "lichessUrl": "https://lichess.org/1sV2Hr22#35"
  },
  {
    "id": "l001h8",
    "title": "Attaque écrasante",
    "fen": "2r3k1/2r4p/4p1p1/1p1q1pP1/p2P1P1Q/P6R/4bB2/2R3K1 w - - 6 35",
    "turn": "w",
    "solution": [
      "h4h7",
      "c7h7",
      "c1c8",
      "g8g7",
      "c8c7"
    ],
    "theme": "écrasement",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1683) — Thèmes : écrasement, deflection, kingsideAttack, long, milieu de partie, sacrifice. Difficulté : moyen. Source : https://lichess.org/IxCahP6X/black",
    "source": "custom",
    "lichessId": "001h8",
    "lichessRating": 1683,
    "lichessThemes": [
      "crushing",
      "deflection",
      "kingsideAttack",
      "long",
      "middlegame",
      "sacrifice"
    ],
    "lichessGameId": "game/IxCahP6X/black#68",
    "lichessUrl": "https://lichess.org/IxCahP6X/black#68"
  },
  {
    "id": "l001kg",
    "title": "Clouage gagnant",
    "fen": "rnbq3r/1p3kpp/p4n2/2b5/2pNP3/2N5/PPP3PP/R1BQ1RK1 w - - 2 12",
    "turn": "w",
    "solution": [
      "d1h5",
      "f7g8",
      "h5c5"
    ],
    "theme": "clouage",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 1952) — Thèmes : avantage, ouverture, clouage, court. Difficulté : difficile. Source : https://lichess.org/xXAEaVto/black",
    "source": "custom",
    "lichessId": "001kG",
    "lichessRating": 1952,
    "lichessThemes": [
      "advantage",
      "opening",
      "pin",
      "short"
    ],
    "lichessGameId": "game/xXAEaVto/black#22",
    "lichessUrl": "https://lichess.org/xXAEaVto/black#22"
  },
  {
    "id": "l001m3",
    "title": "Pique royale",
    "fen": "7r/6k1/2b1Rp2/8/P1N3p1/5nP1/5P2/Q4K2 b - - 0 38",
    "turn": "b",
    "solution": [
      "h8h1",
      "f1e2",
      "h1a1"
    ],
    "theme": "pique",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1452) — Thèmes : avantage, finale, court, pique. Difficulté : moyen. Source : https://lichess.org/LELOz22f",
    "source": "custom",
    "lichessId": "001m3",
    "lichessRating": 1452,
    "lichessThemes": [
      "advantage",
      "endgame",
      "short",
      "skewer"
    ],
    "lichessGameId": "game/LELOz22f#75",
    "lichessUrl": "https://lichess.org/LELOz22f#75"
  },
  {
    "id": "l001om",
    "title": "Mat en deux coups",
    "fen": "5r1k/pp4pp/5p2/1BbQp1r1/7K/7P/1PP3P1/3R3R b - - 3 26",
    "turn": "b",
    "solution": [
      "c5f2",
      "g2g3",
      "f2g3"
    ],
    "theme": "mat en 2",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1016) — Thèmes : mat, mat en 2, milieu de partie, morphysMate, court. Difficulté : facile. Source : https://lichess.org/VWOIWtIh",
    "source": "custom",
    "lichessId": "001om",
    "lichessRating": 1016,
    "lichessThemes": [
      "mate",
      "mateIn2",
      "middlegame",
      "morphysMate",
      "short"
    ],
    "lichessGameId": "game/VWOIWtIh#51",
    "lichessUrl": "https://lichess.org/VWOIWtIh#51"
  },
  {
    "id": "l001pc",
    "title": "Mat en un coup",
    "fen": "r4rk1/pp3ppp/3b4/2p1pPB1/7N/2PP3n/PP4PP/R2Q2RK b - - 0 18",
    "turn": "b",
    "solution": [
      "h3f2"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 769) — Thèmes : mat, mat en 1, milieu de partie, un coup, smotheredMate. Difficulté : facile. Source : https://lichess.org/d04UP3XD",
    "source": "custom",
    "lichessId": "001pC",
    "lichessRating": 769,
    "lichessThemes": [
      "mate",
      "mateIn1",
      "middlegame",
      "oneMove",
      "smotheredMate"
    ],
    "lichessGameId": "game/d04UP3XD#35",
    "lichessUrl": "https://lichess.org/d04UP3XD#35"
  },
  {
    "id": "l001u3",
    "title": "Pièce en prise",
    "fen": "2r3k1/p4pp1/Qq2p2p/b1Np4/2nP1P2/4P1P1/5K1P/2B1N3 w - - 4 34",
    "turn": "w",
    "solution": [
      "a6c8",
      "g8h7",
      "c8b7"
    ],
    "theme": "pièce en prise",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 2190) — Thèmes : avantage, pièce en prise, milieu de partie, court. Difficulté : difficile. Source : https://lichess.org/BBn6ipaK/black",
    "source": "custom",
    "lichessId": "001u3",
    "lichessRating": 2190,
    "lichessThemes": [
      "advantage",
      "hangingPiece",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/BBn6ipaK/black#66",
    "lichessUrl": "https://lichess.org/BBn6ipaK/black#66"
  },
  {
    "id": "l001ud",
    "title": "Conversion gagnante",
    "fen": "6k1/1p4p1/1p3p1p/2r1p3/2n5/r3PN2/2RnNPPP/2R3K1 w - - 0 33",
    "turn": "w",
    "solution": [
      "f3d2",
      "c4d2",
      "c2d2",
      "c5c1",
      "e2c1"
    ],
    "theme": "avantage",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 1839) — Thèmes : avantage, long, milieu de partie. Difficulté : difficile. Source : https://lichess.org/2qkVLUl6/black",
    "source": "custom",
    "lichessId": "001uD",
    "lichessRating": 1839,
    "lichessThemes": [
      "advantage",
      "long",
      "middlegame"
    ],
    "lichessGameId": "game/2qkVLUl6/black#64",
    "lichessUrl": "https://lichess.org/2qkVLUl6/black#64"
  },
  {
    "id": "l001w5",
    "title": "Mat en deux coups",
    "fen": "1rb3k1/q4rP1/4p2p/3p3p/3P1P2/2P5/2QK3P/3R2R1 w - - 1 30",
    "turn": "w",
    "solution": [
      "c2h7",
      "g8h7",
      "g7g8q"
    ],
    "theme": "mat en 2",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1034) — Thèmes : avancée de pion, attraction, mat, mat en 2, milieu de partie, promotion, court. Difficulté : facile. Source : https://lichess.org/0e1vxAEn/black",
    "source": "custom",
    "lichessId": "001w5",
    "lichessRating": 1034,
    "lichessThemes": [
      "advancedPawn",
      "attraction",
      "mate",
      "mateIn2",
      "middlegame",
      "promotion",
      "short"
    ],
    "lichessGameId": "game/0e1vxAEn/black#58",
    "lichessUrl": "https://lichess.org/0e1vxAEn/black#58"
  },
  {
    "id": "l001wr",
    "title": "Mat en trois coups",
    "fen": "6nr/p4p1p/k1p5/1p6/1QN5/2P1P3/4KPqP/8 w - - 0 27",
    "turn": "w",
    "solution": [
      "b4a5",
      "a6b7",
      "c4d6",
      "b7b8",
      "a5d8"
    ],
    "theme": "mat en 3",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1163) — Thèmes : finale, long, mat, mat en 3. Difficulté : facile. Source : https://lichess.org/ruvbd9JW/black",
    "source": "custom",
    "lichessId": "001wR",
    "lichessRating": 1163,
    "lichessThemes": [
      "endgame",
      "long",
      "mate",
      "mateIn3"
    ],
    "lichessGameId": "game/ruvbd9JW/black#52",
    "lichessUrl": "https://lichess.org/ruvbd9JW/black#52"
  },
  {
    "id": "l001wb",
    "title": "Mat en un coup",
    "fen": "r3k2r/pb1p1ppp/1b4q1/1Q2P3/8/2NP1PP1/PP4P1/R1B2R1K b kq - 0 17",
    "turn": "b",
    "solution": [
      "g6h5"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1248) — Thèmes : mat, mat en 1, milieu de partie, un coup. Difficulté : facile. Source : https://lichess.org/hNzYRMWP",
    "source": "custom",
    "lichessId": "001wb",
    "lichessRating": 1248,
    "lichessThemes": [
      "mate",
      "mateIn1",
      "middlegame",
      "oneMove"
    ],
    "lichessGameId": "game/hNzYRMWP#33",
    "lichessUrl": "https://lichess.org/hNzYRMWP#33"
  },
  {
    "id": "l001xo",
    "title": "Attaque écrasante",
    "fen": "k1r1b3/p1r1nppp/Bp1qpn2/2Np4/1P1P4/PQR1PN2/5PPP/2R3K1 b - - 1 19",
    "turn": "b",
    "solution": [
      "b6c5",
      "a6c8",
      "c5c4"
    ],
    "theme": "écrasement",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 1806) — Thèmes : écrasement, maître, masterVsMaster, milieu de partie, sacrifice, court. Difficulté : difficile. Source : https://lichess.org/fNCePFgY",
    "source": "custom",
    "lichessId": "001xO",
    "lichessRating": 1806,
    "lichessThemes": [
      "crushing",
      "master",
      "masterVsMaster",
      "middlegame",
      "sacrifice",
      "short"
    ],
    "lichessGameId": "game/fNCePFgY#37",
    "lichessUrl": "https://lichess.org/fNCePFgY#37"
  },
  {
    "id": "l001xl",
    "title": "Pique royale",
    "fen": "8/4R3/p4kpp/3B4/5q2/8/5P1P/6K1 w - - 6 41",
    "turn": "w",
    "solution": [
      "e7f7",
      "f6e5",
      "f7f4"
    ],
    "theme": "pique",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1163) — Thèmes : avantage, finale, maître, masterVsMaster, court, pique, superGM. Difficulté : facile. Source : https://lichess.org/bEQkfPQD/black",
    "source": "custom",
    "lichessId": "001xl",
    "lichessRating": 1163,
    "lichessThemes": [
      "advantage",
      "endgame",
      "master",
      "masterVsMaster",
      "short",
      "skewer",
      "superGM"
    ],
    "lichessGameId": "game/bEQkfPQD/black#80",
    "lichessUrl": "https://lichess.org/bEQkfPQD/black#80"
  },
  {
    "id": "l002cp",
    "title": "Mat en un coup",
    "fen": "r5k1/pp4pp/4p1q1/4p3/3n4/P3Q1P1/1PP4P/2KR1R2 b - - 5 24",
    "turn": "b",
    "solution": [
      "g6c2"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 923) — Thèmes : finale, mat, mat en 1, un coup, queensideAttack. Difficulté : facile. Source : https://lichess.org/pHZnIFdb",
    "source": "custom",
    "lichessId": "002CP",
    "lichessRating": 923,
    "lichessThemes": [
      "endgame",
      "mate",
      "mateIn1",
      "oneMove",
      "queensideAttack"
    ],
    "lichessGameId": "game/pHZnIFdb#47",
    "lichessUrl": "https://lichess.org/pHZnIFdb#47"
  },
  {
    "id": "l002ds",
    "title": "Attaque écrasante",
    "fen": "8/2p5/pp1p4/P2Pk2p/1PP1p2P/2n1K2P/3N4/8 w - - 0 46",
    "turn": "w",
    "solution": [
      "b4b5",
      "c3d1",
      "e3e2",
      "a6b5",
      "a5a6"
    ],
    "theme": "écrasement",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 1992) — Thèmes : écrasement, finale, knightEndgame, long. Difficulté : difficile. Source : https://lichess.org/2SrvOtZN/black",
    "source": "custom",
    "lichessId": "002Ds",
    "lichessRating": 1992,
    "lichessThemes": [
      "crushing",
      "endgame",
      "knightEndgame",
      "long"
    ],
    "lichessGameId": "game/2SrvOtZN/black#90",
    "lichessUrl": "https://lichess.org/2SrvOtZN/black#90"
  },
  {
    "id": "l002gq",
    "title": "Fourchette tactique",
    "fen": "5rk1/5ppp/4p3/4N3/8/1Pn5/5PPP/2R3K1 b - - 1 28",
    "turn": "b",
    "solution": [
      "c3e2",
      "g1f1",
      "e2c1"
    ],
    "theme": "fourchette",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 653) — Thèmes : écrasement, finale, fourchette, court. Difficulté : facile. Source : https://lichess.org/2K7g2pDT",
    "source": "custom",
    "lichessId": "002GQ",
    "lichessRating": 653,
    "lichessThemes": [
      "crushing",
      "endgame",
      "fork",
      "short"
    ],
    "lichessGameId": "game/2K7g2pDT#55",
    "lichessUrl": "https://lichess.org/2K7g2pDT#55"
  },
  {
    "id": "l002he",
    "title": "Mat en un coup",
    "fen": "1qr2rk1/1p1p1ppp/pB2p1n1/7n/2P1P3/1Q2NP1P/PP2BKPb/3R1R2 b - - 2 20",
    "turn": "b",
    "solution": [
      "b8g3"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1134) — Thèmes : maître, mat, mat en 1, milieu de partie, un coup. Difficulté : facile. Source : https://lichess.org/U21EXYdv",
    "source": "custom",
    "lichessId": "002HE",
    "lichessRating": 1134,
    "lichessThemes": [
      "master",
      "mate",
      "mateIn1",
      "middlegame",
      "oneMove"
    ],
    "lichessGameId": "game/U21EXYdv#39",
    "lichessUrl": "https://lichess.org/U21EXYdv#39"
  },
  {
    "id": "l002hv",
    "title": "Tactique Lichess 1621",
    "fen": "8/8/8/6p1/5N2/3p3P/5kP1/3K4 b - - 0 56",
    "turn": "b",
    "solution": [
      "g5f4",
      "h3h4",
      "f2g2",
      "h4h5",
      "f4f3",
      "d1d2",
      "f3f2"
    ],
    "theme": "avancée de pion",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1621) — Thèmes : avancée de pion, écrasement, finale, très long. Difficulté : moyen. Source : https://lichess.org/rLJ8Hp1v",
    "source": "custom",
    "lichessId": "002Hv",
    "lichessRating": 1621,
    "lichessThemes": [
      "advancedPawn",
      "crushing",
      "endgame",
      "veryLong"
    ],
    "lichessGameId": "game/rLJ8Hp1v#111",
    "lichessUrl": "https://lichess.org/rLJ8Hp1v#111"
  },
  {
    "id": "l002ie",
    "title": "Fourchette tactique",
    "fen": "r3brk1/5pp1/p2qpn1p/P2pn3/2pP4/2P1PN2/5PPP/RB1QK2R w KQ - 0 17",
    "turn": "w",
    "solution": [
      "d4e5",
      "d6e7",
      "e5f6"
    ],
    "theme": "fourchette",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1229) — Thèmes : avantage, fourchette, milieu de partie, court. Difficulté : facile. Source : https://lichess.org/fDwvVUIp/black",
    "source": "custom",
    "lichessId": "002IE",
    "lichessRating": 1229,
    "lichessThemes": [
      "advantage",
      "fork",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/fDwvVUIp/black#32",
    "lichessUrl": "https://lichess.org/fDwvVUIp/black#32"
  },
  {
    "id": "l002kj",
    "title": "Attaque écrasante",
    "fen": "r3k2r/ppq1bppp/4pn2/2Ppn3/1P4bP/2P2N2/P3BPP1/RNBQ1RK1 w kq - 3 11",
    "turn": "w",
    "solution": [
      "f3e5",
      "c7e5",
      "e2g4"
    ],
    "theme": "écrasement",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1575) — Thèmes : écrasement, discoveredAttack, milieu de partie, court. Difficulté : moyen. Source : https://lichess.org/2NpTzh7O/black",
    "source": "custom",
    "lichessId": "002KJ",
    "lichessRating": 1575,
    "lichessThemes": [
      "crushing",
      "discoveredAttack",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/2NpTzh7O/black#20",
    "lichessUrl": "https://lichess.org/2NpTzh7O/black#20"
  },
  {
    "id": "l002lf",
    "title": "Conversion gagnante",
    "fen": "7r/p4pk1/1pp3p1/8/6q1/4Q3/PP1R1P1r/5KN1 w - - 0 39",
    "turn": "w",
    "solution": [
      "e3e5",
      "f7f6",
      "e5c7",
      "g7h6",
      "c7h2"
    ],
    "theme": "avantage",
    "difficulty": "expert",
    "description": "Puzzle Lichess (rating 2228) — Thèmes : avantage, finale, interference, long. Difficulté : expert. Source : https://lichess.org/md88dHiL/black",
    "source": "custom",
    "lichessId": "002LF",
    "lichessRating": 2228,
    "lichessThemes": [
      "advantage",
      "endgame",
      "interference",
      "long"
    ],
    "lichessGameId": "game/md88dHiL/black#76",
    "lichessUrl": "https://lichess.org/md88dHiL/black#76"
  },
  {
    "id": "l002lw",
    "title": "Conversion gagnante",
    "fen": "3r1rk1/1b3pp1/3p4/p3nPPQ/4P3/3q1BN1/8/2R2RK1 w - - 2 29",
    "turn": "w",
    "solution": [
      "f5f6",
      "e5f3",
      "f1f3"
    ],
    "theme": "avantage",
    "difficulty": "expert",
    "description": "Puzzle Lichess (rating 2464) — Thèmes : avantage, milieu de partie, court. Difficulté : expert. Source : https://lichess.org/0khwj5dv/black",
    "source": "custom",
    "lichessId": "002LW",
    "lichessRating": 2464,
    "lichessThemes": [
      "advantage",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/0khwj5dv/black#56",
    "lichessUrl": "https://lichess.org/0khwj5dv/black#56"
  },
  {
    "id": "l002mm",
    "title": "Mat en deux coups",
    "fen": "rn1qrk2/ppp3pQ/3p1pP1/3Pp3/2P1P3/8/PP3PP1/R1B1K3 w Q - 3 17",
    "turn": "w",
    "solution": [
      "h7h8",
      "f8e7",
      "h8g7"
    ],
    "theme": "mat en 2",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 918) — Thèmes : deflection, mat, mat en 2, milieu de partie, court. Difficulté : facile. Source : https://lichess.org/wAkPv4uG/black",
    "source": "custom",
    "lichessId": "002Mm",
    "lichessRating": 918,
    "lichessThemes": [
      "deflection",
      "mate",
      "mateIn2",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/wAkPv4uG/black#32",
    "lichessUrl": "https://lichess.org/wAkPv4uG/black#32"
  },
  {
    "id": "l002o7",
    "title": "Attaque écrasante",
    "fen": "r3qrk1/2p2pp1/p2bpn1p/2ppN3/3P1Pb1/1PP1P1B1/P2N2PP/R2Q1RK1 w - - 1 15",
    "turn": "w",
    "solution": [
      "e5g4",
      "f6g4",
      "d1g4"
    ],
    "theme": "écrasement",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1007) — Thèmes : écrasement, milieu de partie, court. Difficulté : facile. Source : https://lichess.org/dFEPPiEc/black",
    "source": "custom",
    "lichessId": "002O7",
    "lichessRating": 1007,
    "lichessThemes": [
      "crushing",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/dFEPPiEc/black#28",
    "lichessUrl": "https://lichess.org/dFEPPiEc/black#28"
  },
  {
    "id": "l002q2",
    "title": "Mat en un coup",
    "fen": "7k/p4R1p/3p3B/2pN1n2/2PbB1b1/3P2P1/P3r3/5R1K b - - 0 28",
    "turn": "b",
    "solution": [
      "f5g3"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 868) — Thèmes : cornerMate, mat, mat en 1, milieu de partie, un coup. Difficulté : facile. Source : https://lichess.org/yqAJ1jMv",
    "source": "custom",
    "lichessId": "002Q2",
    "lichessRating": 868,
    "lichessThemes": [
      "cornerMate",
      "mate",
      "mateIn1",
      "middlegame",
      "oneMove"
    ],
    "lichessGameId": "game/yqAJ1jMv#55",
    "lichessUrl": "https://lichess.org/yqAJ1jMv#55"
  },
  {
    "id": "l002tf",
    "title": "Fourchette tactique",
    "fen": "r3kbnr/ppp1qppp/2n5/1B1pP3/5B2/4PQ2/PPP2PPP/RN2K2R b KQkq - 2 7",
    "turn": "b",
    "solution": [
      "e7b4",
      "b1c3",
      "b4b2"
    ],
    "theme": "fourchette",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1561) — Thèmes : avantage, fourchette, ouverture, court. Difficulté : moyen. Source : https://lichess.org/Zq56PwHK",
    "source": "custom",
    "lichessId": "002Tf",
    "lichessRating": 1561,
    "lichessThemes": [
      "advantage",
      "fork",
      "opening",
      "short"
    ],
    "lichessGameId": "game/Zq56PwHK#13",
    "lichessUrl": "https://lichess.org/Zq56PwHK#13"
  },
  {
    "id": "l002ua",
    "title": "Attaque écrasante",
    "fen": "r4rk1/pp3ppp/3p1q2/P1P1p3/2B5/2B2n2/2P2P1P/R2Q1R1K b - - 1 16",
    "turn": "b",
    "solution": [
      "f6f4",
      "d1f3",
      "f4f3"
    ],
    "theme": "écrasement",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1605) — Thèmes : écrasement, kingsideAttack, milieu de partie, court. Difficulté : moyen. Source : https://lichess.org/06i3eMVp",
    "source": "custom",
    "lichessId": "002Ua",
    "lichessRating": 1605,
    "lichessThemes": [
      "crushing",
      "kingsideAttack",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/06i3eMVp#31",
    "lichessUrl": "https://lichess.org/06i3eMVp#31"
  },
  {
    "id": "l002uy",
    "title": "Attaque écrasante",
    "fen": "8/8/1p6/k7/P7/1KR4r/8/8 b - - 27 64",
    "turn": "b",
    "solution": [
      "h3c3",
      "b3c3",
      "a5a4",
      "c3b2",
      "a4b4"
    ],
    "theme": "écrasement",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1666) — Thèmes : écrasement, defensiveMove, finale, long, final de tours. Difficulté : moyen. Source : https://lichess.org/sLU7YN1A",
    "source": "custom",
    "lichessId": "002Uy",
    "lichessRating": 1666,
    "lichessThemes": [
      "crushing",
      "defensiveMove",
      "endgame",
      "long",
      "rookEndgame"
    ],
    "lichessGameId": "game/sLU7YN1A#127",
    "lichessUrl": "https://lichess.org/sLU7YN1A#127"
  },
  {
    "id": "l002vp",
    "title": "Attaque écrasante",
    "fen": "8/6p1/2B2n2/3b2k1/3B4/6K1/4P3/8 w - - 5 45",
    "turn": "w",
    "solution": [
      "d4f6",
      "g5f5",
      "c6d5"
    ],
    "theme": "écrasement",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1466) — Thèmes : écrasement, finale, court. Difficulté : moyen. Source : https://lichess.org/7yJGEbUK/black",
    "source": "custom",
    "lichessId": "002VP",
    "lichessRating": 1466,
    "lichessThemes": [
      "crushing",
      "endgame",
      "short"
    ],
    "lichessGameId": "game/7yJGEbUK/black#88",
    "lichessUrl": "https://lichess.org/7yJGEbUK/black#88"
  },
  {
    "id": "l002x3",
    "title": "Mat en deux coups",
    "fen": "6k1/2q2p1p/4pPp1/4P3/p1pP1P2/r1P5/6QP/4B1K1 w - - 0 34",
    "turn": "w",
    "solution": [
      "g2a8",
      "c7b8",
      "a8b8"
    ],
    "theme": "mat en 2",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 914) — Thèmes : finale, mat, mat en 2, court. Difficulté : facile. Source : https://lichess.org/yshS3bLB/black",
    "source": "custom",
    "lichessId": "002X3",
    "lichessRating": 914,
    "lichessThemes": [
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ],
    "lichessGameId": "game/yshS3bLB/black#66",
    "lichessUrl": "https://lichess.org/yshS3bLB/black#66"
  },
  {
    "id": "l002z9",
    "title": "Mat en un coup",
    "fen": "4r1k1/1p2R1p1/p2p2Pp/P1pP4/8/1R3p2/1P1q3P/5B1K w - - 0 35",
    "turn": "w",
    "solution": [
      "e7e8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1231) — Thèmes : finale, pièce en prise, maître, mat, mat en 1, un coup. Difficulté : facile. Source : https://lichess.org/Ek4aENjD/black",
    "source": "custom",
    "lichessId": "002Z9",
    "lichessRating": 1231,
    "lichessThemes": [
      "endgame",
      "hangingPiece",
      "master",
      "mate",
      "mateIn1",
      "oneMove"
    ],
    "lichessGameId": "game/Ek4aENjD/black#68",
    "lichessUrl": "https://lichess.org/Ek4aENjD/black#68"
  },
  {
    "id": "l002bk",
    "title": "Pièce en prise",
    "fen": "8/7p/4k3/pb1p1pPB/1n1P3P/N1p1P3/4K3/8 w - - 2 43",
    "turn": "w",
    "solution": [
      "a3b5",
      "c3c2",
      "e2d2"
    ],
    "theme": "pièce en prise",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1068) — Thèmes : avantage, finale, pièce en prise, court. Difficulté : facile. Source : https://lichess.org/IFGj8W5s/black",
    "source": "custom",
    "lichessId": "002bK",
    "lichessRating": 1068,
    "lichessThemes": [
      "advantage",
      "endgame",
      "hangingPiece",
      "short"
    ],
    "lichessGameId": "game/IFGj8W5s/black#84",
    "lichessUrl": "https://lichess.org/IFGj8W5s/black#84"
  },
  {
    "id": "l002e5",
    "title": "Attaque écrasante",
    "fen": "r2q2k1/pp1n2bp/3P2b1/6N1/6Q1/P3P3/6P1/4K2R w K - 2 22",
    "turn": "w",
    "solution": [
      "g4c4",
      "g8h8",
      "h1h7",
      "g6h7",
      "g5f7"
    ],
    "theme": "écrasement",
    "difficulty": "expert",
    "description": "Puzzle Lichess (rating 2602) — Thèmes : écrasement, long, milieu de partie, sacrifice. Difficulté : expert. Source : https://lichess.org/qaapuG48/black",
    "source": "custom",
    "lichessId": "002e5",
    "lichessRating": 2602,
    "lichessThemes": [
      "crushing",
      "long",
      "middlegame",
      "sacrifice"
    ],
    "lichessGameId": "game/qaapuG48/black#42",
    "lichessUrl": "https://lichess.org/qaapuG48/black#42"
  },
  {
    "id": "l002e8",
    "title": "Clouage gagnant",
    "fen": "3rnrk1/1b3pp1/4pb2/p3q3/1p1N4/3B2R1/PPPQN2P/1K4R1 w - - 2 24",
    "turn": "w",
    "solution": [
      "d2h6",
      "g7g6",
      "g3h3"
    ],
    "theme": "clouage",
    "difficulty": "expert",
    "description": "Puzzle Lichess (rating 2502) — Thèmes : écrasement, defensiveMove, maître, milieu de partie, clouage, court. Difficulté : expert. Source : https://lichess.org/ygzu5djr/black",
    "source": "custom",
    "lichessId": "002e8",
    "lichessRating": 2502,
    "lichessThemes": [
      "crushing",
      "defensiveMove",
      "master",
      "middlegame",
      "pin",
      "short"
    ],
    "lichessGameId": "game/ygzu5djr/black#46",
    "lichessUrl": "https://lichess.org/ygzu5djr/black#46"
  },
  {
    "id": "l002mg",
    "title": "Conversion gagnante",
    "fen": "5r1k/B1p3pp/2Qb1p2/3Pq3/P6P/8/2P2K2/3R1R2 b - - 2 36",
    "turn": "b",
    "solution": [
      "f8e8",
      "c6e8",
      "e5e8"
    ],
    "theme": "avantage",
    "difficulty": "expert",
    "description": "Puzzle Lichess (rating 2377) — Thèmes : avantage, milieu de partie, quietMove, court. Difficulté : expert. Source : https://lichess.org/age2hanq",
    "source": "custom",
    "lichessId": "002mG",
    "lichessRating": 2377,
    "lichessThemes": [
      "advantage",
      "middlegame",
      "quietMove",
      "short"
    ],
    "lichessGameId": "game/age2hanq#71",
    "lichessUrl": "https://lichess.org/age2hanq#71"
  },
  {
    "id": "l002p5",
    "title": "Mat en deux coups",
    "fen": "r1bqr1k1/pp1nbpp1/2p5/3n2P1/2BP4/P7/1PQNNPP1/R3K2R w KQ - 1 14",
    "turn": "w",
    "solution": [
      "c2h7",
      "g8f8",
      "h7h8"
    ],
    "theme": "mat en 2",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 908) — Thèmes : kingsideAttack, mat, mat en 2, milieu de partie, court. Difficulté : facile. Source : https://lichess.org/meSoQkhU/black",
    "source": "custom",
    "lichessId": "002p5",
    "lichessRating": 908,
    "lichessThemes": [
      "kingsideAttack",
      "mate",
      "mateIn2",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/meSoQkhU/black#26",
    "lichessUrl": "https://lichess.org/meSoQkhU/black#26"
  },
  {
    "id": "l002rd",
    "title": "Clouage gagnant",
    "fen": "r6k/q1p2p1p/1b2bPr1/p1ppP2Q/3P2p1/4B3/PP2NRPP/3R2K1 w - - 2 26",
    "turn": "w",
    "solution": [
      "e2f4",
      "c5d4",
      "f4g6",
      "f7g6",
      "h5h6"
    ],
    "theme": "clouage",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1776) — Thèmes : écrasement, kingsideAttack, long, milieu de partie, clouage. Difficulté : moyen. Source : https://lichess.org/NcD6lul8/black",
    "source": "custom",
    "lichessId": "002rd",
    "lichessRating": 1776,
    "lichessThemes": [
      "crushing",
      "kingsideAttack",
      "long",
      "middlegame",
      "pin"
    ],
    "lichessGameId": "game/NcD6lul8/black#50",
    "lichessUrl": "https://lichess.org/NcD6lul8/black#50"
  },
  {
    "id": "l002uv",
    "title": "Conversion gagnante",
    "fen": "r2r2k1/1p2qppp/2n1p3/5Q2/p2P4/P4N2/BP3PPP/2R1R1K1 b - - 0 20",
    "turn": "b",
    "solution": [
      "e6f5",
      "e1e7",
      "c6e7"
    ],
    "theme": "avantage",
    "difficulty": "moyen",
    "description": "Puzzle Lichess (rating 1447) — Thèmes : avantage, milieu de partie, court. Difficulté : moyen. Source : https://lichess.org/WKH5eIti",
    "source": "custom",
    "lichessId": "002uV",
    "lichessRating": 1447,
    "lichessThemes": [
      "advantage",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/WKH5eIti#39",
    "lichessUrl": "https://lichess.org/WKH5eIti#39"
  },
  {
    "id": "l002vv",
    "title": "Mat en un coup",
    "fen": "8/6k1/1R5p/5p1P/5P1K/6P1/8/r7 b - - 3 58",
    "turn": "b",
    "solution": [
      "a1h1"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 548) — Thèmes : finale, maître, mat, mat en 1, un coup, final de tours. Difficulté : facile. Source : https://lichess.org/KB7FAntf",
    "source": "custom",
    "lichessId": "002vV",
    "lichessRating": 548,
    "lichessThemes": [
      "endgame",
      "master",
      "mate",
      "mateIn1",
      "oneMove",
      "rookEndgame"
    ],
    "lichessGameId": "game/KB7FAntf#115",
    "lichessUrl": "https://lichess.org/KB7FAntf#115"
  },
  {
    "id": "l002xh",
    "title": "Attaque écrasante",
    "fen": "2nk4/8/2PBp3/1pK1P1p1/1P4Pn/8/8/8 w - - 3 43",
    "turn": "w",
    "solution": [
      "c5b5",
      "h4g2",
      "b5a6",
      "g2e3",
      "a6b7"
    ],
    "theme": "écrasement",
    "difficulty": "difficile",
    "description": "Puzzle Lichess (rating 2065) — Thèmes : écrasement, finale, long. Difficulté : difficile. Source : https://lichess.org/TfRvsd3p/black",
    "source": "custom",
    "lichessId": "002xh",
    "lichessRating": 2065,
    "lichessThemes": [
      "crushing",
      "endgame",
      "long"
    ],
    "lichessGameId": "game/TfRvsd3p/black#84",
    "lichessUrl": "https://lichess.org/TfRvsd3p/black#84"
  },
  {
    "id": "l0030b",
    "title": "Mat en deux coups",
    "fen": "6k1/5ppp/5n2/pp6/4b1rP/5N1Q/Pq2r1P1/3R2RK w - - 5 33",
    "turn": "w",
    "solution": [
      "d1d8",
      "f6e8",
      "d8e8"
    ],
    "theme": "mat en 2",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 538) — Thèmes : backRankMate, mat, mat en 2, milieu de partie, court. Difficulté : facile. Source : https://lichess.org/mhIZR6Mc/black",
    "source": "custom",
    "lichessId": "0030b",
    "lichessRating": 538,
    "lichessThemes": [
      "backRankMate",
      "mate",
      "mateIn2",
      "middlegame",
      "short"
    ],
    "lichessGameId": "game/mhIZR6Mc/black#64",
    "lichessUrl": "https://lichess.org/mhIZR6Mc/black#64"
  },
  {
    "id": "l00347",
    "title": "Attaque écrasante",
    "fen": "8/2p5/8/2pPk2p/8/3K3P/6P1/8 b - - 2 42",
    "turn": "b",
    "solution": [
      "h5h4",
      "d3c4",
      "e5d6"
    ],
    "theme": "écrasement",
    "difficulty": "expert",
    "description": "Puzzle Lichess (rating 2264) — Thèmes : écrasement, finale, final de pions, quietMove, court. Difficulté : expert. Source : https://lichess.org/xFM0YP9S",
    "source": "custom",
    "lichessId": "00347",
    "lichessRating": 2264,
    "lichessThemes": [
      "crushing",
      "endgame",
      "pawnEndgame",
      "quietMove",
      "short"
    ],
    "lichessGameId": "game/xFM0YP9S#83",
    "lichessUrl": "https://lichess.org/xFM0YP9S#83"
  },
  {
    "id": "l0039t",
    "title": "Pique royale",
    "fen": "1r5r/p3kp2/4p2p/4P3/R4Pp1/6P1/P1P4P/4K2R b K - 2 25",
    "turn": "b",
    "solution": [
      "b8b1",
      "e1f2",
      "b1h1",
      "a4a7",
      "e7f8"
    ],
    "theme": "pique",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1092) — Thèmes : écrasement, defensiveMove, finale, long, final de tours, pique. Difficulté : facile. Source : https://lichess.org/BrtVeJlj",
    "source": "custom",
    "lichessId": "0039T",
    "lichessRating": 1092,
    "lichessThemes": [
      "crushing",
      "defensiveMove",
      "endgame",
      "long",
      "rookEndgame",
      "skewer"
    ],
    "lichessGameId": "game/BrtVeJlj#49",
    "lichessUrl": "https://lichess.org/BrtVeJlj#49"
  },
  {
    "id": "l003ax",
    "title": "Mat en un coup",
    "fen": "2r2rk1/5ppp/bq2p3/p2pP1N1/Pb1p2P1/1P2P2P/2QN4/2R1K2R w K - 0 19",
    "turn": "w",
    "solution": [
      "c2h7"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1033) — Thèmes : kingsideAttack, mat, mat en 1, milieu de partie, un coup. Difficulté : facile. Source : https://lichess.org/kRgejRSt/black",
    "source": "custom",
    "lichessId": "003AX",
    "lichessRating": 1033,
    "lichessThemes": [
      "kingsideAttack",
      "mate",
      "mateIn1",
      "middlegame",
      "oneMove"
    ],
    "lichessGameId": "game/kRgejRSt/black#36",
    "lichessUrl": "https://lichess.org/kRgejRSt/black#36"
  },
  {
    "id": "l003ec",
    "title": "Clouage gagnant",
    "fen": "3r4/p4R2/1pb2Pp1/n1p1Qqkp/8/P7/1P4PP/6RK w - - 3 33",
    "turn": "w",
    "solution": [
      "e5e3",
      "f5f4",
      "h2h4",
      "g5f5",
      "e3h3"
    ],
    "theme": "clouage",
    "difficulty": "expert",
    "description": "Puzzle Lichess (rating 2241) — Thèmes : écrasement, long, milieu de partie, clouage. Difficulté : expert. Source : https://lichess.org/qnd2dxXz/black",
    "source": "custom",
    "lichessId": "003Ec",
    "lichessRating": 2241,
    "lichessThemes": [
      "crushing",
      "long",
      "middlegame",
      "pin"
    ],
    "lichessGameId": "game/qnd2dxXz/black#64",
    "lichessUrl": "https://lichess.org/qnd2dxXz/black#64"
  },
  {
    "id": "l006gk",
    "title": "Mat en un coup",
    "fen": "2kr1br1/ppBb1ppp/8/3P2Q1/6n1/5n2/PP3qPP/RN2R2K w - - 0 17",
    "turn": "w",
    "solution": [
      "g5d8"
    ],
    "theme": "mat en 1",
    "difficulty": "facile",
    "description": "Puzzle Lichess (rating 1020) — Thèmes : mat, mat en 1, un coup, ouverture, queensideAttack. Difficulté : facile. Source : https://lichess.org/CSpoYrv7/black",
    "source": "custom",
    "lichessId": "006GK",
    "lichessRating": 1020,
    "lichessThemes": [
      "mate",
      "mateIn1",
      "oneMove",
      "opening",
      "queensideAttack"
    ],
    "lichessGameId": "game/CSpoYrv7/black#32",
    "lichessUrl": "https://lichess.org/CSpoYrv7/black#32"
  }
]
