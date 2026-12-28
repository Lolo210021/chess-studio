import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, BookOpen, BrainCircuit, ChartNoAxesColumnIncreasing, Command, Sparkles, Swords, Target, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PUZZLE_COUNTS } from '../data/puzzleCounts'
import { useStore } from '../store/useStore'
import { APP_VERSION, APP_AUTHOR, APP_CODENAME } from '../lib/version'
import { useI18n } from '../lib/i18n'
import { AutonomyVisual } from '../components/autonomy/AutonomyVisual'
import { DailyPuzzleCard } from '../components/home/DailyPuzzleCard'

const BOT_COUNT = 60

interface DashboardAction {
  to: string
  icon: LucideIcon
  title: string
  description: string
  index: string
}

/** Nouveau dashboard AUTONOMY//OS : navigation par mission, pas par pages classiques. */
export default function HomePage() {
  const { t, lang } = useI18n()
  const games = useStore((s) => s.games)
  const stats = useStore((s) => s.stats)
  const custom = useStore((s) => s.customPuzzles)
  const dailyPuzzle = useStore((s) => s.settings.dailyPuzzle)
  const reduceMotion = useReducedMotion()
  const puzzleCount = PUZZLE_COUNTS.builtin + PUZZLE_COUNTS.generated + PUZZLE_COUNTS.extra + custom.length
  const successRate = stats.puzzles.attempted > 0 ? Math.round((stats.puzzles.solved / stats.puzzles.attempted) * 100) : 0

  const copy = lang === 'fr' ? {
    eyebrow: 'AUTONOMY//OS · EXPÉRIMENTAL',
    title1: 'JOUE.',
    title2: 'TRANSFORME.',
    description: 'Un laboratoire d’échecs qui ne ressemble à aucun autre : analyse, entraînement et création dans une interface pensée comme un cockpit.',
    playTitle: 'Jouer une partie',
    playDescription: '60 bots, duos et parties en ligne. Entre dans la arène.',
    trainTitle: 'Entraînement adaptatif',
    trainDescription: 'Des puzzles choisis à partir de tes erreurs, pas au hasard.',
    analyzeTitle: 'Laboratoire d’analyse',
    analyzeDescription: 'Explore les lignes, les motifs et les moments décisifs.',
    statsTitle: 'TELEMETRIE LOCALE',
    labTitle: 'EXPERIMENTAL LAB',
    labDescription: 'Cette refonte a été conçue en autonomie. Les animations, la navigation et les assets open source font partie du laboratoire.',
    rating: 'Elo local',
    solved: 'Puzzles résolus',
    archives: 'Parties archivées',
    openLibrary: 'Ouvrir la bibliothèque',
  } : {
    eyebrow: 'AUTONOMY//OS · EXPERIMENTAL',
    title1: 'PLAY.',
    title2: 'TRANSFORM.',
    description: 'A chess laboratory unlike any other: analysis, training and creation inside a cockpit-inspired interface.',
    playTitle: 'Play a game',
    playDescription: '60 bots, duos and online games. Enter the arena.',
    trainTitle: 'Adaptive training',
    trainDescription: 'Puzzles chosen from your mistakes, not at random.',
    analyzeTitle: 'Analysis lab',
    analyzeDescription: 'Explore lines, patterns and decisive moments.',
    statsTitle: 'LOCAL TELEMETRY',
    labTitle: 'EXPERIMENTAL LAB',
    labDescription: 'This interface was autonomously designed. Animations, navigation and open-source assets are part of the lab.',
    rating: 'Local rating',
    solved: 'Puzzles solved',
    archives: 'Archived games',
    openLibrary: 'Open library',
  }

  const actions: DashboardAction[] = [
    { to: '/jouer', icon: Swords, title: copy.playTitle, description: copy.playDescription, index: '01' },
    { to: '/entrainement', icon: ChartNoAxesColumnIncreasing, title: copy.trainTitle, description: copy.trainDescription, index: '02' },
    { to: '/analyse', icon: BrainCircuit, title: copy.analyzeTitle, description: copy.analyzeDescription, index: '03' },
  ]

  const enter = (delay: number) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : delay },
  })

  return (
    <div className="autonomy-dashboard">
      <section className="autonomy-hero">
        <motion.div className="autonomy-hero-copy" {...enter(0)}>
          <p className="autonomy-eyebrow"><span className="autonomy-status-dot" />{copy.eyebrow}</p>
          <h1>{copy.title1}<br /><span>{copy.title2}</span></h1>
          <p className="autonomy-hero-description">{copy.description}</p>
          <div className="autonomy-hero-actions">
            <Link to="/jouer" className="autonomy-cta"><Swords size={17} />{t('app.cta.titre')}<ArrowUpRight size={16} /></Link>
            <Link to="/analyse" className="autonomy-secondary"><BrainCircuit size={16} />{lang === 'fr' ? 'Explorer le lab' : 'Explore the lab'}</Link>
          </div>
          <div className="autonomy-hero-meta">
            <span><strong>{stats.rating}</strong> ELO</span><span><strong>{puzzleCount}</strong> PUZZLES</span><span><strong>{BOT_COUNT}</strong> BOTS</span>
            <span className="autonomy-command-hint"><Command size={13} /> CMD K</span>
          </div>
        </motion.div>
        <motion.div className="autonomy-hero-visual" {...enter(0.12)}><AutonomyVisual /></motion.div>
      </section>

      <section className="autonomy-action-grid" aria-label={lang === 'fr' ? 'Actions principales' : 'Main actions'}>
        {actions.map((action, index) => {
          const Icon = action.icon
          return (
            <motion.div key={action.to} {...enter(0.18 + index * 0.08)}>
              <Link to={action.to} className="autonomy-action-card">
                <div className="autonomy-action-top"><span className="autonomy-action-icon"><Icon size={21} /></span><span className="autonomy-action-index">{action.index}</span></div>
                <h2>{action.title}</h2><p>{action.description}</p>
                <span className="autonomy-action-link">{lang === 'fr' ? 'OUVRIR' : 'OPEN'}<ArrowUpRight size={14} /></span>
              </Link>
            </motion.div>
          )
        })}
      </section>

      <section className="autonomy-bottom-grid">
        <motion.div className="autonomy-stats-panel" {...enter(0.35)}>
          <div className="autonomy-panel-heading"><span>{copy.statsTitle}</span><span className="autonomy-status-dot" /></div>
          <div className="autonomy-stats-grid">
            <div><strong>{stats.rating}</strong><span>{copy.rating}</span></div>
            <div><strong>{stats.puzzles.solved}</strong><span>{copy.solved}{stats.puzzles.attempted > 0 ? ` · ${successRate}%` : ''}</span></div>
            <div><strong>{games.length}</strong><span>{copy.archives}</span></div>
          </div>
          <Link to="/bibliotheque" className="autonomy-text-link"><BookOpen size={14} />{copy.openLibrary}<ArrowUpRight size={13} /></Link>
        </motion.div>
        <motion.div className="autonomy-lab-panel" {...enter(0.42)}>
          <span className="autonomy-lab-icon"><Sparkles size={20} /></span>
          <div><p className="autonomy-eyebrow">{copy.labTitle}</p><h2>{t('home.autonomy.title')}</h2><p>{copy.labDescription}</p><span className="autonomy-signature">by {APP_AUTHOR} · v{APP_VERSION} · {APP_CODENAME}</span></div>
        </motion.div>
      </section>

      {dailyPuzzle && <DailyPuzzleCard />}
      <p className="autonomy-dashboard-footnote">{t('home.quote')}</p>
    </div>
  )
}
