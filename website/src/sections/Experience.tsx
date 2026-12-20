import { SectionHead } from '../components/SectionHead'
import { MockWindow } from '../components/MockWindow'
import { Glyph, type GlyphName } from '../components/Icon'
import { Reveal } from '../hooks/motion'
import { asset } from '../config'

const PAGES: { icon: GlyphName; title: string; text: string }[] = [
  { icon: 'target', title: 'Puzzles', text: 'Plus de 3 300 problèmes : mats, fourchettes, promotions, et un sprint chronométré de trois minutes.' },
  { icon: 'book', title: 'Bibliothèque', text: 'Vos parties archivées : filtrer, exporter en PGN, analyser ou supprimer.' },
  { icon: 'pen', title: 'Créer un problème', text: 'Un éditeur de position avec contrôle de légalité, test de solution et import ou export JSON.' },
  { icon: 'bolt', title: 'Studio Engine', text: 'Le moteur maison : évaluation paramétrable, recherche alpha-bêta et benchmark mesuré dans votre navigateur.' },
  { icon: 'trophy', title: 'L’Arène', text: 'Deux bots s’affrontent, Studio Engine contre Stockfish, ou n’importe quel duel de l’écurie.' },
  { icon: 'palette', title: 'Paramètres', text: 'Thèmes, skins, accent et vitesse des animations, appliqués immédiatement.' },
]

export function Experience() {
  return (
    <section id="experience" className="section" aria-labelledby="experience-title">
      <div className="wrap">
        <SectionHead id="experience-title" index="06" eyebrow="L’application" title={<>Une seule application, <em>de la partie à l’analyse.</em></>} align="center">
          Puzzles, bibliothèque, éditeur de positions, moteurs et réglages partagent la même interface et les mêmes
          données, stockées sur votre appareil.
        </SectionHead>

        <Reveal className="hero-shot" delay={100}>
          <div className="parallax" data-parallax="0.07">
            <div className="float-slow">
              <MockWindow title="Chess Studio — accueil" className="shadow-xl">
                <img
                  src={asset('shots/accueil.jpg')}
                  alt="Accueil de Chess Studio : position analysée, carte Le Coach, nouveautés et progression."
                  width={2000}
                  height={1525}
                  loading="lazy"
                  decoding="async"
                />
              </MockWindow>
            </div>
          </div>
        </Reveal>

        <ul className="pages-grid">
          {PAGES.map((p, i) => (
            <Reveal as="li" key={p.title} className="card spot page-card" delay={80 + i * 70}>
              <span className="feature-ico" aria-hidden>
                <Glyph name={p.icon} />
              </span>
              <strong>{p.title}</strong>
              <span className="muted">{p.text}</span>
            </Reveal>
          ))}
        </ul>

        <Reveal className="aside-card" delay={120}>
          <span className="chip-soft">Complément · expérimental</span>
          <div>
            <h3 className="h3-small">Résumé de fin de partie</h3>
            <p className="muted">
              Après une partie contre un bot, un court résumé récapitule la partie à partir des données d’analyse. Il
              s’active dans Paramètres, section Expérimentale, et reste désactivé par défaut. Avec le modèle de synthèse
              local, optionnel et téléchargé une seule fois, il est rédigé par le modèle ; sans lui, un résumé
              déterministe est affiché.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
