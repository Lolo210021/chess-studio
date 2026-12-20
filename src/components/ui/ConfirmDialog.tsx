import { useId, type ReactNode } from 'react'
import { Button } from './Button'
import { useDialogFocus } from './useDialogFocus'

interface Props {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  onConfirm: () => void
  onCancel: () => void
  children?: ReactNode
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirmer', onConfirm, onCancel }: Props) {
  const titleId = useId()
  // Appelé avant le retour anticipé : le hook ignore `open === false`.
  const dialogRef = useDialogFocus(open, onCancel)
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ background: 'rgba(0,0,0,0.55)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onCancel() }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="slide-in w-full max-w-sm rounded-2xl p-5 outline-none"
        style={{ background: 'var(--surface)', boxShadow: '0 30px 80px -30px rgba(0,0,0,.8), 0 0 0 1px var(--border)' }}
      >
        <h2 id={titleId} className="font-display text-xl font-semibold tracking-tight">{title}</h2>
        <p className="mb-5 mt-1.5 text-[13px] leading-relaxed text-[var(--text-soft)]">{message}</p>
        <div className="flex justify-end gap-2">
          <Button onClick={onCancel}>Annuler</Button>
          <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  )
}
