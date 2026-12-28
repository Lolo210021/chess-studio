import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PUZZLE_COUNTS } from '../data/puzzleCounts'
import { AnimatedHero } from '../components/home/AnimatedHero'
import { TiltHero } from '../components/home/TiltHero'
import { useStore } from '../store/useStore'
import { APP_VERSION, APP_SHORT_NAME, APP_AUTHOR } from '../lib/version'
import { SKINS } from '../lib/skins'
import { Icon, type IconName } from '../components/ui/Icon'
import { useI18n } from '../lib/i18n'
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
 * Importer le barrel moteur depuis l'accueil tirait ses 60 profils, l'adaptateur
 * Stockfish et le client worker (+22 kB et +15 kB avant le premier écran) pour
 * n'afficher qu'un compteur. Le chiffre est donc tenu ici, à mettre en phase
 * avec BOTS ; la source unique idéale serait un module de données bots partagé.
 */
const BOT_COUNT = 60

interface Feature {
  to: string
  eyebrow: string
  title: string
  desc: string
  icon: IconName
}

export default function HomePage() {
  const { t } = useI18n()
  const games = useStore((s) => s.games)
  const stats = useStore((s) => s.stats)
  const custom = useStore((s) => s.customPuzzles)
  const dailyPuzzle = useStore((s) => s.settings.dailyPuzzle)
  const navigate = useNavigate()

  const successRate = stats.puzzles.attempted > 0 ? Math.round((stats.puzzles.solved / stats.puzzles.attempted) * 100) : 0
  const puzzleCount = PUZZLE_COUNTS.builtin + PUZZLE_COUNTS.generated + PUZZLE_COUNTS.extra + custom.length

  const features: Feature[] = [
    { to: '/moteur', eyebrow: t('home.f1.eyebrow'), title: t('home.f1.title'), desc: t('home.f1.desc'), icon: 'bolt' },
    { to: '/arene', eyebrow: t('home.f2.eyebrow'), title: t('home.f2.title'), desc: t('home.f2.desc', { bots: BOT_COUNT }), icon: 'trophy' },
    { to: '/enligne', eyebrow: t('home.f3.eyebrow'), title: t('home.f3.title'), desc: t('home.f3.desc'), icon: 'globe' },
    { to: '/compte', eyebrow: t('home.f4.eyebrow'), title: t('home.f4.title'), desc: t('home.f4.desc'), icon: 'user' },
    { to: '/parametres', eyebrow: t('home.f5.eyebrow'), title: t('home.f5.title'), desc: t('home.f5.desc', { count: SKINS.length }), icon: 'palette' },
    { to: '/entrainement', eyebrow: t('home.f6.eyebrow'), title: t('home.f6.title'), desc: t('home.f6.desc'), icon: 'chart' },
  ]

  return (
    <div className="space-y-12 pb-6">
      {/* Hero produit */}
      <section className="home-hero grid items-center gap-10 pt-2 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:pt-6">
        <div className="home-hero-copy min-w-0">
          <p className="eyebrow">{APP_SHORT_NAME} CHESS · v{APP_VERSION} · {t('app.experimental')}</p>
          <h1 className="hero-title mt-2.5">
            {t('home.hero.title1')}<br />{t('home.hero.title2')}
          </h1>
          <p className="mt-5 max-w-[52ch] text-[15px] leading-relaxed text-[var(--text-soft)]">
            {t('home.hero.desc', { bots: BOT_COUNT, puzzles: puzzleCount })}
          </p>

          <div className="home-hero-badges mt-4 flex flex-wrap gap-1.5">
            <span className="chip chip-accent">{t('home.hero.local')}</span>
            <span className="chip">{t('home.hero.bots', { count: BOT_COUNT })}</span>
            <span className="chip">{t('home.hero.puzzles', { count: puzzleCount })}</span>
          </div>

          <div className="home-hero-actions mt-7 flex flex-wrap items-center gap-2.5">
            <button className="btn-primary px-5 py-2.5" onClick={() => navigate('/jouer')}>
              <Icon name="swords" size={15} /> {t('app.cta.titre')}
            </button>
            <button className="btn-secondary px-5 py-2.5" onClick={() => navigate('/puzzles')}>
              <Icon name="target" size={15} /> {t('home.hero.explore')}
            </button>
          </div>

          <dl className="home-hero-stats mt-9 flex flex-wrap items-center gap-x-8 gap-y-3">
            <div>
              <dt className="label">{t('home.stat.elo')}</dt>
              <dd className="mono mt-0.5 text-[19px] font-semibold text-[var(--accent)]">{stats.rating}</dd>
            </div>
            <div>
              <dt className="label">{t('home.stat.bilan')}</dt>
              <dd className="mt-0.5 text-[13px] text-[var(--text-soft)]">
                <span className="text-[var(--text)]">{stats.wins}</span> {t('home.stat.v')} ·{' '}
                <span className="text-[var(--text)]">{stats.losses}</span> {t('home.stat.d')} ·{' '}
                <span className="text-[var(--text)]">{stats.draws}</span> {t('home.stat.n')}
              </dd>
            </div>
            <div>
              <dt className="label">{t('home.stat.archives')}</dt>
              <dd className="mt-0.5 text-[13px] text-[var(--text-soft)]">
                {t('home.stat.games', { count: games.length })}
                {custom.length > 0 ? t('home.stat.custom', { count: custom.length }) : ''}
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

      <section className="autonomy-panel card" aria-label={t('app.experimental')}>
        <div>
          <p className="eyebrow">{t('app.experimental')}</p>
          <h2 className="section-title mt-1">{t('home.autonomy.title')}</h2>
          <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-[var(--text-soft)]">{t('home.autonomy.desc')}</p>
        </div>
        <span className="autonomy-signature">{t('app.autonomy')} {APP_AUTHOR}</span>
      </section>

      {/* Puzzle du jour (fonction expérimentale, activée dans Paramètres). */}
      {dailyPuzzle && <DailyPuzzleCard />}

      {/* Showcase des nouveautés */}
      <section aria-label={t('home.news')}>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="section-title">{t('home.news')}</h2>
            <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('home.newsSub')}</p>
          </div>
          <Link to="/changelog" className="chip chip-accent transition-transform hover:-translate-y-px">
            <Icon name="book" size={11} /> {t('app.changelog')}
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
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
      <section aria-label={t('home.progress')}>
        <h2 className="section-title mb-4">{t('home.progress')}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card">
            <p className="label">{t('app.elo')}</p>
            <p className="stat-value mt-1.5">{stats.rating}</p>
            <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">{t('home.k32')}</p>
          </div>
          <button className="card card-hover text-left" onClick={() => navigate('/puzzles')} aria-label={t('home.viewPuzzles')}>
            <p className="label">{t('home.solved')}</p>
            <p className="stat-value mt-1.5">
              {stats.puzzles.solved}
              {stats.puzzles.attempted > 0 && <span className="ml-2 font-sans text-[13px] font-medium text-[var(--text-dim)]">{successRate} %</span>}
            </p>
            <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">{t('home.attempts', { count: stats.puzzles.attempted })}</p>
          </button>
          <button className="card card-hover text-left" onClick={() => navigate('/bibliotheque')} aria-label={t('home.viewLibrary')}>
            <p className="label">{t('home.strongest')}</p>
            <p className="stat-value mt-1.5">{stats.strongestBotBeaten != null ? t('home.level', { level: stats.strongestBotBeaten }) : '—'}</p>
            <p className="mt-1 text-[11.5px] text-[var(--text-dim)]">{t('home.archived', { count: games.length })}</p>
          </button>
        </div>
      </section>

      <p className="text-center text-[12px] text-[var(--text-dim)]">
        {t('home.quote')}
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
  const { t, lang } = useI18n()
  const settings = useStore((s) => s.settings)
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [fen, setFen] = useState('')
  const [step, setStep] = useState(0)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null)
  const [solved, setSolved] = useState(false)
  const [loading, setLoading] = useState(true)
  const gameRef = useRef<ChessType | null>(null)
  const busyRef = useRef(false)
  const todayLabel = new Date().toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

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
      setFeedback({ kind: 'bad', text: t('home.daily.wrong') })
      return
    }
    busyRef.current = true
    void import('../lib/chessUtils').then(({ tryMove }) => {
      const mv = tryMove(game, uci)
      if (!mv) {
        setFeedback({ kind: 'bad', text: t('home.daily.illegal') })
        busyRef.current = false
        return
      }
      setFen(game.fen())
      const lastUserMove = step + 1 >= current.solution.length || step + 2 === current.solution.length
      if (lastUserMove) {
        setSolved(true)
        setStep((s) => s + 1)
        setFeedback({ kind: 'ok', text: t('home.daily.solved') })
        busyRef.current = false
        return
      }
      const reply = normalizeUci(current.solution[step + 1] ?? '')
      if (reply) {
        const mv2 = tryMove(game, reply)
        if (mv2) setFen(game.fen())
      }
      setStep((s) => s + 2)
      setFeedback({ kind: 'ok', text: t('home.daily.correct') })
      busyRef.current = false
    }).catch(() => {
      busyRef.current = false
      setFeedback({ kind: 'bad', text: t('home.daily.loadError') })
    })
  }

  return (
    <section aria-label={t('home.daily.aria')} className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">{t('home.daily.eyebrow')}</p>
          <h2 className="mt-1 font-display text-[22px] font-semibold leading-tight">
            {puzzle ? puzzle.title : t('home.daily.title')}
          </h2>
          <p className="mt-1 text-[12.5px] text-[var(--text-dim)] first-letter:uppercase">{todayLabel}</p>
        </div>
        {puzzle && (
          <div className="flex flex-wrap gap-1.5">
            <span className="chip">{puzzle.theme}</span>
            <span className="chip">{puzzle.difficulty}</span>
            {solved && <span className="chip chip-accent">{t('home.daily.resolved')}</span>}
          </div>
        )}
      </div>

      {loading ? (
        <p className="mt-4 text-[13px] text-[var(--text-dim)]" role="status">{t('home.daily.loading')}</p>
      ) : !puzzle ? (
        <p className="mt-4 text-[13px] text-[var(--text-dim)]">{t('home.daily.empty')}</p>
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
              {puzzle.turn === 'w' ? t('home.daily.turnWhite') : t('home.daily.turnBlack')}{t('home.daily.samePosition')}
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
              <Icon name="target" size={11} /> {t('home.daily.open')}
            </Link>
          </div>
        </div>
      )}
    </section>
  )
}
