import { useId, type ReactNode } from 'react'
import type { PieceSet } from '../../lib/skins'

/**
 * Pièces vectorielles Chess Studio.
 *
 * Chaque thème d'échiquier possède son traitement :
 *  - `staunton`  : silhouettes classiques (Classic) ;
 *  - `carved`    : Staunton plus épais, ombre bois (Wood) ;
 *  - `outline`   : dessin au trait, lisible sur cases claires (Minimal) ;
 *  - `neo`       : trait fin et angles adoucis (Luxe) ;
 *  - `bold`      : plein, contour très épais, contraste maximal (Midnight) ;
 *  - `geometric` : formes géométriques contemporaines (Modern).
 * Toutes restent reconnaissables à 24 px comme à 200 px.
 */

export interface PieceColors {
  fill: string
  stroke: string
}

const DEFAULT_WHITE: PieceColors = { fill: '#f8f4ea', stroke: '#2a251c' }
const DEFAULT_BLACK: PieceColors = { fill: '#1c1a17', stroke: '#f2ede1' }
const STROKE_W = 4

type ShapeFn = (c: PieceColors, sw: number) => ReactNode

/** Trait des détails fins (crinière, fente, bandes) : proportionnel au contour. */
const detail = (sw: number): number => Math.max(2.2, sw - 1.2)

/** Socle commun à toutes les pièces. */
const base = (c: PieceColors, sw: number) => (
  <rect x="24" y="83" width="52" height="9" rx="3.5" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
)

/** Plinthe intermédiaire : harmonise le pied des six pièces (refonte 0.9.2). */
const foot = (c: PieceColors, sw: number) => (
  <rect x="27" y="78" width="46" height="5" rx="2" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
)

const SHAPES: Record<string, ShapeFn> = {
  /* Pion : tête ronde, collerette, fût effilé */
  p: (c, sw) => (
    <g>
      <circle cx="50" cy="46" r="11" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
      <path d="M41 60 H59 L57 66 H43 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      <path d="M46 66 C46 72 43 77 40 78 H60 C57 77 54 72 54 66 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      {foot(c, sw)}
      {base(c, sw)}
    </g>
  ),
  /* Tour : créneaux francs, fût légèrement évasé, bande marquée */
  r: (c, sw) => (
    <g>
      <path d="M30 18 H40 V25 H45 V18 H55 V25 H60 V18 H70 V31 L66 36 H34 L30 31 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      <path d="M36 36 L33 72 H67 L64 36 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      <path d="M32 60 H68" stroke={c.stroke} strokeWidth={detail(sw)} strokeLinecap="round" />
      {foot(c, sw)}
      {base(c, sw)}
    </g>
  ),
  /* Fou : boule, mitre à fente diagonale, collerette, fût */
  b: (c, sw) => (
    <g>
      <circle cx="50" cy="16" r="5.5" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
      <path d="M50 24 C60 30 65 40 60 51 C57 56 43 56 40 51 C35 40 40 30 50 24 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      <path d="M44 39 L56 31" stroke={c.stroke} strokeWidth={detail(sw)} strokeLinecap="round" />
      <path d="M40 51 C36 55 35 59 36 63 H64 C65 59 64 55 60 51 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      <path d="M42 63 C42 70 40 75 38 78 H62 C60 75 58 70 58 63 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      {foot(c, sw)}
      {base(c, sw)}
    </g>
  ),
  /* Cavalier : vrai profil de cheval tourné à gauche — museau busqué avec
     naseau, œil en amande, double oreille dressée, joue marquée, crinière
     qui coule le long de l'encolure jusqu'au socle. */
  n: (c, sw) => (
    <g>
      {/* Silhouette : poitrail → gorge → mâchoire → chanfrein presque droit → oreilles courtes → crinière → encolure */}
      <path
        d="M40 78 C38 69 35 62 31 56 C28.5 52 27 49.5 26 47.5 C23 46 20 44.5 18.5 42.5 C16.6 40.5 16.2 38.3 17 36.6 C17.8 35.2 19.2 34.6 20.6 35 C24 32.5 27.5 29.5 30.5 26.5 C32.5 24 34.5 21.5 36 18.5 L38 12 L42.5 17.5 L45 16.5 L48 10.5 L51.5 16.5 C56 19 59.5 24.5 61 32 C62.5 42 63 60 63 78 Z"
        fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round"
      />
      {/* Œil */}
      <circle cx="31" cy="30" r="2.2" fill={c.stroke} />
      {/* Naseau, près du bout du nez */}
      <circle cx="20" cy="38.5" r="1.4" fill={c.stroke} />
      {/* Bouche : petite fente sous le museau */}
      <path d="M17.5 40 C19.5 41 21.5 40.8 23 40" fill="none" stroke={c.stroke} strokeWidth={detail(sw) * 0.8} strokeLinecap="round" />
      {/* Ligne de joue : détache la tête de l'encolure */}
      <path d="M25.5 46 C30 48.5 35 52.5 39 58" fill="none" stroke={c.stroke} strokeWidth={detail(sw)} strokeLinecap="round" />
      {/* Crinière : deux flots qui coulent le long du dos de l'encolure */}
      <path d="M53.5 20 C57.5 26 59 33 59.5 41" fill="none" stroke={c.stroke} strokeWidth={detail(sw)} strokeLinecap="round" />
      <path d="M60 46 C60.5 54 60.5 62 60.5 70" fill="none" stroke={c.stroke} strokeWidth={detail(sw)} strokeLinecap="round" />
      {foot(c, sw)}
      {base(c, sw)}
    </g>
  ),
  /* Dame : couronne à cinq pointes perlées, bandes, corps élancé */
  q: (c, sw) => (
    <g>
      <circle cx="27" cy="21" r="3.6" fill={c.fill} stroke={c.stroke} strokeWidth={Math.max(2.6, sw - 0.6)} />
      <circle cx="38" cy="14" r="3.6" fill={c.fill} stroke={c.stroke} strokeWidth={Math.max(2.6, sw - 0.6)} />
      <circle cx="50" cy="11" r="4" fill={c.fill} stroke={c.stroke} strokeWidth={Math.max(2.6, sw - 0.6)} />
      <circle cx="62" cy="14" r="3.6" fill={c.fill} stroke={c.stroke} strokeWidth={Math.max(2.6, sw - 0.6)} />
      <circle cx="73" cy="21" r="3.6" fill={c.fill} stroke={c.stroke} strokeWidth={Math.max(2.6, sw - 0.6)} />
      <path d="M29 24 L36 46 H64 L71 24 L63 37 L57 19 L50 37 L43 19 L37 37 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      <path d="M36 46 C33 56 33 68 35 78 H65 C67 68 67 56 64 46 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      <path d="M36 58 H64" stroke={c.stroke} strokeWidth={detail(sw)} strokeLinecap="round" />
      {foot(c, sw)}
      {base(c, sw)}
    </g>
  ),
  /* Roi : croix, dôme couronné, ceinture, corps ample */
  k: (c, sw) => (
    <g>
      <rect x="46.5" y="8" width="7" height="20" rx="2" fill={c.fill} stroke={c.stroke} strokeWidth={Math.max(2.6, sw - 0.4)} />
      <rect x="40" y="14.5" width="20" height="7" rx="2" fill={c.fill} stroke={c.stroke} strokeWidth={Math.max(2.6, sw - 0.4)} />
      <path d="M50 30 C41 30 35 36 36 44 L38 50 H62 L64 44 C65 36 59 30 50 30 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      <path d="M38 50 C34 58 33 68 35 78 H65 C67 68 66 58 62 50 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
      <path d="M40 56 H60" stroke={c.stroke} strokeWidth={detail(sw)} strokeLinecap="round" />
      {foot(c, sw)}
      {base(c, sw)}
    </g>
  ),
}

/** Famille géométrique : formes franches, angles nets, très lisibles. */
const GEOMETRIC: Record<string, ShapeFn> = {
  p: (c, sw) => (
    <g>
      <circle cx="50" cy="30" r="13" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
      <path d="M40 44 h20 l7 30 h-34 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="miter" />
      <rect x="26" y="78" width="48" height="12" rx="2" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
    </g>
  ),
  r: (c, sw) => (
    <g>
      <path d="M26 18 h12 v8 h8 v-8 h8 v8 h8 v-8 h12 v18 H26 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="miter" />
      <path d="M34 36 h32 v40 H34 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
      <rect x="28" y="76" width="44" height="14" rx="2" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
    </g>
  ),
  b: (c, sw) => (
    <g>
      <path d="M50 12 L72 48 H28 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="miter" />
      <path d="M50 24 v14" stroke={c.stroke} strokeWidth={Math.max(2.5, sw - 1)} />
      <path d="M36 50 h28 v22 H36 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
      <rect x="26" y="72" width="48" height="16" rx="2" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
    </g>
  ),
  n: (c, sw) => (
    <g>
      {/* Cheval anguleux : chanfrein droit, oreilles courtes, crinière en dents. */}
      <path
        d="M40 78 L39 68 L36 58 L30 50 L24 45 L18 41 L15 36 L20 31.5 L27 28 L31 22 L33.5 12 L39.5 18 L44 10.5 L48.5 18 L54 22 L59.5 31 L55 34 L59.5 45 L62 57 L62 78 Z"
        fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="miter"
      />
      <circle cx="26.5" cy="31" r="2.3" fill={c.stroke} />
      <circle cx="18.5" cy="37" r="1.2" fill={c.stroke} />
      {/* Crinière en dents le long de l'encolure */}
      <path d="M52 27 L57 38 L52 40 L56 52 L60 56" fill="none" stroke={c.stroke} strokeWidth={detail(sw)} strokeLinecap="round" />
      {foot(c, sw)}
      <rect x="26" y="83" width="48" height="9" rx="2" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
    </g>
  ),
  q: (c, sw) => (
    <g>
      <path d="M26 34 L34 54 L42 26 L50 48 L58 26 L66 54 L74 34 L70 66 H30 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="miter" />
      <path d="M32 66 h36 v14 H32 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
      <rect x="24" y="80" width="52" height="10" rx="2" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
    </g>
  ),
  k: (c, sw) => (
    <g>
      <rect x="46" y="8" width="8" height="24" rx="1.5" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
      <rect x="38" y="16" width="24" height="8" rx="1.5" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
      <path d="M34 38 h32 v30 H34 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
      <path d="M38 68 h24 v12 H38 Z" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
      <rect x="24" y="80" width="52" height="10" rx="2" fill={c.fill} stroke={c.stroke} strokeWidth={sw} />
    </g>
  ),
}

interface SetStyle {
  family: 'classic' | 'geometric'
  strokeWidth: number
  gradient: 'none' | 'neo' | 'aurora'
  shadow: (accent: string) => string
}

const SET_STYLES: Record<PieceSet, SetStyle> = {
  staunton: { family: 'classic', strokeWidth: STROKE_W, gradient: 'none', shadow: () => 'drop-shadow(0 1px 1px rgba(0,0,0,0.22))' },
  carved: { family: 'classic', strokeWidth: 4.8, gradient: 'none', shadow: () => 'drop-shadow(0 2px 1px rgba(0,0,0,0.38))' },
  outline: { family: 'classic', strokeWidth: 2.4, gradient: 'none', shadow: () => 'none' },
  neo: { family: 'classic', strokeWidth: 3.1, gradient: 'neo', shadow: () => 'drop-shadow(0 2px 3px rgba(0,0,0,0.18))' },
  bold: { family: 'classic', strokeWidth: 6.2, gradient: 'none', shadow: () => 'drop-shadow(0 1px 1px rgba(0,0,0,0.5))' },
  geometric: { family: 'geometric', strokeWidth: 3.8, gradient: 'none', shadow: () => 'drop-shadow(0 2px 1px rgba(0,0,0,0.2))' },
  paper: { family: 'classic', strokeWidth: 3.2, gradient: 'none', shadow: () => 'none' },
  aurora: { family: 'geometric', strokeWidth: 3, gradient: 'aurora', shadow: (accent) => `drop-shadow(0 0 4px ${accent}) drop-shadow(0 2px 2px rgba(0,0,0,0.25))` },
}

/**
 * Ornement de la pièce signature, propre à chaque skin. Il est volontairement
 * petit (lisible à 30 px) et ne change jamais l'identification de la pièce :
 * la silhouette reste celle des échecs.
 */
function specialMark(type: string, c: PieceColors, accent: string, set: PieceSet): ReactNode {
  const royal = type === 'q' || type === 'k'
  const marks: ReactNode[] = []

  // Marque de fabrique au pied de chaque pièce.
  switch (set) {
    case 'staunton':
      marks.push(<path key="base" d="M50 83 l4 4 -4 4 -4 -4z" fill={accent} stroke={c.stroke} strokeWidth={1} strokeLinejoin="round" />)
      break
    case 'carved':
      marks.push(
        <g key="base" opacity="0.75">
          <path d="M35 87 C42 84 58 90 65 86" fill="none" stroke={accent} strokeWidth={1.3} strokeLinecap="round" />
          <circle cx="50" cy="87" r="2.4" fill="none" stroke={accent} strokeWidth={1.2} />
        </g>,
      )
      break
    case 'outline':
      marks.push(<circle key="base" cx="50" cy="87" r="2.6" fill="none" stroke={accent} strokeWidth={1.3} />)
      break
    case 'neo':
      marks.push(<circle key="base" cx="50" cy="87" r="2.7" fill={accent} stroke="#ffffff" strokeWidth={0.8} />)
      break
    case 'bold':
      marks.push(<circle key="base" cx="50" cy="87" r="2.5" fill={accent} />)
      break
    case 'geometric':
      marks.push(<path key="base" d="M50 83 l4 4 -4 4 -4 -4z" fill={accent} />)
      break
    case 'paper':
      marks.push(
        <g key="base" opacity="0.8">
          <path d="M39 87 C45 85 54 89 62 86" fill="none" stroke={accent} strokeWidth={1.4} strokeLinecap="round" />
          <circle cx="50" cy="87" r="1.6" fill={accent} />
        </g>,
      )
      break
    case 'aurora':
      marks.push(
        <path key="base" d="M50 81 l1.7 4.3 4.3 1.7 -4.3 1.7 -1.7 4.3 -1.7 -4.3 -4.3 -1.7 4.3 -1.7z" fill={accent} />,
      )
      break
  }

  // Accent sur la pièce elle-même (coordonnées alignées sur la refonte 0.9.2).
  if (type === 'n') marks.push(<circle key="eye" cx="32" cy="29.5" r="2.1" fill={accent} />)
  if (type === 'r') marks.push(<path key="band" d="M34 60 H66" stroke={accent} strokeWidth={1.6} strokeLinecap="round" opacity="0.9" />)
  if (type === 'b') marks.push(<circle key="tip" cx="50" cy="16" r="2.3" fill={accent} />)
  if (type === 'p') marks.push(<circle key="collar" cx="50" cy="63" r="2" fill={accent} />)

  // Les pièces royales portent les ornements les plus visibles du skin.
  if (type === 'q') {
    marks.push(
      <g key="queen-gems" fill={accent} stroke={c.stroke} strokeWidth={0.6}>
        <circle cx="27" cy="21" r="2.1" />
        <circle cx="38" cy="14" r="2.1" />
        <circle cx="50" cy="11" r="2.5" />
        <circle cx="62" cy="14" r="2.1" />
        <circle cx="73" cy="21" r="2.1" />
      </g>,
    )
  }
  if (type === 'k') {
    marks.push(
      <g key="king-cross" fill={accent} opacity="0.95">
        <rect x="48" y="12" width="4" height="16" rx="1" />
        <rect x="42" y="18" width="16" height="4" rx="1" />
      </g>,
    )
  }
  if (set === 'paper') {
    marks.push(
      <g key="hatch" opacity="0.26" stroke={accent} strokeWidth={0.8} strokeLinecap="round">
        <path d="M36 60 l8 7" />
        <path d="M42 55 l9 8" />
        <path d="M48 51 l9 8" />
      </g>,
    )
  }
  if (royal) {
    if (set === 'aurora') {
      marks.push(<path key="crown" d="M50 8 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" fill={accent} />)
    } else if (set === 'paper') {
      marks.push(<circle key="crown" cx="50" cy="17" r="2.2" fill={accent} opacity="0.85" />)
    } else {
      marks.push(<path key="crown" d="M50 13 l3.4 3.4 -3.4 3.4 -3.4 -3.4z" fill={accent} stroke={c.stroke} strokeWidth={0.9} strokeLinejoin="round" />)
    }
  }

  return <g aria-hidden>{marks}</g>
}

interface PieceGlyphProps {
  piece: string
  className?: string
  colors?: PieceColors
  pieceSet?: PieceSet
  /** Couleur de l'ornement signature (skin.pieceAccent). */
  accent?: string
}

export function PieceGlyph({ piece, className, colors, pieceSet = 'staunton', accent }: PieceGlyphProps) {
  const type = piece[1].toLowerCase()
  const isWhite = piece[0] === 'w'
  const c = colors ?? (isWhite ? DEFAULT_WHITE : DEFAULT_BLACK)
  const gradientId = `pg-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const style = SET_STYLES[pieceSet] ?? SET_STYLES.staunton
  const accentColor = accent ?? '#d4af37'

  // Rendu spécifique par thème.
  const gradientFill = isWhite ? '#ffffff' : '#2a2a2e'
  const gradientEnd = isWhite ? '#c9cdd6' : '#0d0d0f'
  const auroraStart = isWhite ? '#ffffff' : '#0b1b2e'
  const auroraEnd = isWhite ? '#b9e6ff' : '#123f5c'
  const fill = style.gradient === 'neo'
    ? `url(#${gradientId})`
    : style.gradient === 'aurora'
      ? `url(#${gradientId})`
      : pieceSet === 'outline'
        ? (isWhite ? '#ffffff' : '#18181b')
        : c.fill
  const shapes = style.family === 'geometric' ? GEOMETRIC : SHAPES
  const shape: ShapeFn | undefined = shapes[type]
  const shadow = style.shadow(accentColor)

  return (
    <svg
      viewBox="0 0 100 100"
      className={`h-full w-full select-none ${className ?? ''}`}
      style={{ filter: shadow === 'none' ? undefined : shadow }}
      aria-hidden
      focusable="false"
    >
      {style.gradient !== 'none' && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor={style.gradient === 'aurora' ? auroraStart : gradientFill} />
            <stop offset="100%" stopColor={style.gradient === 'aurora' ? auroraEnd : gradientEnd} />
          </linearGradient>
        </defs>
      )}
      {shape ? shape({ ...c, fill }, style.strokeWidth) : null}
      {shape && (pieceSet === 'neo' || pieceSet === 'aurora') && (
        <g transform="translate(50 50) scale(0.78) translate(-50 -50)" opacity="0.45">
          {shape({ ...c, fill: 'none', stroke: pieceSet === 'aurora' ? accentColor : c.stroke }, 1.6)}
        </g>
      )}
      {shape && pieceSet === 'paper' && (
        <g transform="translate(0.9 0.7)" opacity="0.3">
          {shape({ ...c, fill: 'none', stroke: c.stroke }, 1.1)}
        </g>
      )}
      {specialMark(type, { ...c, fill }, accentColor, pieceSet)}
    </svg>
  )
}

export function pieceNode(piece: string): ReactNode {
  return <PieceGlyph piece={piece} />
}
