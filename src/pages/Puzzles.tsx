import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../components/board/Board'
import { Button } from '../components/ui/Button'
import { useToast } from '../components/ui/Toast'
import { useStore } from '../store/useStore'
import { BUILTIN_PUZZLES } from '../data/puzzles'
import { LICHESS_PUZZLES } from '../data/lichessPuzzles'
import { GENERATED_PUZZLES } from '../data/generatedPuzzles'
import { EXTRA_PUZZLES } from '../data/puzzleBank'
import { puzzleThemes, tryMove, uciToMove } from '../lib/chessUtils'
import { playSound } from '../lib/sounds'
import type { Difficulty, Puzzle } from '../types'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'
import { useI18n } from '../lib/i18n'

const DIFFICULTIES: (Difficulty | 'tous')[] = ['tous', 'facile', 'moyen', 'difficile', 'expert']

const DIFF_KEYS: Record<string, string> = {
  facile: 'puzzles.diff.facile',
  moyen: 'puzzles.diff.moyen',
  difficile: 'puzzles.diff.difficile',
  expert: 'puzzles.diff.expert',
}

export default function PuzzlesPage() {
  const { t } = useI18n()
  const diffLabel = (d: string) => (DIFF_KEYS[d] ? t(DIFF_KEYS[d]) : d)
  const custom = useStore((s) => s.customPuzzles)
  const stats = useStore((s) => s.stats)
  const recordAttempt = useStore((s) => s.recordPuzzleAttempt)
  const { notify } = useToast()

  const all = useMemo(() => [...BUILTIN_PUZZLES, ...LICHESS_PUZZLES, ...GENERATED_PUZZLES, ...EXTRA_PUZZLES, ...custom], [custom])
  const [diffFilter, setDiffFilter] = useState<Difficulty | 'tous'>('tous')
  const [themeFilter, setThemeFilter] = useState('tous')

  const filtered = useMemo(
    () => all.filter((p) => (diffFilter === 'tous' || p.difficulty === diffFilter) && (themeFilter === 'tous' || p.theme === themeFilter)),
    [all, diffFilter, themeFilter],
  )

  const [index, setIndex] = useState(0)
  const puzzle = filtered[Math.min(index, Math.max(0, filtered.length - 1))]

  const [game, setGame] = useState<Chess>(() => (puzzle ? new Chess(puzzle.fen) : new Chess()))
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState(0)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [lastMove, setLastMove] = useState<string | null>(null)
  const [loadedId, setLoadedId] = useState<string | null>(puzzle?.id ?? null)
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null)
  const [sprint, setSprint] = useState(false)
  const [sprintLeft, setSprintLeft] = useState(180)
  const [sprintScore, setSprintScore] = useState(0)
  const [sprintDone, setSprintDone] = useState(false)

  // Sprint 3 minutes : chaque puzzle résolu rapporte 1 point et enchaîne.
  useEffect(() => {
    if (!sprint) return
    if (sprintLeft <= 0) {
      setSprint(false)
      setSprintDone(true)
      return
    }
    const timer = window.setTimeout(() => setSprintLeft((s) => s - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [sprint, sprintLeft])

  const startSprint = () => {
    setSprint(true)
    setSprintDone(false)
    setSprintLeft(180)
    setSprintScore(0)
    setErrors(0)
    setFeedback(null)
    setRevealed(false)
    setShowHint(false)
    setLastMove(null)
    setIndex(filtered.length > 0 ? Math.floor(Math.random() * filtered.length) : 0)
  }

  const stopSprint = () => {
    setSprint(false)
    setSprintDone(false)
  }

  const loadPuzzle = (p: Puzzle) => {
    setGame(new Chess(p.fen))
    setStep(0)
    setErrors(0)
    setFeedback(null)
    setShowHint(false)
    setRevealed(false)
    setLastMove(null)
    setLoadedId(p.id)
  }

  if (!puzzle) {
    return (
      <div className="space-y-4">
        <h2 className="page-title">{t('app.nav.puzzles')}</h2>
        <div className="empty py-10">
          <span className="text-[var(--accent)]" aria-hidden><Icon name="search" size={24} /></span>
          {t('puzzles.noMatch')}
          <button className="btn-secondary mt-1 text-xs" onClick={() => { setDiffFilter('tous'); setThemeFilter('tous'); setIndex(0) }}>{t('puzzles.resetFilters')}</button>
        </div>
      </div>
    )
  }

  // Assure la cohérence si le puzzle courant change via les filtres
  if (puzzle.id !== loadedId) {
    setGame(new Chess(puzzle.fen))
    setStep(0)
    setErrors(0)
    setFeedback(null)
    setShowHint(false)
    setRevealed(false)
    setLastMove(null)
    setLoadedId(puzzle.id)
  }

  const expectedUserMove = () => {
    const sol = puzzle.solution
    // Les coups du joueur sont aux indices pairs
    const uci = sol[step]
    return uci ? uci.replace(/[+#x]/g, '') : null
  }

  // Une solution peut se terminer sur le coup du joueur (longueur impaire)
  // ou inclure la réponse adverse finale (longueur paire) : dans les deux cas,
  // le dernier coup joué par l'utilisateur résout le puzzle.
  const isLastUserMove = step + 1 >= puzzle.solution.length || step + 2 === puzzle.solution.length

  const handleMove = (uci: string) => {
    if (revealed || sprintDone) return
    const expected = expectedUserMove()
    const g = new Chess(game.fen())
    const mv = tryMove(g, uci)
    if (!mv) {
      setFeedback({ kind: 'bad', text: t('puzzles.illegal') })
      return
    }
    if (uci !== expected && !(puzzle.alternatives ?? []).some((alt) => alt[step] === uci)) {
      setErrors((e) => e + 1)
      setFeedback({ kind: 'bad', text: t('puzzles.wrong', { count: errors + 1 }) })
      if (errors + 1 >= 3) {
        setFeedback({ kind: 'bad', text: t('puzzles.threeErrors') })
      }
      return
    }
    // Bon coup : appliquer
    setGame(g)
    setLastMove(uci)
    setFeedback({ kind: 'ok', text: t('puzzles.correct') })
    if (isLastUserMove) {
      recordAttempt(true, puzzle.id, puzzle.difficulty)
      playSound('brilliant', true)
      setFeedback({ kind: 'ok', text: puzzle.solution.length <= 1 ? t('puzzles.solvedShort') : t('puzzles.solvedLine') })
      setStep(step + 1)
      if (sprint) {
        setSprintScore((s) => s + 1)
        window.setTimeout(() => {
          setIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0))
        }, 700)
      }
      return
    }
    // Le bot joue la réponse attendue
    const reply = puzzle.solution[step + 1].replace(/[+#x]/g, '')
    const g2 = new Chess(g.fen())
    const mv2 = tryMove(g2, reply)
    if (mv2) {
      setGame(g2)
      setLastMove(reply)
    } else {
      notify(t('puzzles.toast.replyDead'), 'info')
      recordAttempt(true, puzzle.id)
      return
    }
    setStep(step + 2)
  }

  const showSolution = () => {
    setRevealed(true)
    if (step === 0) recordAttempt(false, puzzle.id, puzzle.difficulty)
    // Rejoue la solution complète — un seul coup illégal interrompt la démo.
    const g = new Chess(puzzle.fen)
    let last: string | null = null
    let played = 0
    for (const u of puzzle.solution) {
      const mv = tryMove(g, u)
      if (!mv) break
      last = u
      played++
    }
    setGame(g)
    setLastMove(last)
    setStep(played)
    if (played === puzzle.solution.length) {
      setFeedback({ kind: 'bad', text: t('puzzles.solutionShown', { moves: puzzle.solution.join(' → ') }) })
    } else {
      setFeedback({ kind: 'bad', text: t('puzzles.solutionIncomplete', { move: played + 1, uci: puzzle.solution[played] }) })
    }
  }

  const hint = () => {
    setShowHint(true)
  }


  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('puzzles.eyebrow')}
        title={t('app.nav.puzzles')}
        subtitle={t('puzzles.subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <button className={sprint ? 'btn-secondary' : 'btn-primary'} onClick={sprint ? stopSprint : startSprint}>
              {sprint ? t('puzzles.sprintQuit') : t('puzzles.sprintStart')}
            </button>
            {sprint && <span className="chip chip-accent mono">{Math.floor(sprintLeft / 60)}:{String(sprintLeft % 60).padStart(2, '0')}</span>}
            {sprint && <span className="chip">{t('puzzles.score')} <strong className="mono ml-1">{sprintScore}</strong></span>}
            <span className="chip">{t('puzzles.streak')} <strong className="mono ml-1 text-[var(--text)]">{stats.puzzles.currentStreak}</strong></span>
            <span className="chip">{t('puzzles.record')} <strong className="mono ml-1 text-[var(--text)]">{stats.puzzles.bestStreak}</strong></span>
            <span className="chip chip-accent">{t('puzzles.solved')} <strong className="mono ml-1">{stats.puzzles.solved}</strong></span>
          </div>
        }
      />

      {sprintDone && (
        <div className="card flex flex-wrap items-center justify-between gap-3" style={{ background: 'var(--accent-soft)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' }}>
          <div>
            <p className="text-[14px] font-semibold">{t('puzzles.sprintDone', { count: sprintScore })}</p>
            <p className="text-[12px] text-[var(--text-soft)]">{t('puzzles.sprintDoneSub')}</p>
          </div>
          <Button onClick={startSprint}>{t('puzzles.sprintReplay')}</Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="segmented" role="group" aria-label={t('puzzles.filterDifficulty')}>
          {DIFFICULTIES.map((d) => (
            <button key={d} aria-pressed={diffFilter === d} onClick={() => { setDiffFilter(d as Difficulty | 'tous'); setIndex(0) }}>
              {d === 'tous' ? t('puzzles.diff.all') : diffLabel(d)}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[12px] text-[var(--text-dim)]">
          {t('puzzles.theme')}
          <select className="input w-auto py-1.5" value={themeFilter} onChange={(e) => { setThemeFilter(e.target.value); setIndex(0) }}>
            <option value="tous">{t('puzzles.all')}</option>
            {puzzleThemes(all).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <span className="ml-auto text-[11.5px] text-[var(--text-dim)]">{t('puzzles.count', { count: filtered.length })}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-[19px] font-semibold leading-tight">{puzzle.title}</h2>
            <span className="chip">{diffLabel(puzzle.difficulty)}</span>
            <span className="chip">{puzzle.theme}</span>
            <span className="ml-auto text-[11px] text-[var(--text-dim)]">{puzzle.turn === 'w' ? t('puzzles.turnWhite') : t('puzzles.turnBlack')}</span>
          </div>
          <Board
            fen={game.fen()}
            orientation={puzzle.turn === 'w' ? 'white' : 'black'}
            showCoordinates
            showLegalMoves
            interactiveSides={revealed || sprintDone ? [] : [puzzle.turn]}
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
            className="flex items-start gap-2 rounded-xl px-3 py-2.5 text-[13px] leading-snug"
            style={{
              background: feedback?.kind === 'bad' ? 'var(--danger-soft)' : 'var(--surface-2)',
              color: feedback?.kind === 'bad' ? 'var(--danger)' : 'var(--text-soft)',
              boxShadow: feedback?.kind === 'bad' ? 'inset 0 0 0 1px rgba(208,106,95,.25)' : 'none',
            }}
          >
            <span className="mt-[1px] shrink-0" aria-hidden><Icon name={feedback?.kind === 'bad' ? 'x' : 'info'} size={14} /></span>
            <span>{feedback?.text ?? t('puzzles.yourTurn', { side: t(puzzle.turn === 'w' ? 'puzzles.blancs' : 'puzzles.noirs') })}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => { setGame(new Chess(puzzle.fen)); setStep(0); setErrors(0); setFeedback(null); setLastMove(null); setRevealed(false) }}>{t('puzzles.restart')}</Button>
            <Button onClick={hint} disabled={revealed}>{t('puzzles.hint')}</Button>
            <Button onClick={showSolution} disabled={revealed}>{t('puzzles.viewSolution')}</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (step === 0) recordAttempt(false, puzzle.id, puzzle.difficulty)
                setIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0))
              }}
            >
              {t('puzzles.next')}
            </Button>
          </div>
        </div>

        <aside className="card space-y-3 lg:sticky lg:top-6 lg:self-start">
          <div className="flex items-center justify-between">
            <h3 className="label">{t('puzzles.details')}</h3>
            <span className="chip">{t('puzzles.errors', { count: errors })}</span>
          </div>
          <p className="text-[13px] leading-relaxed text-[var(--text-soft)]">{puzzle.description}</p>
          {showHint && (
            <p className="flex items-start gap-2 rounded-lg bg-[var(--surface-2)] px-2.5 py-2 text-[12.5px]">
              <span className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden><Icon name="bulb" size={13} /></span>
              {t('puzzles.hintText', { theme: puzzle.theme })}
            </p>
          )}
          {revealed && <p className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2 font-mono text-[12px]">{puzzle.solution.join(' → ')}</p>}
          {errors >= 3 && !revealed && (
            <Button onClick={showSolution} variant="danger" className="w-full">{t('puzzles.showSolution')}</Button>
          )}
          <h3 className="label pt-2">{t('puzzles.trainingProgress')}</h3>
          {(['facile', 'moyen', 'difficile'] as const).map((d) => {
            const total = all.filter((x) => x.difficulty === d).length
            const done = stats.puzzles.solvedByDifficulty?.[d] ?? 0
            return (
              <div key={d}>
                <div className="mb-1 flex justify-between text-xs text-[var(--text-soft)]">
                  <span>{diffLabel(d)}</span>
                  <span>{Math.min(done, total)}/{total}</span>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-[var(--surface-2)]">
                  <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${total ? Math.min(100, (done / total) * 100) : 0}%` }} />
                </div>
              </div>
            )
          })}
        </aside>
      </div>
    </div>
  )
}
