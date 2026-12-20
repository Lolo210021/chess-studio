interface Props {
  /** Millisecondes restantes */
  remainingMs: number | null
  active: boolean
  label: string
}

function fmt(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function Clock({ remainingMs, active, label }: Props) {
  const low = remainingMs != null && remainingMs < 30000 && active

  return (
    <div
      className="min-w-[64px] rounded-lg px-2.5 py-1 text-center font-mono text-[17px] font-semibold tabular-nums leading-tight transition-colors"
      style={{
        background: active ? 'var(--surface-3)' : 'var(--surface-2)',
        color: low ? 'var(--danger)' : active ? 'var(--text)' : 'var(--text-dim)',
        boxShadow: active ? 'inset 0 0 0 1px var(--border-strong)' : 'none',
      }}
      aria-label={`Horloge ${label} : ${remainingMs == null ? 'sans horloge' : fmt(remainingMs)}`}
    >
      {remainingMs == null ? '∞' : fmt(remainingMs)}
    </div>
  )
}
