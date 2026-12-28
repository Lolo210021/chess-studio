import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ToastProvider } from './components/ui/Toast'
import { useStore } from './store/useStore'
import { Suspense, useEffect, useState } from 'react'
import type { ThemeMode } from './types'
import { APP_VERSION, APP_CODENAME } from './lib/version'
import { Icon, type IconName } from './components/ui/Icon'
import { MaskAsset } from './components/ui/LucideAsset'
import { useDialogFocus } from './components/ui/useDialogFocus'
import { applyAccent } from './lib/accents'
import { useI18n } from './lib/i18n'

/** Icône Tabler (MIT) du cavalier, partagée par la marque et la navigation :
 *  le Cavalier Tabler sert aussi de base à l'icône applicative (chess-studio.svg). */
const TABLER_KNIGHT = './icons/tabler/chess-knight.svg'

const NAV: { labelKey: string; items: { to: string; labelKey: string; icon: IconName; asset?: string }[] }[] = [
  {
    labelKey: 'app.nav.pratiquer',
    items: [
      { to: '/', labelKey: 'app.nav.accueil', icon: 'knight', asset: TABLER_KNIGHT },
      { to: '/puzzles', labelKey: 'app.nav.puzzles', icon: 'target' },
      { to: '/bibliotheque', labelKey: 'app.nav.bibliotheque', icon: 'book' },
    ],
  },
  {
    labelKey: 'app.nav.progresser',
    items: [
      { to: '/createur', labelKey: 'app.nav.createur', icon: 'palette' },
    ],
  },
  {
    labelKey: 'app.nav.explorer',
    items: [
      { to: '/analyse', labelKey: 'app.nav.analyse', icon: 'search' },
      { to: '/moteur', labelKey: 'app.nav.moteur', icon: 'bolt' },
      { to: '/arene', labelKey: 'app.nav.arene', icon: 'trophy' },
      { to: '/enligne', labelKey: 'app.nav.enligne', icon: 'globe' },
    ],
  },
]

/** Onglets essentiels de la barre mobile (le « Plus » ouvre la feuille de menu). */
const MOBILE_TABS: { to: string; labelKey: string; icon: IconName; asset?: string }[] = [
  { to: '/', labelKey: 'app.nav.accueil', icon: 'knight', asset: TABLER_KNIGHT },
  { to: '/jouer', labelKey: 'app.nav.jouer', icon: 'swords' },
  { to: '/puzzles', labelKey: 'app.nav.puzzles', icon: 'target' },
  { to: '/bibliotheque', labelKey: 'app.nav.bibliotheque', icon: 'book' },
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
const PageFallback = () => {
  const { t } = useI18n()
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-[13px] text-[var(--text-dim)]" role="status">
      {t('app.chargement')}
    </div>
  )
}

function applyAppearance(theme: ThemeMode, accentColor: string) {
  const root = document.documentElement
  const mode = resolveTheme(theme)
  root.classList.add('theme-switching')
  root.classList.toggle('dark', mode === 'sombre')
  applyAccent(accentColor, mode)
  window.setTimeout(() => root.classList.remove('theme-switching'), 320)
}

export default function App() {
  const { t } = useI18n()
  const settings = useStore((s) => s.settings)
  const rating = useStore((s) => s.stats.rating)
  const account = useStore((s) => s.account)
  const setSetting = useStore((s) => s.setSetting)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  /** Le menu mobile se ferme au clic, même quand le chemin ne change pas. */
  const closeMenu = () => setMenuOpen(false)
  // Feuille de menu mobile : sémantique de dialogue (focus piégé, Échap,
  // restitution du focus à l'onglet « Plus » à la fermeture).
  const sheetRef = useDialogFocus(menuOpen, closeMenu)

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
        className="brand-mark grid h-10 w-10 place-items-center overflow-hidden rounded-[12px]"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent)', boxShadow: 'inset 0 0 0 1px var(--accent-line)' }}
        aria-hidden
      >
        <img src="./chess-studio.svg" alt="" className="h-full w-full object-cover" />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-[15px] font-semibold leading-tight tracking-tight text-[var(--text)]">
          Chess Studio
        </span>
        {!compact && (
          <span className="block text-[10.5px] leading-tight text-[var(--text-dim)]">{t('app.tagline')}</span>
        )}
      </span>
    </div>
  )

  return (
    <ToastProvider>
      <div className="flex min-h-screen">
        <aside
          className="app-sidebar sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg-deep)] px-3.5 py-4 md:flex"
          aria-label={t('app.aria.nav')}
        >
          <div className="flex items-center justify-between px-1.5">
            <NavLink to="/" aria-label={t('app.aria.accueil')}>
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
              <span className="block text-[13px] font-semibold leading-tight">{t('app.cta.titre')}</span>
              <span className="block text-[10.5px] leading-tight text-[var(--text-dim)]">{t('app.cta.sous')}</span>
            </span>
            <Icon name="right" size={14} />
          </NavLink>

          <div className="mt-3 flex items-center justify-between px-2.5 py-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-dim)]">{t('app.elo')}</span>
            <span className="mono text-[16px] font-semibold text-[var(--accent)]">{rating}</span>
          </div>

          <nav className="mt-2 flex-1 space-y-4 overflow-y-auto pb-2">
            {NAV.map((group) => (
              <div key={group.labelKey}>
                <p className="mb-1 px-2.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">
                  {t(group.labelKey)}
                </p>
                {group.items.map((n) => (
                  <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                    <span className="w-4 text-center" aria-hidden>
                      {n.asset ? <MaskAsset src={n.asset} size={16} /> : <Icon name={n.icon} size={16} />}
                    </span>
                    {t(n.labelKey)}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          <div className="mt-2 border-t border-[var(--border)] pt-2">
            <NavLink to="/compte" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="w-4 text-center" aria-hidden><Icon name="user" size={16} /></span>
              <span className="truncate">{account ? account.name : t('app.compte')}</span>
            </NavLink>
            <NavLink to="/parametres" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="w-4 text-center" aria-hidden><Icon name="gear" size={16} /></span>
              {t('app.parametres')}
            </NavLink>
            <div className="flex items-center justify-between px-1 pt-1.5">
              <button
                className="icon-btn"
                data-tip={settings.sounds ? t('app.sons.coupe') : t('app.sons.active')}
                aria-pressed={settings.sounds}
                aria-label={settings.sounds ? t('app.sons.coupe') : t('app.sons.active')}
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
            <NavLink to="/" aria-label={t('app.aria.accueilCourt')} onClick={closeMenu}>
              <Brand compact />
            </NavLink>
            <span className="chip mono text-[var(--accent)]">{rating}</span>
          </header>

          {/* Feuille de menu mobile : dialogue modal (focus piégé, Échap pour
              fermer), ouverte depuis l'onglet « Plus » de la barre. */}
          {menuOpen && (
            <div className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[2px] md:hidden" onClick={closeMenu} aria-hidden />
          )}
          {menuOpen && (
            <div
              id="mobile-nav"
              role="dialog"
              aria-modal="true"
              aria-label={t('app.aria.menu')}
              ref={sheetRef}
              className="mobile-sheet fixed inset-x-0 z-40 max-h-[68vh] overflow-y-auto rounded-t-2xl border-t border-[var(--border)] bg-[var(--bg-deep)] px-4 pb-5 pt-3 shadow-2xl md:hidden"
            >
              <div className="relative mx-auto mb-2 flex w-full items-center justify-center">
                <span className="h-1 w-10 rounded-full" style={{ background: 'var(--border)' }} aria-hidden />
                <button type="button" className="icon-btn absolute right-0 -top-1.5" onClick={closeMenu} aria-label={t('end.close')}>
                  <Icon name="x" size={16} />
                </button>
              </div>
              <nav aria-label={t('app.aria.menu')}>
              <NavLink to="/jouer" className="side-cta mt-1" onClick={closeMenu}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px]" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} aria-hidden>
                  <Icon name="swords" size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold leading-tight">{t('app.cta.titre')}</span>
                  <span className="block text-[10.5px] leading-tight text-[var(--text-dim)]">{t('app.cta.sous')}</span>
                </span>
                <Icon name="right" size={14} />
              </NavLink>
              {NAV.map((group) => (
                <div key={group.labelKey} className="mt-3">
                  <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">{t(group.labelKey)}</p>
                  {group.items.map((n) => (
                    <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                      <span className="w-4 text-center" aria-hidden>
                        {n.asset ? <MaskAsset src={n.asset} size={16} /> : <Icon name={n.icon} size={16} />}
                      </span>
                      {t(n.labelKey)}
                    </NavLink>
                  ))}
                </div>
              ))}
              <div className="mt-3">
                <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-dim)]">Réglages</p>
                <div className="flex items-center gap-2">
                  <NavLink to="/compte" className="nav-link flex-1" onClick={closeMenu}>
                    <span className="w-4 text-center" aria-hidden><Icon name="user" size={16} /></span>
                    {account ? account.name : t('app.compte')}
                  </NavLink>
                  <NavLink to="/parametres" className="nav-link flex-1" onClick={closeMenu}>
                    <span className="w-4 text-center" aria-hidden><Icon name="gear" size={16} /></span>
                    {t('app.parametres')}
                  </NavLink>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-[11px] text-[var(--text-dim)]">
                <NavLink to="/legal" onClick={closeMenu} className="hover:text-[var(--text-soft)]">{t('app.legal')}</NavLink>
                <NavLink to="/changelog" onClick={closeMenu} className="hover:text-[var(--text-soft)]">{t('app.changelog')}</NavLink>
                <span className="mono">v{APP_VERSION}</span>
              </div>
              </nav>
            </div>
          )}

          {/* Barre d'onglets mobile : les destinations essentielles, toujours à portée de pouce. */}
          <nav className="mobile-tabbar fixed inset-x-0 bottom-0 z-40 flex border-t border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur md:hidden" aria-label={t('app.aria.tabbar')}>
            {MOBILE_TABS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => `tabbar-item ${isActive ? 'active' : ''}`}>
                {item.asset ? <MaskAsset src={item.asset} size={19} /> : <Icon name={item.icon} size={19} />}
                <span className="tabbar-label">{t(item.labelKey)}</span>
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
              <span className="tabbar-label">{t('app.nav.plus')}</span>
            </button>
          </nav>

          <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 pb-28 pt-4 md:px-8 md:pb-16 md:pt-8">
            <Suspense fallback={<PageFallback />}>
              <div key={location.pathname} className="fade-up">
                <Outlet />
              </div>
            </Suspense>
            <footer className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--border)] pt-4 text-[11px] text-[var(--text-dim)]">
              <span>{t('app.footer', { version: APP_VERSION })}</span>
              <span aria-hidden>·</span>
              <NavLink to="/legal" className="hover:text-[var(--text-soft)]">{t('app.legal')}</NavLink>
              <NavLink to="/changelog" className="hover:text-[var(--text-soft)]">{t('app.changelog')}</NavLink>
            </footer>
          </main>
        </div>
      </div>
    </ToastProvider>
  )
}
