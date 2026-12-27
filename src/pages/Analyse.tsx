import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../components/board/Board'
import { EvalBar } from '../components/analysis/EvalBar'
import { MoveHistory } from '../components/game/MoveHistory'
import { GameReviewModal } from '../components/game/GameReviewModal'
import { Button } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'
import { useToast } from '../components/ui/Toast'
import { analyzeFast } from '../engine'
import { parsePgnGame } from '../lib/pgnImport'
import { reviewGame, type GameReview } from '../lib/gameReview'
import { annotatedPgn } from '../lib/pgnAnnotations'
import { bookAt } from '../lib/openings'
import { useI18n } from '../lib/i18n'
import { useStore } from '../store/useStore'
import type { EngineAnalysis, GameRecord } from '../types'

/**
 * Salon d'analyse — plateau libre, simple d'usage.
 * On charge une position (FEN) ou une partie (PGN), on déplace les pièces des
 * deux camps pour explorer, le moteur évalue la position en direct.
 * Les parties sauvegardées (Bibliothèque) sont listées et chargeables en un clic.
 * 100 % local : aucune donnée ne quitte l'appareil.
 */
export default function AnalysePage() {
  const { t } = useI18n()
  const { notify } = useToast()
  const games = useStore((s) => s.games)
  const gameRef = useRef(new Chess())
  const startFenRef = useRef<string | null>(null)
  const [fen, setFen] = useState(() => gameRef.current.fen())
  const [moves, setMoves] = useState<string[]>([])
  const [viewPly, setViewPly] = useState(0)
  const [evalResult, setEvalResult] = useState<EngineAnalysis | null>(null)
  const [fenInput, setFenInput] = useState('')
  const [pgnInput, setPgnInput] = useState('')
  const [hint, setHint] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  /** Revue de partie de la partie chargée (FEN/PGN/partie sauvegardée). */
  const [reviewOpen, setReviewOpen] = useState(false)
  const [review, setReview] = useState<GameReview | null>(null)
  /** Résultat connu de la partie chargée (partie sauvegardée uniquement). */
  const [gameResult, setGameResult] = useState<GameRecord['result'] | null>(null)

  /** Analyse moteur utilisée par la revue et l'export PGN annoté. */
  const analyzeForReview = async (f: string) => {
    try {
      return await analyzeFast(f, 200)
    } catch {
      return null
    }
  }

  /** Parties sauvegardées avec au moins un coup. */
  const savedGames = games.filter((g) => g.moves.length > 0)

  /** Recharge une position de départ (FEN ou position initiale). */
  const loadPosition = (startFen: string | null, sans: string[]) => {
    const g = startFen ? new Chess(startFen) : new Chess()
    for (const san of sans) {
      try {
        g.move(san)
      } catch {
        break
      }
    }
    gameRef.current = g
    startFenRef.current = startFen
    setFen(g.fen())
    setMoves(g.history())
    setViewPly(g.history().length)
    setHint(null)
    // Nouvelle position chargée : la revue et le résultat précédents ne
    // correspondent plus à la partie affichée.
    setReview(null)
    setGameResult(null)
    setReviewOpen(false)
  }

  const loadFen = () => {
    const value = fenInput.trim()
    if (!value) return
    try {
      const probe = new Chess(value)
      void probe
      loadPosition(value, [])
      notify(t('analyse.toast.fenLoaded'), 'success')
    } catch {
      notify(t('analyse.toast.fenInvalid'), 'error')
    }
  }

  const loadPgn = () => {
    const parsed = parsePgnGame(pgnInput)
    if (parsed.error || parsed.moves.length === 0) {
      notify(t('analyse.toast.pgnInvalid'), 'error')
      return
    }
    loadPosition(parsed.startFen ?? null, parsed.moves)
    notify(t('analyse.toast.pgnLoaded'), 'success')
  }

  /** Charge une partie sauvegardée dans le plateau d'analyse. */
  const loadSavedGame = (game: GameRecord) => {
    loadPosition(game.startFen ?? null, game.moves)
    setGameResult(game.result)
    notify(t('analyse.toast.gameLoaded', { opponent: game.botName }), 'success')
  }

  /** Formate un timestamp en date courte. */
  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  /** Libellé du résultat d'une partie sauvegardée. */
  const resultLabel = (game: GameRecord) => {
    if (game.result === 'unfinished') return t('analyse.saved.unfinished')
    if (game.result === 'draw') return t('library.result.draw')
    if (game.result === 'white') return t('library.result.white')
    return t('library.result.black')
  }

  /** Coup joué librement sur le plateau d'analyse (les deux camps). */
  const onMove = (uci: string) => {
    const g = gameRef.current
    try {
      g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined })
    } catch {
      return
    }
    setFen(g.fen())
    setMoves(g.history())
    setViewPly(g.history().length)
    setHint(null)
  }

  const undo = () => {
    if (!gameRef.current.undo()) return
    setFen(gameRef.current.fen())
    setMoves(gameRef.current.history())
    setViewPly(gameRef.current.history().length)
    setHint(null)
  }

  const reset = () => loadPosition(startFenRef.current, [])

  /** Résultat de la partie chargée : celui de la sauvegarde, sinon déduit de
   *  la position si la partie est terminée (mat, pat, nulle). */
  const currentResult = (): GameRecord['result'] | null => {
    if (gameResult) return gameResult
    const g = gameRef.current
    if (!g.isGameOver()) return null
    if (g.isDraw()) return 'draw'
    return g.turn() === 'w' ? 'black' : 'white'
  }

  /** Libellé traduit d'un résultat de partie. */
  const resultText = (r: GameRecord['result'] | null) => {
    if (!r || r === 'unfinished') return t('analyse.saved.unfinished')
    if (r === 'draw') return t('library.result.draw')
    if (r === 'white') return t('library.result.white')
    return t('library.result.black')
  }

  /** Exporte la partie chargée en PGN annoté (symboles de classification).
   *  Si la revue n'a pas encore été calculée, elle est lancée d'abord. */
  const exportAnnotatedPgn = async () => {
    if (moves.length === 0) {
      notify(t('analyse.toast.nothingExport'), 'error')
      return
    }
    try {
      let current = review
      if (!current) {
        current = await reviewGame({
          startFen: startFenRef.current,
          moves,
          analyze: analyzeForReview,
        })
        setReview(current)
      }
      const pgn = annotatedPgn({ startFen: startFenRef.current, moves, review: current })
      const blob = new Blob([pgn], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `chess-studio-analyse-${new Date().toISOString().slice(0, 10)}.pgn`
      a.click()
      URL.revokeObjectURL(url)
      notify(t('analyse.toast.pgnAnnotated'), 'success')
    } catch {
      notify(t('analyse.toast.exportFailed'), 'error')
    }
  }

  // Navigation dans l'historique de l'analyse.
  const nav = (ply: number) => {
    const clamped = Math.max(0, Math.min(ply, moves.length))
    const g = startFenRef.current ? new Chess(startFenRef.current) : new Chess()
    for (let i = 0; i < clamped; i++) {
      try {
        g.move(moves[i])
      } catch {
        break
      }
    }
    setFen(g.fen())
    setViewPly(clamped)
  }

  // Évaluation moteur de la position affichée.
  useEffect(() => {
    let cancelled = false
    setAnalyzing(true)
    analyzeFast(fen, 300)
      .then((res) => {
        if (!cancelled) setEvalResult(res[0] ?? null)
      })
      .catch(() => {
        if (!cancelled) setEvalResult(null)
      })
      .finally(() => {
        if (!cancelled) setAnalyzing(false)
      })
    return () => {
      cancelled = true
    }
  }, [fen])

  const askHint = () => {
    setAnalyzing(true)
    analyzeFast(fen, 400)
      .then((res) => {
        const best = res[0]
        setHint(best?.pvSan[0] ?? best?.bestMoveUci ?? null)
      })
      .catch(() => setHint(null))
      .finally(() => setAnalyzing(false))
  }

  const atLive = viewPly === moves.length

  /** Livre d'ouvertures de la position AFFICHÉE (openings trainer). */
  const book = bookAt(fen)

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('analyse.eyebrow')}
        title={t('analyse.title')}
        subtitle={t('analyse.subtitle')}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          <div className="flex items-stretch gap-2">
            <EvalBar scoreCp={evalResult?.scoreCp ?? null} mateIn={evalResult?.mateIn ?? null} />
            <div className="mx-auto w-full max-w-[560px]">
              <Board
                fen={fen}
                orientation="white"
                interactiveSides={atLive ? ['w', 'b'] : []}
                onMove={onMove}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => nav(viewPly - 1)} disabled={viewPly === 0}><Icon name="left" size={14} /> {t('analyse.prev')}</Button>
            <Button onClick={() => nav(viewPly + 1)} disabled={atLive}><Icon name="right" size={14} /> {t('analyse.next')}</Button>
            <Button onClick={undo} disabled={moves.length === 0}><Icon name="undo" size={14} /> {t('analyse.undo')}</Button>
            <Button onClick={reset}><Icon name="refresh" size={14} /> {t('analyse.reset')}</Button>
            <Button variant="primary" onClick={askHint} loading={analyzing}><Icon name="bulb" size={14} /> {t('analyse.hint')}</Button>
            <Button onClick={() => setReviewOpen(true)} disabled={moves.length === 0}><Icon name="book" size={14} /> {t('analyse.review')}</Button>
            <Button onClick={exportAnnotatedPgn} disabled={moves.length === 0}><Icon name="download" size={14} /> {t('analyse.exportAnnotated')}</Button>
          </div>

          {hint && (
            <p className="rounded-[10px] px-3 py-2 text-[13px]" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} role="status">
              {t('analyse.hintResult', { move: hint })}
            </p>
          )}
          {analyzing && <p className="text-[12px] text-[var(--text-dim)]" role="status">{t('analyse.analyzing')}</p>}
        </div>

        <aside className="card space-y-4 lg:sticky lg:top-6 lg:self-start">
          {/* Parties sauvegardées */}
          <div>
            <h3 className="label mb-1.5">{t('analyse.savedGames')}</h3>
            {savedGames.length === 0 ? (
              <p className="text-[12px] text-[var(--text-dim)]">{t('analyse.savedEmpty')}</p>
            ) : (
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {savedGames.map((game) => (
                  <div
                    key={game.id}
                    className="flex items-center gap-2 rounded-[8px] px-2 py-1.5"
                    style={{ background: 'var(--surface-2)' }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium">
                        {formatDate(game.startedAt)} · {game.moves.length} {t('analyse.saved.moves')}
                      </p>
                      <p className="truncate text-[10.5px] text-[var(--text-dim)]">
                        {game.botName} · {resultLabel(game)}
                      </p>
                    </div>
                    <Button className="shrink-0 px-2 py-1 text-[11px]" onClick={() => loadSavedGame(game)}>
                      {t('analyse.saved.load')}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border)] pt-3">
            <h3 className="label mb-1.5">{t('analyse.loadFen')}</h3>
            <div className="flex gap-2">
              <input
                className="input flex-1 font-mono text-xs"
                value={fenInput}
                onChange={(e) => setFenInput(e.target.value)}
                placeholder={t('analyse.fenPlaceholder')}
                aria-label={t('analyse.loadFen')}
              />
              <Button onClick={loadFen}>{t('analyse.load')}</Button>
            </div>
          </div>
          <div>
            <h3 className="label mb-1.5">{t('analyse.loadPgn')}</h3>
            <textarea
              className="input w-full font-mono text-xs"
              rows={3}
              value={pgnInput}
              onChange={(e) => setPgnInput(e.target.value)}
              placeholder={t('analyse.pgnPlaceholder')}
              aria-label={t('analyse.loadPgn')}
            />
            <Button className="mt-2" onClick={loadPgn}>{t('analyse.load')}</Button>
          </div>
          {/* Openings trainer (expérimental) : ouverture courante et jusqu'à
              3 coups théoriques cliquables, joués sur le plateau en direct. */}
          <div className="border-t border-[var(--border)] pt-3">
            <h3 className="label mb-1.5">{t('analyse.trainer.title')}</h3>
            {book.moves.length === 0 ? (
              <p className="text-[12px] text-[var(--text-dim)]">{t('analyse.trainer.empty')}</p>
            ) : (
              <>
                {book.name && <p className="mb-1 text-[12px] font-medium">{book.name}</p>}
                <p className="mb-1.5 text-[11px] text-[var(--text-dim)]">
                  {atLive ? t('analyse.trainer.live') : t('analyse.trainer.wait')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {book.moves.slice(0, 3).map((m) => (
                    <Button
                      key={m.uci}
                      className="px-2.5 py-1 text-[12px]"
                      disabled={!atLive}
                      onClick={() => onMove(m.uci)}
                    >
                      {m.san}
                    </Button>
                  ))}
                </div>
              </>
            )}
          </div>
          {/* Statistiques de la partie chargée, dès que la revue est disponible. */}
          {review && (
            <div className="border-t border-[var(--border)] pt-3">
              <h3 className="label mb-1.5">{t('analyse.stats.title')}</h3>
              <dl className="space-y-1 text-[12px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-dim)]">{t('analyse.stats.moves')}</dt>
                  <dd className="mono">{moves.length}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-dim)]">{t('analyse.stats.opening')}</dt>
                  <dd className="max-w-[60%] truncate text-right">{review.opening ?? '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-dim)]">{t('analyse.stats.result')}</dt>
                  <dd className="text-right">{resultText(currentResult())}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-dim)]">{t('analyse.stats.white')}</dt>
                  <dd className="mono text-right">{review.white.accuracy.toFixed(1)} % · {t('analyse.stats.acpl', { acpl: review.white.acpl })}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-dim)]">{t('analyse.stats.black')}</dt>
                  <dd className="mono text-right">{review.black.accuracy.toFixed(1)} % · {t('analyse.stats.acpl', { acpl: review.black.acpl })}</dd>
                </div>
              </dl>
            </div>
          )}
          <div className="border-t border-[var(--border)] pt-3">
            <h3 className="label mb-1.5">{t('analyse.history')}</h3>
            <div className="max-h-56 overflow-y-auto">
              <MoveHistory moves={moves} currentPly={viewPly} onSelect={nav} />
            </div>
          </div>
        </aside>
      </div>

      <GameReviewModal
        open={reviewOpen}
        moves={moves}
        startFen={startFenRef.current ?? undefined}
        analyze={analyzeForReview}
        onSelectMove={(ply) => { setReviewOpen(false); nav(ply) }}
        onReview={(r) => setReview(r)}
        onClose={() => setReviewOpen(false)}
      />
    </div>
  )
}
