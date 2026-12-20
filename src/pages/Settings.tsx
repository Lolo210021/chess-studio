import { useStore } from '../store/useStore'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useState } from 'react'
import { useToast } from '../components/ui/Toast'
import { useEngineStatus } from '../hooks/useEngineStatus'
import { SKINS, getSkin } from '../lib/skins'
import { PieceGlyph } from '../components/board/pieces'
import { LEVEL_LABELS } from '../engine'
import { APP_VERSION, MAESTRO_VERSION } from '../lib/version'
import { STUDIO_ENGINE_VERSION as STUDIO_ENGINE_VERSION_IMPORT } from '../engine/studio/types'
import { KNOWN_ENGINES, detectEngine } from '../engine/externalEngines'
import type { KnownEngine } from '../engine/externalEngines'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'
import { ACCENTS, getAccent } from '../lib/accents'
import { COACHES, getCoach } from '../lib/coaches'
import { SOUND_THEMES } from '../lib/sounds'
import { AdvancedAISettings } from '../components/chat/AdvancedAISettings'
import { gameOpponentDescription, gameOpponentShort } from '../lib/gameSetup'

export default function SettingsPage() {
  const settings = useStore((s) => s.settings)
  const setSetting = useStore((s) => s.setSetting)
  const resetStats = useStore((s) => s.resetStats)
  const resetSettings = useStore((s) => s.resetSettings)
  const stats = useStore((s) => s.stats)
  const games = useStore((s) => s.games)
  const custom = useStore((s) => s.customPuzzles)
  const deleteGame = useStore((s) => s.deleteGame)
  const deletePuzzle = useStore((s) => s.deleteCustomPuzzle)
  const { notify } = useToast()
  const engineStatus = useEngineStatus()
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmSettingsReset, setConfirmSettingsReset] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'game' | 'puzzle'; id: string; label: string } | null>(null)
  const externalEngines = useStore((s) => s.externalEngines)
  const addExternalEngine = useStore((s) => s.addExternalEngine)
  const removeExternalEngine = useStore((s) => s.removeExternalEngine)
  const [detected, setDetected] = useState<Record<string, boolean | 'testing'>>({})
  const [customName, setCustomName] = useState('')
  const [customPath, setCustomPath] = useState('')

  const testKnown = async (e: KnownEngine) => {
    setDetected((d) => ({ ...d, [e.id]: 'testing' }))
    const ok = await detectEngine(e)
    setDetected((d) => ({ ...d, [e.id]: ok }))
    notify(ok ? `${e.name} détecté ✓` : `${e.name} non trouvé — déposez le worker dans public/engines/${e.id}/`, ok ? 'success' : 'error')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        eyebrow="Réglages"
        title="Paramètres"
        subtitle="Apparence, moteurs et données locales. Chaque changement s’applique immédiatement et reste sur cet appareil."
      />

      <section className="card space-y-3">
        <h3 className="label">Apparence</h3>
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="label">Style d’interface</p>
            <span className="chip">{settings.uiStyle === 'luxe' ? 'Luxe · Apple' : 'Classique · Atelier'}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Style d’interface">
            {([
              { id: 'studio', name: 'Classique', desc: 'Atelier éditorial : serif, laiton, matières chaudes.', accent: 'var(--accent)' },
              { id: 'luxe', name: 'Luxe', desc: 'Apple design system : SF, Apple Blue, squircles, noir/gris.', accent: '#0071e3' },
            ] as const).map((s) => {
              const active = settings.uiStyle === s.id
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    setSetting('uiStyle', s.id)
                    // Le pack Luxe inclut le plateau Apple par défaut ; un skin
                    // déjà choisi volontairement n'est pas écrasé.
                    if (s.id === 'luxe' && settings.boardSkin === 'classic') setSetting('boardSkin', 'luxe')
                  }}
                  aria-pressed={active}
                  className="group rounded-2xl p-2.5 text-left transition-all"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                    boxShadow: active ? 'inset 0 0 0 1px var(--accent-line)' : 'inset 0 0 0 1px transparent',
                  }}
                >
                  <div
                    className="mb-2 flex h-16 items-end gap-1.5 overflow-hidden rounded-xl p-2"
                    style={s.id === 'luxe'
                      ? { background: 'linear-gradient(145deg, #f5f5f7, #e8e8ed)', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.06)' }
                      : { background: 'linear-gradient(145deg, #171614, #0c0b0a)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.06)' }}
                    aria-hidden
                  >
                    <span className="h-7 flex-1 rounded-lg" style={{ background: s.id === 'luxe' ? 'rgba(255,255,255,.75)' : '#c9a86a33', boxShadow: s.id === 'luxe' ? '0 6px 16px rgba(0,0,0,.12)' : 'none' }} />
                    <span className="h-10 w-10 rounded-lg" style={{ background: s.id === 'luxe' ? '#fff' : '#c9a86a', boxShadow: s.id === 'luxe' ? '0 10px 24px rgba(0,0,0,.18)' : 'none' }} />
                    <span className="h-5 w-8 rounded-md" style={{ background: s.id === 'luxe' ? '#0a84ff' : '#f1eee7' }} />
                  </div>
                  <p className="flex items-center justify-between text-[12.5px] font-semibold">
                    {s.name}
                    {active && <span className="text-[var(--accent)]" aria-hidden><Icon name="check" size={13} /></span>}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--text-dim)]">{s.desc}</p>
                </button>
              )
            })}
          </div>
          <p className="mt-1.5 text-[11.5px] text-[var(--text-dim)]">
            {settings.uiStyle === 'luxe'
              ? 'Luxe suit le design system Apple : noir et gris clair, SF, Apple Blue, surfaces solides et squircles (courbure continue). Verre réservé à la navigation.'
              : 'Classique conserve l’identité Atelier : serif éditorial, surfaces opaques et accent laiton.'}
          </p>
        </div>
        <div>
          <p className="label mb-2">Thème</p>
          <div className="segmented w-full" role="group" aria-label="Thème">
            {([
              { id: 'clair', label: 'Clair', icon: 'sun' },
              { id: 'sombre', label: 'Sombre', icon: 'moon' },
              { id: 'auto', label: 'Auto', icon: 'monitor' },
            ] as const).map((t) => (
              <button key={t.id} className="flex flex-1 items-center justify-center gap-1.5" aria-pressed={settings.theme === t.id} onClick={() => setSetting('theme', t.id)}>
                <Icon name={t.icon} size={13} /> {t.label}
              </button>
            ))}
          </div>
          {settings.theme === 'auto' && <p className="mt-1.5 text-[11.5px] text-[var(--text-dim)]">Suit automatiquement la préférence système.</p>}
        </div>
        <div>
          <p className="label mb-2">Animations des pièces</p>
          <div className="segmented w-full" role="group" aria-label="Vitesse des animations">
            {([
              { id: 'douce', label: 'Douce' },
              { id: 'normale', label: 'Normale' },
              { id: 'rapide', label: 'Rapide' },
              { id: 'aucune', label: 'Aucune' },
            ] as const).map((a) => (
              <button key={a.id} className="flex-1" aria-pressed={settings.animationSpeed === a.id} onClick={() => setSetting('animationSpeed', a.id)}>
                {a.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11.5px] text-[var(--text-dim)]">La vitesse s’applique au glissement des pièces, pas à la durée de la partie.</p>
        </div>
        {settings.uiStyle === 'studio' ? (
          <div>
            <p className="label mb-2">Couleur d’accent</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Couleur d’accent">
              {ACCENTS.map((a) => {
                const active = (settings.accentColor ?? 'laiton') === a.id
                return (
                  <button
                    key={a.id}
                    aria-pressed={active}
                    onClick={() => setSetting('accentColor', a.id)}
                    className="flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-[12px] transition-colors"
                    style={{
                      background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                      color: active ? 'var(--accent)' : 'var(--text-soft)',
                      boxShadow: active ? 'inset 0 0 0 1px var(--accent-line)' : 'inset 0 0 0 1px transparent',
                    }}
                  >
                    <span
                      className="h-[15px] w-[15px] rounded-full"
                      style={{ background: a.dark.accent, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.18), 0 0 0 1px rgba(255,255,255,.06)' }}
                      aria-hidden
                    />
                    {a.name}
                    {active && <Icon name="check" size={11} />}
                  </button>
                )
              })}
            </div>
            <p className="mt-1.5 text-[11.5px] text-[var(--text-dim)]">{getAccent(settings.accentColor).description} Appliqué immédiatement, mémorisé sur cet appareil.</p>
          </div>
        ) : (
          <div className="rounded-xl px-3 py-2.5" style={{ background: 'var(--surface-2)' }}>
            <p className="text-[12.5px] font-semibold">Apple Blue · #0071e3</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--text-dim)]">
              Luxe suit le design system Apple : un seul accent chromatique, réservé aux actions.
              Les 12 accents personnalisés restent disponibles en style Classique.
            </p>
          </div>
        )}
        <div>
          <p className="label mb-2">Skin d’échiquier</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {SKINS.map((skin) => {
              const active = settings.boardSkin === skin.id
              return (
                <button
                  key={skin.id}
                  onClick={() => setSetting('boardSkin', skin.id)}
                  aria-pressed={active}
                  className="group rounded-xl p-2 text-left transition-transform hover:-translate-y-0.5"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                    boxShadow: active ? 'inset 0 0 0 1px var(--accent-line)' : 'inset 0 0 0 1px transparent',
                  }}
                >
                  <SkinPreview skin={skin} />
                  <p className="mt-2 flex items-center justify-between text-[12.5px] font-semibold">
                    {skin.name}
                    {active && <span className="text-[var(--accent)]" aria-hidden><Icon name="check" size={13} /></span>}
                  </p>
                  <p className="text-[10.5px] leading-snug text-[var(--text-dim)]">{skin.description}</p>
                  <p className="mt-1 text-[10px] font-semibold text-[var(--accent)]">Pièce signature · {skin.signature}</p>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-[11.5px] text-[var(--text-dim)]">Changer de skin ne modifie jamais la partie en cours. Chaque skin a ses pièces et sa pièce signature.</p>
          <PieceShowcase skin={getSkin(settings.boardSkin)} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="setting-default-orientation" className="text-[13px]">Orientation par défaut</label>
          <select id="setting-default-orientation" className="input w-auto py-1.5" value={settings.defaultOrientation} onChange={(e) => setSetting('defaultOrientation', e.target.value as never)}>
            <option value="white">Blancs en bas</option>
            <option value="black">Noirs en bas</option>
          </select>
        </div>
        <Toggle checked={settings.showCoordinates} onChange={(v) => setSetting('showCoordinates', v)} label="Afficher les coordonnées" />
        <Toggle checked={settings.showLegalMoves} onChange={(v) => setSetting('showLegalMoves', v)} label="Afficher les coups légaux" />
        <Toggle checked={settings.sounds} onChange={(v) => setSetting('sounds', v)} label="Sons" />
        <div>
          <p className="label mb-2">Sonorité</p>
          <div className="segmented w-full" role="group" aria-label="Sonorité">
            {SOUND_THEMES.map((t) => (
              <button
                key={t.id}
                className="flex-1"
                aria-pressed={settings.soundTheme === t.id}
                onClick={() => setSetting('soundTheme', t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11.5px] text-[var(--text-dim)]">
            {SOUND_THEMES.find((t) => t.id === settings.soundTheme)?.description} Appliquée aux coups, aux pendules et aux fins de partie.
          </p>
        </div>
        <Toggle checked={settings.clockSound} onChange={(v) => setSetting('clockSound', v)} label="Tic-tac de l’horloge dans les dix dernières secondes" />
        <Toggle checked={settings.autoFlip} onChange={(v) => setSetting('autoFlip', v)} label="Retourner le plateau automatiquement en mode Duo" />
      </section>

      <section className="card space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="label">Coach</h3>
            <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">Chaque coach joue et explique différemment. Modifiable aussi en pleine partie.</p>
          </div>
          <span className="chip">{getCoach(settings.coachId).name}</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {COACHES.map((c) => {
            const active = settings.coachId === c.id
            return (
              <button
                key={c.id}
                onClick={() => setSetting('coachId', c.id)}
                aria-pressed={active}
                className="rounded-xl p-2.5 text-left transition-colors"
                style={{
                  background: active ? `${c.color}16` : 'var(--surface-2)',
                  boxShadow: active ? `inset 0 0 0 1px ${c.color}55` : 'inset 0 0 0 1px transparent',
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px]" style={{ background: `${c.color}22`, color: c.color }} aria-hidden>
                    <Icon name={c.icon} size={14} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12.5px] font-semibold leading-tight">{c.name}</span>
                    <span className="block text-[10px] uppercase tracking-[0.08em]" style={{ color: c.color }}>{c.styleLabel}</span>
                  </span>
                  {active && <Icon name="check" size={13} />}
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-[var(--text-soft)]">{c.description}</p>
              </button>
            )
          })}
        </div>
      </section>

      <section className="card space-y-3">
        <h3 className="label">Moteurs open-source externes</h3>
        <p className="text-[13px] text-[var(--text-soft)]">
          Chess Studio charge ces moteurs UCI tels quels (aucun code fusionné).
          Placez le build WASM/JS du moteur dans <code className="rounded bg-[var(--surface-2)] px-1">public/engines/&lt;id&gt;/</code> puis testez-le.
          Chaque moteur reste sous sa propre licence.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {KNOWN_ENGINES.map((e) => {
            const added = externalEngines.some((x) => x.id === e.id)
            const status = detected[e.id]
            return (
              <div key={e.id} className="rounded-xl border border-[var(--border)] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{e.name}</span>
                  <span className="chip">{e.license}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--text-dim)]">{e.note}</p>
                <div className="mt-2 flex gap-2">
                  <Button variant="secondary" className="!px-2 !py-1 text-xs" onClick={() => testKnown(e)} disabled={status === 'testing'} aria-label={`Tester ${e.name}`}>
                    {status === 'testing' ? 'Test…' : status === true ? 'Détecté ✓' : status === false ? 'Absent ✗' : 'Tester'}
                  </Button>
                  {added ? (
                    <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => removeExternalEngine(e.id)}>Retirer</button>
                  ) : (
                    <Button variant="primary" className="!px-2 !py-1 text-xs" onClick={() => { addExternalEngine({ id: e.id, name: e.name, workerPath: `engines/${e.id}/${e.workerFile}` }); notify(`${e.name} ajouté.`, 'success') }}>
                      Ajouter
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <div className="flex flex-wrap items-end gap-2 border-t border-[var(--border)] pt-3">
          <div className="flex-1">
            <label htmlFor="custom-engine-name" className="text-xs text-[var(--text-dim)]">Nom</label>
            <input id="custom-engine-name" className="input mt-0.5" value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Mon moteur UCI" />
          </div>
          <div className="flex-1">
            <label htmlFor="custom-engine-path" className="text-xs text-[var(--text-dim)]">Chemin du worker (dans public/)</label>
            <input id="custom-engine-path" className="input mt-0.5 font-mono text-xs" value={customPath} onChange={(e) => setCustomPath(e.target.value)} placeholder="engines/mon-moteur/moteur.js" />
          </div>
          <Button variant="secondary" onClick={() => {
            if (!customName.trim() || !customPath.trim()) return
            addExternalEngine({ id: 'custom-' + Date.now(), name: customName.trim(), workerPath: customPath.trim() })
            setCustomName(''); setCustomPath('')
            notify('Moteur personnalisé ajouté.', 'success')
          }}>Ajouter un moteur personnalisé</Button>
        </div>
        {externalEngines.length > 0 && (
          <p className="text-xs text-[var(--text-dim)]">{externalEngines.length} moteur(s) activé(s) — utilisables dans l’Arène.</p>
        )}
      </section>

      <section className="card space-y-3">
        <h3 className="label">Jeu et analyse</h3>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="setting-default-bot-level" className="text-[13px]">Difficulté de bot par défaut</label>
          <select id="setting-default-bot-level" className="input w-auto py-1.5" value={settings.defaultBotLevel} onChange={(e) => setSetting('defaultBotLevel', Number(e.target.value))}>
            {LEVEL_LABELS.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
          </select>
        </div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="setting-analysis-depth" className="text-[13px]">Profondeur d’analyse</label>
          <input id="setting-analysis-depth" type="number" min={1} max={6} className="input w-20 py-1.5" value={settings.analysisDepth} onChange={(e) => setSetting('analysisDepth', Math.max(1, Math.min(6, Number(e.target.value) || 3)))} />
        </div>
        <Toggle checked={settings.showEvalBar} onChange={(v) => setSetting('showEvalBar', v)} label="Afficher la barre d’évaluation" />
        <Toggle checked={settings.confirmResign} onChange={(v) => setSetting('confirmResign', v)} label="Demander confirmation avant d’abandonner" />
        <p className="text-sm text-[var(--text-soft)]">Moteur actuel : {engineStatus.checking ? 'détection…' : engineStatus.displayName}</p>
      </section>

      <section className="card space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="label">Expérimentale</h3>
            <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">
              Modèle de synthèse local pour le résumé de fin de partie et l’explication du dernier coup, plus deux
              explorations : mode focus et puzzle du jour. Le chat des parties reste toujours assuré par la mini-IA
              locale, sans modèle de langage. Tout est désactivé par défaut.
            </p>
          </div>
          <span className="chip">
            {[
              settings.advancedAIEnabled,
              settings.advancedAIPostGameSummary,
              settings.advancedAIMoveExplanation,
              settings.focusMode,
              settings.dailyPuzzle,
            ].filter(Boolean).length} active(s)
          </span>
        </div>
        <AdvancedAISettings />
        <div
          className="space-y-2.5 rounded-xl p-3"
          style={{ background: 'var(--surface-2)', boxShadow: 'inset 0 0 0 1px var(--border)' }}
        >
          <p className="label">Autres explorations</p>
          <Toggle
            checked={settings.focusMode}
            onChange={(v) => setSetting('focusMode', v)}
            label="Mode focus pendant les parties"
          />
          <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">
            Masque la barre latérale, l’en-tête et le pied de page pendant une partie pour ne garder que
            l’échiquier, les joueurs et le panneau de discussion (résumé compris).
          </p>
          <Toggle
            checked={settings.dailyPuzzle}
            onChange={(v) => setSetting('dailyPuzzle', v)}
            label="Puzzle du jour sur l’accueil"
          />
          <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">
            Affiche sur l’accueil un puzzle choisi pour la journée (même position pour tous les joueurs ce jour-là)
            et jouable directement, sans quitter la page.
          </p>
        </div>
      </section>

      <section className="card space-y-2">
        <h3 className="label">À propos</h3>
        <p className="text-[13px] text-[var(--text-soft)]">
          Chess Studio <strong>v{APP_VERSION}</strong> · Maestro (analyse) v{MAESTRO_VERSION} ·
          Studio Engine v{STUDIO_ENGINE_VERSION_IMPORT} · Stockfish 10 (rapide)
        </p>
        <p className="text-xs text-[var(--text-dim)]">100 % local · <a className="underline" href="#/legal">Mentions légales, confidentialité et licences</a></p>
      </section>

      <section className="card space-y-3">
        <h3 className="label">Données locales</h3>
        <p className="text-sm text-[var(--text-soft)]">{games.length} partie(s) · {custom.length} puzzle(s) personnel(s) · {stats.gamesPlayed} partie(s) comptabilisée(s)</p>
        <div className="flex flex-wrap gap-2">
          {games.slice(0, 10).map((g) => (
            <button key={g.id} className="chip transition-colors hover:text-[var(--danger)]" onClick={() => setDeleteTarget({ kind: 'game', id: g.id, label: gameOpponentDescription(g) })} title={`Supprimer ${gameOpponentDescription(g)}`}>
              <Icon name="trash" size={11} /> {gameOpponentShort(g)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {custom.map((p) => (
            <button key={p.id} className="chip transition-colors hover:text-[var(--danger)]" onClick={() => setDeleteTarget({ kind: 'puzzle', id: p.id, label: `le puzzle « ${p.title} »` })} title={`Supprimer ${p.title}`}>
              <Icon name="trash" size={11} /> {p.title}
            </button>
          ))}
        </div>
        <Button variant="danger" onClick={() => setConfirmReset(true)}>Réinitialiser les statistiques</Button>
        <Button variant="secondary" onClick={() => setConfirmSettingsReset(true)}>Restaurer les paramètres par défaut</Button>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Réinitialiser les statistiques ?"
        message="Les statistiques (parties, puzzles, séries) seront remises à zéro. Les parties elles-mêmes seront conservées."
        confirmLabel="Réinitialiser"
        onConfirm={() => { resetStats(); setConfirmReset(false); notify('Statistiques réinitialisées.', 'success') }}
        onCancel={() => setConfirmReset(false)}
      />

      <ConfirmDialog
        open={confirmSettingsReset}
        title="Restaurer les paramètres par défaut ?"
        message="Tous les réglages d’apparence, de jeu, de sons et d’IA locale seront remis à leur valeur d’origine. Vos parties, puzzles et statistiques seront conservés."
        confirmLabel="Restaurer"
        onConfirm={() => { resetSettings(); setConfirmSettingsReset(false); notify('Paramètres restaurés.', 'success') }}
        onCancel={() => setConfirmSettingsReset(false)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Supprimer cet élément ?"
        message={deleteTarget ? `Cette action supprimera définitivement ${deleteTarget.label}.` : ''}
        confirmLabel="Supprimer"
        onConfirm={() => {
          if (!deleteTarget) return
          if (deleteTarget.kind === 'game') {
            deleteGame(deleteTarget.id)
            notify('Partie supprimée.', 'info')
          } else {
            deletePuzzle(deleteTarget.id)
            notify('Puzzle supprimé.', 'info')
          }
          setDeleteTarget(null)
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

function SkinPreview({ skin }: { skin: (typeof SKINS)[number] }) {
  const cells = Array.from({ length: 16 }, (_, i) => {
    const r = Math.floor(i / 4)
    const f = i % 4
    return (r + f) % 2 === 0
  })
  // mini plateau 4x4 avec six pièces pour montrer le jeu du skin
  const pieceAt = (i: number) => (i === 1 ? 'wq' : i === 3 ? 'wn' : i === 6 ? 'wb' : i === 9 ? 'bk' : i === 11 ? 'bn' : i === 14 ? 'bp' : null)
  return (
    <div className="grid grid-cols-4 overflow-hidden rounded-md" style={{ boxShadow: `inset 0 0 0 1px ${skin.border}` }} aria-hidden>
      {cells.map((isLight, i) => {
        const piece = pieceAt(i)
        return (
          <div key={i} className="relative aspect-square" style={{ backgroundColor: isLight ? skin.light : skin.dark }}>
            {piece && (
              <span className="block h-full w-full">
                <PieceGlyph
                  piece={piece}
                  colors={piece[0] === 'w' ? skin.whitePiece : skin.blackPiece}
                  pieceSet={skin.pieceSet}
                  accent={skin.pieceAccent}
                />
              </span>
            )}
            {i === 5 && <span className="absolute inset-0" style={{ backgroundColor: skin.selection }} />}
            {i === 10 && <span className="absolute inset-0" style={{ backgroundColor: skin.lastMove }} />}
          </div>
        )
      })}
    </div>
  )
}

/**
 * Vitrine des pièces du skin sélectionné : six pièces blanches et leurs
 * ornements signatures, pour voir immédiatement le travail du skin.
 */
function PieceShowcase({ skin }: { skin: (typeof SKINS)[number] }) {
  const pieces = ['wq', 'wk', 'wn', 'wr', 'wb', 'wp']
  return (
    <div className="panel mt-3 overflow-hidden">
      <div className="flex items-center justify-between px-3 pt-2.5">
        <p className="label">Pièces du skin</p>
        <span className="text-[10.5px] font-semibold text-[var(--accent)]">{skin.signature}</span>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-1 px-2 pb-2 pt-1">
        {pieces.map((piece) => (
          <span key={piece} className="block h-14 w-[13%] min-w-10">
            <PieceGlyph
              piece={piece}
              colors={skin.whitePiece}
              pieceSet={skin.pieceSet}
              accent={skin.pieceAccent}
            />
          </span>
        ))}
      </div>
    </div>
  )
}

/** Interrupteur sobre, accessible, commun aux réglages booléens. */
function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[13px]">{label}</span>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors"
        style={{ background: checked ? 'var(--accent)' : 'var(--surface-3)' }}
      >
        <span
          className="absolute top-[3px] h-4 w-4 rounded-full transition-all"
          style={{
            left: checked ? 19 : 3,
            background: checked ? 'var(--accent-contrast)' : 'var(--text-dim)',
          }}
          aria-hidden
        />
      </button>
    </div>
  )
}
