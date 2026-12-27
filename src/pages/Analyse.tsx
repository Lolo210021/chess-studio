import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../components/board/Board'
import { EvalBar } from '../components/analysis/EvalBar'
import { MoveHistory } from '../components/game/MoveHistory'
import { Button } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'
import { useToast } from '../components/ui/Toast'
import { analyzeFast } from '../engine'
import { parsePgnGame } from '../lib/pgnImport'
import { useI18n } from '../lib/i18n'
import type { EngineAnalysis } from '../types'

/**
 * Salon d'analyse — plateau libre, simple d'usage.
 * On charge une position (FEN) ou une partie (PGN), on déplace les pièces des
 * deux camps pour explorer, le moteur évalue la position en direct.
 * 100 % local : aucune donnée ne quitte l'appareil.
 */
export default function AnalysePage() {
  const { t } = useI18n()
  const { notify } = useToast()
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
          </div>

          {hint && (
            <p className="rounded-[10px] px-3 py-2 text-[13px]" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} role="status">
              {t('analyse.hintResult', { move: hint })}
            </p>
          )}
          {analyzing && <p className="text-[12px] text-[var(--text-dim)]" role="status">{t('analyse.analyzing')}</p>}
        </div>

        <aside className="card space-y-3 lg:sticky lg:top-6 lg:self-start">
          <div>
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
          <div>
            <h3 className="label mb-1.5">{t('analyse.history')}</h3>
            <div className="max-h-56 overflow-y-auto">
              <MoveHistory moves={moves} currentPly={viewPly} onSelect={nav} />
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
