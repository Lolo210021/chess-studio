import { useState } from 'react'
import { pairRound, standings, type RecordedGame, type SwissPairing, type SwissPlayer, type SwissResult } from '../../lib/swiss'
import { newId } from '../../lib/chessUtils'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { useI18n } from '../../lib/i18n'

interface PendingRound {
  round: number
  pairings: SwissPairing[]
  byeId: string | null
  results: Record<string, SwissResult | undefined>
}

const pairKey = (p: SwissPairing) => `${p.whiteId}|${p.blackId}`

/**
 * Tournoi Swiss local : participants nommés, appariements automatiques sans
 * rematch, saisie des résultats à la main, classement avec Buchholz.
 * Les résultats ne sont jamais simulés : ils sont saisis par l'utilisateur.
 */
export function SwissPanel() {
  const { t } = useI18n()
  const [players, setPlayers] = useState<SwissPlayer[]>([])
  const [games, setGames] = useState<RecordedGame[]>([])
  const [name, setName] = useState('')
  const [pending, setPending] = useState<PendingRound | null>(null)

  const resultLabels: { value: SwissResult; label: string }[] = [
    { value: '1-0', label: t('swiss.result.whiteWins') },
    { value: '0-1', label: t('swiss.result.blackWins') },
    { value: '1/2-1/2', label: t('swiss.result.draw') },
  ]

  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? id
  const table = standings(players, games)
  const nextRound = games.reduce((max, g) => Math.max(max, g.round), 0) + 1

  const addPlayer = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    setPlayers((prev) => [...prev, { id: newId(), name: trimmed }])
    setName('')
  }

  const generateRound = () => {
    const { pairings, byeId } = pairRound(players, games)
    if (pairings.length === 0 && !byeId) return
    const results: Record<string, SwissResult | undefined> = {}
    for (const p of pairings) results[pairKey(p)] = undefined
    setPending({ round: nextRound, pairings, byeId, results })
  }

  const saveRound = () => {
    if (!pending) return
    const recorded: RecordedGame[] = pending.pairings.map((p) => ({
      round: pending.round,
      whiteId: p.whiteId,
      blackId: p.blackId,
      result: pending.results[pairKey(p)]!,
    }))
    if (pending.byeId) {
      recorded.push({ round: pending.round, whiteId: pending.byeId, blackId: null, result: '1-0' })
    }
    if (recorded.some((g) => g.blackId != null && !g.result)) return
    setGames((prev) => [...prev, ...recorded])
    setPending(null)
  }

  const allAnswered = pending !== null && pending.pairings.every((p) => pending.results[pairKey(p)])

  return (
    <div className="space-y-4">
      <section className="card">
        <h3 className="label mb-2">{t('swiss.participants')}</h3>
        <div className="flex gap-2">
          <input
            className="input flex-1"
            value={name}
            placeholder={t('swiss.namePlaceholder')}
            aria-label={t('swiss.nameAria')}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addPlayer() }}
          />
          <Button onClick={addPlayer} disabled={!name.trim()}><Icon name="plus" size={14} /> {t('swiss.add')}</Button>
        </div>
        {players.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t('swiss.participants')}>
            {players.map((p) => (
              <li key={p.id} className="chip">
                {p.name}
                <button
                  type="button"
                  className="ml-1 inline-flex"
                  aria-label={t('swiss.removeAria', { name: p.name })}
                  disabled={games.length > 0}
                  title={games.length > 0 ? t('swiss.resetToChange') : undefined}
                  onClick={() => setPlayers((prev) => prev.filter((x) => x.id !== p.id))}
                >
                  <Icon name="x" size={11} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11.5px] text-[var(--text-dim)]">
          {t('swiss.count', { count: players.length })} · {t('swiss.countNote')}
        </p>
      </section>

      <section className="card">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="label">{t('swiss.round', { round: nextRound })}</h3>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={generateRound}
              disabled={players.length < 2 || Boolean(pending)}
            >
              <Icon name="swords" size={14} /> {t('swiss.generate')}
            </Button>
            {pending && (
              <Button onClick={() => setPending(null)}>{t('swiss.cancel')}</Button>
            )}
          </div>
        </div>
        {players.length < 2 && (
          <p className="text-[12.5px] text-[var(--text-dim)]">{t('swiss.needTwo')}</p>
        )}

        {pending && (
          <div className="space-y-2">
            {pending.pairings.map((p) => (
              <div key={pairKey(p)} className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--border)] px-3 py-2">
                <span className="min-w-0 flex-1 text-[13px]">
                  <span className="font-semibold">{nameOf(p.whiteId)}</span>
                  <span className="text-[var(--text-dim)]"> ({t('swiss.blancs')}) vs </span>
                  <span className="font-semibold">{nameOf(p.blackId)}</span>
                  <span className="text-[var(--text-dim)]"> ({t('swiss.noirs')})</span>
                </span>
                <select
                  className="select w-auto py-1 text-xs"
                  aria-label={t('swiss.resultAria', { white: nameOf(p.whiteId), black: nameOf(p.blackId) })}
                  value={pending.results[pairKey(p)] ?? ''}
                  onChange={(e) => setPending((prev) => prev && ({
                    ...prev,
                    results: { ...prev.results, [pairKey(p)]: e.target.value ? e.target.value as SwissResult : undefined },
                  }))}
                >
                  <option value="">{t('swiss.resultPlaceholder')}</option>
                  {resultLabels.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
            ))}
            {pending.byeId && (
              <p className="rounded-[10px] px-3 py-2 text-[12.5px]" style={{ background: 'var(--accent-soft)' }}>
                {t('swiss.byePrefix')} <strong>{nameOf(pending.byeId)}</strong> {t('swiss.byeText')}
              </p>
            )}
            <Button variant="primary" onClick={saveRound} disabled={!allAnswered}>
              {t('swiss.saveRound', { round: pending.round })}
            </Button>
            {!allAnswered && <p className="text-[11.5px] text-[var(--text-dim)]">{t('swiss.answerAll')}</p>}
          </div>
        )}
      </section>

      <section className="card">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="label">{t('swiss.standings')}</h3>
          {games.length > 0 && (
            <Button className="text-xs" onClick={() => { setGames([]); setPending(null) }}>
              <Icon name="trash" size={12} /> {t('swiss.reset')}
            </Button>
          )}
        </div>
        {table.length === 0 ? (
          <p className="text-[12.5px] text-[var(--text-dim)]">{t('swiss.none')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="text-[10.5px] uppercase tracking-[0.1em] text-[var(--text-dim)]">
                <th className="py-1 pr-2">#</th>
                <th className="py-1 pr-2">{t('swiss.player')}</th>
                <th className="py-1 pr-2 text-right">{t('swiss.pts')}</th>
                <th className="py-1 pr-2 text-right" title={t('swiss.buchholzTitle')}>Buchholz</th>
                <th className="py-1 text-right">{t('swiss.jlvd')}</th>
              </tr>
            </thead>
            <tbody>
              {table.map((row, i) => (
                <tr key={row.id} className="border-t border-[var(--border)]">
                  <td className="py-1.5 pr-2 mono text-[var(--text-dim)]">{i + 1}</td>
                  <td className="py-1.5 pr-2 font-semibold">{row.name}</td>
                  <td className="py-1.5 pr-2 text-right mono">{row.points}</td>
                  <td className="py-1.5 pr-2 text-right mono text-[var(--text-dim)]">{row.buchholz}</td>
                  <td className="py-1.5 text-right mono text-[var(--text-dim)]">{row.played} · {row.wins} · {row.draws} · {row.losses}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>
    </div>
  )
}
