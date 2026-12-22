import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PUZZLE_COUNTS } from '../data/puzzleCounts'
import { AnimatedHero } from '../components/home/AnimatedHero'
import { TiltHero } from '../components/home/TiltHero'
import { useStore } from '../store/useStore'
import { APP_VERSION } from '../lib/version'
import { SKINS } from '../lib/skins'
import { Icon, type IconName } from '../components/ui/Icon'
import type { Puzzle } from '../types'
import type { Chess as ChessType } from 'chess.js'

const LazyBoard = lazy(() => import('../components/board/Board').then((m) => ({ default: m.Board })))

/**
 * Accueil « produit » : Chess Studio se présente comme un système d’échecs
 * autonome. Les nouveautés sont mises en avant ici ; la pratique se fait
 * via la barre latérale.
 */

/**
 * Nombre de bots annoncés (vérifié : BOTS.length dans src/engine/index.ts).
 * Importer le barrel moteur depuis l'accueil tirait ses 61 profils, l'adaptateur
 * Stockfish et le client worker (+22 kB et +15 kB avant le premier écran) pour
 * n'afficher qu'un compteur. Le chiffre est donc tenu ici, à mettre en phase
 * avec BOTS ; la source unique idéale serait un module de données bots partagé.
 */
const BOT_COUNT = 61

interface Feature {
  to: string
  eyebrow: string
  title: string
  desc: string
  icon: IconName
}

const FEATURES: Feature[] = [
  { to: '/moteur', eyebrow: 'Nouveau · fusion des moteurs', title: 'Studio Engine 5', desc: 'Studio Engine et Stockfish répondent désormais au même contrat d\u2019analyse : score du point de vue des blancs, variantes racine en SAN et UCI, et un vrai multi-variantes Stockfish. Le chantier de fusion continue, mesure après mesure.', icon: 'bolt' },
  { to: '/jouer', eyebrow: 'Nouveau · bots humains', title: 'CX 1.1', desc: 'La famille CX se peaufine : variété d\u2019ouverture (plusieurs coups de théorie) et conscience de finale (plateau simplifié = moins d\u2019erreurs, meilleure vue des mats). Toujours imparfaits, jamais tricheurs — du Cadet (800) au Vétéran (1650).', icon: 'knight' },
  { to: '/arene', eyebrow: 'Moteur contre moteur', title: 'L’Arène', desc: `Faites s’affronter deux bots — Studio Engine contre Stockfish, ou n’importe quel duel de notre écurie de ${BOT_COUNT} bots.`, icon: 'trophy' },
  { to: '/analyse', eyebrow: 'Salon d’analyse', title: 'Maestro', desc: 'Classification des coups façon chess.com, variantes multi-lignes — désormais alimentées par le contrat unifié des deux moteurs —, moments critiques et bilan complet de vos parties.', icon: 'hat' },
  { to: '/enligne', eyebrow: 'Sans serveur', title: 'Jouer en ligne', desc: 'Un duel direct entre deux navigateurs : vos coups voyagent en pair-à-pair chiffré, rien ne passe par un serveur.', icon: 'globe' },
  { to: '/compte', eyebrow: 'À votre image', title: 'Votre compte', desc: 'Un compte local en quelques secondes, ou la connexion Google pour retrouver votre identité de joueur.', icon: 'user' },
  { to: '/parametres', eyebrow: 'Fait main', title: 'Skins & thèmes', desc: `${SKINS.length} collections d’échiquiers et de pièces assorties, mode clair et sombre dessinés séparément, trois sonorités et typographie de précision.`, icon: 'palette' },
]

export default function HomePage() {
  const games = useStore((s) => s.games)
  const stats = useStore((s) => s.stats)
  const custom = useStore((s) => s.customPuzzles)
  const dailyPuzzle = useStore((s) => s.settings.dailyPuzzle)
  const navigate = useNavigate()

  const successRate = stats.puzzles.attempted > 0 ? Math.round((stats.puzzles.solved / stats.puzzles.attempted) * 100) : 0
  const puzzleCount = PUZZLE_COUNTS.builtin + PUZZLE_COUNTS.generated + PUZZLE_COUNTS.extra + custom.length

  return (
    <div className="space-y-12 pb-6">
      {/* Hero produit */}
      <section className="home-hero grid items-center gap-10 pt-2 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:pt-6">
        <div className="home-hero-copy min-w-0">
          <p className="eyebrow">Chess Studio · v{APP_VERSION}</p>
          <h1 className="hero-title mt-2.5">
            L’atelier d’échecs<br />entièrement local.
          </h1>
          <p className="mt-5 max-w-[52ch] text-[15px] leading-relaxed text-[var(--text-soft)]">
            Jouez contre {BOT_COUNT} bots aux personnalités réelles, entraînez-vous sur {puzzleCount} problèmes,
            analysez comme un maître et affrontez d’autres moteurs. Tout vit dans votre navigateur :
            aucune donnée ne quitte votre machine.
          </p>

          <div className="home-hero-badges mt-4 flex flex-wrap gap-1.5">
            <span className="chip chip-accent">100 % local · 0 réseau</span>
            <span className="chip">{BOT_COUNT} bots</span>
            <span className="chip">{puzzleCount} puzzles</span>
          </div>

          <div className="home-hero-actions mt-7 flex flex-wrap items-center gap-2.5">
            <button className="btn-primary px-5 py-2.5" onClick={() => navigate('/jouer')}>
              <Icon name="swords" size={15} /> Jouer une partie
            </button>
            <button className="btn-secondary px-5 py-2.5" onClick={() => navigate('/puzzles')}>
              <Icon name="target" size={15} /> Explorer les puzzles
            </button>
          </div>

          <dl className="home-hero-stats mt-9 flex flex-wrap items-center gap-x-8 gap-y-3">
            <div>
              <dt className="label">Votre Elo</dt>
              <dd className="mono mt-0.5 text-[19px] font-semibold text-[var(--accent)]">{stats.rating}</dd>
            </div>
            <div>
              <dt className="label">Bilan</dt>
              <dd className="mt-0.5 text-[13px] text-[var(--text-soft)]">
                <span className="text-[var(--text)]">{stats.wins}</span> V ·{' '}
                <span className="text-[var(--text)]">{stats.losses}</span> D ·{' '}
                <span className="text-[var(--text)]">{stats.draws}</span> N
              </dd>
            </div>
            <div>
              <dt className="label">Archives</dt>
              <dd className="mt-0.5 text-[13px] text-[var(--text-soft)]">
                {games.length} partie{games.length > 1 ? 's' : ''}
                {custom.length > 0 ? ` · ${custom.length} puzzle${custom.length > 1 ? 's' : ''} perso` : ''}
              </dd>
            </div>
          </dl>
        </div>

        <div className="home-hero-visual mx-auto w-full max-w-[340px] pl-0 lg:max-w-[360px]">
          <TiltHero>
            <AnimatedHero />
          </TiltHero>
        </div>
      </section>

      {/* Puzzle du jour (fonction expérimentale, activée dans Paramètres). */}
      {dailyPuzzle && <DailyPuzzleCard />}

      {/* Carte CX : le bot humain de Chess Studio. */}
      <section aria-label="CX">
        <Link
          to="/jouer"
          className="card card-hover group flex flex-wrap items-center gap-5"
          style={{ background: 'var(--accent-soft)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' }}
          aria-label="CX — le bot humain : jeu imparfait, temps de réaction, erreurs"
        >
          <span
            className="grid h-14 w-14 shrink-0 place-items-center rounded-[14px] bg-[var(--accent)] text-[var(--accent-contrast)] shadow-lg"
            aria-hidden
          >
            <Icon name="user" size={26} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="eyebrow block">Jouer contre un « humain »</span>
            <span className="mt-0.5 block font-display text-[22px] font-semibold leading-tight">CX · 1.1</span>
            <span className="mt-1 block text-[13.5px] leading-relaxed text-[var(--text-soft)]">
              « Le meilleur coup n’est pas toujours celui qu’on joue. » — CX
            </span>
            <span className="mt-1 block text-[13.5px] leading-relaxed text-[var(--text-soft)]">
              CX est le bot humain de Chess Studio : il réagit avec un vrai temps de réflexion, commet des erreurs
              plausibles, choisit parfois le 2ᵉ ou 3ᵉ meilleur coup — et rate de temps en temps un mat en 1 évident.
              Contrairement à un moteur, il ne calcule pas parfaitement : du Cadet (800 Elo) au Vétéran (1650),
              il pense, hésite et agit comme un joueur en chair et en os — avec ses tempéraments : Sacrifice
              offre du matériel, Rempart verrouille, Flamme fonce sur le roi. En 1.1, il varie ses ouvertures
              et joue plus sûr quand la position s’épure.
            </span>
            <span className="mt-3 flex flex-wrap gap-1.5">
              <span className="chip chip-accent">Temps de réaction</span>
              <span className="chip">Erreurs plausibles</span>
              <span className="chip">Mats ratés</span>
            </span>
          </span>
          <span className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--accent)]" aria-hidden>
            <span className="hidden sm:inline">Affronter CX</span>
            <span className="transition-transform group-hover:translate-x-1">
              <Icon name="right" size={18} />
            </span>
          </span>
        </Link>
      </section>

      {/* Showcase des nouveautés */}
      <section aria-label="Nouveautés">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="section-title">Nouveautés</h2>
            <p className="mt-1 text-[13px] text-[var(--text-dim)]">Cette génération de Chess Studio.</p>
          </div>
          <Link to="/changelog" className="chip chip-accent transition-transform hover:-translate-y-px">
            <Icon name="book" size={11} /> Journal des versions
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Link key={f.to} to={f.to} className="card card-hover home-feature-card group flex flex-col">
              <div className="flex items-start justify-between">
                <span
                  className="grid h-9 w-9 place-items-center rounded-[10px]"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                  aria-hidden
                >
                  <Icon name={f.icon} size={18} />
                </span>
                <span className="text-[var(--text-dim)] opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden>
                  <Icon name="right" size={16} />
                </span>
              </div>
              <p className="eyebrow mt-3.5">{f.eyebrow}</p>
              <h3 className="mt-1 font-display text-[19px] font-semibold leading-tight">{f.title}</h3>
              <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-[var(--text-soft)]">{f.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Progression */}
      <section aria-label="Votre progression">
        <h2 className="section-title mb-4">Votre progression</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card">
            <p className="label">Elo local</p>
            <p className="stat-value mt-1.5">{stats.rating}</p>
            <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">Système local, K = 32</p>
          </div>
          <button className="card card-hover text-left" onClick={() => navigate('/puzzles')} aria-label="Voir les puzzles">
            <p className="label">Puzzles résolus</p>
            <p className="stat-value mt-1.5">
              {stats.puzzles.solved}
              {stats.puzzles.attempted > 0 && <span className="ml-2 font-sans text-[13px] font-medium text-[var(--text-dim)]">{successRate} %</span>}
            </p>
            <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">sur {stats.puzzles.attempted} tentative{stats.puzzles.attempted > 1 ? 's' : ''}</p>
          </button>
          <button className="card card-hover text-left" onClick={() => navigate('/bibliotheque')} aria-label="Voir la bibliothèque">
            <p className="label">Plus fort bot battu</p>
            <p className="stat-value mt-1.5">{stats.strongestBotBeaten != null ? `Niv. ${stats.strongestBotBeaten}` : '—'}</p>
            <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">{games.length} partie{games.length > 1 ? 's' : ''} archivée{games.length > 1 ? 's' : ''}</p>
          </button>
        </div>
      </section>

      <p className="text-center text-[12px] text-[var(--text-dim)]">
        « Chaque coup raconte une histoire. »
      </p>
    </div>
  )
}

/** Graine stable d'un jour UTC (AAAA-MM-JJ) pour choisir le puzzle du jour. */
function daySeed(date: Date): number {
  // Date UTC : tous les fuseaux horaires tirent le même puzzle le même jour.
  const key = date.toISOString().slice(0, 10)
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

const normalizeUci = (uci: string) => uci.replace(/[+#x]/g, '')

/**
 * Puzzle du jour : même position pour tous les joueurs le même jour, jouable
 * directement sur l'accueil. Les données de puzzles et l'échiquier sont
 * chargés à la demande pour ne pas alourdir le premier écran.
 */
function DailyPuzzleCard() {
  const settings = useStore((s) => s.settings)
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [fen, setFen] = useState('')
  const [step, setStep] = useState(0)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null)
  const [solved, setSolved] = useState(false)
  const [loading, setLoading] = useState(true)
  const gameRef = useRef<ChessType | null>(null)
  const busyRef = useRef(false)
  const todayLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

  useEffect(() => {
    let cancelled = false
    void Promise.all([import('../data/puzzles'), import('chess.js')])
      .then(([data, chess]) => {
        if (cancelled) return
        const list = data.BUILTIN_PUZZLES
        if (list.length === 0) {
          setLoading(false)
          return
        }
        const chosen = list[daySeed(new Date()) % list.length]
        gameRef.current = new chess.Chess(chosen.fen)
        setPuzzle(chosen)
        setFen(chosen.fen)
        setStep(0)
        setFeedback(null)
        setSolved(false)
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const handleMove = (uci: string) => {
    const current = puzzle
    const game = gameRef.current
    if (!current || !game || solved || busyRef.current) return
    const expected = normalizeUci(current.solution[step] ?? '')
    const accepted = uci === expected
      || (current.alternatives ?? []).some((alt) => normalizeUci(alt[step] ?? '') === uci)
    if (!accepted) {
      setFeedback({ kind: 'bad', text: 'Ce n’est pas le coup du jour. Réessayez.' })
      return
    }
    busyRef.current = true
    void import('../lib/chessUtils').then(({ tryMove }) => {
      const mv = tryMove(game, uci)
      if (!mv) {
        setFeedback({ kind: 'bad', text: 'Coup illégal.' })
        busyRef.current = false
        return
      }
      setFen(game.fen())
      const lastUserMove = step + 1 >= current.solution.length || step + 2 === current.solution.length
      if (lastUserMove) {
        setSolved(true)
        setStep((s) => s + 1)
        setFeedback({ kind: 'ok', text: 'Bravo — puzzle du jour résolu.' })
        busyRef.current = false
        return
      }
      const reply = normalizeUci(current.solution[step + 1] ?? '')
      if (reply) {
        const mv2 = tryMove(game, reply)
        if (mv2) setFen(game.fen())
      }
      setStep((s) => s + 2)
      setFeedback({ kind: 'ok', text: 'Correct ! Continuez la suite.' })
      busyRef.current = false
    }).catch(() => {
      busyRef.current = false
      setFeedback({ kind: 'bad', text: 'Impossible de charger la position.' })
    })
  }

  return (
    <section aria-label="Puzzle du jour" className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">Expérimental · Puzzle du jour</p>
          <h2 className="mt-1 font-display text-[22px] font-semibold leading-tight">
            {puzzle ? puzzle.title : 'Le problème du jour'}
          </h2>
          <p className="mt-1 text-[12.5px] text-[var(--text-dim)] first-letter:uppercase">{todayLabel}</p>
        </div>
        {puzzle && (
          <div className="flex flex-wrap gap-1.5">
            <span className="chip">{puzzle.theme}</span>
            <span className="chip">{puzzle.difficulty}</span>
            {solved && <span className="chip chip-accent">Résolu</span>}
          </div>
        )}
      </div>

      {loading ? (
        <p className="mt-4 text-[13px] text-[var(--text-dim)]" role="status">Chargement du puzzle du jour…</p>
      ) : !puzzle ? (
        <p className="mt-4 text-[13px] text-[var(--text-dim)]">Aucun puzzle disponible pour le moment.</p>
      ) : (
        <div className="mt-4 grid items-center gap-5 sm:grid-cols-[minmax(0,280px)_1fr]">
          <div className="mx-auto w-full max-w-[300px]">
            <Suspense fallback={<div className="skeleton aspect-square w-full rounded-xl" aria-hidden />}>
              <LazyBoard
                fen={fen}
                orientation={puzzle.turn === 'w' ? 'white' : 'black'}
                showCoordinates={settings.showCoordinates}
                showLegalMoves
                interactiveSides={solved ? [] : [puzzle.turn]}
                onMove={handleMove}
              />
            </Suspense>
          </div>
          <div className="min-w-0 space-y-2.5">
            <p className="text-[13px] leading-relaxed text-[var(--text-soft)]">{puzzle.description}</p>
            <p className="text-[12px] text-[var(--text-dim)]">
              {puzzle.turn === 'w' ? 'Trait aux Blancs.' : 'Trait aux Noirs.'} Même position pour tout le monde aujourd’hui (date UTC).
            </p>
            {feedback && (
              <p
                role="status"
                className="rounded-[10px] px-2.5 py-2 text-[12px]"
                style={{
                  background: feedback.kind === 'ok' ? 'var(--accent-soft)' : 'var(--surface-2)',
                  color: feedback.kind === 'ok' ? 'var(--accent)' : 'var(--danger)',
                  boxShadow: feedback.kind === 'ok' ? 'inset 0 0 0 1px var(--accent-line)' : 'inset 0 0 0 1px var(--border)',
                }}
              >
                {feedback.text}
              </p>
            )}
            <Link to="/puzzles" className="chip chip-accent inline-flex">
              <Icon name="target" size={11} /> Ouvrir les puzzles
            </Link>
          </div>
        </div>
      )}
    </section>
  )
}
