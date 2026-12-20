import { useEffect, useState } from 'react'
import { APP_URL, asset } from '../config'

const LINKS = [
  { href: '#plateau', label: 'Plateau' },
  { href: '#moteur', label: 'Analyse' },
  { href: '#personnalites', label: 'Adversaires' },
  { href: '#en-ligne', label: 'En ligne' },
  { href: '#personnalisation', label: 'Personnalisation' },
]

export function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`nav ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-open' : ''}`}>
      <div className="nav-inner">
        <a className="brand" href="#top" aria-label="Chess Studio, retour en haut de page">
          <img src={asset('brand/chess-studio.svg')} alt="" width="28" height="28" />
          <span>Chess Studio</span>
        </a>

        <nav className="nav-links" aria-label="Sections du site">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <a className="btn btn-primary btn-sm" href={APP_URL}>
            Lancer l’application
          </a>
          <button
            type="button"
            className="nav-toggle"
            aria-expanded={open}
            aria-controls="nav-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="sr-only">{open ? 'Fermer le menu' : 'Ouvrir le menu'}</span>
            <i aria-hidden />
            <i aria-hidden />
          </button>
        </div>
      </div>

      <nav id="nav-menu" className="nav-menu" aria-label="Menu mobile" hidden={!open}>
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
            {l.label}
          </a>
        ))}
      </nav>
    </header>
  )
}
