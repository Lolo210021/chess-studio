import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../components/board/Board'
import { MoveHistory } from '../components/game/MoveHistory'
import { EvalBar } from '../components/analysis/EvalBar'
import { EvalGraph } from '../components/analysis/EvalGraph'
import { MoveBadge, BadgeLegend, ClassificationCount } from '../components/analysis/MoveBadge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { gameOpponentShort } from '../lib/gameSetup'
import { useToast } from '../components/ui/Toast'
import { useStore } from '../store/useStore'
import { analyzeWithFallback } from '../engine'
import { CLASSIFICATION_LABELS, gameStatus, parsePgn, replaySan, validateFen } from '../lib/chessUtils'
import { reviewGame, type GameReview } from '../lib/gameReview'
import { bookAt } from '../lib/openings'
import { useEngineStatus } from '../hooks/useEngineStatus'
import { FAMOUS_GAMES } from '../data/famousGames'
import type { EngineAnalysis, MoveClassification } from '../types'
import { PageHeader } from '../components/ui/PageHeader'

const CLASS_COLOR: Record<MoveClassification, string> = {
  brillant: '#2bb3a3',
  excellent: '#6f9fd8',
  meilleur: '#8fbf5a',
  bon: '#94a58b',
  theorie: '#b98a5f',
  imprecision: '#e6bd3c',
  erreur: '#e08b32',
  gaffe: '#cf5350',
  coupManque: '#cf5350',
  force: '#8a8a8a',
  inconnu: 'transparent',
}

/** Convertit un score blanc (mats inclus) en couple {scoreCp, mateIn} pour la barre.
 * `evalToWhiteCp` encode un mat en 100 cp par coup (99800 = mat en 2) :
 * on divise donc par 100 ici, pas par 2 (le moteur brut, lui, utilise 1 cp/ply).
 */
function whiteScoreParts(cp: number | null | undefined): { scoreCp: number | null; mateIn: number | null } {
  if (cp == null) return { scoreCp: null, mateIn: null }
  if (Math.abs(cp) > 90000) {
    const mate = Math.max(1, Math.ceil((100_000 - Math.abs(cp)) / 100))
    return { scoreCp: null, mateIn: cp > 0 ? mate : -mate }
  }
  return { scoreCp: cp, mateIn: null }
}

export default function AnalysisPage() {
  const { notify } = useToast()
  const games = useStore((s) => s.games)
  const attachEvalSummary = useStore((s) => s.attachEvalSummary)
  const settings = useStore((s) => s.settings)
  const engineStatus = useEngineStatus()
  const location = (window as unknown as { history: { state: { usr?: { gameId?: string; pgn?: string; label?: string } } } }).history.state?.usr as { gameId?: string; pgn?: string; label?: string } | undefined

  const [pgnInput, setPgnInput] = useState('')
  const [fenInput, setFenInput] = useState('')
  const [moves, setMoves] = useState<string[]>([])
  const [startFen, setStartFen] = useState<string | null>(null)
  const [viewPly, setViewPly] = useState(0)
  const [analysis, setAnalysis] = useState<EngineAnalysis | null>(null)
  const [lines, setLines] = useState<EngineAnalysis[]>([])
  const [analyzing, setAnalyzing] = useState(false)
  const [review, setReview] = useState<GameReview | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const abortRef = useRef(false)
  const [autoplay, setAutoplay] = useState(false)
  const sourceLabel = useRef('')
  const [famous, setFamous] = useState<{ label: string; annotations: Record<number, string> } | null>(null)
  const [loadedGameId, setLoadedGameId] = useState<string | null>(null)
  const [pvPlaying, setPvPlaying] = useState(false)
  const [pvTick, setPvTick] = useState(0)
  const pvGameRef = useRef<Chess | null>(null)
  const pvIdxRef = useRef(0)

  const currentFen = useMemo(() => {
    const g = replaySan(startFen, moves.slice(0, viewPly)).game
    return g.fen()
  }, [startFen, moves, viewPly])
  const book = useMemo(() => bookAt(currentFen), [currentFen])
  const evals = review?.moves ?? []
  const keyMoments = review?.critical ?? []

  const resetReview = () => { setReview(null); setProgress({ done: 0, total: 0 }) }

  const loadPgn = () => {
    const parsed = parsePgn(pgnInput)
    if (!parsed) {
      notify('PGN invalide ou sans coup.', 'error')
      return
    }
    setMoves(parsed.history)
    setStartFen(null)
    setViewPly(parsed.history.length)
    setAnalysis(null)
    resetReview()
    sourceLabel.current = 'PGN importé'
    setFamous(null)
    notify(`Partie chargée (${parsed.history.length} coups).`, 'success')
  }

  const loadFen = () => {
    const err = validateFen(fenInput)
    if (err) {
      notify(err, 'error')
      return
    }
    setMoves([])
    setStartFen(fenInput.trim())
    setViewPly(0)
    setAnalysis(null)
    resetReview()
    sourceLabel.current = 'FEN collé'
    setFamous(null)
    notify('Position chargée.', 'success')
  }

  const loadLocalGame = (id: string) => {
    const g = games.find((x) => x.id === id)
    if (!g) return
    setLoadedGameId(id)
    const parsed = parsePgn(g.pgn)
    if (!parsed || parsed.history.length === 0) {
      notify('Partie locale illisible.', 'error')
      return
    }
    setMoves(parsed.history)
    setStartFen(parsed.headers.FEN ?? parsed.headers.fen ?? null)
    setViewPly(parsed.history.length)
    setAnalysis(null)
    resetReview()
    sourceLabel.current = 'Partie locale'
    setFamous(null)
  }

  // Chargement depuis l’écran de jeu (fin de partie → « Analyser »)
  useEffect(() => {
    if (location?.pgn) {
      const parsed = parsePgn(location.pgn)
      if (parsed) {
        setPgnInput(location.pgn)
        setMoves(parsed.history)
        setStartFen(parsed.headers.FEN ?? parsed.headers.fen ?? null)
        setViewPly(parsed.history.length)
        sourceLabel.current = location.label ?? 'Partie célèbre'
        const fg = FAMOUS_GAMES.find((x) => x.title === (location.label ?? ''))
        setFamous(fg ? { label: fg.title, annotations: fg.annotations ?? {} } : null)
        notify(`${location.label ?? 'Partie'} chargée — lancez la revue de partie.`, 'success')
      } else notify('Partie célèbre illisible.', 'error')
    } else if (location?.gameId) loadLocalGame(location.gameId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const analyzeCurrent = useCallback(async () => {
    setAnalyzing(true)
    try {
      const res = await analyzeWithFallback(currentFen, settings.analysisDepth, 2000)
      setAnalysis(res[0] ?? null)
      setLines(res)
      if (!res.length) notify('Aucune analyse disponible.', 'error')
    } catch {
      notify('Échec de l’analyse.', 'error')
    } finally {
      setAnalyzing(false)
    }
  }, [currentFen, notify, settings.analysisDepth])

  /** Revue complète façon chess.com : Stockfish rapide, une analyse par position. */
  const runReview = async () => {
    if (moves.length === 0) {
      notify('Chargez d’abord une partie.', 'error')
      return
    }
    abortRef.current = false
    setReviewing(true)
    setReview(null)
    setProgress({ done: 0, total: moves.length + 1 })
    try {
      const result = await reviewGame({
        startFen,
        moves,
        // Contrat unifié (Studio Engine 5) : analyse multi-lignes — la 2ᵉ
        // ligne sert à détecter le « seul bon coup de la position ».
        analyze: (fen) => analyzeWithFallback(fen, settings.analysisDepth, 500),
        onProgress: (done, total) => setProgress({ done, total }),
        shouldStop: () => abortRef.current,
      })
      setReview(result)
      setViewPly(moves.length)
      notify(
        result.complete
          ? `Revue terminée — précision ${result.white.accuracy} % (blancs) / ${result.black.accuracy} % (noirs).`
          : 'Revue interrompue — résultats partiels affichés.',
        result.complete ? 'success' : 'info',
      )
    } catch {
      notify('La revue de partie a échoué.', 'error')
    } finally {
      setReviewing(false)
    }
  }

  const saveSummary = () => {
    if (!loadedGameId) { notify('Chargez une partie locale pour enregistrer un bilan.', 'error'); return }
    if (!review) { notify('Lancez d’abord la revue de partie.', 'error'); return }
    const count = (c: MoveClassification) => review.white.counts[c] + review.black.counts[c]
    attachEvalSummary(loadedGameId, {
      brillants: count('brillant') + count('meilleur') + count('excellent'),
      gaffes: count('gaffe'),
      erreurs: count('erreur'),
      imprecisions: count('imprecision') + count('coupManque'),
      avgLossCp: Math.round((review.white.acpl + review.black.acpl) / 2),
      analyzedAt: Date.now(),
    })
    notify('Bilan enregistré — vos recommandations sont mises à jour sur l’accueil.', 'success')
  }

  const exportPgn = () => {
    if (moves.length === 0) {
      notify('Aucune partie à exporter.', 'error')
      return
    }
    let out = '[Event "Analyse Chess Studio"]\n[Site "local"]\n[Date "' + new Date().toISOString().slice(0, 10).replace(/-/g, '.') + '"]\n[Result "*"]\n\n'
    let line = ''
    const nags: Partial<Record<MoveClassification, string>> = {
      brillant: '!!', excellent: '!', imprecision: '?!', erreur: '?', gaffe: '??', coupManque: '?', meilleur: '!',
    }
    moves.forEach((m, i) => {
      if (i % 2 === 0) line += `${i / 2 + 1}. `
      const badge = review?.moves.find((e) => e.ply === i + 1)
      line += m + (badge && nags[badge.classification] ? nags[badge.classification] : '') + ' '
      if (line.length > 70) { out += line.trimEnd() + '\n'; line = '' }
    })
    out += line.trimEnd() + ' *'
    const blob = new Blob([out], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'partie-analyse.pgn'
    a.click()
    URL.revokeObjectURL(url)
    notify('PGN exporté.', 'success')
  }

  // Lecture automatique (mode « clip »)
  useEffect(() => {
    if (!autoplay) return
    if (viewPly >= moves.length) { setAutoplay(false); return }
    const t = setTimeout(() => setViewPly((p) => Math.min(moves.length, p + 1)), 900)
    return () => clearTimeout(t)
  }, [autoplay, viewPly, moves.length])

  const game = useMemo(() => replaySan(startFen, moves.slice(0, viewPly)).game, [startFen, moves, viewPly])
  const st = useMemo(() => gameStatus(game), [game])
  const bestUci = analysis?.bestMoveUci ?? null
  const lastMoveUci = useMemo(() => {
    if (viewPly <= 0) return null
    try {
      const h = game.history({ verbose: true })
      return h.length ? h[h.length - 1].lan : null
    } catch {
      return null
    }
  }, [game, viewPly])

  useEffect(() => {
    if (!pvPlaying) return
    if (!analysis?.pvSan?.length) { setPvPlaying(false); return }
    if (!pvGameRef.current) {
      pvGameRef.current = new Chess(currentFen)
      pvIdxRef.current = 0
    }
    const t = setTimeout(() => {
      const g = pvGameRef.current
      if (!g) { setPvPlaying(false); return }
      const san = analysis.pvSan[pvIdxRef.current]
      if (san == null) { setPvPlaying(false); pvGameRef.current = null; return }
      try {
        g.move(san)
        pvIdxRef.current++
        setPvTick((n) => n + 1)
      } catch {
        setPvPlaying(false)
        pvGameRef.current = null
      }
    }, 900)
    return () => clearTimeout(t)
  }, [pvPlaying, pvTick, analysis, currentFen])
  const pvFen = pvPlaying && pvGameRef.current ? pvGameRef.current.fen() : currentFen
  const stopPv = () => { setPvPlaying(false); pvGameRef.current = null; setPvTick((n) => n + 1) }

  const currentReview = viewPly > 0 ? review?.moves[viewPly - 1] : null
  const evalParts = useMemo(() => {
    if (review && review.moves.length > 0) {
      const cp = viewPly === 0 ? review.moves[0].whiteBeforeCp : review.moves[viewPly - 1]?.whiteAfterCp
      return whiteScoreParts(cp)
    }
    return { scoreCp: analysis?.scoreCp ?? null, mateIn: analysis?.mateIn ?? null }
  }, [review, viewPly, analysis])

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Salon d’analyse"
        title="Maestro"
        subtitle="Revue de partie façon chess.com : précision, coups théoriques, classements et moments critiques — moteur Stockfish local."
        actions={<span className="chip">{engineStatus.checking ? 'détection…' : engineStatus.displayName}</span>}
      />

      <section className="card">
        <div className="grid gap-5 md:grid-cols-[1.2fr_0.9fr_0.9fr]">
          <div>
            <h2 className="label mb-2">Importer un PGN</h2>
            <textarea className="input h-[86px] font-mono text-[11.5px]" placeholder="Collez votre PGN ici…" value={pgnInput} onChange={(e) => setPgnInput(e.target.value)} aria-label="PGN" />
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Button variant="primary" className="text-xs" onClick={loadPgn}>Charger</Button>
              <Button className="text-xs" onClick={exportPgn}><Icon name="download" size={13} /> Exporter</Button>
              <Button className="text-xs" onClick={saveSummary}>Enregistrer le bilan</Button>
            </div>
          </div>
          <div>
            <h2 className="label mb-2">Coller un FEN</h2>
            <input className="input font-mono text-[11.5px]" value={fenInput} onChange={(e) => setFenInput(e.target.value)} placeholder="rnbq… w - - 0 1" aria-label="FEN" />
            <Button className="mt-2 text-xs" onClick={loadFen}>Charger la position</Button>
          </div>
          <div>
            <h2 className="label mb-2">Parties locales</h2>
            {games.length === 0 && <p className="text-[12.5px] text-[var(--text-dim)]">Aucune partie locale.</p>}
            <ul className="max-h-[92px] space-y-0.5 overflow-y-auto">
              {games.slice(0, 8).map((g) => (
                <li key={g.id}>
                  <button
                    className="w-full truncate rounded-md px-1.5 py-1 text-left text-[12px] text-[var(--text-soft)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                    onClick={() => loadLocalGame(g.id)}
                  >
                    {gameOpponentShort(g)} <span className="text-[var(--text-dim)]">· {g.moves.length} coups</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {moves.length > 0 || startFen ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_350px]">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--surface)] p-1.5">
              <button className="icon-btn" onClick={() => setViewPly(0)} aria-label="Premier coup"><Icon name="first" size={16} /></button>
              <button className="icon-btn" onClick={() => setViewPly((p) => Math.max(0, p - 1))} aria-label="Précédent"><Icon name="left" size={16} /></button>
              <button className="icon-btn" onClick={() => setViewPly((p) => Math.min(moves.length, p + 1))} aria-label="Suivant"><Icon name="right" size={16} /></button>
              <button className="icon-btn" onClick={() => setViewPly(moves.length)} aria-label="Dernier coup"><Icon name="last" size={16} /></button>
              <span className="mx-1 h-4 w-px bg-[var(--border)]" aria-hidden />
              <Button variant="primary" className="text-xs" onClick={runReview} loading={reviewing}>
                <Icon name="chart" size={13} /> {reviewing ? `Revue ${progress.done}/${progress.total}` : review ? 'Refaire la revue' : 'Revue de partie'}
              </Button>
              {reviewing && <Button className="text-xs" onClick={() => { abortRef.current = true }}>Arrêter</Button>}
              <Button className="text-xs" onClick={analyzeCurrent} loading={analyzing}>Analyser la position</Button>
              {!pvPlaying && analysis && analysis.pvSan.length > 1 && (
                <Button className="text-xs" onClick={() => { pvGameRef.current = new Chess(currentFen); pvIdxRef.current = 0; setPvPlaying(true) }} aria-label="Lire la variante principale"><Icon name="play" size={13} /> Variante</Button>
              )}
              {pvPlaying && <Button className="text-xs" onClick={stopPv}><Icon name="pause" size={13} /> Arrêter</Button>}
              <Button className="text-xs" onClick={() => { setViewPly(0); setAutoplay(true) }} disabled={moves.length === 0}><Icon name="play" size={13} /> Lecture auto</Button>
              {autoplay && <Button className="text-xs" onClick={() => setAutoplay(false)}><Icon name="pause" size={13} /> Pause</Button>}
              <span className="mx-1 h-4 w-px bg-[var(--border)]" aria-hidden />
              <button className="icon-btn" data-tip="Copier le FEN" aria-label="Copier le FEN" onClick={() => { navigator.clipboard?.writeText(currentFen).then(() => notify('FEN copié.', 'success')).catch(() => notify('Copie impossible.', 'error')) }}><Icon name="copy" size={14} /></button>
              <button className="icon-btn" data-tip="Copier le PGN" aria-label="Copier le PGN" onClick={() => { let pg = ''; try { pg = replaySan(startFen, moves).game.pgn() } catch { pg = '' } if (pg) navigator.clipboard?.writeText(pg).then(() => notify('PGN copié.', 'success')).catch(() => notify('Copie impossible.', 'error')); else notify('Aucun PGN à copier.', 'error') }}><Icon name="book" size={14} /></button>
            </div>

            {reviewing && (
              <div className="card" role="status" aria-live="polite">
                <div className="mb-2 flex items-center justify-between text-[12px] text-[var(--text-soft)]">
                  <span>Stockfish analyse la partie — position {progress.done}/{progress.total}</span>
                  <span className="mono">{Math.round((progress.done / Math.max(1, progress.total)) * 100)} %</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]">
                  <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
                </div>
              </div>
            )}

            {review && (
              <div className="card">
                <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                  <div>
                    <p className="label">Blancs</p>
                    <p className="stat-value mt-0.5">{review.white.accuracy}<span className="ml-1 font-sans text-[12px] font-medium text-[var(--text-dim)]">% de précision</span></p>
                    <div className="mt-2 space-y-1">
                      {(['brillant', 'meilleur', 'excellent', 'bon', 'imprecision', 'erreur', 'gaffe'] as MoveClassification[]).map((c) => (
                        <ClassificationCount key={c} classification={c} count={review.white.counts[c]} />
                      ))}
                    </div>
                  </div>
                  <div className="hidden h-full w-px bg-[var(--border)] sm:block" aria-hidden />
                  <div>
                    <p className="label">Noirs</p>
                    <p className="stat-value mt-0.5">{review.black.accuracy}<span className="ml-1 font-sans text-[12px] font-medium text-[var(--text-dim)]">% de précision</span></p>
                    <div className="mt-2 space-y-1">
                      {(['brillant', 'meilleur', 'excellent', 'bon', 'imprecision', 'erreur', 'gaffe'] as MoveClassification[]).map((c) => (
                        <ClassificationCount key={c} classification={c} count={review.black.counts[c]} />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3 text-[11.5px] text-[var(--text-dim)]">
                  <span className="chip">Ouverture : {review.opening ?? 'hors livre'}</span>
                  <span>Perte moyenne : {review.white.acpl} cp (blancs) · {review.black.acpl} cp (noirs)</span>
                  {!review.complete && <span className="text-[var(--warn)]">Analyse partielle</span>}
                </div>
              </div>
            )}

            <div className="flex items-stretch justify-center gap-2">
              <EvalBar scoreCp={evalParts.scoreCp} mateIn={evalParts.mateIn} />
              <div className="min-w-0">
                <Board
                  fen={pvFen}
                  orientation="white"
                  showCoordinates
                  showLegalMoves={false}
                  lastMove={lastMoveUci}
                  highlightMove={bestUci}
                  interactiveSides={[]}
                />
              </div>
            </div>

            {analyzing && (
              <div className="card" role="status" aria-live="polite">
                <p className="mb-2 text-[11.5px] text-[var(--text-soft)]">Maestro réfléchit… (profondeur cible {settings.analysisDepth})</p>
                <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                  <div className="h-1 w-1/3 animate-pulse rounded-full bg-[var(--accent)]" />
                </div>
              </div>
            )}

            {(analysis || currentReview) && (
              <div className="card">
                <div className="flex items-center gap-2">
                  <span className="mono text-[22px] font-semibold text-[var(--accent)]">
                    {analysis?.mateIn != null ? `Mat ${analysis.mateIn > 0 ? 'des blancs' : 'des noirs'} en ${Math.abs(analysis.mateIn)}` : analysis?.scoreCp != null ? `${analysis.scoreCp > 0 ? '+' : ''}${(analysis.scoreCp / 100).toFixed(1)}` : '—'}
                  </span>
                  {currentReview && <MoveBadge classification={currentReview.classification} />}
                  <span className="ml-auto text-[11px] text-[var(--text-dim)]">{viewPly > 0 ? moves[viewPly - 1] : 'position initiale'}</span>
                </div>
                {analysis && (
                  <p className="mt-1.5 text-[12.5px] text-[var(--text-soft)]">
                    Meilleur coup : <span className="mono text-[var(--text)]">{analysis.bestMoveUci}</span> · profondeur {analysis.depth}
                  </p>
                )}
                {analysis?.pvSan?.length ? <p className="mt-1 truncate font-mono text-[11.5px] text-[var(--text-dim)]">{analysis.pvSan.join(' ')}</p> : null}
              </div>
            )}

            <div className="mx-auto w-full max-w-[640px] space-y-2">
              <EvalGraph evals={evals} currentPly={viewPly} onSelect={setViewPly} />
              {evals.length > 0 && <BadgeLegend />}
            </div>

            {evals.length > 0 && (
              <div className="mx-auto max-h-60 w-full max-w-[640px] overflow-y-auto rounded-xl bg-[var(--surface)]">
                <table className="w-full text-[13px]">
                  <thead className="sticky top-0 bg-[var(--surface)]">
                    <tr className="text-left text-[10.5px] uppercase tracking-[0.1em] text-[var(--text-dim)]">
                      <th className="py-2 pl-3 font-medium">N°</th><th className="font-medium">Coup</th><th className="font-medium">Classement</th><th className="pr-3 text-right font-medium">Perte</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evals.map((e) => (
                      <tr
                        key={e.ply}
                        className="cursor-pointer transition-colors"
                        style={{ background: viewPly === e.ply ? 'var(--accent-soft)' : 'transparent', boxShadow: `inset 2px 0 0 ${CLASS_COLOR[e.classification]}` }}
                        onClick={() => setViewPly(e.ply)}
                      >
                        <td className="py-1.5 pl-3 font-mono text-[11px] text-[var(--text-dim)]">{Math.ceil(e.ply / 2)}{e.color === 'white' ? '.' : '…'}</td>
                        <td className="font-mono font-semibold">{e.san}</td>
                        <td><span className="inline-flex items-center gap-1.5"><MoveBadge classification={e.classification} />{CLASSIFICATION_LABELS[e.classification]}</span></td>
                        <td className="pr-3 text-right font-mono text-[11px] text-[var(--text-dim)]">{e.book ? '—' : e.lossCp != null ? `${e.lossCp}` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {famous && famous.annotations[viewPly] && (
              <div className="card slide-in mx-auto max-w-[640px]" style={{ background: 'var(--accent-soft)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' }}>
                <p className="text-[13px] leading-relaxed">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)]"><Icon name="book" size={13} /> {famous.label}</span> — {famous.annotations[viewPly]}
                </p>
              </div>
            )}

            {st.over && <p className="text-center text-[12.5px] text-[var(--text-dim)]">{st.text}</p>}
          </div>

          <aside className="space-y-3 lg:sticky lg:top-6 lg:self-start">
            <div className="card">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="label">Coups</h3>
                <span className="chip">{moves.length} demi-coups</span>
              </div>
              <MoveHistory
                moves={moves}
                currentPly={viewPly}
                onSelect={setViewPly}
                badges={new Map(evals.map((e) => [e.ply, e.classification]))}
              />
              {sourceLabel.current && <p className="mt-2 text-[10.5px] text-[var(--text-dim)]">Source : {sourceLabel.current}</p>}
            </div>

            <div className="card">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="label">Coups théoriques</h3>
                {book.name && <span className="chip chip-accent">{book.name}</span>}
              </div>
              {book.moves.length === 0 ? (
                <p className="text-[12px] leading-relaxed text-[var(--text-dim)]">
                  Hors livre d’ouvertures. Le moteur prend le relais.
                </p>
              ) : (
                <>
                  <p className="mb-2 text-[12px] leading-relaxed text-[var(--text-soft)]">
                    Cette position est connue : les coups ci-dessous sont joués en pratique de haut niveau.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {book.moves.map((m) => {
                      const isPlayed = viewPly < moves.length && moves[viewPly] === m.san
                      return (
                        <button
                          key={m.uci}
                          className="chip transition-colors"
                          style={isPlayed ? { background: 'var(--accent-soft)', color: 'var(--accent)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' } : undefined}
                          onClick={() => { if (isPlayed) setViewPly(viewPly + 1) }}
                          title={isPlayed ? 'Joué dans la partie' : 'Coup théorique'}
                        >
                          <span className="mono">{m.san}</span>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
            </div>

            {lines.length > 1 && (
              <div className="card">
                <h3 className="label mb-2">Variantes du moteur</h3>
                <ul className="space-y-1.5 text-[12.5px]">
                  {lines.map((l, i) => (
                    <li key={i} className="flex items-baseline gap-2">
                      <span className={`mono w-12 shrink-0 text-right ${i === 0 ? 'font-semibold text-[var(--accent)]' : 'text-[var(--text-dim)]'}`}>
                        {l.mateIn != null ? `#${Math.abs(l.mateIn)}` : ((l.scoreCp ?? 0) / 100).toFixed(1)}
                      </span>
                      <span className="truncate font-mono text-[11px] text-[var(--text-soft)]">{l.pvSan.join(' ')}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[10px] text-[var(--text-dim)]">Estimations ({lines[0]?.engineName}) — non garanties.</p>
              </div>
            )}

            {keyMoments.length > 0 && (
              <div className="card">
                <h3 className="label mb-2">Moments critiques</h3>
                <div className="flex flex-col gap-1">
                  {keyMoments.map((m) => (
                    <button key={m.ply} onClick={() => setViewPly(m.ply)} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[12.5px] transition-colors hover:bg-[var(--surface-2)]">
                      <span className="mono">{Math.ceil(m.ply / 2)}{m.color === 'white' ? '.' : '…'} {m.san}</span>
                      <span className="flex items-center gap-1.5">
                        <span className="mono text-[10.5px] text-[var(--text-dim)]">−{m.lossCp} cp</span>
                        <MoveBadge classification={m.classification} size="sm" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {review?.opening && (
              <div className="card">
                <h3 className="label mb-1">Ouverture reconnue</h3>
                <p className="font-display text-[17px] font-semibold">{review.opening}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-dim)]">
                  Livre d’ouvertures intégré. Les coups théoriques ne sont pas comptés dans la précision.
                </p>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="empty py-12">
          <span className="text-[var(--accent)]" aria-hidden><Icon name="hat" size={26} /></span>
          <p className="max-w-md text-[13px] leading-relaxed">
            Importez un PGN, collez un FEN ou choisissez une partie locale : Maestro vous dira où la partie s’est jouée.
          </p>
        </div>
      )}
    </div>
  )
}
