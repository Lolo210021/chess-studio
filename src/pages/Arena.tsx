import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../components/board/Board'
import { Button } from '../components/ui/Button'
import { BOTS, LEVEL_LABELS, chooseBotMove } from '../engine'
import { useStore } from '../store/useStore'
import { UciEngine } from '../engine/externalEngines'
import { Icon } from '../components/ui/Icon'
import { MoveHistory } from '../components/game/MoveHistory'
import { SwissPanel } from '../components/game/SwissPanel'
import { useEngineStatus } from '../hooks/useEngineStatus'
import { PageHeader } from '../components/ui/PageHeader'
import { useI18n } from '../lib/i18n'
import type { BotProfile } from '../types'

interface RowProps {
  bot: BotProfile
  side: 'white' | 'black'
  colorId: string
  setColorId: (id: string) => void
  stockfishReady: boolean
  disabled?: boolean
  children?: ReactNode
}

/** Colonne d'un camp. Définie au niveau module : sinon un composant recréé à
 *  chaque rendu remonte son sous-arbre (sélecteur et options comprises). */
function Row({ bot, side, colorId, setColorId, stockfishReady, disabled, children }: RowProps) {
  const { t } = useI18n()
  return (
    <div className="panel p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[13px] font-semibold">
          <span
            className="inline-block h-3 w-3 rounded-[3px]"
            style={{ background: side === 'black' ? '#1b1a17' : '#f3efe6', boxShadow: '0 0 0 1px var(--border-strong)' }}
            aria-hidden
          />
          {side === 'white' ? t('arena.blancs') : t('arena.noirs')}
        </span>
        <span className="text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-dim)]">{bot.engine === 'stockfish' ? (stockfishReady ? t('arena.engine.fast') : t('arena.engine.fallback')) : 'Studio Engine'}</span>
      </div>
      <select className="select w-full text-xs" value={colorId} onChange={(e) => setColorId(e.target.value)} disabled={disabled} aria-label={side === 'white' ? t('arena.ariaWhite') : t('arena.ariaBlack')}>
        {LEVEL_LABELS.map((_, li) => (
          <optgroup key={li} label={t(`botLevel.${li + 1}`)}>
            {BOTS.filter((b) => b.level === li + 1).map((b) => (
              <option key={b.id} value={b.id}>{b.name} · {t(`botPersonality.${b.personality ?? 'equilibre'}`)} · ≈{b.elo}</option>
            ))}
          </optgroup>
        ))}
      </select>
      {children}
    </div>
  )
}

/** Arène : fait s'affronter deux bots (Studio Engine vs Stockfish, etc.). */
export default function ArenaPage() {
  const { t } = useI18n()
  const [tab, setTab] = useState<'duel' | 'swiss'>('duel')
  const [whiteId, setWhiteId] = useState('diana')
  const [blackId, setBlackId] = useState('ravel')
  const [running, setRunning] = useState(false)
  const [game, setGame] = useState(() => new Chess())
  const [result, setResult] = useState<string | null>(null)
  const [moves, setMoves] = useState<string[]>([])
  const [lastUci, setLastUci] = useState<string | null>(null)
  const [thinking, setThinking] = useState<'white' | 'black' | null>(null)
  const runningRef = useRef(false)
  const gameRef = useRef(game)
  gameRef.current = game

  const botWhite = useMemo(() => BOTS.find((b) => b.id === whiteId) ?? BOTS[0], [whiteId])
  const botBlack = useMemo(() => BOTS.find((b) => b.id === blackId) ?? BOTS[1], [blackId])
  const externalEngines = useStore((s) => s.externalEngines)
  const engineStatus = useEngineStatus()
  const [whiteExternal, setWhiteExternal] = useState<string | null>(null)
  const [blackExternal, setBlackExternal] = useState<string | null>(null)
  const sameBot = whiteId === blackId && !whiteExternal && !blackExternal

  const stop = () => {
    runningRef.current = false
    setRunning(false)
    setThinking(null)
  }

  useEffect(() => stop, [])

  const start = async () => {
    const g = new Chess()
    setGame(g)
    setMoves([])
    setLastUci(null)
    setResult(null)
    runningRef.current = true
    setRunning(true)
    while (runningRef.current && !g.isGameOver()) {
      setThinking(g.turn() === 'w' ? 'white' : 'black')
      const engineId = g.turn() === 'w' ? whiteExternal : blackExternal
      const bot = g.turn() === 'w' ? botWhite : botBlack
      let uci: string | null = null
      try {
        if (engineId) {
          const cfg = externalEngines.find((e) => e.id === engineId)
          if (cfg) {
            const ext = new UciEngine(cfg.workerPath, cfg.name)
            if (await ext.tryInit()) {
              const res = await ext.getBestMove(g.fen(), { timeMs: 1200, depth: 12 })
              uci = res.bestMoveUci
              ext.dispose()
            }
          }
        }
        if (!uci) uci = (await chooseBotMove(g.fen(), bot)).bestMoveUci
      } catch {
        uci = g.moves()[Math.floor(Math.random() * g.moves().length)]
      }
      if (!runningRef.current) break
      if (uci) {
        try {
          const mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined })
          setMoves((prev) => [...prev, mv.san])
          setLastUci(uci.slice(0, 4))
        } catch {
          break
        }
        setGame(new Chess(g.fen()))
        // Micro-pause pour laisser l'UI respirer
        await new Promise((r) => setTimeout(r, 60))
      } else break
    }
    setThinking(null)
    runningRef.current = false
    setRunning(false)
    if (g.isGameOver()) {
      if (g.isCheckmate()) setResult(g.turn() === 'w' ? 'blackMate' : 'whiteMate')
      else if (g.isStalemate()) setResult('stalemate')
      else if (g.isDraw()) setResult('draw')
    }
  }


  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageHeader
        eyebrow={t('arena.eyebrow')}
        title={t('arena.title')}
        subtitle={t('arena.subtitle')}
        actions={tab === 'duel' ? (!running
          ? <Button variant="primary" onClick={start} disabled={sameBot}><Icon name="play" size={14} /> {t('arena.start')}</Button>
          : <Button variant="danger" onClick={stop}><Icon name="pause" size={14} /> {t('arena.stop')}</Button>)
        : undefined}
      />

      <div className="segmented w-full max-w-sm" role="tablist" aria-label={t('arena.modeAria')}>
        <button role="tab" aria-selected={tab === 'duel'} onClick={() => setTab('duel')}>{t('arena.tabDuel')}</button>
        <button role="tab" aria-selected={tab === 'swiss'} onClick={() => setTab('swiss')}>{t('arena.tabSwiss')}</button>
      </div>

      {tab === 'swiss' && <SwissPanel />}

      {tab === 'duel' && (
        <>
      {sameBot && <p className="text-sm text-[var(--warn)]">{t('arena.sameBot')}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col items-center">
          <Board fen={game.fen()} orientation="white" interactiveSides={[]} lastMove={lastUci} />
          <div className="mt-3 flex items-center gap-3 text-[12.5px]">
            {thinking ? (
              <span className="flex items-center gap-2 text-[var(--text-soft)]">
                <span className="pulse-dot" /> {t('arena.thinking', { name: thinking === 'white' ? botWhite.name : botBlack.name })}
              </span>
            ) : (
              <span className="text-[var(--text-dim)]">{running ? t('arena.running') : t('arena.waiting')}</span>
            )}
          </div>
          {result && (
            <p className="badge-pop mt-3 rounded-full px-4 py-2 text-[13px] font-semibold" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' }}>
              {t(`arena.result.${result}`)}
            </p>
          )}
        </div>

        <div className="space-y-4">
          <Row bot={botWhite} side="white" colorId={whiteId} setColorId={setWhiteId} stockfishReady={engineStatus.stockfishAvailable} disabled={running}>
            {externalEngines.length > 0 && (
              <label className="mt-2 flex items-center gap-2 text-xs text-[var(--text-soft)]">
                <input type="checkbox" checked={whiteExternal != null} onChange={(e) => setWhiteExternal(e.target.checked ? (externalEngines[0]?.id ?? null) : null)} disabled={running} />
                {t('arena.externalEngine')}
              </label>
            )}
            {whiteExternal != null && (
              <select className="select mt-1 w-full text-xs" value={whiteExternal} onChange={(e) => setWhiteExternal(e.target.value)} disabled={running}>
                {externalEngines.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            )}
          </Row>
          <Row bot={botBlack} side="black" colorId={blackId} setColorId={setBlackId} stockfishReady={engineStatus.stockfishAvailable} disabled={running}>
            {externalEngines.length > 0 && (
              <label className="mt-2 flex items-center gap-2 text-xs text-[var(--text-soft)]">
                <input type="checkbox" checked={blackExternal != null} onChange={(e) => setBlackExternal(e.target.checked ? (externalEngines[0]?.id ?? null) : null)} disabled={running} />
                {t('arena.externalEngine')}
              </label>
            )}
            {blackExternal != null && (
              <select className="select mt-1 w-full text-xs" value={blackExternal} onChange={(e) => setBlackExternal(e.target.value)} disabled={running}>
                {externalEngines.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            )}
          </Row>
          <section className="card">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="label">{t('arena.moves')}</h3>
              <span className="chip">{moves.length}</span>
            </div>
            <div className="max-h-64 overflow-y-auto pr-1">
              <MoveHistory moves={moves} currentPly={moves.length} onSelect={() => {}} />
            </div>
          </section>
        </div>
      </div>
        </>
      )}
    </div>
  )
}
