import { APP_URL, APP_VERSION, appPage, asset } from '../config'

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <div className="footer-brand">
          <img src={asset('brand/chess-studio.svg')} alt="" width="22" height="22" />
          <span>Chess Studio</span>
          <span className="muted small">v{APP_VERSION} · 100 % local</span>
        </div>
        <nav className="footer-links" aria-label="Pied de page">
          <a href="#plateau">Fonctions</a>
          <a href="#moteur">Analyse</a>
          <a href="#en-ligne">En ligne</a>
          <a href={APP_URL}>Application</a>
          <a href={appPage('changelog')}>Journal des versions</a>
          <a href={appPage('legal')}>Mentions légales</a>
        </nav>
      </div>
    </footer>
  )
}
