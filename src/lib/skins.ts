/**
 * Skins d'échiquier : chaque skin est un ensemble visuel cohérent
 * (plateau, pièces assorties, coordonnées, indicateurs de sélection).
 * Un skin ne modifie jamais les règles ni les données d'une partie.
 *
 * Chaque skin possède un **jeu de pièces distinct** et une **pièce signature**
 * visible sur le plateau (joyau, nœud de bois, perle, étoile…), rendue par
 * `components/board/pieces.tsx`.
 */
import type { BoardStyle } from '../types'

export type PieceSet =
  | 'staunton'
  | 'carved'
  | 'outline'
  | 'neo'
  | 'bold'
  | 'geometric'
  | 'paper'
  | 'aurora'
  | 'rosewood'
  | 'emeraude'
  | 'givre'
  /** Jeux de pièces SVG externes (public/pieces/, CC0 — voir NOTICE.md) :
   *  rendus par PieceGlyph via <img>, sans teinte appliquée. */
  | 'livius'
  | 'meridian'

export interface BoardSkin {
  id: string
  name: string
  description: string
  /** Couleurs des cases */
  light: string
  dark: string
  /** Couleur des coordonnées */
  coord: string
  /** Couleur du contour du plateau */
  border: string
  /** Indicateurs */
  selection: string
  lastMove: string
  highlight: string
  check: string
  legalDot: string
  captureRing: string
  /** Pièces */
  pieceSet: PieceSet
  /** Pièce signature du skin (affichée dans l'interface). */
  signature: string
  /** Accent propre aux ornements des pièces. */
  pieceAccent: string
  whitePiece: { fill: string; stroke: string }
  blackPiece: { fill: string; stroke: string }
}

export const SKINS: BoardSkin[] = [
  {
    id: 'classic',
    name: 'Classic',
    description: 'L’intemporel : crème et noyer, pièces Staunton et joyau doré.',
    light: '#efe4cf', dark: '#7b5232', coord: '#4b2f18', border: '#3a2714',
    selection: 'rgba(252, 211, 77, 0.45)', lastMove: 'rgba(245, 158, 11, 0.55)',
    highlight: '#8b5cf6', check: 'rgba(239, 68, 68, 0.55)',
    legalDot: 'rgba(20, 15, 8, 0.28)', captureRing: 'rgba(220, 38, 38, 0.55)',
    pieceSet: 'staunton',
    signature: 'Dame au joyau',
    pieceAccent: '#d4af37',
    whitePiece: { fill: '#f8f2e4', stroke: '#3a2d1c' },
    blackPiece: { fill: '#26211b', stroke: '#0d0b08' },
  },
  {
    id: 'wood',
    name: 'Wood',
    description: 'Chêne tourné : pièces épaisses, nœud de bois et reflets chauds.',
    light: '#e9d1ab', dark: '#98643a', coord: '#4a2e14', border: '#5c3a1c',
    selection: 'rgba(253, 224, 71, 0.4)', lastMove: 'rgba(234, 179, 8, 0.5)',
    highlight: '#b45309', check: 'rgba(220, 38, 38, 0.55)',
    legalDot: 'rgba(60, 35, 12, 0.3)', captureRing: 'rgba(185, 28, 28, 0.55)',
    pieceSet: 'carved',
    signature: 'Nœud de bois',
    pieceAccent: '#d9a45b',
    whitePiece: { fill: '#fbf0dd', stroke: '#4a2e14' },
    blackPiece: { fill: '#33200e', stroke: '#e8cfa9' },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Épuré : gris neutres, pièces au trait et anneau signature.',
    light: '#f5f5f7', dark: '#d2d2d7', coord: '#6e6e73', border: '#a1a1aa',
    selection: 'rgba(0, 0, 0, 0.14)', lastMove: 'rgba(0, 0, 0, 0.22)',
    highlight: '#52525b', check: 'rgba(239, 68, 68, 0.5)',
    legalDot: 'rgba(24, 24, 27, 0.3)', captureRing: 'rgba(24, 24, 27, 0.45)',
    pieceSet: 'outline',
    signature: 'Anneau de trait',
    pieceAccent: '#52525b',
    whitePiece: { fill: '#ffffff', stroke: '#18181b' },
    blackPiece: { fill: '#18181b', stroke: '#ffffff' },
  },
  {
    id: 'luxe',
    name: 'Luxe',
    description: 'Apple minimal : gris lumineux, pièces néo et perle bleue.',
    light: '#f5f5f7', dark: '#c7ccd6', coord: '#6e6e73', border: '#d2d2d7',
    selection: 'rgba(0, 122, 255, 0.25)', lastMove: 'rgba(0, 122, 255, 0.35)',
    highlight: '#007aff', check: 'rgba(255, 59, 48, 0.5)',
    legalDot: 'rgba(29, 29, 31, 0.3)', captureRing: 'rgba(0, 122, 255, 0.55)',
    pieceSet: 'neo',
    signature: 'Perle Apple',
    pieceAccent: '#0071e3',
    whitePiece: { fill: '#ffffff', stroke: '#1d1d1f' },
    blackPiece: { fill: '#1d1d1f', stroke: '#f5f5f7' },
  },
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'Anthracite et lune : pièces pleines, œil de lune lumineux.',
    light: '#252b3a', dark: '#121620', coord: '#8b93a7', border: '#3a4155',
    selection: 'rgba(124, 156, 250, 0.35)', lastMove: 'rgba(124, 156, 250, 0.45)',
    highlight: '#7c9cfa', check: 'rgba(239, 68, 68, 0.55)',
    legalDot: 'rgba(228, 232, 240, 0.4)', captureRing: 'rgba(239, 68, 68, 0.6)',
    pieceSet: 'bold',
    signature: 'Œil de lune',
    pieceAccent: '#9db4ff',
    whitePiece: { fill: '#e8ecf4', stroke: '#11141d' },
    blackPiece: { fill: '#0f1219', stroke: '#9aa3b8' },
  },
  {
    id: 'modern',
    name: 'Modern',
    description: 'Géométrie contemporaine : facettes nettes et triangle signature.',
    light: '#e2e8f0', dark: '#334155', coord: '#475569', border: '#1e293b',
    selection: 'rgba(16, 185, 129, 0.3)', lastMove: 'rgba(16, 185, 129, 0.45)',
    highlight: '#10b981', check: 'rgba(239, 68, 68, 0.55)',
    legalDot: 'rgba(15, 23, 42, 0.35)', captureRing: 'rgba(16, 185, 129, 0.6)',
    pieceSet: 'geometric',
    signature: 'Roi facetté',
    pieceAccent: '#10b981',
    whitePiece: { fill: '#f8fafc', stroke: '#0f172a' },
    blackPiece: { fill: '#0f172a', stroke: '#e2e8f0' },
  },
  {
    id: 'paper',
    name: 'Paper',
    description: 'Papier ivoire et encre : hachures, trait irrégulier, tache signature.',
    light: '#fbf7ee', dark: '#ded3c0', coord: '#6b5c45', border: '#c9bca6',
    selection: 'rgba(0, 102, 204, 0.2)', lastMove: 'rgba(0, 102, 204, 0.28)',
    highlight: '#0066cc', check: 'rgba(200, 45, 45, 0.5)',
    legalDot: 'rgba(40, 30, 15, 0.35)', captureRing: 'rgba(0, 102, 204, 0.55)',
    pieceSet: 'paper',
    signature: 'Encre et hachures',
    pieceAccent: '#1d4ed8',
    whitePiece: { fill: '#fffdf8', stroke: '#2b2419' },
    blackPiece: { fill: '#241f18', stroke: '#f7f1e3' },
  },
  {
    id: 'aurora',
    name: 'Aurora',
    description: 'Nuit arctique : cristal bleu, pièces néo et étoile cyan.',
    light: '#e6f2fa', dark: '#243b55', coord: '#5b6b88', border: '#1f2a3d',
    selection: 'rgba(56, 189, 248, 0.32)', lastMove: 'rgba(56, 189, 248, 0.42)',
    highlight: '#38bdf8', check: 'rgba(248, 113, 113, 0.6)',
    legalDot: 'rgba(15, 23, 42, 0.35)', captureRing: 'rgba(56, 189, 248, 0.65)',
    pieceSet: 'aurora',
    signature: 'Cristal arctique',
    pieceAccent: '#38bdf8',
    whitePiece: { fill: '#f8fbff', stroke: '#1e293b' },
    blackPiece: { fill: '#0f172a', stroke: '#7dd3fc' },
  },
  {
    id: 'emeraude',
    name: 'Émeraude',
    description: 'Salle de velours : cases vert profond, pièces sculptées et éclat d’émeraude.',
    light: '#e9f3ea', dark: '#2f6b4f', coord: '#1e4636', border: '#17382b',
    selection: 'rgba(250, 204, 21, 0.4)', lastMove: 'rgba(52, 211, 153, 0.45)',
    highlight: '#10b981', check: 'rgba(239, 68, 68, 0.55)',
    legalDot: 'rgba(10, 40, 25, 0.32)', captureRing: 'rgba(239, 68, 68, 0.55)',
    pieceSet: 'emeraude',
    signature: 'Éclat d’émeraude',
    pieceAccent: '#34d399',
    whitePiece: { fill: '#f7fbf4', stroke: '#1c3a2b' },
    blackPiece: { fill: '#14261d', stroke: '#a7e3c3' },
  },
  {
    id: 'rosewood',
    name: 'Palissandre',
    description: 'Bois de rose et ivoire : pièces Staunton classiques, filet rosé et dame nacrée.',
    light: '#f3e3d6', dark: '#8a3f4a', coord: '#4a1f26', border: '#33141a',
    selection: 'rgba(251, 191, 36, 0.42)', lastMove: 'rgba(244, 114, 182, 0.45)',
    highlight: '#be123c', check: 'rgba(239, 68, 68, 0.55)',
    legalDot: 'rgba(60, 20, 25, 0.3)', captureRing: 'rgba(190, 18, 60, 0.55)',
    pieceSet: 'rosewood',
    signature: 'Filet de palissandre',
    pieceAccent: '#e0a3a3',
    whitePiece: { fill: '#fff6ef', stroke: '#4a1f26' },
    blackPiece: { fill: '#2a1014', stroke: '#f0c9c9' },
  },
  {
    id: 'givre',
    name: 'Givre',
    description: 'Hiver clair : cases bleu pâle, pièces au trait fin et flocon signature.',
    light: '#f0f8ff', dark: '#9fb8cf', coord: '#3b5268', border: '#5d7890',
    selection: 'rgba(56, 189, 248, 0.3)', lastMove: 'rgba(125, 211, 252, 0.42)',
    highlight: '#0ea5e9', check: 'rgba(239, 68, 68, 0.55)',
    legalDot: 'rgba(15, 40, 60, 0.32)', captureRing: 'rgba(14, 165, 233, 0.55)',
    pieceSet: 'givre',
    signature: 'Flocon de givre',
    pieceAccent: '#38bdf8',
    whitePiece: { fill: '#ffffff', stroke: '#1e3a4f' },
    blackPiece: { fill: '#172b3a', stroke: '#cfe8f7' },
  },
  {
    // Skin « Livius » : pièces SVG externes `public/pieces/livius/` — set
    // « livius » de kmar/chess_svg_piece_sets (Martin Sedlák, CC0/domaine
    // public, voir public/pieces/NOTICE.md). Les SVG ont leurs couleurs
    // baked : whitePiece/blackPiece ne teintent pas les pièces mais servent
    // aux coordonnées sur cases sombres.
    id: 'livius',
    name: 'Livius',
    description: 'Brun classique : cases chai et noyer, pièces SVG livius.',
    light: '#f0d9b5', dark: '#96603a', coord: '#5c3a21', border: '#8a5a33',
    selection: 'rgba(252, 211, 77, 0.45)', lastMove: 'rgba(245, 158, 11, 0.5)',
    highlight: '#7c3aed', check: 'rgba(239, 68, 68, 0.55)',
    legalDot: 'rgba(60, 35, 12, 0.3)', captureRing: 'rgba(185, 28, 28, 0.55)',
    pieceSet: 'livius',
    signature: 'Cavalier livius',
    pieceAccent: '#d9a45b',
    whitePiece: { fill: '#f8f2e4', stroke: '#3a2d1c' },
    blackPiece: { fill: '#26211b', stroke: '#0d0b08' },
  },
  {
    // Skin « Meridian » : pièces SVG externes `public/pieces/meridian/` — set
    // « meridian_shaded » de kmar/chess_svg_piece_sets (Martin Sedlák, CC0,
    // voir public/pieces/NOTICE.md), designs ombrés d’un journal de 1952.
    id: 'meridian',
    name: 'Meridian',
    description: 'Archive de 1952 : cases ivoire et vert patiné, pièces ombrées meridian.',
    light: '#e9e4d6', dark: '#5f6b57', coord: '#3d463a', border: '#4a5442',
    selection: 'rgba(201, 168, 106, 0.4)', lastMove: 'rgba(217, 164, 65, 0.5)',
    highlight: '#b45309', check: 'rgba(220, 38, 38, 0.55)',
    legalDot: 'rgba(30, 36, 28, 0.32)', captureRing: 'rgba(176, 58, 46, 0.55)',
    pieceSet: 'meridian',
    signature: 'Ombre meridian',
    pieceAccent: '#a06a12',
    whitePiece: { fill: '#f2eee2', stroke: '#2b2f26' },
    blackPiece: { fill: '#23271f', stroke: '#e9e4d6' },
  },
]

export function getSkin(id: string | undefined): BoardSkin {
  // 'apple' est l'ancien nom du skin 'luxe'
  const resolved = id === 'apple' ? 'luxe' : id
  return SKINS.find((s) => s.id === resolved) ?? SKINS[0]
}

export function skinFromBoardStyle(style?: BoardStyle): BoardSkin {
  if (!style) return SKINS[0]
  const match = SKINS.find((s) => s.light === style.light && s.dark === style.dark)
  return match ?? { ...SKINS[0], light: style.light, dark: style.dark }
}
