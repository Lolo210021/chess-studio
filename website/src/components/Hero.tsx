import type { CSSProperties } from 'react'
import { ChessBoard } from './ChessBoard'
import { MockWindow } from './MockWindow'
import { Glyph } from './Icon'
import { APP_URL, APP_VERSION } from '../config'
import { SKINS } from '../../../src/lib/skins'
import { ACCENTS } from '../../../src/lib/accents'
import { PUZZLE_COUNTS } from '../../../src/data/puzzleCounts'
import { BOT_COUNT } from '../data'
import { CountUp } from './CountUp'
import { useTilt } from '../hooks/motion'

/** Ouverture Ruy Lopez, partie en cours : le plateau est le cœur de la page. */
export const HERO_OPENING = ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'] as const

export function Hero() {
  const tiltRef = useTilt<HTMLDivElement>(4)

  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow rise" style={{ '--d': '0ms' } as CSSProperties}>
          Chess Studio · version {APP_VERSION}
        </p>
        <h1 id="hero-title" className="display hero-title">
          <span className="line">
            <span style={{ '--d': '120ms' } as CSSProperties}>Les échecs,</span>
          </span>
          <span className="line">
            <span style={{ '--d': '240ms' } as CSSProperties}>
              avec une <em>précision d’horloger.</em>
            </span>
          </span>
        </h1>
        <p className="lead rise" style={{ '--d': '520ms' } as CSSProperties}>
          Un plateau soigné, le moteur Stockfish pour l’analyse, des parties en ligne de pair à pair et une
          personnalisation poussée. Chess Studio est une application d’échecs premium qui tourne entièrement dans
          votre navigateur.
        </p>
        <div className="cta-row rise" style={{ '--d': '700ms' } as CSSProperties}>
          <a className="btn btn-primary" href={APP_URL}>
            Lancer Chess Studio
            <Glyph name="arrow" size={16} />
          </a>
          <a className="btn btn-glass" href="#plateau">
            Découvrir les fonctions
          </a>
        </div>
        <p className="fine rise" style={{ '--d': '840ms' } as CSSProperties}>
          100 % local · aucun serveur de jeu · Stockfish intégré
        </p>
        <ul className="stats rise" style={{ '--d': '960ms' } as CSSProperties} aria-label="Chiffres clés">
          <li>
            <strong><CountUp to={BOT_COUNT} /></strong>
            <span>bots</span>
          </li>
          <li>
            <strong><CountUp to={PUZZLE_COUNTS.builtin + PUZZLE_COUNTS.generated + PUZZLE_COUNTS.extra} /></strong>
            <span>problèmes</span>
          </li>
          <li>
            <strong><CountUp to={SKINS.length} /></strong>
            <span>skins de plateau</span>
          </li>
          <li>
            <strong><CountUp to={ACCENTS.length} /></strong>
            <span>accents</span>
          </li>
        </ul>
      </div>

      <div className="hero-stage rise-scale" style={{ '--d': '380ms' } as CSSProperties}>
        <div className="float">
          <div className="tilt" ref={tiltRef}>
            <MockWindow title="Chess Studio — partie en duo" className="hero-window">
              <div className="hero-app">
                <ChessBoard
                  label="Plateau de démonstration, partie en duo"
                  initialMoves={HERO_OPENING}
                  skin={SKINS[0]}
                  panel
                  controls
                />
              </div>
            </MockWindow>
            <span className="glare" aria-hidden />
          </div>
        </div>

        <ul className="stage-chips" aria-label="Points forts">
          <li className="chip-float chip-a rise" style={{ '--d': '1100ms' } as CSSProperties}>
            <Glyph name="target" size={14} /> Coups légaux et captures
          </li>
          <li className="chip-float chip-b rise" style={{ '--d': '1250ms' } as CSSProperties}>
            <Glyph name="chart" size={14} /> Analyse Stockfish
          </li>
          <li className="chip-float chip-c rise" style={{ '--d': '1400ms' } as CSSProperties}>
            <Glyph name="focus" size={14} /> Mode zen en un clic
          </li>
        </ul>
      </div>
    </section>
  )
}
