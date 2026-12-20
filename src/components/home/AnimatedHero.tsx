import { fenToBoard } from '../../lib/chessUtils'
import { getSkin } from '../../lib/skins'
import { useStore } from '../../store/useStore'
import { PieceGlyph } from '../board/pieces'

/**
 * Scène d’accueil : une position de partie réelle, rendue avec le jeu de
 * pièces de Chess Studio, dans un cadre posé en suspension. Sobre, sans
 * animation criarde — juste un léger flottement.
 */
const HERO_FEN = 'r1bqkb1r/pp2pppp/2np1n2/6B1/3NP3/2N5/PPP2PPP/R2QKB1R w KQkq - 0 6'

export function AnimatedHero() {
  const settings = useStore((s) => s.settings)
  const skin = getSkin(settings.boardSkin)
  const board = fenToBoard(HERO_FEN)
  return (
    <div className="relative">
      {settings.uiStyle !== 'luxe' && (
        <div
          className="pointer-events-none absolute -inset-6 rounded-[28px] opacity-70 blur-2xl"
          style={{ background: 'radial-gradient(closest-side, var(--accent-soft), transparent)' }}
          aria-hidden
        />
      )}
      <div className="float-soft relative board-frame" style={{ padding: 7 }}>
        <div className="overflow-hidden rounded-[10px]" aria-hidden>
          <div className="grid grid-cols-8">
            {board.map((row, r) =>
              row.map((piece, f) => {
                const isLight = (r + f) % 2 === 0
                return (
                  <div key={`${r}-${f}`} className="relative aspect-square" style={{ background: isLight ? skin.light : skin.dark }}>
                    {piece && (
                      <span className="absolute inset-[7%]">
                        <PieceGlyph
                          piece={piece.color + piece.type.toUpperCase()}
                          colors={piece.color === 'w' ? skin.whitePiece : skin.blackPiece}
                          pieceSet={skin.pieceSet}
                          accent={skin.pieceAccent}
                        />
                      </span>
                    )}
                  </div>
                )
              }),
            )}
          </div>
        </div>
      </div>
      <div
        className="absolute -bottom-3 left-5 flex items-center gap-2 rounded-full px-2.5 py-1 text-[10.5px] font-medium tracking-wide"
        style={{ background: 'var(--surface-3)', color: 'var(--text-soft)', boxShadow: '0 0 0 1px var(--border)' }}
      >
        <span className="pulse-dot" aria-hidden />
        Position analysée · Studio Engine
      </div>
    </div>
  )
}
