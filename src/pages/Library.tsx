import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { MoveBadge } from '../components/analysis/MoveBadge'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/Toast'
import type { MoveEvaluation } from '../types'
import { gameModeOf, gameOpponentShort } from '../lib/gameSetup'
import { exportAllPgn } from '../lib/sharing'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'

/** Bibliothèque locale de parties : explorer, analyser, supprimer. */
export default function LibraryPage() {
  const games = useStore((s) => s.games)
  const deleteGame = useStore((s) => s.deleteGame)
  const navigate = useNavigate()
  const { notify } = useToast()
  const [filter, setFilter] = useState<'toutes' | 'victoires' | 'defaites' | 'nulles' | 'analysées'>('toutes')
  const [toDelete, setToDelete] = useState<string | null>(null)

  const filtered = useMemo(() => {
    return games.filter((g) => {
      const won = g.result === g.playerColor
      const lost = g.result !== 'draw' && g.result !== 'unfinished' && !won
      switch (filter) {
        case 'victoires': return won
        case 'defaites': return lost
        case 'nulles': return g.result === 'draw'
        case 'analysées': return Boolean(g.evalSummary)
        default: return true
      }
    })
  }, [games, filter])

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Archives"
        title="Bibliothèque"
        subtitle="Vos parties restent sur cet appareil. Filtrez, rouvrez dans Maestro ou exportez le PGN."
        actions={
          <div className="flex items-center gap-2">
            {filtered.length > 0 && (
              <Button
                onClick={() => {
                  const { content, count } = exportAllPgn(filtered)
                  if (count === 0) { notify('Aucun PGN à exporter.', 'error'); return }
                  const blob = new Blob([content], { type: 'text/plain' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `chess-studio-${count}-parties.pgn`
                  a.click()
                  URL.revokeObjectURL(url)
                  notify(`${count} partie(s) exportée(s).`, 'success')
                }}
              >
                <Icon name="download" size={13} /> Tout exporter
              </Button>
            )}
            <span className="chip">{games.length} partie{games.length > 1 ? 's' : ''}</span>
          </div>
        }
      />

      <div className="segmented" role="group" aria-label="Filtrer les parties">
        {(['toutes', 'victoires', 'defaites', 'nulles', 'analysées'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}>
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty py-12">
          <span className="text-[var(--accent)]" aria-hidden><Icon name="book" size={26} /></span>
          <p>Aucune partie dans cette catégorie.</p>
          <Button variant="primary" className="mt-1" onClick={() => navigate('/jouer')}>Jouer une partie</Button>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((g) => {
            const won = g.result === g.playerColor
            const finished = g.result !== 'unfinished'
            const mode = gameModeOf(g)
            const resultLabel = finished
              ? mode === 'duo'
                ? (g.result === 'draw' ? 'Partie nulle' : g.result === 'white' ? 'Les blancs gagnent' : 'Les noirs gagnent')
                : (g.result === 'draw' ? 'Nulle' : won ? 'Victoire' : 'Défaite')
              : 'En cours'
            return (
              <div key={g.id} className="card card-hover flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-display text-[17px] font-semibold leading-tight">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ background: !finished ? 'var(--text-dim)' : g.result === 'draw' ? 'var(--warn)' : won ? 'var(--ok)' : 'var(--danger)' }}
                        aria-hidden
                      />
                      <span className="truncate">{resultLabel} <span className="text-[var(--text-soft)]">{finished ? '· ' : ''}{finished ? gameOpponentShort(g) : mode === 'duo' ? 'Duo' : mode === 'coach' ? `avec ${g.botName}` : `contre ${g.botName}`}</span></span>
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--text-dim)]">
                      {new Date(g.startedAt).toLocaleDateString('fr-FR')} · {g.moves.length} coups · {g.timeControl.label}
                    </p>
                  </div>
                  <span className="chip shrink-0">{g.playerColor === 'white' ? 'Blancs' : 'Noirs'}</span>
                </div>

                {g.evalSummary && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-soft)]">
                    <span className="inline-flex items-center gap-1"><MoveBadge classification="gaffe" size="sm" /> {g.evalSummary.gaffes} gaffe(s)</span>
                    <span className="inline-flex items-center gap-1"><MoveBadge classification="erreur" size="sm" /> {g.evalSummary.erreurs}</span>
                    <span className="inline-flex items-center gap-1"><MoveBadge classification="imprecision" size="sm" /> {g.evalSummary.imprecisions}</span>
                    <span className="inline-flex items-center gap-1"><MoveBadge classification="brillant" size="sm" /> {g.evalSummary.brillants}</span>
                    <span>· perte moy. {g.evalSummary.avgLossCp} cp</span>
                  </div>
                )}

                <div className="mt-auto flex items-center gap-1.5 pt-1">
                  <Button variant="primary" className="text-xs" onClick={() => navigate('/analyse', { state: { gameId: g.id } })}>Analyser</Button>
                  <Button className="text-xs" onClick={() => { try { void g.pgn } catch { /* noop */ }; const blob = new Blob([g.pgn || ''], { type: 'text/plain' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `partie-${g.id}.pgn`; a.click(); URL.revokeObjectURL(url); notify('PGN exporté.', 'success') }}><Icon name="download" size={12} /> PGN</Button>
                  <button className="icon-btn ml-auto hover:text-[var(--danger)]" onClick={() => setToDelete(g.id)} data-tip="Supprimer cette partie" aria-label="Supprimer cette partie">
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Supprimer la partie ?"
        message="Cette action est définitive : la partie et son bilan d’analyse seront perdus."
        confirmLabel="Supprimer"
        onConfirm={() => { if (toDelete) { deleteGame(toDelete); notify('Partie supprimée.', 'info') } setToDelete(null) }}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}
