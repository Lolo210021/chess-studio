import { useRef, useState } from 'react'
import type { Square } from 'chess.js'
import { ChessBoard, type ChessBoardHandle } from '../components/ChessBoard'
import { Glyph } from '../components/Icon'
import { SectionHead } from '../components/SectionHead'
import { Reveal } from '../hooks/motion'
import { BUILTIN_PUZZLES } from '../../../src/data/puzzles'
import { SKINS } from '../../../src/lib/skins'

/** Index du puzzle du jour : même puzzle toute la journée, changement à minuit. */
function dailyIndex(count: number): number {
  const d = new Date()
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
  return ((day % count) + count) % count
}

type Status = 'play' | 'bad' | 'solved'

/**
 * Puzzle jouable : vrais puzzles de l'application (src/data/puzzles.ts), solutions
 * UCI alternant coup du joueur et réponse. Un coup hors solution est refusé.
 */
export function Puzzle() {
  const count = BUILTIN_PUZZLES.length
  const [index, setIndex] = useState(() => dailyIndex(count))
  const [round, setRound] = useState(0)
  const [status, setStatus] = useState<Status>('play')
  const [hint, setHint] = useState(false)
  const [solvedCount, setSolvedCount] = useState(0)
  const boardRef = useRef<ChessBoardHandle>(null)
  const stepRef = useRef(0)
  const puzzle = BUILTIN_PUZZLES[index]
  const solution = puzzle.solution
  const playerTurn = puzzle.turn === 'b' ? 'noirs' : 'blancs'

  const restart = (nextIndex = index) => {
    stepRef.current = 0
    setIndex(nextIndex)
    setRound((r) => r + 1)
    setStatus('play')
    setHint(false)
  }

  const isAllowed = (from: Square, to: Square) => {
    const expected = solution[stepRef.current]
    return Boolean(expected) && expected.slice(0, 4) === from + to
  }

  const onMove = () => {
    stepRef.current += 1
    const n = stepRef.current
    if (n >= solution.length) {
      setStatus('solved')
      setSolvedCount((c) => c + 1)
      return
    }
    setStatus('play')
    // Coup impair : c'est au tour de la réponse automatique du puzzle.
    if (n % 2 === 1) {
      const reply = solution[n]
      window.setTimeout(() => boardRef.current?.play(reply.slice(0, 2) as Square, reply.slice(2, 4) as Square), 450)
    }
  }

  const expectedFrom = solution[stepRef.current]?.slice(0, 2)

  return (
    <section id="puzzle" className={`section puzzle-section ${status === 'solved' ? 'is-solved' : ''}`} aria-labelledby="puzzle-title">
      <div className="wrap">
        <SectionHead id="puzzle-title" index="07" eyebrow="Entraînement" title={<>Un puzzle, <em>à vous.</em></>}>
          Voici de vrais puzzles de Chess Studio, tirés de la collection intégrée. Trouvez le bon coup : les mauvais
          sont refusés, la réponse de l’adversaire est jouée pour vous.
        </SectionHead>

        <div className="puzzle-layout">
          <Reveal className="puzzle-board" delay={80}>
            <ChessBoard
              key={`${index}-${round}`}
              ref={boardRef}
              label={`Puzzle : ${puzzle.title}`}
              fen={puzzle.fen}
              skin={SKINS[0]}
              controls
              isAllowed={isAllowed}
              onMove={onMove}
              onReject={() => setStatus('bad')}
            />
          </Reveal>

          <Reveal className="card puzzle-card spot" delay={160}>
            <div className="puzzle-tags">
              <span className="chip-soft">{index === dailyIndex(count) ? 'Puzzle du jour' : `Puzzle ${index + 1} / ${count}`}</span>
              <span className="chip-soft chip-plain">{puzzle.difficulty}</span>
              <span className="chip-soft chip-plain">{puzzle.theme}</span>
            </div>
            <h3 className="h3-small puzzle-title">{puzzle.title}</h3>
            <p className="muted">{puzzle.description}</p>

            <p className={`puzzle-status is-${status}`} role="status" aria-live="polite">
              <Glyph name={status === 'solved' ? 'sparkle' : status === 'bad' ? 'target' : 'arrow'} size={16} />
              {status === 'solved'
                ? 'Résolu ! Belle précision.'
                : status === 'bad'
                  ? 'Pas celui-là. Essayez une autre pièce.'
                  : `À vous de jouer, trait aux ${playerTurn}.`}
            </p>
            {hint && status !== 'solved' && expectedFrom && (
              <p className="puzzle-hint">Indice : commencez par la pièce située en {expectedFrom}.</p>
            )}

            <div className="puzzle-actions">
              <button type="button" className="btn btn-glass btn-sm" onClick={() => setHint(true)} disabled={status === 'solved'}>
                Indice
              </button>
              <button type="button" className="btn btn-glass btn-sm" onClick={() => restart()}>
                Recommencer
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => restart((index + 1) % count)}>
                Puzzle suivant
                <Glyph name="arrow" size={14} />
              </button>
            </div>
            <p className="muted small puzzle-score">Puzzles résolus pendant cette visite : {solvedCount}</p>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
