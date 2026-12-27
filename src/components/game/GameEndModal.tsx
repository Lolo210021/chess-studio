import { useId } from 'react'
import { Button } from '../ui/Button'
import { useDialogFocus } from '../ui/useDialogFocus'
import { useI18n } from '../../lib/i18n'

interface Props {

  open: boolean
  title: string
  detail: string
  moveCount: number
  onReplay: () => void
  onClose: () => void
  /** Ouvre la revue détaillée de la partie (précision, ACPL, moments clés). */
  onReview?: () => void
}

export function GameEndModal({ open, title, detail, moveCount, onReplay, onClose, onReview }: Props) {
  const { t } = useI18n()
  const titleId = useId()
  const dialogRef = useDialogFocus(open, onClose)
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ background: 'rgba(0,0,0,0.6)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="slide-in w-full max-w-sm overflow-hidden rounded-2xl text-center outline-none"
        style={{ background: 'var(--surface)', boxShadow: '0 40px 90px -30px rgba(0,0,0,.85), 0 0 0 1px var(--border)' }}
      >
        <div className="px-6 pb-5 pt-7">
          <span
            className="mx-auto grid h-12 w-12 place-items-center rounded-full"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            aria-hidden
          >
            <span className="font-display text-2xl leading-none">♛</span>
          </span>
          <h2 id={titleId} className="mt-3 font-display text-2xl font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-soft)]">{detail}</p>
          <p className="mt-2 text-[11px] uppercase tracking-[0.12em] text-[var(--text-dim)]">{t('end.count', { count: moveCount })}</p>
        </div>
        <div className="flex flex-col gap-2 border-t border-[var(--border)] p-4">
          {onReview && moveCount > 0 && <Button onClick={onReview}>{t('end.review')}</Button>}
          <Button variant="primary" onClick={onReplay}>{t('end.replay')}</Button>
          <Button onClick={onClose}>{t('end.close')}</Button>
        </div>
      </div>
    </div>
  )
}
