import { useState } from 'react'
import { Chess } from 'chess.js'
import { Button } from '../components/ui/Button'
import { useStore } from '../store/useStore'
import { useEngineStatus } from '../hooks/useEngineStatus'
import {
  StudioEngine,
  runBenchmark,
  runPersonalityComparison,
  runDepthScaling,
  STUDIO_ENGINE_VERSION,
  BENCHMARK_FENS,
} from '../engine/studio/engine'
import type { StudioBenchmark } from '../engine/studio/types'
import { PERSONALITY_LABELS, PERSONALITY_WEIGHTS } from '../engine/studio/types'
import type { Personality } from '../engine/studio/types'
import { MoveBadge } from '../components/analysis/MoveBadge'
import { Icon, type IconName } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'

/** Historique honnête du moteur (versions réellement livrées). */
/**
 * Historique honnête. Politique de versions :
 *  - « refaire le moteur »   → version MAJEURE (Studio Engine 2, 3…)
 *  - « améliorer le moteur » → version MINEURE (1.1, 1.2…)
 * Chaque changement de version est accompagné d'un backup versionné.
 */
const VERSIONS = [
  {
    version: '1.0.0',
    date: 'version courante',
    title: 'Architecture modulaire et personnalités',
    notes: [
      'Séparation évaluation / recherche / types / façade (src/engine/studio/)',
      '10 personnalités paramétrant réellement l’évaluation et l’ordonnancement',
      'Évaluation enrichie : pions passés, activité, pression, structure',
      'Mode benchmark mesuré : positions de référence, personnalités, montée en profondeur',
    ],
  },
  {
    version: '0.1.0 → 0.2.0',
    date: 'versions initiales',
    title: 'Moteur intégré de repli',
    notes: [
      'Minimax alpha-bêta + approfondissement itératif + quiescence',
      'Tables de cases simplifiées (PST), mobilité, paire de fous',
      'Exécution en Web Worker avec repli fil principal (file://)',
    ],
  },
]

const ARCHITECTURE = [
  { icon: 'balance', title: 'Évaluation', desc: 'evaluation.ts — score en centipawns, pondéré par les poids de personnalité (matériel, mobilité, centre, sécurité du roi, structure, activité, pression).' },
  { icon: 'target', title: 'Recherche', desc: 'search.ts — négamax alpha-bêta, approfondissement itératif, quiescence, ordonnancement des coups influencé par la personnalité.' },
  { icon: 'grid', title: 'Types & poids', desc: 'types.ts — EvalWeights, SearchTuning, 10 personnalités prédéfinies, résultats de benchmark.' },
  { icon: 'bolt', title: 'Façade', desc: 'engine.ts — implémente l’interface ChessEngine commune, benchmark mesuré, intégré aux analyses et aux bots via le worker.' },
  { icon: 'check', title: 'Légalité', desc: 'La génération de coups est déléguée à chess.js : Studio Engine ne peut jamais produire un coup illégal.' },
]

export default function StudioEnginePage() {
  void 0
  const settings = useStore((s) => s.settings)
  const engineStatus = useEngineStatus()
  const [bench, setBench] = useState<StudioBenchmark[] | null>(null)
  const [benchRunning, setBenchRunning] = useState(false)
  const [personality, setPersonality] = useState<Personality>('equilibre')
  const [benchTab, setBenchTab] = useState<'standard' | 'personalites' | 'profondeur'>('standard')
  const [comparison, setComparison] = useState<Awaited<ReturnType<typeof runPersonalityComparison>> | null>(null)
  const [compareRunning, setCompareRunning] = useState(false)
  const [compareDepth, setCompareDepth] = useState(3)
  const [scaling, setScaling] = useState<Awaited<ReturnType<typeof runDepthScaling>> | null>(null)
  const [scaleRunning, setScaleRunning] = useState(false)
  const [scaleDepth, setScaleDepth] = useState(5)

  // Espace d'analyse
  const [fen, setFen] = useState('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK1NR w KQkq - 0 1')
  const [depth, setDepth] = useState(4)
  const [analysis, setAnalysis] = useState<{ best: string; san: string; score: number; depth: number; nodes: number; timeMs: number; pv: string[] } | null>(null)
  const [analyzing, setAnalyzing] = useState(false)

  const studio = new StudioEngine()

  const startBenchmark = async () => {
    setBenchRunning(true)
    try {
      const results = await runBenchmark(studio, personality)
      setBench(results)
    } finally {
      setBenchRunning(false)
    }
  }

  const startComparison = async () => {
    setCompareRunning(true)
    try {
      setComparison(await runPersonalityComparison('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', compareDepth))
    } finally {
      setCompareRunning(false)
    }
  }

  const startScaling = async () => {
    setScaleRunning(true)
    try {
      setScaling(await runDepthScaling('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1', scaleDepth))
    } finally {
      setScaleRunning(false)
    }
  }

  const analyze = async () => {
    let g: Chess
    try {
      g = new Chess(fen.trim())
    } catch {
      setAnalysis(null)
      return
    }
    setAnalyzing(true)
    try {
      const t0 = performance.now()
      const res = await studio.getBestMove(g.fen(), { depth, timeMs: 6000 })
      const timeMs = Math.round(performance.now() - t0)
      const sanMove = res.bestMoveUci
        ? (() => {
            try { return g.move({ from: res.bestMoveUci!.slice(0, 2), to: res.bestMoveUci!.slice(2, 4), promotion: res.bestMoveUci![4] }).san } catch { return '?' }
          })()
        : '—'
      setAnalysis({ best: res.bestMoveUci ?? '—', san: sanMove, score: res.scoreCp ?? 0, depth: res.depth, nodes: res.nodes, timeMs, pv: res.pvSan })
    } finally {
      setAnalyzing(false)
    }
  }

  const totalNodes = bench?.reduce((a, b) => a + b.nodes, 0) ?? 0
  const totalMs = bench?.reduce((a, b) => a + b.timeMs, 0) ?? 0

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <PageHeader
        eyebrow="Moteur maison"
        title="Studio Engine"
        subtitle="Un moteur d’échecs conçu pour Chess Studio : évaluation paramétrable, recherche alpha-bêta, personnalités de jeu réelles. Stockfish rapide (WASM) assure l’analyse en direct et la revue de partie."
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="chip chip-accent">v{STUDIO_ENGINE_VERSION}</span>
            <span className="chip">Développement actif</span>
            <span className="chip">Web Worker</span>
          </div>
        }
      />

      {/* Capacités */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ARCHITECTURE.map((a) => (
          <div key={a.title} className="card">
            <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} aria-hidden><Icon name={a.icon as IconName} size={20} /></span>
            <h3 className="mt-2 text-[14px] font-semibold">{a.title}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-soft)]">{a.desc}</p>
          </div>
        ))}
        <div className="card">
          <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} aria-hidden><Icon name="compass" size={20} /></span>
          <h3 className="mt-2 font-semibold">Personnalités</h3>
          <ul className="mt-1 space-y-0.5 text-[13px] text-[var(--text-soft)]">
            {Object.entries(PERSONALITY_LABELS).map(([k, label]) => (
              <li key={k}>{label} <span className="text-[var(--text-dim)]">— attaque {PERSONALITY_WEIGHTS[k as Personality].attack}, bruit {PERSONALITY_WEIGHTS[k as Personality].noise}</span></li>
            ))}
          </ul>
        </div>
      </section>

      {/* MODE BENCHMARK */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="section-title text-[17px]">Mode benchmark</h3>
            <p className="text-xs text-[var(--text-dim)]">Trois mesures réelles : positions de référence, comparaison des personnalités, montée en profondeur.</p>
          </div>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          <div className="segmented" role="tablist" aria-label="Type de benchmark">
            <button aria-pressed={benchTab === 'standard'} onClick={() => setBenchTab('standard')}>Positions de référence</button>
            <button aria-pressed={benchTab === 'personalites'} onClick={() => setBenchTab('personalites')}>Personnalités</button>
            <button aria-pressed={benchTab === 'profondeur'} onClick={() => setBenchTab('profondeur')}>Montée en profondeur</button>
          </div>
        </div>

        {benchTab === 'standard' && (
          <>
            <p className="mb-3 text-[13px] text-[var(--text-soft)]">
              Aucune statistique fictive : les chiffres sont mesurés dans votre navigateur,
              sur {BENCHMARK_FENS.length} positions de référence. Personnalité :{' '}
              <select className="select ml-1 w-40" value={personality} onChange={(e) => setPersonality(e.target.value as Personality)} disabled={benchRunning}>
                {Object.entries(PERSONALITY_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </p>
            <div className="mb-3">
              <Button variant="primary" onClick={startBenchmark} disabled={benchRunning}>
                {benchRunning ? 'Mesure en cours…' : 'Lancer le benchmark'}
              </Button>
            </div>
        {bench && bench.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-dim)]">
                  <th className="py-1.5 pr-3">Position</th>
                  <th className="py-1.5 pr-3">Prof.</th>
                  <th className="py-1.5 pr-3">Nœuds</th>
                  <th className="py-1.5 pr-3">Temps</th>
                  <th className="py-1.5 pr-3">Nœuds/s</th>
                  <th className="py-1.5 pr-3">Meilleur coup</th>
                  <th className="py-1.5">Score</th>
                </tr>
              </thead>
              <tbody>
                {bench.map((b) => (
                  <tr key={b.fen} className="border-t border-[var(--border)]">
                    <td className="py-1.5 pr-3">{b.label}</td>
                    <td className="py-1.5 pr-3">{b.depth}</td>
                    <td className="py-1.5 pr-3">{b.nodes.toLocaleString('fr-FR')}</td>
                    <td className="py-1.5 pr-3">{b.timeMs} ms</td>
                    <td className="py-1.5 pr-3">{b.nodesPerSec.toLocaleString('fr-FR')}</td>
                    <td className="py-1.5 pr-3 font-mono">{b.bestMoveUci}</td>
                    <td className="py-1.5">{(b.scoreCp / 100).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-[var(--text-dim)]">
              Total : {totalNodes.toLocaleString('fr-FR')} nœuds en {totalMs} ms.
            </p>
          </div>
        )}
            {!bench && <p className="empty">Lancez le benchmark pour afficher des mesures réelles.</p>}
          </>
        )}

        {benchTab === 'personalites' && (
          <>
            <p className="mb-3 text-[13px] text-[var(--text-soft)]">
              Les 10 personnalités sont exécutées sur la même position (kiwipete, profondeur {compareDepth}) :
              nœuds explorés, temps et meilleur coup. Mesures réelles.
            </p>
            <div className="mb-3 flex items-center gap-2">
              <label className="text-[13px] text-[var(--text-soft)]">Profondeur</label>
              <input type="number" min={1} max={5} className="input w-20" value={compareDepth} onChange={(e) => setCompareDepth(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
              <Button variant="primary" onClick={startComparison} disabled={compareRunning}>
                {compareRunning ? 'Mesure en cours…' : 'Comparer'}
              </Button>
            </div>
            {comparison && (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="text-left text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-dim)]">
                      <th className="py-1.5 pr-3 font-medium">Personnalité</th>
                      <th className="py-1.5 pr-3">Nœuds</th>
                      <th className="py-1.5 pr-3">Temps</th>
                      <th className="py-1.5 pr-3">Nœuds/s</th>
                      <th className="py-1.5 pr-3">Meilleur coup</th>
                      <th className="py-1.5">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.map((c) => (
                      <tr key={c.personality} className="border-t border-[var(--border)]">
                        <td className="py-1.5 pr-3 font-medium">{c.personality}</td>
                        <td className="py-1.5 pr-3">{c.nodes.toLocaleString('fr-FR')}</td>
                        <td className="py-1.5 pr-3">{c.timeMs} ms</td>
                        <td className="py-1.5 pr-3">{c.nodesPerSec.toLocaleString('fr-FR')}</td>
                        <td className="py-1.5 pr-3 font-mono">{c.bestMoveUci}</td>
                        <td className="py-1.5">{(c.scoreCp / 100).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!comparison && <p className="empty">Lancez la comparaison pour afficher les mesures.</p>}
          </>
        )}

        {benchTab === 'profondeur' && (
          <>
            <p className="mb-3 text-[13px] text-[var(--text-soft)]">
              Coût exponentiel de la recherche : chaque profondeur est mesurée sur la position italienne.
              La mesure s’arrête au-delà de 3,5 s par profondeur.
            </p>
            <div className="mb-3 flex items-center gap-2">
              <label className="text-[13px] text-[var(--text-soft)]">Profondeur max</label>
              <input type="number" min={1} max={8} className="input w-20" value={scaleDepth} onChange={(e) => setScaleDepth(Math.max(1, Math.min(8, Number(e.target.value) || 5)))} />
              <Button variant="primary" onClick={startScaling} disabled={scaleRunning}>
                {scaleRunning ? 'Mesure en cours…' : 'Mesurer'}
              </Button>
            </div>
            {scaling && (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="text-left text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-dim)]">
                      <th className="py-1.5 pr-3">Profondeur</th>
                      <th className="py-1.5 pr-3">Nœuds</th>
                      <th className="py-1.5 pr-3">Temps</th>
                      <th className="py-1.5 pr-3">Nœuds/s</th>
                      <th className="py-1.5">Meilleur coup</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scaling.map((r) => (
                      <tr key={r.depth} className="border-t border-[var(--border)]">
                        <td className="py-1.5 pr-3 font-medium">{r.depth}</td>
                        <td className="py-1.5 pr-3">{r.nodes.toLocaleString('fr-FR')}</td>
                        <td className="py-1.5 pr-3">{r.timeMs} ms</td>
                        <td className="py-1.5 pr-3">{r.nodesPerSec.toLocaleString('fr-FR')}</td>
                        <td className="py-1.5 font-mono">{r.bestMoveUci}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!scaling && <p className="empty">Lancez la mesure pour afficher la montée en profondeur.</p>}
          </>
        )}
      </section>

      {/* Espace d'analyse */}
      <section className="card">
        <div className="card-header">
          <h3 className="section-title text-[17px]">Espace d’analyse</h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <input className="input font-mono text-xs" value={fen} onChange={(e) => setFen(e.target.value)} aria-label="FEN à analyser" />
          <div className="flex gap-2">
            <input type="number" min={1} max={8} className="input w-20" value={depth} onChange={(e) => setDepth(Math.max(1, Math.min(8, Number(e.target.value) || 4)))} aria-label="Profondeur" />
            <Button variant="primary" onClick={analyze} disabled={analyzing}>{analyzing ? 'Analyse…' : 'Analyser'}</Button>
          </div>
        </div>
        {analysis && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <MoveBadge classification={analysis.score >= 150 ? 'excellent' : analysis.score <= -150 ? 'gaffe' : 'bon'} size="sm" />
            <span className="font-mono text-sm">{analysis.best}</span>
            <span className="chip">SAN : {analysis.san}</span>
            <span className="chip">Score : {Math.abs(analysis.score) > 90000 ? `Mat en ${Math.max(1, Math.ceil((100000 - Math.abs(analysis.score)) / 2))}` : (analysis.score / 100).toFixed(2)}</span>
            <span className="chip">Profondeur : {analysis.depth}</span>
            <span className="chip">{analysis.nodes.toLocaleString('fr-FR')} nœuds · {analysis.timeMs} ms</span>
          </div>
        )}
      </section>

      {/* Historique des versions */}
      <section className="card">
        <div className="card-header">
          <h3 className="section-title text-[17px]">Historique des versions</h3>
        </div>
        <ol className="space-y-4">
          {VERSIONS.map((v) => (
            <li key={v.version} className="border-l-2 border-[var(--border)] pl-4">
              <p className="text-sm font-semibold">v{v.version} — {v.title}</p>
              <p className="text-xs text-[var(--text-dim)]">{v.date}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-[var(--text-soft)]">
                {v.notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      {/* Comparaison moteurs */}
      <section className="card">
        <div className="card-header">
          <h3 className="section-title text-[17px]">Moteurs disponibles</h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="panel p-3.5">
            <p className="font-semibold">Studio Engine v{STUDIO_ENGINE_VERSION}</p>
            <p className="mt-1 text-[13px] text-[var(--text-soft)]">
              Moteur maison. Alimente les bots Débutant → Avancé et sert de repli
              universel (fonctionne même en file:// sans worker).
            </p>
          </div>
          <div className="panel p-3.5">
            <p className="font-semibold">Stockfish rapide</p>
            <p className="mt-1 text-[13px] text-[var(--text-soft)]">
              Build WASM léger (≈360 Ko) chargé en Worker. Alimente les bots Expert → Maximum,
              l’analyse en direct et la revue de partie. État : {engineStatus.checking ? 'détection…' : engineStatus.stockfishAvailable ? 'disponible ✓' : 'non détecté (repli Studio Engine)'}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[var(--text-dim)]">
          Stockfish est utilisé comme moteur UCI indépendant : son code n’est pas
          fusionné dans Studio Engine. Toute redistribution modifiée de Stockfish
          resterait soumise à la GPL-3.0 ; Chess Studio l’appelle tel quel.
          L’interface indique toujours le moteur réellement utilisé ({settings.analysisDepth} coups
          de profondeur d’analyse par défaut).
        </p>
      </section>
    </div>
  )
}
