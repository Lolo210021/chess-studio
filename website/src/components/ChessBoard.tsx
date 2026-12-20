import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { Square } from 'chess.js'
import { PieceGlyph } from '../../../src/components/board/pieces'
import { SKINS, type BoardSkin } from '../../../src/lib/skins'
import {
  createGame,
  createGameFromFen,
  legalTargets,
  movePairs,
  pieceAt,
  playMove,
  undoMove,
  type GameState,
  type SitePiece,
} from '../lib/chessState'
import { PIECE_NAMES } from '../config'

const FILES = 'abcdefgh'
const DRAG_THRESHOLD_PX = 5

export interface ChessBoardHandle {
  /** Joue un coup sans contrôle supplémentaire (réponse automatique d'un puzzle). */
  play: (from: Square, to: Square) => boolean
}

export interface ChessBoardProps {
  label: string
  /** Coups de départ (SAN), joués sans animation. Ignoré si `fen` est fourni. */
  initialMoves?: readonly string[]
  /** Position de départ arbitraire (FEN), par exemple un puzzle. */
  fen?: string
  skin?: BoardSkin
  /** Panneau : statut, liste des coups, Annuler / Recommencer, mode zen. */
  panel?: boolean
  /** Barre de commandes sous le plateau : retourner, mode aveugle, copier la FEN. */
  controls?: boolean
  className?: string
  /** Contrôle d'un coup joué par l'utilisateur (puzzles). Retourner false refuse le coup. */
  isAllowed?: (from: Square, to: Square) => boolean
  onReject?: (from: Square, to: Square) => void
  onMove?: (info: { from: Square; to: Square; san: string; state: GameState }) => void
}

/** Position d'affichage d'une case, selon l'orientation du plateau. */
function dispOf(sq: string, flipped: boolean) {
  const fi = FILES.indexOf(sq[0])
  const rk = Number(sq[1])
  return flipped ? { dc: 7 - fi, dr: rk - 1 } : { dc: fi, dr: 8 - rk }
}

function squareAt(dc: number, dr: number, flipped: boolean) {
  const fi = flipped ? 7 - dc : dc
  const rk = flipped ? dr + 1 : 8 - dr
  return { sq: (FILES[fi] + rk) as Square, fi, rk }
}

const turnOf = (fen: string): 'w' | 'b' => (fen.split(' ')[1] === 'b' ? 'b' : 'w')
const moveNumberOf = (fen: string) => fen.split(' ')[5] ?? '1'

function squareFromPoint(x: number, y: number): Square | null {
  const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-sq]')
  return (hit?.dataset.sq as Square | undefined) ?? null
}

/**
 * Plateau interactif : coups légaux (chess.js), glisser-déposer, clic-clic et clavier.
 * Les pièces sont des éléments positionnés qui glissent par transform, donc chaque
 * coup s'anime. Les commandes reprennent les réglages réels de l'application.
 */
export const ChessBoard = forwardRef<ChessBoardHandle, ChessBoardProps>(function ChessBoard(
  { label, initialMoves = [], fen, skin = SKINS[0], panel = false, controls = false, className = '', isAllowed, onReject, onMove },
  ref,
) {
  const start = (): GameState => (fen ? createGameFromFen(fen) : createGame(initialMoves))
  const [game, setGameState] = useState<GameState>(start)
  const gameRef = useRef(game)
  const [selected, setSelected] = useState<Square | null>(null)
  const [cursor, setCursor] = useState<Square>('e2')
  const [focused, setFocused] = useState(false)
  const [announce, setAnnounce] = useState('')
  const [flipped, setFlipped] = useState(false)
  const [blind, setBlind] = useState(false)
  const [zen, setZen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [hopId, setHopId] = useState<number | null>(null)
  const [shake, setShake] = useState<Square | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointerId: number; pieceId: number; from: Square; x: number; y: number; moved: boolean } | null>(null)
  const latest = useRef({ isAllowed, onReject, onMove, flipped })
  latest.current = { isAllowed, onReject, onMove, flipped }

  const setGame = (next: GameState) => {
    gameRef.current = next
    setGameState(next)
  }

  const turn = turnOf(game.fen)
  const targets = useMemo(() => (selected ? legalTargets(game.fen, selected) : []), [game.fen, selected])
  const targetSet = useMemo(() => new Set(targets.map((t) => t.to)), [targets])
  const targetCapture = useMemo(() => new Set(targets.filter((t) => t.capture).map((t) => t.to)), [targets])

  /** Joue un coup légal. `checked` applique la règle de contrôle (isAllowed). */
  const tryMove = (from: Square, to: Square, checked: boolean): boolean => {
    const cur = gameRef.current
    const { isAllowed: allowed, onReject: reject, onMove: moved } = latest.current
    if (checked && allowed && !allowed(from, to)) {
      reject?.(from, to)
      setShake(from)
      setTimeout(() => setShake(null), 420)
      return false
    }
    const res = playMove(cur, from, to)
    if (!res) return false
    setGame(res.state)
    setSelected(null)
    setCursor(to)
    const moverNow = res.state.pieces.find((p) => p.sq === to && !p.captured)
    setHopId(moverNow?.id ?? null)
    setAnnounce(`Coup joué : ${res.move.san}, de ${from} vers ${to}.`)
    moved?.({ from, to, san: res.move.san, state: res.state })
    return true
  }

  useImperativeHandle(ref, () => ({ play: (from, to) => tryMove(from, to, false) }), [])

  const ownPieceAt = (sq: Square): SitePiece | undefined => {
    const p = pieceAt(gameRef.current, sq)
    return p && p.color === turnOf(gameRef.current.fen) ? p : undefined
  }

  const transformOf = (sq: string, fl: boolean) => {
    const { dc, dr } = dispOf(sq, fl)
    return `translate3d(${dc * 100}%, ${dr * 100}%, 0)`
  }

  const resetPiece = (from: Square, pieceId: number) => {
    const el = rootRef.current?.querySelector<HTMLElement>(`[data-pid="${pieceId}"]`)
    if (el) {
      el.classList.remove('is-dragging')
      el.style.pointerEvents = ''
      el.style.transform = transformOf(from, latest.current.flipped)
    }
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const sq = squareFromPoint(e.clientX, e.clientY)
    if (!sq) return
    if (selected && targetSet.has(sq)) {
      tryMove(selected, sq, true)
      return
    }
    const own = ownPieceAt(sq)
    if (own) {
      setSelected(sq)
      setCursor(sq)
      drag.current = { pointerId: e.pointerId, pieceId: own.id, from: sq, x: e.clientX, y: e.clientY, moved: false }
      rootRef.current?.setPointerCapture?.(e.pointerId)
      return
    }
    setSelected(null)
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
    const el = rootRef.current?.querySelector<HTMLElement>(`[data-pid="${d.pieceId}"]`)
    if (!el) return
    if (!d.moved) {
      d.moved = true
      el.classList.add('is-dragging')
      el.style.pointerEvents = 'none'
    }
    const { dc, dr } = dispOf(d.from, latest.current.flipped)
    el.style.transform = `translate3d(calc(${dc * 100}% + ${dx}px), calc(${dr * 100}% + ${dy}px), 0)`
  }

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    drag.current = null
    if (!d.moved) return
    const target = squareFromPoint(e.clientX, e.clientY)
    if (target && target !== d.from && targetSet.has(target) && tryMove(d.from, target, true)) return
    resetPiece(d.from, d.pieceId)
    setAnnounce(`Coup refusé : ${d.from} reste en place.`)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const moveCursor = (dc: number, dr: number) => {
      const { dc: cc, dr: cr } = dispOf(cursor, flipped)
      const nc = Math.min(7, Math.max(0, cc + dc))
      const nr = Math.min(7, Math.max(0, cr + dr))
      setCursor(squareAt(nc, nr, flipped).sq)
    }
    switch (e.key) {
      case 'ArrowLeft': moveCursor(-1, 0); break
      case 'ArrowRight': moveCursor(1, 0); break
      case 'ArrowUp': moveCursor(0, -1); break
      case 'ArrowDown': moveCursor(0, 1); break
      case 'Enter':
      case ' ':
        if (selected && targetSet.has(cursor)) tryMove(selected, cursor, true)
        else if (ownPieceAt(cursor)) setSelected(cursor)
        else setSelected(null)
        break
      case 'Escape':
        setSelected(null)
        break
      default:
        return
    }
    e.preventDefault()
  }

  const squares: React.ReactElement[] = []
  for (let dr = 0; dr < 8; dr++) {
    for (let dc = 0; dc < 8; dc++) {
      const { sq, fi, rk } = squareAt(dc, dr, flipped)
      const light = (fi + rk) % 2 === 0
      const isLast = game.last && (game.last.from === sq || game.last.to === sq)
      const isSelected = selected === sq
      const isTarget = targetSet.has(sq)
      const isCheck = game.check === sq
      const isCursor = focused && cursor === sq
      squares.push(
        <div
          key={sq}
          className={`sq${isCursor ? ' is-cursor' : ''}`}
          data-sq={sq}
          style={{ left: `${dc * 12.5}%`, top: `${dr * 12.5}%`, background: light ? skin.light : skin.dark }}
        >
          {isLast && <span className="ind" style={{ background: skin.lastMove }} />}
          {isSelected && <span className="ind" style={{ background: skin.selection }} />}
          {isCheck && <span className="ind check" style={{ background: `radial-gradient(circle, ${skin.check} 0%, transparent 70%)` }} />}
          {isTarget && !targetCapture.has(sq) && <span className="legal" style={{ background: skin.legalDot }} />}
          {isTarget && targetCapture.has(sq) && <span className="capture" style={{ borderColor: skin.captureRing }} />}
          {dc === 0 && <span className="coord rank" style={{ color: skin.coord }}>{rk}</span>}
          {dr === 7 && <span className="coord file" style={{ color: skin.coord }}>{FILES[fi]}</span>}
        </div>,
      )
    }
  }

  const pieceNodes = game.pieces.map((p) => {
    const classes = ['piece']
    if (p.captured) classes.push('is-captured')
    if (p.id === hopId && !p.captured) classes.push('is-hop')
    if (shake && p.sq === shake && !p.captured) classes.push('is-shake')
    return (
      <div
        key={p.id}
        data-pid={p.id}
        data-sq={p.sq}
        className={classes.join(' ')}
        style={{ transform: transformOf(p.sq, flipped) } as CSSProperties}
        role="img"
        aria-label={`${PIECE_NAMES[p.type]} ${p.color === 'w' ? 'blanc' : 'noir'} en ${p.sq}`}
        onAnimationEnd={() => p.id === hopId && setHopId(null)}
      >
        <PieceGlyph
          piece={`${p.color}${p.type}`}
          colors={p.color === 'w' ? skin.whitePiece : skin.blackPiece}
          pieceSet={skin.pieceSet}
          accent={skin.pieceAccent}
        />
      </div>
    )
  })

  const pairs = movePairs(game.sans)
  const status = game.outcome ?? `Trait aux ${turn === 'w' ? 'blancs' : 'noirs'}`
  const canUndo = !fen && game.sans.length > initialMoves.length
  const showPanel = panel && !zen

  const copyFen = async () => {
    try {
      await navigator.clipboard.writeText(game.fen)
      setCopied(true)
      setAnnounce('FEN copiée dans le presse-papiers.')
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setAnnounce(`FEN : ${game.fen}`)
    }
  }

  return (
    <div className={`chess-wrap ${showPanel ? 'with-panel' : ''} ${zen ? 'is-zen' : ''} ${className}`.trim()}>
      <div className="board-col">
        <div
          ref={rootRef}
          className={`board ${blind ? 'is-blind' : ''}`}
          role="application"
          aria-label={`${label}. Flèches pour parcourir les cases, Entrée pour jouer.`}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          {squares}
          {pieceNodes}
        </div>
        <span className="sr-only" aria-live="polite">{announce}</span>

        {controls && (
          <div className="board-controls" role="toolbar" aria-label="Commandes du plateau">
            <button type="button" className="chip-btn" aria-pressed={flipped} onClick={() => setFlipped((v) => !v)}>
              Retourner
            </button>
            <button type="button" className="chip-btn" aria-pressed={blind} onClick={() => setBlind((v) => !v)}>
              Mode aveugle
            </button>
            <button type="button" className="chip-btn" onClick={copyFen}>
              {copied ? 'FEN copiée ✓' : 'Copier la FEN'}
            </button>
          </div>
        )}
      </div>

      {showPanel && (
        <aside className="panel" aria-label="Coups et commandes">
          <p className="panel-status">
            <span className="status-dot" aria-hidden /> {status}
            <span className="muted"> · coup {moveNumberOf(game.fen)}</span>
          </p>
          <ol className="moves" aria-label="Liste des coups">
            {pairs.length === 0 && <li className="empty">Aucun coup pour l’instant.</li>}
            {pairs.map((pair) => (
              <li key={pair.n} className="move-row">
                <span className="move-n">{pair.n}.</span>
                <span className={`move-san ${game.sans.length === pair.n * 2 - 1 ? 'is-last' : ''}`}>{pair.white}</span>
                <span className={`move-san ${game.sans.length === pair.n * 2 ? 'is-last' : ''}`}>{pair.black ?? ''}</span>
              </li>
            ))}
          </ol>
          <div className="panel-actions">
            <button
              type="button"
              className="btn btn-glass btn-sm"
              disabled={!canUndo}
              onClick={() => {
                setGame(undoMove(gameRef.current, initialMoves))
                setSelected(null)
                setAnnounce('Dernier coup annulé.')
              }}
            >
              Annuler
            </button>
            <button
              type="button"
              className="btn btn-glass btn-sm"
              onClick={() => {
                setGame(start())
                setSelected(null)
                setCursor('e2')
                setAnnounce('Position de départ rétablie.')
              }}
            >
              Recommencer
            </button>
          </div>
          <button type="button" className="btn btn-glass btn-sm zen-btn" onClick={() => setZen(true)}>
            Mode zen
          </button>
          <p className="panel-hint">Glissez une pièce ou cliquez-la, puis la case d’arrivée. Les cases légales s’affichent.</p>
        </aside>
      )}
      {zen && (
        <button type="button" className="btn btn-glass btn-sm zen-exit" onClick={() => setZen(false)}>
          Quitter le mode zen
        </button>
      )}
      {blind && <span className="sr-only">Mode aveugle actif : les pièces sont masquées.</span>}
      {flipped && <span className="sr-only">Plateau retourné.</span>}
    </div>
  )
})
