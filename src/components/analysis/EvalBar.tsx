import { winPercentFromCp } from '../../lib/gameReview'
import { useI18n } from '../../lib/i18n'

interface Props {
  /** Score en centipawns du point de vue des blancs (positif = blanc) */
  scoreCp: number | null
  mateIn: number | null
}

/**
 * Barre d’évaluation verticale : ivoire en bas (blancs), encre en haut (noirs).
 * La part blanche suit exactement la même formule de probabilité de gain que
 * le rating des coups de la revue (`winPercentFromCp`, formule Lichess) ;
 * les mats valent 100/0. Le score cp/mat reste inscrit au centre, avec un
 * contraste qui suit la zone survolée. L'aria-label explicite le pourcentage
 * de victoire des blancs.
 */
export function EvalBar({ scoreCp, mateIn }: Props) {
  const { t } = useI18n()
  let whiteShare = 50
  if (mateIn != null) whiteShare = mateIn > 0 ? 100 : 0
  else if (scoreCp != null) whiteShare = winPercentFromCp(scoreCp)
  const label = mateIn != null ? `#${Math.abs(mateIn)}` : scoreCp == null ? '—' : (Math.abs(scoreCp) / 100).toFixed(1)
  const winPct = Math.round(whiteShare)
  const ariaLabel = scoreCp == null && mateIn == null
    ? t('evalbar.aria.unknown')
    : mateIn != null
      ? t('evalbar.aria.mate', { mate: Math.abs(mateIn), side: mateIn > 0 ? t('evalbar.white') : t('evalbar.black'), pct: winPct })
      : t('evalbar.aria.cp', { cp: label, pct: winPct })
  // Le libellé est ancré dans le camp majoritaire, à l'extrémité opposée à la
  // jointure : à 50/50 il restait à cheval sur la frontière ivoire/encre et
  // devenait illisible (moitié clair sur clair, moitié sombre sur sombre).
  const labelAtTop = whiteShare < 50

  return (
    <div
      className="relative flex w-7 shrink-0 self-stretch overflow-hidden rounded-[6px]"
      style={{ background: '#e9e4d8', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.35)' }}
      role="img"
      aria-label={ariaLabel}
      title={ariaLabel}
    >
      <div
        className="absolute inset-x-0 top-0 overflow-hidden rounded-t-[6px] bg-[#1b1a17] transition-all duration-300"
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
