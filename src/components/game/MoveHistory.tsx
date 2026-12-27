import { MoveBadge } from '../analysis/MoveBadge'
import type { MoveEvaluation } from '../../types'

interface Props {
  moves: string[]
  /** Index du coup affiché (nombre de demi-coups visibles) */
  currentPly: number
  onSelect: (ply: number) => void
  /** Classements par numéro de demi-coup (1-based) — badges d’analyse. */
  badges?: Map<number, MoveEvaluation['classification']>
}

/** Historique des coups en SAN avec navigation. */
export function MoveHistory({ moves, currentPly, onSelect, badges }: Props) {
  const rows: { no: number; white?: string; black?: string; wPly: number; bPly: number }[] = []
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({ no: i / 2 + 1, white: moves[i], black: moves[i + 1], wPly: i + 1, bPly: i + 2 })
  }
  if (rows.length === 0) {
    return <p className="px-1 py-2 text-[13px] text-[var(--text-dim)]">Aucun coup pour l’instant.</p>
  }
  return (
    <div className="max-h-64 overflow-y-auto pr-0.5" role="list" aria-label="Historique des coups">
      {rows.map((row) => (
        <div key={row.no} role="listitem" className="flex items-center gap-1 rounded-md px-1 py-[3px] text-[13px] hover:bg-[var(--surface-2)]">
          <span className="mono w-7 shrink-0 text-right text-[11px] text-[var(--text-dim)]">{row.no}.</span>
          {/* Les boutons gardent leur rôle natif : `role="listitem"` sur un
              bouton le privait de sa sémantique de bouton pour les lecteurs. */}
          <button
            className={`san-move min-w-0 flex-1 ${currentPly === row.wPly ? 'active' : ''}`}
            aria-current={currentPly === row.wPly ? 'true' : undefined}
            onClick={() => onSelect(row.wPly)}
          >
            {row.white}
            {badges?.get(row.wPly) && <MoveBadge classification={badges.get(row.wPly)!} size="sm" />}
          </button>
          <button
            className={`san-move min-w-0 flex-1 ${currentPly === row.bPly ? 'active' : ''} ${row.black ? '' : 'pointer-events-none opacity-0'}`}
            aria-current={row.black && currentPly === row.bPly ? 'true' : undefined}
            tabIndex={row.black ? undefined : -1}
            aria-hidden={row.black ? undefined : true}
            onClick={() => row.black && onSelect(row.bPly)}
          >
            {row.black ?? '—'}
            {badges?.get(row.bPly) && <MoveBadge classification={badges.get(row.bPly)!} size="sm" />}
          </button>
        </div>
      ))}
    </div>
  )
}
