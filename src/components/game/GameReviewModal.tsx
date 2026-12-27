import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { EngineAnalysis, MoveClassification } from '../../types'
import { reviewGame, type GameReview } from '../../lib/gameReview'
import { useI18n } from '../../lib/i18n'
import { BadgeLegend, ClassificationCount, MoveBadge } from '../analysis/MoveBadge'
import { MoveHistory } from './MoveHistory'
import { Button } from '../ui/Button'
import { useDialogFocus } from '../ui/useDialogFocus'

interface Props {
  open: boolean
  /** Coups SAN de la partie, dans l'ordre joué. */
  moves: string[]
  /** FEN de départ alternative, si la partie n'a pas démarré en position standard. */
  startFen?: string
  /** Analyse une position ; doit renvoyer les lignes du moteur triées (1re = principale). */
  analyze: (fen: string) => Promise<EngineAnalysis[] | null>
  /** Sauter l'échiquier au coup demandé (ply 1-based, comme MoveReview.ply). */
  onSelectMove: (ply: number) => void
  /** Appelé lorsque l'analyse est terminée et la revue disponible. */
  onReview?: (review: GameReview) => void
  onClose: () => void
}

const COUNT_ORDER: MoveClassification[] = [
  'brillant', 'excellent', 'meilleur', 'bon', 'theorie',
  'imprecision', 'erreur', 'gaffe', 'coupManque', 'force',
]

/** Carte de précision d'un camp : label, accuracy, ACPL, compteurs de coups. */
function SideCard({ label, accuracy, acpl, counts }: {
  label: string
  accuracy: number
  acpl: number
  counts: Record<MoveClassification, number>
}) {
  const { t } = useI18n()
  return (
    <div className="panel review-side-card p-3 text-left">
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--text-dim)]">{label}</p>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="mono text-[26px] font-semibold leading-none" style={{ color: 'var(--accent)' }}>
          {accuracy.toFixed(1)} %
        </span>
        <span className="text-[11px] text-[var(--text-dim)]">{t('review.precision', { acpl })}</span>
      </p>
      <div className="mt-2 space-y-1">
        {COUNT_ORDER.map((c) => (
          <ClassificationCount key={c} classification={c} count={counts[c] ?? 0} />
        ))}
      </div>
    </div>
  )
}

/** Titre de section de la revue, avec filet discret. */
function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--text-dim)]">{children}</h3>
      <span className="h-px flex-1" style={{ background: 'var(--border)' }} aria-hidden />
    </div>
  )
}

/**
 * Revue de partie post-partie : précision et ACPL par camp (formule Lichess),
 * compteurs de coups classés, moments clés cliquables et historique annoté.
 * L'analyse moteur est lancée à l'ouverture, avec progression et annulation ;
 * fermer la fenêtre arrête le calcul.
 */
export function GameReviewModal({ open, moves, startFen, analyze, onSelectMove, onReview, onClose }: Props) {
  const { t } = useI18n()
  const dialogRef = useDialogFocus(open, onClose)
  const [review, setReview] = useState<GameReview | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [running, setRunning] = useState(false)
  const analyzeRef = useRef(analyze)
  analyzeRef.current = analyze
  const onReviewRef = useRef(onReview)
  onReviewRef.current = onReview
  const stoppedRef = useRef(false)

  useEffect(() => {
    if (!open) return
    stoppedRef.current = false
    setReview(null)
    setProgress(null)
    setRunning(true)
    void reviewGame({
      startFen: startFen ?? null,
      moves,
      analyze: (fen) => analyzeRef.current(fen),
      onProgress: (done, total) => setProgress({ done, total }),
      shouldStop: () => stoppedRef.current,
    }).then((result) => {
      if (stoppedRef.current) return
      setReview(result)
      setRunning(false)
      onReviewRef.current?.(result)
    }).catch(() => {
      if (stoppedRef.current) return
      setRunning(false)
    })
    return () => { stoppedRef.current = true }
  }, [open, moves, startFen])

  if (!open) return null

  const badges = new Map<number, MoveClassification>()
  review?.moves.forEach((m) => badges.set(m.ply, m.classification))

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
        aria-labelledby="game-review-title"
        tabIndex={-1}
        className="slide-in flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl outline-none"
        style={{ background: 'var(--surface)', boxShadow: '0 40px 90px -30px rgba(0,0,0,.85), 0 0 0 1px var(--border)' }}
      >
        <div className="border-b border-[var(--border)] px-5 py-4">
          <h2 id="game-review-title" className="font-display text-lg font-semibold tracking-tight">{t('review.title')}</h2>
          {review?.opening && <p className="mt-0.5 text-[12px] text-[var(--text-dim)]">{t('review.opening', { name: review.opening })}</p>}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {running && (
            <div role="status" className="py-6 text-center">
              <p className="text-[13px] text-[var(--text-soft)]">{t('review.running')}</p>
              <p className="mono mt-2 text-[12px] text-[var(--text-dim)]">
                {progress ? t('review.positions', { done: progress.done, total: progress.total }) : t('review.preparing')}
              </p>
              <div className="mx-auto mt-3 h-1.5 w-48 overflow-hidden rounded-full" style={{ background: 'var(--border)' }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: progress && progress.total > 0 ? `${Math.round((progress.done / progress.total) * 100)}%` : '0%', background: 'var(--accent)' }}
                />
              </div>
            </div>
          )}

          {!running && !review && (
            <p className="py-6 text-center text-[13px] text-[var(--text-dim)]">{t('review.unavailable')}</p>
          )}

          {review && (
            <div className="space-y-5">
              {!review.complete && (
                <p className="rounded-[8px] px-2.5 py-2 text-[11.5px]" style={{ background: 'var(--accent-soft)', color: 'var(--text-soft)' }}>
                  {t('review.partial')}
                </p>
              )}

              {/* Cartes blanches/noires : responsives, une colonne sur mobile */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SideCard label={t('review.white')} accuracy={review.white.accuracy} acpl={review.white.acpl} counts={review.white.counts} />
                <SideCard label={t('review.black')} accuracy={review.black.accuracy} acpl={review.black.acpl} counts={review.black.counts} />
              </div>

              {review.critical.length > 0 && (
                <section>
                  <SectionTitle>{t('review.keyMoments')}</SectionTitle>
                  <div className="space-y-1">
                    {review.critical.map((m) => (
                      <button
                        key={m.ply}
                        type="button"
                        className="review-key-moment flex w-full items-center gap-2 rounded-[8px] px-2 py-1.5 text-left hover:bg-[var(--accent-soft)]"
                        onClick={() => onSelectMove(m.ply)}
                      >
                        <MoveBadge classification={m.classification} size="sm" />
                        <span className="min-w-0 truncate text-[12.5px] font-semibold">{m.san}</span>
                        <span className="min-w-0 truncate text-[11px] capitalize text-[var(--text-dim)]">{t(m.color === 'white' ? 'review.blancs' : 'review.noirs')}</span>
                        {m.lossCp != null && <span className="mono ml-auto text-[11px] text-[var(--text-dim)]">−{Math.round(m.lossCp)} cp</span>}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section>
                <SectionTitle>{t('review.allMoves')}</SectionTitle>
                <div className="max-h-56 overflow-y-auto rounded-[10px] border border-[var(--border)] p-2">
                  <MoveHistory moves={moves} currentPly={0} onSelect={onSelectMove} badges={badges} />
                </div>
              </section>

              {/* Légende des badges */}
              <section>
                <SectionTitle>{t('review.legend')}</SectionTitle>
                <BadgeLegend />
              </section>
            </div>
          )}
        </div>

        <div className="review-footer flex items-center justify-end gap-2 border-t border-[var(--border)] p-4">
          {running && <Button onClick={onClose}>{t('review.cancel')}</Button>}
          {!running && <Button variant="primary" onClick={onClose}>{t('review.close')}</Button>}
        </div>
      </div>
    </div>
  )
}
