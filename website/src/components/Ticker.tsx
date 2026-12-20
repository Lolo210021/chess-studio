const WORDS = [
  'Coups légaux',
  'Stockfish',
  'Pair-à-pair',
  'Mode zen',
  'Mode aveugle',
  'Puzzles',
  'Skins de plateau',
  'Maestro',
  'L’Arène',
  '100 % local',
]

/** Bandeau défilant : aucune information, seulement le rythme de la page. Masqué des lecteurs d'écran. */
export function Ticker() {
  const row = WORDS.map((w) => (
    <span key={w} className="ticker-item">
      {w}
      <i aria-hidden>♞</i>
    </span>
  ))
  return (
    <div className="ticker" aria-hidden>
      <div className="ticker-track">
        {row}
        {row}
      </div>
    </div>
  )
}
