import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ToastProvider } from './components/ui/Toast'
import { useStore } from './store/useStore'
import { Suspense, useEffect, useState } from 'react'
import type { ThemeMode } from './types'
import { APP_VERSION, APP_CODENAME } from './lib/version'
import { Icon, type IconName } from './components/ui/Icon'
import { applyAccent } from './lib/accents'
import { getCoach } from './lib/coaches'

const NAV: { label: string; items: { to: string; label: string; icon: IconName }[] }[] = [
  {
    label: 'Pratiquer',
    items: [
      { to: '/', label: 'Accueil', icon: 'knight' },
      { to: '/puzzles', label: 'Puzzles', icon: 'target' },
      { to: '/bibliotheque', label: 'Bibliothèque', icon: 'book' },
    ],
  },
  {
    label: 'Progresser',
    items: [
      { to: '/analyse', label: 'Analyse · Maestro', icon: 'hat' },
      { to: '/createur', label: 'Créer un problème', icon: 'palette' },
    ],
  },
  {
    label: 'Explorer',
    items: [
      { to: '/moteur', label: 'Studio Engine', icon: 'bolt' },
      { to: '/arene', label: "L'Arène", icon: 'trophy' },
      { to: '/enligne', label: 'Jouer en ligne', icon: 'globe' },
    ],
  },
]

/** Onglets essentiels de la barre mobile (le « Plus » ouvre la feuille de menu). */
const MOBILE_TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Accueil', icon: 'knight' },
  { to: '/jouer', label: 'Jouer', icon: 'swords' },
  { to: '/puzzles', label: 'Puzzles', icon: 'target' },
  { to: '/analyse', label: 'Analyse', icon: 'hat' },
]

/** Résout le mode 'auto' selon la préférence système. */
export function resolveTheme(mode: ThemeMode): 'sombre' | 'clair' {
  if (mode === 'auto') {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches ? 'clair' : 'sombre'
  }
  return mode
}

/**
 * Attente d'une route paresseuse. La frontière vit ici, autour de <Outlet />,
 * et non au-dessus de <RouterProvider> : la coque (barre latérale, en-tête,
 * pied de page) ne se démonte plus à la première visite d'une page.
 */
const PageFallback = () => (
  <div className="flex min-h-[50vh] items-center justify-center text-[13px] text-[var(--text-dim)]" role="status">
    Chargement de la page…
  </div>
)

function applyAppearance(theme: ThemeMode, accentColor: string) {
  const root = document.documentElement
  const mode = resolveTheme(theme)
  root.classList.add('theme-switching')
  root.classList.toggle('dark', mode === 'sombre')
  applyAccent(accentColor, mode)
  window.setTimeout(() => root.classList.remove('theme-switching'), 320)
}

export default function App() {
  const settings = useStore((s) => s.settings)
  const rating = useStore((s) => s.stats.rating)
  const account = useStore((s) => s.account)
  const setSetting = useStore((s) => s.setSetting)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const coach = getCoach(settings.coachId)
  /** Le menu mobile se ferme au clic, même quand le chemin ne change pas. */
  const closeMenu = () => setMenuOpen(false)

  useEffect(() => {
    document.documentElement.dataset.anim = settings.animationSpeed
  }, [settings.animationSpeed])

  useEffect(() => {
    applyAppearance(settings.theme, settings.accentColor)
    if (settings.theme !== 'auto') return
    // Suivi des changements de préférence système en mode auto
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const onChange = () => applyAppearance('auto', settings.accentColor)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [settings.theme, settings.accentColor])
  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  const Brand = ({ compact = false }: { compact?: boolean }) => (
    <div className="flex items-center gap-2.5">
      <span
        className="brand-mark grid h-9 w-9 place-items-center rounded-[11px]"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' }}
        aria-hidden
      >
        <Icon name="knight" size={19} />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-[15px] font-semibold leading-tight tracking-tight text-[var(--text)]">
          Chess Studio
        </span>
        {!compact && (
          <span className="block text-[10.5px] leading-tight text-[var(--text-dim)]">Atelier d’échecs local</span>
        )}
      </span>
    </div>
  )

  return (
    <ToastProvider>
      <div className="flex min-h-screen">
        <aside
          className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg-deep)] px-3.5 py-4 md:flex"
          aria-label="Navigation principale"
        >
          <div className="flex items-center justify-between px-1.5">
            <NavLink to="/" aria-label="Chess Studio — accueil">
              <Brand />
            </NavLink>
            <span className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-[var(--text-dim)]" style={{ boxShadow: 'inset 0 0 0 1px var(--border)' }}>
              α
            </span>
          </div>

          <NavLink to="/jouer" className="side-cta mt-5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px]" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} aria-hidden>
              <Icon name="swords" size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold leading-tight">Jouer une partie</span>
              <span className="block text-[10.5px] leading-tight text-[var(--text-dim)]">bot · coach · duo</span>
            </span>
            <Icon name="right" size={14} />
          </NavLink>

          <div className="mt-3 flex items-center justify-between px-2.5 py-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-dim)]">Elo local</span>
            <span className="mono text-[16px] font-semibold text-[var(--accent)]">{rating}</span>
          </div>

          <nav className="mt-2 flex-1 space-y-4 overflow-y-auto pb-2">
            {NAV.map((group) => (
              <div key={group.label}>
                <p className="mb-1 px-2.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">
                  {group.label}
                </p>
                {group.items.map((n) => (
                  <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                    <span className="w-4 text-center" aria-hidden><Icon name={n.icon} size={16} /></span>
                    {n.label}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          <div className="mt-2 border-t border-[var(--border)] pt-2">
            <NavLink to="/parametres" className="mb-1 flex items-center gap-2 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-[var(--surface-2)]" title="Changer de coach dans les paramètres">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px]" style={{ background: `${coach.color}1c`, color: coach.color }} aria-hidden>
                <Icon name={coach.icon} size={14} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold leading-tight">{coach.name}</span>
                <span className="block text-[10px] leading-tight text-[var(--text-dim)]">Coach · {coach.styleLabel}</span>
              </span>
              <Icon name="gear" size={12} />
            </NavLink>
            <NavLink to="/compte" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="w-4 text-center" aria-hidden><Icon name="user" size={16} /></span>
              <span className="truncate">{account ? account.name : 'Votre compte'}</span>
            </NavLink>
            <NavLink to="/parametres" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="w-4 text-center" aria-hidden><Icon name="gear" size={16} /></span>
              Paramètres
            </NavLink>
            <div className="flex items-center justify-between px-1 pt-1.5">
              <button
                className="icon-btn"
                data-tip={settings.sounds ? 'Couper les sons' : 'Activer les sons'}
                aria-pressed={settings.sounds}
                aria-label={settings.sounds ? 'Couper les sons' : 'Activer les sons'}
                onClick={() => setSetting('sounds', !settings.sounds)}
              >
                <Icon name={settings.sounds ? 'volume' : 'mute'} size={16} />
              </button>
              <span className="mono text-[9.5px] text-[var(--text-dim)]">v{APP_VERSION} · {APP_CODENAME}</span>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="app-mobile-header sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg)]/90 px-4 py-2 backdrop-blur md:hidden">
            <NavLink to="/" aria-label="Accueil" onClick={closeMenu}>
              <Brand compact />
            </NavLink>
            <span className="chip mono text-[var(--accent)]">{rating}</span>
          </header>

          {/* Feuille de menu mobile : ouverte depuis l'onglet « Plus » de la barre. */}
          {menuOpen && (
            <div className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[2px] md:hidden" onClick={closeMenu} aria-hidden />
          )}
          {menuOpen && (
            <nav id="mobile-nav" className="mobile-sheet fixed inset-x-0 z-40 max-h-[68vh] overflow-y-auto rounded-t-2xl border-t border-[var(--border)] bg-[var(--bg-deep)] px-4 pb-5 pt-3 shadow-2xl md:hidden" aria-label="Menu mobile">
              <div className="mx-auto mb-2 h-1 w-10 rounded-full" style={{ background: 'var(--border)' }} aria-hidden />
              <NavLink to="/jouer" className="side-cta mt-1" onClick={closeMenu}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px]" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} aria-hidden>
                  <Icon name="swords" size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold leading-tight">Jouer une partie</span>
                  <span className="block text-[10.5px] leading-tight text-[var(--text-dim)]">bot · coach · duo</span>
                </span>
                <Icon name="right" size={14} />
              </NavLink>
              {NAV.map((group) => (
                <div key={group.label} className="mt-3">
                  <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">{group.label}</p>
                  {group.items.map((n) => (
                    <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                      <span className="w-4 text-center" aria-hidden><Icon name={n.icon} size={16} /></span>
                      {n.label}
                    </NavLink>
                  ))}
                </div>
              ))}
              <div className="mt-3">
                <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">Réglages</p>
                <div className="flex items-center gap-2">
                  <NavLink to="/compte" className="nav-link flex-1" onClick={closeMenu}>
                    <span className="w-4 text-center" aria-hidden><Icon name="user" size={16} /></span>
                    {account ? account.name : 'Votre compte'}
                  </NavLink>
                  <NavLink to="/parametres" className="nav-link flex-1" onClick={closeMenu}>
                    <span className="w-4 text-center" aria-hidden><Icon name="gear" size={16} /></span>
                    Paramètres
                  </NavLink>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-[11px] text-[var(--text-dim)]">
                <NavLink to="/legal" onClick={closeMenu} className="hover:text-[var(--text-soft)]">Mentions légales</NavLink>
                <NavLink to="/changelog" onClick={closeMenu} className="hover:text-[var(--text-soft)]">Journal des versions</NavLink>
                <span className="mono">v{APP_VERSION}</span>
              </div>
            </nav>
          )}

          {/* Barre d'onglets mobile : les destinations essentielles, toujours à portée de pouce. */}
          <nav className="mobile-tabbar fixed inset-x-0 bottom-0 z-40 flex border-t border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur md:hidden" aria-label="Navigation mobile">
            {MOBILE_TABS.map((t) => (
              <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => `tabbar-item ${isActive ? 'active' : ''}`}>
                <Icon name={t.icon} size={19} />
                <span className="tabbar-label">{t.label}</span>
              </NavLink>
            ))}
            <button
              type="button"
              className={`tabbar-item ${menuOpen ? 'active' : ''}`}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <Icon name={menuOpen ? 'x' : 'menu'} size={19} />
              <span className="tabbar-label">Plus</span>
            </button>
          </nav>

          <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 pb-28 pt-4 md:px-8 md:pb-16 md:pt-8">
            <Suspense fallback={<PageFallback />}>
              <div key={location.pathname} className="fade-up">
                <Outlet />
              </div>
            </Suspense>
            <footer className="mt-auto flex flex-wrap items-center pt-10 gap-x-3 gap-y-1 border-t border-[var(--border)] pt-4 text-[11px] text-[var(--text-dim)]">
              <span>Chess Studio v{APP_VERSION} · 100 % local</span>
              <span aria-hidden>·</span>
              <NavLink to="/legal" className="hover:text-[var(--text-soft)]">Mentions légales</NavLink>
              <NavLink to="/changelog" className="hover:text-[var(--text-soft)]">Journal des versions</NavLink>
            </footer>
          </main>
        </div>
      </div>
    </ToastProvider>
  )
}
