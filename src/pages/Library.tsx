import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { MoveBadge } from '../components/analysis/MoveBadge'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useToast } from '../components/ui/Toast'
import { GameReviewModal } from '../components/game/GameReviewModal'
import type { GameRecord, MoveEvaluation } from '../types'
import { gameModeOf } from '../lib/gameSetup'
import { useI18n } from '../lib/i18n'
import { exportAllPgn } from '../lib/sharing'
import { importedGameRecord, parsePgnGames } from '../lib/pgnImport'
import { newId } from '../lib/chessUtils'
import { analyzeFast } from '../engine'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'

/** Bibliothèque locale de parties : explorer, analyser, supprimer. */
export default function LibraryPage() {
  const { t, lang } = useI18n()
  const games = useStore((s) => s.games)
  const deleteGame = useStore((s) => s.deleteGame)
  const addGame = useStore((s) => s.addGame)
  const setCurrentGame = useStore((s) => s.setCurrentGame)
  const navigate = useNavigate()
  const { notify } = useToast()
  const [filter, setFilter] = useState<'toutes' | 'victoires' | 'defaites' | 'nulles' | 'analysées'>('toutes')
  const [toDelete, setToDelete] = useState<string | null>(null)
  const [reviewing, setReviewing] = useState<GameRecord | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  /** Import d'un fichier PGN (une ou plusieurs parties) dans la bibliothèque. */
  const onImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const imported = parsePgnGames(await file.text())
    let ok = 0
    for (const g of imported) {
      if (g.error || g.moves.length === 0) continue
      addGame(importedGameRecord(g, newId()))
      ok++
    }
    if (ok > 0) notify(t('library.toast.imported', { count: ok }), 'success')
    const ko = imported.length - ok
    if (ko > 0) notify(t('library.toast.importErrors', { count: ko }), 'error')
    if (ok === 0 && ko === 0) notify(t('library.toast.importNone'), 'error')
  }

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
        eyebrow={t('library.eyebrow')}
        title={t('library.title')}
        subtitle={t('library.subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".pgn,text/plain"
              className="hidden"
              aria-label={t('library.fileInputAria')}
              onChange={(e) => { void onImportFile(e) }}
            />
            <Button onClick={() => fileRef.current?.click()}>
              <Icon name="upload" size={13} /> {t('library.import')}
            </Button>
            {filtered.length > 0 && (
              <Button
                onClick={() => {
                  const { content, count } = exportAllPgn(filtered)
                  if (count === 0) { notify(t('library.toast.exportNone'), 'error'); return }
                  const blob = new Blob([content], { type: 'text/plain' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `chess-studio-${count}-parties.pgn`
                  a.click()
                  URL.revokeObjectURL(url)
                  notify(t('library.toast.exportAll', { count }), 'success')
                }}
              >
                <Icon name="download" size={13} /> {t('library.exportAll')}
              </Button>
            )}
            <span className="chip">{t('library.count', { count: games.length })}</span>
          </div>
        }
      />

      <div className="segmented" role="group" aria-label={t('library.filterAria')}>
        {(['toutes', 'victoires', 'defaites', 'nulles', 'analysées'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}>
            {t(`library.filter.${f === 'analysées' ? 'analysees' : f}`)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty py-12">
          <span className="text-[var(--accent)]" aria-hidden><Icon name="book" size={26} /></span>
          <p>{t('library.empty')}</p>
          <Button variant="primary" className="mt-1" onClick={() => navigate('/jouer')}>{t('library.emptyCta')}</Button>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((g) => {
            const won = g.result === g.playerColor
            const finished = g.result !== 'unfinished'
            const mode = gameModeOf(g)
            const isCorrespondence = g.botId === 'import' || g.botId === 'correspondance'
            const oppLabel = isCorrespondence
              ? t('library.opp.correspondance')
              : finished
                ? (mode === 'duo' ? t('library.opp.deuxJoueurs') : t('library.opp.vs', { name: g.botName }))
                : mode === 'duo' ? t('library.opp.duo') : t('library.opp.contre', { name: g.botName })
            const resultLabel = finished
              ? mode === 'duo'
                ? (g.result === 'draw' ? t('library.result.draw') : g.result === 'white' ? t('library.result.white') : t('library.result.black'))
                : (g.result === 'draw' ? t('library.result.nulle') : won ? t('library.result.victoire') : t('library.result.defaite'))
              : t('library.result.enCours')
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
                      <span className="truncate">{resultLabel} <span className="text-[var(--text-soft)]">{finished ? '· ' : ''}{oppLabel}</span></span>
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--text-dim)]">
                      {t('library.meta', { date: new Date(g.startedAt).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB'), moves: g.moves.length, tc: g.timeControl.label })}
                    </p>
                  </div>
                  <span className="chip shrink-0">{t(g.playerColor === 'white' ? 'library.blancs' : 'library.noirs')}</span>
                </div>

                {g.evalSummary && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-soft)]">
                    <span className="inline-flex items-center gap-1"><MoveBadge classification="gaffe" size="sm" /> {t('library.gaffes', { count: g.evalSummary.gaffes })}</span>
                    <span className="inline-flex items-center gap-1"><MoveBadge classification="erreur" size="sm" /> {g.evalSummary.erreurs}</span>
                    <span className="inline-flex items-center gap-1"><MoveBadge classification="imprecision" size="sm" /> {g.evalSummary.imprecisions}</span>
                    <span className="inline-flex items-center gap-1"><MoveBadge classification="brillant" size="sm" /> {g.evalSummary.brillants}</span>
                    <span>{t('library.avgLoss', { count: g.evalSummary.avgLossCp })}</span>
                  </div>
                )}

                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">

                  {g.result === 'unfinished' && g.moves.length > 0 && (
                    <Button className="text-xs" onClick={() => { setCurrentGame(g); navigate('/jouer') }}><Icon name="play" size={12} /> {t('library.rejouer')}</Button>
                  )}
                  {g.moves.length > 0 && (
                    <Button className="text-xs" onClick={() => setReviewing(g)}><Icon name="search" size={12} /> {t('library.analyser')}</Button>
                  )}
                  <Button className="text-xs" onClick={() => { try { void g.pgn } catch { /* noop */ }; const blob = new Blob([g.pgn || ''], { type: 'text/plain' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `partie-${g.id}.pgn`; a.click(); URL.revokeObjectURL(url); notify(t('library.toast.exported'), 'success') }}><Icon name="download" size={12} /> PGN</Button>
                  <button className="icon-btn ml-auto hover:text-[var(--danger)]" onClick={() => setToDelete(g.id)} data-tip={t('library.tipSupprimer')} aria-label={t('library.supprimerAria')}>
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
        title={t('library.confirm.title')}
        message={t('library.confirm.message')}
        confirmLabel={t('library.confirm.label')}
        onConfirm={() => { if (toDelete) { deleteGame(toDelete); notify(t('library.toast.deleted'), 'info') } setToDelete(null) }}
        onCancel={() => setToDelete(null)}
      />

      <GameReviewModal
        open={Boolean(reviewing)}
        moves={reviewing?.moves ?? []}
        startFen={reviewing?.startFen}
        analyze={async (fen) => {
          try {
            return await analyzeFast(fen, 200)
          } catch {
            return null
          }
        }}
        onSelectMove={() => setReviewing(null)}
        onClose={() => setReviewing(null)}
      />
    </div>
  )
}
