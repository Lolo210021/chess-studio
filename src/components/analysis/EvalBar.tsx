interface Props {
  /** Score en centipawns du point de vue des blancs (positif = blanc) */
  scoreCp: number | null
  mateIn: number | null
}

/**
 * Barre d’évaluation verticale : ivoire en bas (blancs), encre en haut (noirs).
 * Le score est inscrit au centre, avec un contraste qui suit la zone survolée.
 */
export function EvalBar({ scoreCp, mateIn }: Props) {
  let whiteShare = 50
  if (mateIn != null) whiteShare = mateIn > 0 ? 100 : 0
  else if (scoreCp != null) {
    // Sigmoïde douce pour mapper cp → pourcentage.
    whiteShare = 50 + 50 * (2 / (1 + Math.exp(-scoreCp / 300)) - 1)
  }
  const label = mateIn != null ? `#${Math.abs(mateIn)}` : scoreCp == null ? '—' : (Math.abs(scoreCp) / 100).toFixed(1)
  // Le libellé est ancré dans le camp majoritaire, à l'extrémité opposée à la
  // jointure : à 50/50 il restait à cheval sur la frontière ivoire/encre et
  // devenait illisible (moitié clair sur clair, moitié sombre sur sombre).
  const labelAtTop = whiteShare < 50

  return (
    <div
      className="relative flex w-[22px] shrink-0 self-stretch overflow-hidden rounded-[6px]"
      style={{ background: '#e9e4d8', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.35)' }}
      role="img"
      aria-label={`Évaluation : ${label}`}
      title={`Évaluation : ${label}`}
    >
      <div
        className="absolute inset-x-0 top-0 bg-[#1b1a17] transition-all duration-300"
        style={{ height: `${100 - whiteShare}%` }}
      />
      <span
        className="absolute inset-x-0 text-center font-mono text-[10px] font-semibold leading-none"
        style={{
          color: labelAtTop ? '#e9e4d8' : '#1b1a17',
          ...(labelAtTop ? { top: 4 } : { bottom: 4 }),
        }}
      >
        {label}
      </span>
    </div>
  )
}
