import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Chess as ChessType } from 'chess.js'
import { useStore } from '../../store/useStore'
import { useI18n } from '../../lib/i18n'
import { Icon } from '../ui/Icon'
import type { Puzzle } from '../../types'

const LazyBoard = lazy(() => import('../board/Board').then((m) => ({ default: m.Board })))

function daySeed(date: Date): number {
  const key = date.toISOString().slice(0, 10)
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

const normalizeUci = (uci: string) => uci.replace(/[+#x]/g, '')

/** Puzzle du jour isolé du dashboard pour conserver son chargement lazy. */
export function DailyPuzzleCard() {
  const { t, lang } = useI18n()
  const settings = useStore((s) => s.settings)
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [fen, setFen] = useState('')
  const [step, setStep] = useState(0)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null)
  const [solved, setSolved] = useState(false)
  const [loading, setLoading] = useState(true)
  const gameRef = useRef<ChessType | null>(null)
  const busyRef = useRef(false)
  const todayLabel = new Date().toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

  useEffect(() => {
    let cancelled = false
    void Promise.all([import('../../data/puzzles'), import('chess.js')])
      .then(([data, chess]) => {
        if (cancelled) return
        const list = data.BUILTIN_PUZZLES
        if (list.length === 0) {
          setLoading(false)
          return
        }
        const chosen = list[daySeed(new Date()) % list.length]
        gameRef.current = new chess.Chess(chosen.fen)
        setPuzzle(chosen)
        setFen(chosen.fen)
        setStep(0)
        setFeedback(null)
        setSolved(false)
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const handleMove = (uci: string) => {
    const current = puzzle
    const game = gameRef.current
    if (!current || !game || solved || busyRef.current) return
    const expected = normalizeUci(current.solution[step] ?? '')
    const accepted = uci === expected
      || (current.alternatives ?? []).some((alt) => normalizeUci(alt[step] ?? '') === uci)
    if (!accepted) {
      setFeedback({ kind: 'bad', text: t('home.daily.wrong') })
      return
    }
    busyRef.current = true
    void import('../../lib/chessUtils').then(({ tryMove }) => {
      const mv = tryMove(game, uci)
      if (!mv) {
        setFeedback({ kind: 'bad', text: t('home.daily.illegal') })
        busyRef.current = false
        return
      }
      setFen(game.fen())
      const lastUserMove = step + 1 >= current.solution.length || step + 2 === current.solution.length
      if (lastUserMove) {
        setSolved(true)
        setStep((s) => s + 1)
        setFeedback({ kind: 'ok', text: t('home.daily.solved') })
        busyRef.current = false
        return
      }
      const reply = normalizeUci(current.solution[step + 1] ?? '')
      if (reply) {
        const mv2 = tryMove(game, reply)
        if (mv2) setFen(game.fen())
      }
      setStep((s) => s + 2)
      setFeedback({ kind: 'ok', text: t('home.daily.correct') })
      busyRef.current = false
    }).catch(() => {
      busyRef.current = false
      setFeedback({ kind: 'bad', text: t('home.daily.loadError') })
    })
  }

  return (
    <section aria-label={t('home.daily.aria')} className="card autonomy-daily-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">{t('home.daily.eyebrow')}</p>
          <h2 className="mt-1 font-display text-[22px] font-semibold leading-tight">{puzzle ? puzzle.title : t('home.daily.title')}</h2>
          <p className="mt-1 text-[12.5px] text-[var(--text-dim)] first-letter:uppercase">{todayLabel}</p>
        </div>
        {puzzle && <div className="flex flex-wrap gap-1.5"><span className="chip">{puzzle.theme}</span><span className="chip">{puzzle.difficulty}</span>{solved && <span className="chip chip-accent">{t('home.daily.resolved')}</span>}</div>}
      </div>
      {loading ? (
        <p className="mt-4 text-[13px] text-[var(--text-dim)]" role="status">{t('home.daily.loading')}</p>
      ) : !puzzle ? (
        <p className="mt-4 text-[13px] text-[var(--text-dim)]">{t('home.daily.empty')}</p>
      ) : (
        <div className="mt-4 grid items-center gap-5 sm:grid-cols-[minmax(0,280px)_1fr]">
          <div className="mx-auto w-full max-w-[300px]">
            <Suspense fallback={<div className="skeleton aspect-square w-full rounded-xl" aria-hidden />}>
              <LazyBoard fen={fen} orientation={puzzle.turn === 'w' ? 'white' : 'black'} showCoordinates={settings.showCoordinates} showLegalMoves interactiveSides={solved ? [] : [puzzle.turn]} onMove={handleMove} />
            </Suspense>
          </div>
          <div className="min-w-0 space-y-2.5">
            <p className="text-[13px] leading-relaxed text-[var(--text-soft)]">{puzzle.description}</p>
            <p className="text-[12px] text-[var(--text-dim)]">{puzzle.turn === 'w' ? t('home.daily.turnWhite') : t('home.daily.turnBlack')}{t('home.daily.samePosition')}</p>
            {feedback && <p role="status" className="rounded-[10px] px-2.5 py-2 text-[12px]" style={{ background: feedback.kind === 'ok' ? 'var(--accent-soft)' : 'var(--surface-2)', color: feedback.kind === 'ok' ? 'var(--accent)' : 'var(--danger)', boxShadow: feedback.kind === 'ok' ? 'inset 0 0 0 1px var(--accent-line)' : 'inset 0 0 0 1px var(--border)' }}>{feedback.text}</p>}
            <Link to="/puzzles" className="chip chip-accent inline-flex"><Icon name="target" size={11} />{t('home.daily.open')}</Link>
          </div>
        </div>
      )}
    </section>
  )
}
