import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Chess } from 'chess.js'
import { PieceGlyph } from './pieces'
import { fenToBoard } from '../../lib/chessUtils'
import { getSkin, skinFromBoardStyle, type BoardSkin } from '../../lib/skins'
import { useStore } from '../../store/useStore'
import { useDialogFocus } from '../ui/useDialogFocus'
import { useI18n } from '../../lib/i18n'
import type { BoardStyle, Color } from '../../types'

export interface BoardArrow {
  from: string
  to: string
  color: string
}

export interface BoardMark {
  square: string
  color: string
}

export interface BoardProps {
  /** Skin complet (prioritaire sur le réglage global) */
  skin?: BoardSkin
  /** FEN de la position à afficher */
  fen: string
  /** Camp vu en bas */
  orientation: Color
  boardStyle?: BoardStyle
  showCoordinates?: boolean
  showLegalMoves?: boolean
  /** Coups autorisés : si fourni, seul ce camp peut bouger (ex. bot) */
  interactiveSides?: ('w' | 'b')[]
  onMove?: (uci: string) => void
  /** Coups suggérés (analyse) en UCI */
  highlightMove?: string | null
  /** Dernier coup en UCI */
  lastMove?: string | null
  /** Indique qu’une promotion est nécessaire (lancée par le board) */
  onPromotionNeeded?: (from: string, to: string) => void
  /** Fenêtre de promotion contrôlée */
  pendingPromotion?: { from: string; to: string } | null
  onPromotionChoice?: (piece: 'q' | 'r' | 'b' | 'n') => void
  onPromotionCancel?: () => void
  /** Cases sélectionnables librement (mode éditeur) */
  editable?: boolean
  onSquareClickEditor?: (square: string) => void
  /** Mode aveugle : masque les pièces, garde les coordonnées et les coups légaux. */
  blindfold?: boolean
  /** Flèches dessinées par-dessus le plateau (analyse, annotations). */
  arrows?: BoardArrow[]
  /** Cercles dessinés sur des cases. */
  marks?: BoardMark[]
  /** Outil d'annotation actif : les clics dessinent au lieu de jouer. */
  annotateTool?: 'fleche' | 'cercle' | null
  onAnnotateArrow?: (from: string, to: string) => void
  onAnnotateMark?: (square: string) => void
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

export function Board(props: BoardProps) {
  const { t } = useI18n()
  const {
    fen, orientation, boardStyle, skin: skinProp, showCoordinates = true, showLegalMoves = true,
    interactiveSides, onMove, highlightMove, lastMove,
    pendingPromotion, onPromotionChoice, onPromotionCancel,
    editable, onSquareClickEditor,
    blindfold = false,
    arrows, marks, annotateTool = null, onAnnotateArrow, onAnnotateMark,
  } = props

  const skinSetting = useStore((s) => s.settings.boardSkin)
  const style = skinProp ?? (boardStyle ? skinFromBoardStyle(boardStyle) : getSkin(skinSetting))
  const game = useMemo(() => {
    try {
      return new Chess(fen)
    } catch {
      return null
    }
  }, [fen])
  // Plateau brut si le FEN n’est pas une position légale (mode éditeur).
  const rawBoard = useMemo(() => (game ? null : fenToBoard(fen)), [game, fen])

  const [selected, setSelected] = useState<string | null>(null)
  const [annotateFrom, setAnnotateFrom] = useState<string | null>(null)
  const [dragFrom, setDragFrom] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)
  // Navigation clavier : une seule case est dans l'ordre de tabulation
  // (roving tabindex), les flèches déplacent le focus, Entrée/Espace joue.
  const [focusSquare, setFocusSquare] = useState<string>(() => (orientation === 'white' ? 'a8' : 'h1'))
  const cellRefs = useRef(new Map<string, HTMLDivElement>())

  // Une nouvelle position annule la sélection : après « Annuler », un changement
  // de puzzle ou un chargement de partie, aucune case ne doit rester active.
  useEffect(() => {
    setSelected(null)
    setAnnotateFrom(null)
    setDragFrom(null)
    setDragOver(null)
  }, [fen])

  const board = game ? game.board() : rawBoard!
  const turn = game ? game.turn() : ((fen.split(' ')[1] as 'w' | 'b') ?? 'w')
  const kingSquare = useMemo(() => {
    if (!game || !game.isCheck()) return null
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = board[r][f]
        if (p && p.type === 'k' && p.color === turn) return FILES[f] + (8 - r)
      }
    }
    return null
  }, [board, game, turn])

  // Coups légaux de la case sélectionnée. Calculés (et affichés) seulement
  // quand showLegalMoves est actif : en partie en ligne, la prop est false et
  // aucun point/anneau ne doit fuiter l'adversaire ou ralentir le rendu.
  const legalTargets = useMemo(() => {
    if (!selected || !game || !showLegalMoves) return new Map<string, boolean>()
    const map = new Map<string, boolean>()
    for (const m of game.moves({ square: selected as never, verbose: true })) {
      map.set(m.to, Boolean(m.captured))
    }
    return map
  }, [selected, game, showLegalMoves])

  const canInteract = (sq: string): boolean => {
    if (editable) return true
    if (!game) return false
    if (interactiveSides && !interactiveSides.includes(turn)) return false
    const p = game.get(sq as never)
    return Boolean(p && p.color === turn && (!interactiveSides || interactiveSides.includes(p.color as 'w' | 'b')))
  }

  const attemptMove = (from: string, to: string) => {
    if (!game) return false
    // Défense en profondeur : même un drag oublié ne peut pas jouer le camp adverse.
    if (interactiveSides && !interactiveSides.includes(game.turn() as 'w' | 'b')) return false
    const moves = game.moves({ square: from as never, verbose: true }).filter((m) => m.to === to)
    if (moves.length === 0) return false
    if (moves.some((m) => m.promotion)) {
      if (props.onPromotionNeeded) {
        props.onPromotionNeeded(from, to)
        return true // suspendu en attendant le choix
      }
      // Sans gestionnaire de promotion : dame par défaut.
      onMove?.(from + to + 'q')
      return true
    }
    onMove?.(from + to)
    return true
  }

  const handleSquareClick = (square: string) => {
    if (editable) {
      onSquareClickEditor?.(square)
      return
    }
    // Mode annotation : les clics dessinent au lieu de jouer les coups.
    if (annotateTool === 'cercle') {
      onAnnotateMark?.(square)
      return
    }
    if (annotateTool === 'fleche') {
      if (pendingPromotion) return
      if (annotateFrom && annotateFrom !== square) {
        onAnnotateArrow?.(annotateFrom, square)
        setAnnotateFrom(null)
        return
      }
      setAnnotateFrom(annotateFrom === square ? null : square)
      return
    }
    if (pendingPromotion) return
    if (selected && selected !== square) {
      if (attemptMove(selected, square)) {
        setSelected(null)
        return
      }
    }
    if (canInteract(square)) {
      setSelected(selected === square ? null : square)
    } else {
      setSelected(null)
    }
  }

  const focusCell = (square: string) => {
    setFocusSquare(square)
    const el = cellRefs.current.get(square)
    if (el) el.focus()
  }

  const handleSquareKeyDown = (e: React.KeyboardEvent<HTMLDivElement>, square: string) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      e.stopPropagation()
      handleSquareClick(square)
      return
    }
    const fileIdx = FILES.indexOf(square[0])
    const rank = Number(square[1])
    if (fileIdx < 0 || !Number.isFinite(rank)) return
    const rankStep = orientation === 'white' ? 1 : -1
    const fileStep = orientation === 'white' ? 1 : -1
    let nextFile = fileIdx
    let nextRank = rank
    if (e.key === 'ArrowUp') nextRank += rankStep
    else if (e.key === 'ArrowDown') nextRank -= rankStep
    else if (e.key === 'ArrowLeft') nextFile -= fileStep
    else if (e.key === 'ArrowRight') nextFile += fileStep
    else if (e.key === 'Home') nextFile = orientation === 'white' ? 0 : 7
    else if (e.key === 'End') nextFile = orientation === 'white' ? 7 : 0
    else return
    e.preventDefault()
    e.stopPropagation()
    nextFile = Math.max(0, Math.min(7, nextFile))
    nextRank = Math.max(1, Math.min(8, nextRank))
    const next = FILES[nextFile] + nextRank
    if (next !== square) focusCell(next)
  }

  // Ordre des rangées selon l’orientation
  const ranks = orientation === 'white' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0]
  const filesOrder = orientation === 'white' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0]

  const lastFrom = lastMove ? lastMove.slice(0, 2) : null
  // Animation de glissement : la pièce jouée arrive depuis sa case d'origine.
  // Le roque anime aussi la tour ; l'orientation inverse les deux axes.
  const slide = (() => {
    if (!lastMove || lastMove.length < 4) return null
    const from = lastMove.slice(0, 2)
    const to = lastMove.slice(2, 4)
    if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to)) return null
    const fileSign = orientation === 'white' ? 1 : -1
    const rankSign = orientation === 'white' ? -1 : 1
    const offset = (f: string, t: string) => ({
      x: (FILES.indexOf(f[0]) - FILES.indexOf(t[0])) * fileSign,
      y: (Number(f[1]) - Number(t[1])) * rankSign,
    })
    const toRow = 8 - Number(to[1])
    const toCol = FILES.indexOf(to[0])
    const landed = board[toRow]?.[toCol]
    let rookTo: string | null = null
    let rookOffset = { x: 0, y: 0 }
    const fileDelta = Math.abs(FILES.indexOf(from[0]) - FILES.indexOf(to[0]))
    if (landed?.type === 'k' && fileDelta === 2) {
      const rank = to[1]
      if (to[0] === 'g') {
        rookTo = `f${rank}`
        rookOffset = offset(`h${rank}`, rookTo)
      } else if (to[0] === 'c') {
        rookTo = `d${rank}`
        rookOffset = offset(`a${rank}`, rookTo)
      }
    }
    return { to, offset: offset(from, to), rookTo, rookOffset }
  })()

  const lastTo = lastMove ? lastMove.slice(2, 4) : null
  const hlFrom = highlightMove ? highlightMove.slice(0, 2) : null
  const hlTo = highlightMove ? highlightMove.slice(2, 4) : null

  // Centre d'une case dans le repère SVG 8×8, selon l'orientation.
  const squareCenter = (sq: string) => {
    const f = FILES.indexOf(sq[0])
    const rank = Number(sq[1])
    const col = orientation === 'white' ? f : 7 - f
    const row = orientation === 'white' ? 8 - rank : rank - 1
    return { x: col + 0.5, y: row + 0.5 }
  }
  const arrowColors = Array.from(new Set((arrows ?? []).map((a) => a.color)))

  return (
    <div className="board-frame relative mx-auto w-full" style={{ maxWidth: 'min(560px, 100%)' }}>
      {/* Conteneur relative : la grille et le SVG d'annotations partagent la même boîte,
          sans le padding du board-frame. Le viewBox 8×8 est ainsi aligné sur les cases. */}
      <div className="relative">
        <div className="grid grid-cols-8 overflow-hidden rounded-[10px]" role="grid" aria-label={t('board.ariaLabel')}>
        {ranks.map((r) => (
          <div key={`row-${r}`} role="row" style={{ display: 'contents' }}>
            {filesOrder.map((f) => {
              const square = FILES[f] + (8 - r)
              const piece = board[r][f]
            const isLight = (r + f) % 2 === 0
            const isTarget = legalTargets.has(square)
            const isCapture = legalTargets.get(square)
            const isSel = selected === square || dragFrom === square || annotateFrom === square
            const isLast = square === lastFrom || square === lastTo
            const isHl = square === hlFrom || square === hlTo
            const inCheck = square === kingSquare
            const canDrag = !editable && !blindfold && piece && canInteract(square)

            const cellStyle: CSSProperties = {
              backgroundColor: isLight ? style.light : style.dark,
              touchAction: 'manipulation',
              WebkitTapHighlightColor: 'transparent',
            }
            const coordColor = isLight ? style.coord : style.whitePiece.fill

            const inner: ReactNode[] = []
            if (showCoordinates && f === (orientation === 'white' ? 0 : 7)) {
              inner.push(
                <span
                  key="r"
                  className="pointer-events-none absolute left-[3px] top-[2px] font-mono text-[10px] font-semibold leading-none opacity-80"
                  style={{ color: coordColor }}
                >
                  {8 - r}
                </span>,
              )
            }
            if (showCoordinates && r === (orientation === 'white' ? 7 : 0)) {
              inner.push(
                <span
                  key="f"
                  className="pointer-events-none absolute bottom-[2px] right-[3px] font-mono text-[10px] font-semibold leading-none opacity-80"
                  style={{ color: coordColor }}
                >
                  {FILES[f]}
                </span>,
              )
            }

            return (
              <div
                key={square}
                ref={(el) => {
                  if (el) cellRefs.current.set(square, el)
                  else cellRefs.current.delete(square)
                }}
                role="gridcell"
                tabIndex={square === focusSquare ? 0 : -1}
                aria-selected={isSel}
                aria-label={!blindfold && piece
                  ? t('board.squareAria', {
                      square,
                      color: t(piece.color === 'w' ? 'board.colorWhite' : 'board.colorBlack'),
                      piece: t(`board.piece.${piece.type}`),
                    })
                  : square}
                onFocus={() => setFocusSquare(square)}
                onKeyDown={(e) => handleSquareKeyDown(e, square)}
                style={{
                  ...cellStyle,
                  ...(isLast ? { boxShadow: `inset 0 0 0 3px ${style.lastMove}` } : {}),
                  ...(isHl ? { boxShadow: `inset 0 0 0 3px ${style.highlight}` } : {}),
                  ...(inCheck ? { ['--check-color' as never]: style.check } : {}),
                }}
                className={`relative flex aspect-square items-center justify-center ${inCheck ? 'check-square' : ''} ${dragOver === square ? 'brightness-110' : ''}`}
                onClick={() => handleSquareClick(square)}
                onDragOver={(e) => {
                  if (dragFrom) {
                    e.preventDefault()
                    setDragOver(square)
                  }
                }}
                onDragLeave={() => setDragOver(null)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragOver(null)
                  if (dragFrom && dragFrom !== square) {
                    attemptMove(dragFrom, square)
                    setDragFrom(null)
                    setSelected(null)
                  }
                }}
              >
                {inner}
                {isSel && <div className="absolute inset-0" style={{ backgroundColor: style.selection }} />}
                {isTarget && !isCapture && (
                  <div className="absolute h-[26%] w-[26%] rounded-full" style={{ backgroundColor: style.legalDot }} />
                )}
                {isTarget && isCapture && (
                  <div className="absolute inset-[5%] rounded-full" style={{ boxShadow: `inset 0 0 0 5px ${style.captureRing}` }} />
                )}
                {piece && !blindfold && (
                  <div
                    key={slide && (square === slide.to || square === slide.rookTo) ? `slide-${square}-${lastMove}` : undefined}
                    className={`relative h-[90%] w-[90%] ${canDrag ? 'cursor-grab active:cursor-grabbing' : ''} ${slide && (square === slide.to || square === slide.rookTo) ? 'piece-slide' : 'animate-move'}`}
                    style={slide && (square === slide.to || square === slide.rookTo)
                      ? ({
                          '--slide-x': `${(square === slide.to ? slide.offset : slide.rookOffset).x * 100}%`,
                          '--slide-y': `${(square === slide.to ? slide.offset : slide.rookOffset).y * 100}%`,
                        } as CSSProperties)
                      : undefined}
                    draggable={canDrag === true}
                    onDragStart={(e) => {
                      if (!canDrag) {
                        e.preventDefault()
                        return
                      }
                      setDragFrom(square)
                      setSelected(square)
                      e.dataTransfer.effectAllowed = 'move'
                    }}
                    onDragEnd={() => {
                      setDragFrom(null)
                      setDragOver(null)
                    }}
                  >
                    <PieceGlyph piece={piece.color + piece.type} colors={piece.color === 'w' ? style.whitePiece : style.blackPiece} pieceSet={style.pieceSet} accent={style.pieceAccent} />
                  </div>
                )}
              </div>
            )
            })}
          </div>
        ))}
      </div>

      {/* Couche d'annotations : flèches et cercles, au-dessus des pièces.
          absolute inset-0 h-full w-full : le viewBox 8×8 épouse exactement la grille,
          sans le padding du board-frame. */}
      {((arrows && arrows.length > 0) || (marks && marks.length > 0)) && (
        <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 8 8" aria-hidden>
          <defs>
            {arrowColors.map((c) => (
              <marker
                key={c}
                id={`board-arrow-${c.replace('#', '')}`}
                markerWidth="3.4"
                markerHeight="3.4"
                refX="2.8"
                refY="1.7"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path d="M0,0.4 L3.4,1.7 L0,3 z" fill={c} />
              </marker>
            ))}
          </defs>
          {(marks ?? []).map((m, i) => {
            const c = squareCenter(m.square)
            return <circle key={`mark-${i}`} cx={c.x} cy={c.y} r="0.36" fill="none" stroke={m.color} strokeWidth="0.09" />
          })}
          {(arrows ?? []).map((a, i) => {
            const p1 = squareCenter(a.from)
            const p2 = squareCenter(a.to)
            const dx = p2.x - p1.x
            const dy = p2.y - p1.y
            const len = Math.hypot(dx, dy) || 1
            const ux = dx / len
            const uy = dy / len
            const trim = Math.min(0.35, len / 2 - 0.05)
            return (
              <line
                key={`arrow-${i}`}
                x1={p1.x + ux * trim}
                y1={p1.y + uy * trim}
                x2={p2.x - ux * trim}
                y2={p2.y - uy * trim}
                stroke={a.color}
                strokeWidth="0.11"
                strokeLinecap="round"
                markerEnd={`url(#board-arrow-${a.color.replace('#', '')})`}
              />
            )
          })}
        </svg>
      )}
      </div>

      {pendingPromotion && (
        <PromotionDialog
          color={turn === 'w' ? 'white' : 'black'}
          skin={style}
          onChoose={onPromotionChoice!}
          onCancel={onPromotionCancel!}
        />
      )}

      {game && showLegalMoves && selected && legalTargets.size === 0 && (
        <p className="mt-1.5 text-[11px] text-[var(--text-dim)]">{t('board.noLegalMove')}</p>
      )}
    </div>
  )
}

function PromotionDialog({ color, skin, onChoose, onCancel }: { color: Color; skin: BoardSkin; onChoose: (p: 'q' | 'r' | 'b' | 'n') => void; onCancel: () => void }) {
  const { t } = useI18n()
  const titleId = useId()
  // Toujours monté quand on arrive ici : le piège de focus et Échap sont actifs.
  const dialogRef = useDialogFocus(true, onCancel)
  const pieces: { key: 'q' | 'r' | 'b' | 'n'; label: string }[] = [
    { key: 'q', label: t('board.piece.q') },
    { key: 'r', label: t('board.piece.r') },
    { key: 'b', label: t('board.piece.b') },
    { key: 'n', label: t('board.piece.n') },
  ]
  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center rounded-[10px] backdrop-blur-[2px]"
      style={{ background: 'rgba(0,0,0,0.55)' }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="slide-in max-w-full rounded-2xl p-3 outline-none"
        style={{ background: 'var(--surface)', boxShadow: '0 30px 70px -20px rgba(0,0,0,.8), 0 0 0 1px var(--border)' }}
      >
        <p id={titleId} className="mb-2 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">{t('board.promoteTo')}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {pieces.map((p) => (
            <button
              key={p.key}
              className="group flex flex-col items-center gap-1 rounded-xl px-2 py-2 transition-colors hover:bg-[var(--surface-2)]"
              onClick={() => onChoose(p.key)}
              aria-label={t('board.promoteAria', { piece: p.label })}
            >
              <span className="block h-11 w-11">
                <PieceGlyph piece={(color === 'white' ? 'w' : 'b') + p.key} colors={color === 'white' ? skin.whitePiece : skin.blackPiece} pieceSet={skin.pieceSet} accent={skin.pieceAccent} />
              </span>
              <span className="text-[11px] text-[var(--text-soft)] group-hover:text-[var(--text)]">{p.label}</span>
            </button>
          ))}
        </div>
        <button className="mt-1 w-full pt-1 text-center text-[11px] text-[var(--text-dim)] underline-offset-2 hover:text-[var(--text-soft)] hover:underline" onClick={onCancel}>
          {t('board.cancel')}
        </button>
      </div>
    </div>
  )
}
