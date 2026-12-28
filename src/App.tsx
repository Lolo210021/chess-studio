import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ToastProvider } from './components/ui/Toast'
import { useStore } from './store/useStore'
import { Suspense, useEffect, useState } from 'react'
import type { ThemeMode } from './types'
import { APP_VERSION, APP_CODENAME, APP_AUTHOR } from './lib/version'
import { applyAccent } from './lib/accents'
import { useI18n } from './lib/i18n'
import { CommandPalette } from './components/autonomy/CommandPalette'
import {
  BookOpen, BrainCircuit, ChartNoAxesColumnIncreasing, Command, Globe, House,
  Menu, Search, Settings, Sparkles, Swords, Target, Trophy, User, X,
  type LucideIcon,
} from 'lucide-react'

interface RailItem {
  to: string
  labelKey: string
  icon: LucideIcon
}

const RAIL_ITEMS: RailItem[] = [
  { to: '/', labelKey: 'app.nav.accueil', icon: House },
  { to: '/jouer', labelKey: 'app.nav.jouer', icon: Swords },
  { to: '/puzzles', labelKey: 'app.nav.puzzles', icon: Target },
  { to: '/entrainement', labelKey: 'app.nav.entrainement', icon: ChartNoAxesColumnIncreasing },
  { to: '/analyse', labelKey: 'app.nav.analyse', icon: BrainCircuit },
  { to: '/arene', labelKey: 'app.nav.arene', icon: Trophy },
  { to: '/bibliotheque', labelKey: 'app.nav.bibliotheque', icon: BookOpen },
  { to: '/enligne', labelKey: 'app.nav.enligne', icon: Globe },
]

const MOBILE_ITEMS = RAIL_ITEMS.slice(0, 4)

/** Résout le mode 'auto' selon la préférence système. */
export function resolveTheme(mode: ThemeMode): 'sombre' | 'clair' {
  if (mode === 'auto') {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches ? 'clair' : 'sombre'
  }
  return mode
}

function applyAppearance(theme: ThemeMode, accentColor: string) {
  const root = document.documentElement
  const mode = resolveTheme(theme)
  root.classList.add('theme-switching')
  root.classList.toggle('dark', mode === 'sombre')
  applyAccent(accentColor, mode)
  window.setTimeout(() => root.classList.remove('theme-switching'), 320)
}

const PageFallback = () => {
  const { t } = useI18n()
  return <div className="autonomy-page-fallback" role="status"><span className="autonomy-status-dot" />{t('app.chargement')}</div>
}

export default function App() {
  const { t } = useI18n()
  const settings = useStore((s) => s.settings)
  const rating = useStore((s) => s.stats.rating)
  const account = useStore((s) => s.account)
  const setSetting = useStore((s) => s.setSetting)
  const [menuOpen, setMenuOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    document.documentElement.dataset.anim = settings.animationSpeed
  }, [settings.animationSpeed])

  useEffect(() => {
    applyAppearance(settings.theme, settings.accentColor)
    if (settings.theme !== 'auto') return
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const onChange = () => applyAppearance('auto', settings.accentColor)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [settings.theme, settings.accentColor])

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((open) => !open)
      }
      if (event.key === 'Escape') {
        setCommandOpen(false)
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const currentItem = RAIL_ITEMS.find((item) => item.to === location.pathname)

  return (
    <ToastProvider>
      <div className="autonomy-app">
        <aside className="autonomy-rail" aria-label={t('app.aria.nav')}>
          <NavLink to="/" className="autonomy-brand" aria-label={t('app.aria.accueil')}>
            <span className="autonomy-logo"><BrainCircuit size={22} /></span>
            <span className="autonomy-brand-copy"><strong>AUTONOMY<span>//OS</span></strong><small>CHESS LAB</small></span>
          </NavLink>
          <div className="autonomy-rail-status"><span className="autonomy-status-dot" /><span>LOCAL SESSION</span></div>
          <nav className="autonomy-rail-nav">
            {RAIL_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => `autonomy-rail-link ${isActive ? 'active' : ''}`}>
                  <Icon size={17} />
                  <span>{t(item.labelKey)}</span>
                </NavLink>
              )
            })}
          </nav>
          <div className="autonomy-rail-footer">
            <NavLink to="/compte" className={({ isActive }) => `autonomy-rail-icon ${isActive ? 'active' : ''}`} aria-label={account ? account.name : t('app.compte')}><User size={17} /></NavLink>
            <NavLink to="/parametres" className={({ isActive }) => `autonomy-rail-icon ${isActive ? 'active' : ''}`} aria-label={t('app.parametres')}><Settings size={17} /></NavLink>
            <button type="button" className="autonomy-rail-icon" onClick={() => setCommandOpen(true)} aria-label="Palette de commandes"><Command size={17} /></button>
            <button type="button" className="autonomy-rail-icon" onClick={() => setSetting('sounds', !settings.sounds)} aria-label={settings.sounds ? t('app.sons.coupe') : t('app.sons.active')}><span className="autonomy-sound-dot" /></button>
          </div>
        </aside>

        <div className="autonomy-workspace">
          <header className="autonomy-topbar app-mobile-header">
            <div className="autonomy-topbar-brand"><span className="autonomy-logo small"><BrainCircuit size={17} /></span><strong>AUTONOMY//OS</strong></div>
            <div className="autonomy-topbar-context"><span className="autonomy-status-dot" /><span>{currentItem ? t(currentItem.labelKey) : 'AUTONOMY//OS'}</span></div>
            <div className="autonomy-topbar-actions">
              <button type="button" className="autonomy-command-trigger" onClick={() => setCommandOpen(true)}>
                <Search size={15} /><span>Rechercher une commande</span><kbd>⌘ K</kbd>
              </button>
              <span className="autonomy-rating"><strong>{rating}</strong> ELO</span>
              <button type="button" className="autonomy-icon-button autonomy-menu-button" onClick={() => setMenuOpen((open) => !open)} aria-label={t('app.nav.plus')} aria-expanded={menuOpen}>
                {menuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </header>

          {menuOpen && <div className="autonomy-mobile-backdrop" onClick={() => setMenuOpen(false)} aria-hidden />}
          {menuOpen && (
            <nav id="mobile-nav" className="autonomy-mobile-menu mobile-sheet" aria-label={t('app.aria.menu')}>
              <div className="autonomy-mobile-menu-head"><span className="autonomy-badge"><Sparkles size={11} />{t('app.experimental')}</span><button type="button" onClick={() => setMenuOpen(false)} aria-label="Fermer"><X size={17} /></button></div>
              {RAIL_ITEMS.map((item) => {
                const Icon = item.icon
                return <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={() => setMenuOpen(false)} className="autonomy-mobile-link"><Icon size={17} /><span>{t(item.labelKey)}</span></NavLink>
              })}
              <div className="autonomy-mobile-menu-footer"><NavLink to="/compte" onClick={() => setMenuOpen(false)}><User size={16} />{account ? account.name : t('app.compte')}</NavLink><NavLink to="/parametres" onClick={() => setMenuOpen(false)}><Settings size={16} />{t('app.parametres')}</NavLink></div>
            </nav>
          )}

          <main className="autonomy-main">
            <div className="autonomy-experimental-strip">
              <span className="autonomy-badge"><Sparkles size={11} />{t('app.experimental')}</span>
              <span>{t('app.autonomy')} {APP_AUTHOR}</span>
              <span className="autonomy-version">v{APP_VERSION} · {APP_CODENAME}</span>
            </div>
            <Suspense fallback={<PageFallback />}>
              <div key={location.pathname} className="autonomy-route-transition"><Outlet /></div>
            </Suspense>
            <footer className="autonomy-footer">
              <span>AUTONOMY//OS · 100% local</span><span aria-hidden>·</span>
              <NavLink to="/legal">{t('app.legal')}</NavLink><NavLink to="/changelog">{t('app.changelog')}</NavLink>
              <span>· {APP_AUTHOR}</span>
            </footer>
          </main>
        </div>

        <nav className="autonomy-mobile-tabs mobile-tabbar" aria-label={t('app.aria.tabbar')}>
          {MOBILE_ITEMS.map((item) => {
            const Icon = item.icon
            return <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => `tabbar-item ${isActive ? 'active' : ''}`}><Icon size={18} /><span className="tabbar-label">{t(item.labelKey)}</span></NavLink>
          })}
          <button type="button" className={`tabbar-item ${menuOpen ? 'active' : ''}`} onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-controls="mobile-nav"><Menu size={18} /><span className="tabbar-label">{t('app.nav.plus')}</span></button>
        </nav>
        <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
      </div>
    </ToastProvider>
  )
}
