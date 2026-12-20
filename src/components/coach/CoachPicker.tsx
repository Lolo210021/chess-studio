import { useId } from 'react'
import { COACHES, type CoachProfile } from '../../lib/coaches'
import { Icon } from '../ui/Icon'
import { useDialogFocus } from '../ui/useDialogFocus'

interface Props {
  open: boolean
  currentId: string
  onSelect: (coach: CoachProfile) => void
  onClose: () => void
}

/** Sélecteur de coach : personnalité, style pédagogique et couleur. */
export function CoachPicker({ open, currentId, onSelect, onClose }: Props) {
  const titleId = useId()
  const dialogRef = useDialogFocus(open, onClose)
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ background: 'rgba(0,0,0,.55)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="slide-in max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 outline-none"
        style={{ background: 'var(--surface)', boxShadow: '0 30px 80px -30px rgba(0,0,0,.8), 0 0 0 1px var(--border)' }}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow mb-1">Votre équipe</p>
            <h2 id={titleId} className="font-display text-xl font-semibold">Changer de coach</h2>
            <p className="mt-1 text-[12.5px] text-[var(--text-soft)]">Chaque coach explique différemment et enseigne un style de jeu distinct.</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {COACHES.map((c) => {
            const active = c.id === currentId
            return (
              <button
                key={c.id}
                onClick={() => onSelect(c)}
                aria-pressed={active}
                className="rounded-xl p-3 text-left transition-colors"
                style={{
                  background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                  boxShadow: active ? 'inset 0 0 0 1px var(--accent-line)' : 'inset 0 0 0 1px transparent',
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-[10px]" style={{ background: `${c.color}22`, color: c.color }} aria-hidden>
                    <Icon name={c.icon} size={18} />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                      {c.name}
                      {active && <Icon name="check" size={12} />}
                    </span>
                    <span className="block text-[10.5px] uppercase tracking-[0.08em]" style={{ color: c.color }}>{c.styleLabel}</span>
                  </span>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-[var(--text-soft)]">{c.description}</p>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
