import { Reveal } from '../hooks/motion'
import { APP_URL, APP_VERSION, appPage } from '../config'
import { Glyph } from '../components/Icon'

export function Closing() {
  return (
    <section className="closing section" aria-labelledby="closing-title">
      <div className="wrap closing-inner">
        <Reveal>
          <p className="eyebrow">Chess Studio {APP_VERSION}</p>
          <h2 id="closing-title" className="display closing-title">
            Ouvrez le <em>plateau.</em>
          </h2>
          <p className="lead">
            Chess Studio s’ouvre directement dans le navigateur. Aucune installation n’est requise, et vos données
            restent sur votre appareil.
          </p>
          <div className="cta-row cta-center">
            <a className="btn btn-primary" href={APP_URL}>
              Lancer Chess Studio
              <Glyph name="arrow" size={16} />
            </a>
            <a className="btn btn-glass" href={appPage('changelog')}>
              Journal des versions
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
