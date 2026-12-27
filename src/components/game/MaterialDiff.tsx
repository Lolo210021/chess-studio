import { PieceGlyph } from '../board/pieces'
import { getSkin } from '../../lib/skins'
import { useStore } from '../../store/useStore'

interface Props {
  /** Pièces capturées par ce camp (couleur des pièces affichées). */
  captured: string[]
  /** Avantage matériel de ce camp, en points. */
  advantage: number
  /** Couleur des pièces capturées. */
  capturedColor: 'w' | 'b'
  compact?: boolean
}

/**
 * Pièces capturées + avantage matériel, à la manière des interfaces d’échecs.
 * Purement informatif : aucune interaction, aucune modification de partie.
 */
export function MaterialDiff({ captured, advantage, capturedColor, compact = false }: Props) {
  const skin = getSkin(useStore((s) => s.settings.boardSkin))
  if (captured.length === 0 && advantage <= 0) return null
  return (
    <span className={`inline-flex min-w-0 flex-wrap items-center gap-1 ${compact ? 'text-[10px]' : 'text-[11px]'}`} aria-label={`Matériel : ${advantage > 0 ? `plus ${advantage}` : 'égalité'}`}>
      <span className="flex min-w-0 items-center -space-x-1" aria-hidden>
        {captured.map((piece, i) => (
          <span key={`${piece}-${i}`} className={compact ? 'block h-4 w-4' : 'block h-[18px] w-[18px]'} style={{ opacity: 0.85 }}>
            <PieceGlyph
              piece={capturedColor + piece}
              colors={capturedColor === 'w' ? skin.whitePiece : skin.blackPiece}
              pieceSet={skin.pieceSet}
              accent={skin.pieceAccent}
            />
          </span>
        ))}
      </span>
      {advantage > 0 && <span className="mono shrink-0 font-semibold text-[var(--text-soft)]">+{advantage}</span>}
    </span>
  )
}
