import { CLASSIFICATION_LABELS } from '../../lib/chessUtils'
import type { MoveClassification, MoveEvaluation } from '../../types'
import { Icon } from '../ui/Icon'

/**
 * Badges de coups au langage visuel classique des sites d’échecs : pastille colorée + symbole
 * (!!, !, ★, ✓, ?!, ?, ??, ✗) et livre pour la théorie. Les couleurs et les
 * formes suivent les habitudes des joueurs.
 */
const BADGES: Record<MoveClassification, { symbol: string; color: string; bg: string } | null> = {
  brillant: { symbol: '!!', color: '#2bb3a3', bg: 'rgba(43,179,163,.14)' },
  excellent: { symbol: '!', color: '#6f9fd8', bg: 'rgba(111,159,216,.14)' },
  meilleur: { symbol: '★', color: '#8fbf5a', bg: 'rgba(143,191,90,.14)' },
  bon: { symbol: '✓', color: '#94a58b', bg: 'transparent' },
  theorie: { symbol: 'book', color: '#b98a5f', bg: 'rgba(185,138,95,.16)' },
  imprecision: { symbol: '?!', color: '#e6bd3c', bg: 'rgba(230,189,60,.14)' },
  erreur: { symbol: '?', color: '#e08b32', bg: 'rgba(224,139,50,.14)' },
  gaffe: { symbol: '??', color: '#cf5350', bg: 'rgba(207,83,80,.16)' },
  coupManque: { symbol: '✗', color: '#cf5350', bg: 'rgba(207,83,80,.14)' },
  force: { symbol: '⇒', color: '#8a8a8a', bg: 'rgba(138,138,138,.12)' },
  inconnu: null,
}

export function MoveBadge({ classification, size = 'md' }: { classification: MoveClassification; size?: 'sm' | 'md' }) {
  const badge = BADGES[classification]
  if (!badge) return <span className="text-[var(--text-dim)]">—</span>
  const cls = size === 'sm' ? 'h-[16px] min-w-[16px] text-[9px]' : 'h-[20px] min-w-[20px] text-[10.5px]'
  return (
    <span
      title={CLASSIFICATION_LABELS[classification]}
      aria-label={CLASSIFICATION_LABELS[classification]}
      className={`badge inline-flex shrink-0 items-center justify-center rounded-full font-bold leading-none ${cls}`}
      style={{ color: badge.color, backgroundColor: badge.bg, border: `1px solid ${badge.color}55` }}
    >
      {badge.symbol === 'book' ? <Icon name="book" size={size === 'sm' ? 10 : 12} /> : badge.symbol}
    </span>
  )
}

/** Légende complète des classements de la revue de partie. */
export function BadgeLegend() {
  const classes: MoveClassification[] = ['brillant', 'excellent', 'meilleur', 'bon', 'theorie', 'imprecision', 'erreur', 'gaffe', 'coupManque', 'force']
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[var(--text-dim)]" aria-label="Légende des badges">
      {classes.map((c) => (
        <span key={c} className="flex items-center gap-1">
          <MoveBadge classification={c} size="sm" /> {CLASSIFICATION_LABELS[c].replace(/(!+|\?+|✓|★|✗)$/, '').trim()}
        </span>
      ))}
    </div>
  )
}

/** Compteur compact d'un camp, façon rapport d'analyse. */
export function ClassificationCount({ classification, count }: { classification: MoveClassification; count: number }) {
  if (count <= 0) return null
  return (
    <div className="flex items-center justify-between gap-2 text-[12px]">
      <span className="flex items-center gap-1.5 text-[var(--text-soft)]">
        <MoveBadge classification={classification} size="sm" />
        {CLASSIFICATION_LABELS[classification].replace(/(!+|\?+|✓|★|✗)$/, '').trim()}
      </span>
      <span className="mono font-semibold">{count}</span>
    </div>
  )
}

export type { MoveEvaluation }
