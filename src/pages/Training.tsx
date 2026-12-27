import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../components/board/Board'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
import { useToast } from '../components/ui/Toast'
import { BUILTIN_PUZZLES } from '../data/puzzles'
import { GENERATED_PUZZLES } from '../data/generatedPuzzles'
import { EXTRA_PUZZLES } from '../data/puzzleBank'
import { newId } from '../lib/chessUtils'
import { useI18n } from '../lib/i18n'
import { playSound } from '../lib/sounds'
import { applyTrainingMove, buildTrainingPlan, type TrainingRecommendation } from '../lib/training'
import { useStore } from '../store/useStore'

interface SessionState {
  items: TrainingRecommendation[]
  index: number
  results: boolean[]
  startedAt: number
}

type Feedback = { kind: 'ok' | 'bad'; text: string } | null

const DIFF_KEYS: Record<string, string> = {
  facile: 'puzzles.diff.facile',
  moyen: 'puzzles.diff.moyen',
  difficile: 'puzzles.diff.difficile',
  expert: 'puzzles.diff.expert',
}

export default function TrainingPage() {
  const { t, lang } = useI18n()
  const { notify } = useToast()
  const stats = useStore((s) => s.stats)
  const games = useStore((s) => s.games)
  const custom = useStore((s) => s.customPuzzles)
  const trainingSessions = useStore((s) => s.trainingSessions)
  const recordPuzzleAttempt = useStore((s) => s.recordPuzzleAttempt)
  const recordTrainingSession = useStore((s) => s.recordTrainingSession)

  const allPuzzles = useMemo(
    () => [...BUILTIN_PUZZLES, ...GENERATED_PUZZLES, ...EXTRA_PUZZLES, ...custom],
    [custom],
  )
  const plan = useMemo(
    () => buildTrainingPlan({ puzzles: allPuzzles, stats, games, count: 3 }),
    [allPuzzles, stats, games],
  )

  const [session, setSession] = useState<SessionState | null>(null)
  const [sessionDone, setSessionDone] = useState(false)
  const [game, setGame] = useState<Chess | null>(null)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState(0)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [lastMove, setLastMove] = useState<string | null>(null)
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const recordedRef = useRef(false)

  const current = session?.items[session.index]
  const currentSolved = session?.results[session.index] ?? false

  useEffect(() => {
    if (!current) {
      setGame(null)
      return
    }
    setGame(new Chess(current.puzzle.fen))
    setStep(0)
    setErrors(0)
    setFeedback(null)
    setLastMove(null)
    setPendingPromotion(null)
    setHint(null)
  }, [current?.puzzle.id, session?.index, session?.startedAt])

  const startSession = () => {
    const items = buildTrainingPlan({ puzzles: allPuzzles, stats, games, count: 3 })
    if (items.length === 0) {
      notify(t('training.empty'), 'error')
      return
    }
    recordedRef.current = false
    setSessionDone(false)
    setSession({ items, index: 0, results: Array(items.length).fill(false), startedAt: Date.now() })
  }

  const exitSession = () => {
    recordedRef.current = false
    setSession(null)
    setSessionDone(false)
  }

  const nextExercise = () => {
    if (!session) return
    setSession({ ...session, index: Math.min(session.index + 1, session.items.length - 1) })
    setSessionDone(false)
  }

  const showHint = () => {
    if (!current) return
    const move = current.puzzle.solution[step]
    if (move) setHint(t('training.hintText', { move }))
  }

  const handleMove = (uci: string) => {
    if (!current || !session || !game || currentSolved || sessionDone) return
    const result = applyTrainingMove(current.puzzle, game, step, uci)
    if (result.status === 'illegal' || result.status === 'wrong' || result.status === 'error') {
      setErrors((value) => value + 1)
      setFeedback({
        kind: 'bad',
        text: t(result.status === 'illegal' ? 'training.illegal' : result.status === 'wrong' ? 'training.wrong' : 'training.error'),
      })
      return
    }

    setGame(result.game)
    setStep(result.step)
    setLastMove(result.lastMoveUci ?? uci)
    setHint(null)
    if (!result.solved) {
      setFeedback({ kind: 'ok', text: t('training.correct') })
      return
    }

    const results = [...session.results]
    results[session.index] = true
    setSession({ ...session, results })
    setFeedback({ kind: 'ok', text: t('training.solved') })
    recordPuzzleAttempt(true, current.puzzle.id, current.puzzle.difficulty)
    playSound('brilliant', true)

    if (session.index === session.items.length - 1 && !recordedRef.current) {
      recordedRef.current = true
      const solved = results.filter(Boolean).length
      recordTrainingSession({
        id: newId(),
        startedAt: session.startedAt,
        finishedAt: Date.now(),
        puzzleIds: session.items.map((entry) => entry.puzzle.id),
        solved,
        total: session.items.length,
      })
      setSessionDone(true)
      notify(t('training.recorded'), 'success')
    }
  }

  const successRate = stats.puzzles.attempted > 0
    ? Math.round((stats.puzzles.solved / stats.puzzles.attempted) * 100)
    : 0
  const bestScore = trainingSessions.length > 0
    ? Math.max(...trainingSessions.map((entry) => entry.total > 0 ? Math.round((entry.solved / entry.total) * 100) : 0))
    : 0
  const difficultyLabel = (difficulty: string) => t(DIFF_KEYS[difficulty] ?? difficulty)
  const dateLabel = (timestamp: number) => new Date(timestamp).toLocaleDateString(
    lang === 'fr' ? 'fr-FR' : 'en-GB',
    { day: 'numeric', month: 'short' },
  )

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t('training.eyebrow')}
        title={t('training.title')}
        subtitle={t('training.subtitle')}
        actions={(
          <Button variant="primary" onClick={startSession}>
            <Icon name="play" size={15} /> {t('training.start')}
          </Button>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card">
          <p className="label">{t('training.successRate')}</p>
          <p className="stat-value mt-1.5">{successRate} %</p>
          <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">{t('training.attempts', { count: stats.puzzles.attempted })}</p>
        </div>
        <div className="card">
          <p className="label">{t('training.sessions')}</p>
          <p className="stat-value mt-1.5">{trainingSessions.length}</p>
          <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">{t('training.history')}</p>
        </div>
        <div className="card">
          <p className="label">{t('training.bestScore')}</p>
          <p className="stat-value mt-1.5">{bestScore} %</p>
          <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">{t('training.score')}</p>
        </div>
      </div>

      {sessionDone && session ? (
        <section className="card" style={{ background: 'var(--accent-soft)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' }}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="mb-3 grid h-11 w-11 place-items-center rounded-xl" style={{ background: 'var(--surface)', color: 'var(--accent)' }} aria-hidden>
                <Icon name="trophy" size={23} />
              </span>
              <h2 className="font-display text-[24px] font-semibold">{t('training.sessionComplete')}</h2>
              <p className="mt-1 text-[13px] text-[var(--text-soft)]">
                {t('training.sessionCompleteSub', { solved: session.results.filter(Boolean).length, total: session.items.length })}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={startSession}>{t('training.newSession')}</Button>
              <Button onClick={exitSession}>{t('training.backToPlan')}</Button>
            </div>
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-3">
            {session.items.map((entry, index) => (
              <div key={entry.puzzle.id} className="rounded-[10px] bg-[var(--surface)] px-3 py-2 text-[12px]">
                <span className={session.results[index] ? 'text-[var(--ok)]' : 'text-[var(--text-dim)]'}>
                  {session.results[index] ? t('training.completed') : t('training.toReview')}
                </span>
                <span className="ml-2 text-[var(--text-soft)]">{entry.puzzle.title}</span>
              </div>
            ))}
          </div>
        </section>
      ) : session && current && game ? (
        <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="eyebrow">{t('training.progress', { current: session.index + 1, total: session.items.length })}</p>
                <h2 className="mt-1 font-display text-[22px] font-semibold">{current.puzzle.title}</h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="chip">{difficultyLabel(current.puzzle.difficulty)}</span>
                <span className="chip">{current.puzzle.theme}</span>
                {currentSolved && <span className="chip chip-accent">{t('training.completed')}</span>}
              </div>
            </div>

            <Board
              fen={game.fen()}
              orientation={current.puzzle.turn === 'w' ? 'white' : 'black'}
              showCoordinates
              showLegalMoves
              interactiveSides={currentSolved ? [] : [current.puzzle.turn]}
              onMove={handleMove}
              lastMove={lastMove}
              pendingPromotion={pendingPromotion}
              onPromotionNeeded={(from, to) => setPendingPromotion({ from, to })}
              onPromotionChoice={(piece) => {
                if (!pendingPromotion) return
                const uci = pendingPromotion.from + pendingPromotion.to + piece
                setPendingPromotion(null)
                handleMove(uci)
              }}
              onPromotionCancel={() => setPendingPromotion(null)}
            />

            <div
              role="status"
              aria-live="polite"
              className="rounded-[10px] px-3 py-2.5 text-[13px]"
              style={{
                background: feedback?.kind === 'bad' ? 'var(--danger-soft)' : 'var(--surface-2)',
                color: feedback?.kind === 'bad' ? 'var(--danger)' : 'var(--text-soft)',
              }}
            >
              {feedback?.text ?? t('training.yourTurn')}
            </div>
            {hint && <p className="text-[12px] text-[var(--accent)]">{hint}</p>}
            <div className="flex flex-wrap gap-2">
              {currentSolved && session.index < session.items.length - 1 ? (
                <Button variant="primary" onClick={nextExercise}>{t('training.next')}</Button>
              ) : (
                <Button onClick={showHint} disabled={currentSolved}><Icon name="bulb" size={14} /> {t('training.hint')}</Button>
              )}
              <Button onClick={exitSession}>{t('training.exit')}</Button>
              {errors > 0 && <span className="chip self-center">{t('training.errors', { count: errors })}</span>}
            </div>
          </div>

          <aside className="card">
            <p className="label mb-3">{t('training.plan')}</p>
            <ol className="space-y-2">
              {session.items.map((entry, index) => (
                <li key={entry.puzzle.id} className="flex items-start gap-2 text-[12px]">
                  <span className={session.results[index] ? 'text-[var(--ok)]' : index === session.index ? 'text-[var(--accent)]' : 'text-[var(--text-dim)]'} aria-hidden>
                    {session.results[index] ? <Icon name="check" size={14} /> : index + 1}
                  </span>
                  <span className={index === session.index ? 'font-semibold text-[var(--text)]' : 'text-[var(--text-soft)]'}>{entry.puzzle.title}</span>
                </li>
              ))}
            </ol>
          </aside>
        </section>
      ) : (
        <section className="card">
          <div className="mb-4">
            <h2 className="section-title">{t('training.plan')}</h2>
            <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('training.planSub')}</p>
          </div>
          {plan.length === 0 ? (
            <div className="empty">{t('training.empty')}</div>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              {plan.map((entry, index) => (
                <article key={entry.puzzle.id} className="panel flex flex-col p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="chip chip-accent">{t(`training.focus.${entry.focus}`)}</span>
                    <span className="mono text-[12px] text-[var(--text-dim)]">0{index + 1}</span>
                  </div>
                  <h3 className="mt-3 font-display text-[18px] font-semibold leading-tight">{entry.puzzle.title}</h3>
                  <p className="mt-1.5 flex-1 text-[12.5px] leading-relaxed text-[var(--text-soft)]">{entry.puzzle.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="chip">{difficultyLabel(entry.puzzle.difficulty)}</span>
                    <span className="chip">{entry.puzzle.theme}</span>
                  </div>
                  <p className="mt-3 text-[11px] text-[var(--text-dim)]">{t(`training.reason.${entry.reason}`)}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="card">
        <h2 className="section-title mb-3">{t('training.history')}</h2>
        {trainingSessions.length === 0 ? (
          <p className="text-[13px] text-[var(--text-dim)]">{t('training.noHistory')}</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {trainingSessions.slice(0, 5).map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12.5px]">
                <span className="text-[var(--text-soft)]">{dateLabel(entry.finishedAt)}</span>
                <span className="mono font-semibold text-[var(--accent)]">{entry.solved} / {entry.total}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
