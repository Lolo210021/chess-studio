import type { MoveEvaluation } from '../../types'

interface Props {
  evals: MoveEvaluation[]
  currentPly: number
  onSelect: (ply: number) => void
}

/** Graphique d’évaluation avec aire dégradée et marqueurs de coups notables. */
export function EvalGraph({ evals, currentPly, onSelect }: Props) {
  const W = 600
  const H = 120
  const n = evals.length
  if (n === 0) {
    return (
      <div className="empty">
        <span className="text-[var(--text-dim)]" aria-hidden>∿</span>
        Analysez la partie pour afficher le graphique d’évaluation.
      </div>
    )
  }

  const clampCp = (cp: number) => Math.max(-800, Math.min(800, cp))
  const x = (i: number) => (i / Math.max(1, n - 1)) * (W - 20) + 10
  const y = (cp: number) => H / 2 - (clampCp(cp) / 800) * (H / 2 - 6)

  const points = evals.map((e, i) => `${x(i)},${y(e.evalAfterCp ?? 0)}`).join(' ')
  const colors: Record<string, string> = {
    brillant: '#2bb3a3', excellent: '#6f9fd8', meilleur: '#8fbf5a', bon: '#94a58b',
    theorie: '#b98a5f', imprecision: '#e6bd3c', erreur: '#e08b32', gaffe: '#cf5350',
    coupManque: '#cf5350', force: '#8a8a8a', inconnu: '#8a8a8a',
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl" style={{ background: 'var(--surface)' }} role="img" aria-label="Graphique d’évaluation">
      <defs>
        <linearGradient id="evalGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.45" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="var(--border)" strokeWidth="1" />
      <polygon points={`10,${H / 2} ${points} ${x(n - 1)},${H / 2}`} fill="url(#evalGrad)" />
      <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinejoin="round" />
      {evals.map((e, i) =>
        e.classification !== 'bon' && e.classification !== 'force' && e.classification !== 'inconnu' ? (
          <circle key={i} cx={x(i)} cy={y(e.evalAfterCp ?? 0)} r="4" fill={colors[e.classification]} stroke="var(--surface)" strokeWidth="1.5">
            <title>{`${e.san} : ${e.classification}`}</title>
          </circle>
        ) : null,
      )}
      {currentPly > 0 && currentPly <= n && (
        <line x1={x(currentPly - 1)} y1="0" x2={x(currentPly - 1)} y2={H} stroke="var(--text-soft)" strokeDasharray="3 3" opacity="0.6" />
      )}
      {evals.map((_, i) => (
        <rect key={i} x={x(i) - 5} y="0" width="10" height={H} fill="transparent" onClick={() => onSelect(i + 1)} className="cursor-pointer" />
      ))}
    </svg>
  )
}
