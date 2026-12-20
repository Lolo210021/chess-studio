import { useState } from 'react'
import { ChessBoard } from '../components/ChessBoard'
import { ANIM_SPEEDS, accentFor, useSiteSettings, type AnimSpeed } from '../lib/siteSettings'
import { FeatureList, SectionHead } from '../components/SectionHead'
import { MockWindow } from '../components/MockWindow'
import { Glyph } from '../components/Icon'
import { Reveal } from '../hooks/motion'
import { asset } from '../config'
import { SKINS } from '../../../src/lib/skins'
import { ACCENTS } from '../../../src/lib/accents'

export function Playing() {
  return (
    <section id="plateau" className="section" aria-labelledby="plateau-title">
      <div className="wrap split">
        <div className="split-copy">
          <SectionHead id="plateau-title" index="01" eyebrow="Expérience de jeu" title={<>Un plateau qui ne <em>distrait</em> pas.</>}>
            Chaque détail sert la partie. Les coups légaux s’affichent dès qu’une pièce est choisie, le dernier coup
            reste lisible, et les pièces glissent à la vitesse que vous réglez. Pour vous concentrer, le mode zen ne
            garde que le plateau.
          </SectionHead>
          <FeatureList
            items={[
              { icon: <Glyph name="grid" />, title: 'Coups légaux et captures', text: 'Les cases possibles apparaissent à la sélection ; les captures sont marquées d’un anneau.' },
              { icon: <Glyph name="focus" />, title: 'Mode zen', text: 'La touche Z masque la navigation et centre le plateau, horloges comprises.' },
              { icon: <Glyph name="eye" />, title: 'Mode aveugle', text: 'Les pièces disparaissent pour entraîner la visualisation de la position (touche B).' },
              { icon: <Glyph name="clock" />, title: 'Horloges et cadences', text: 'Sans horloge, blitz 5+0, rapide 10+0 ou cadence personnalisée. Annulation, retournement et copie FEN / PGN.' },
            ]}
          />
        </div>

        <Reveal className="split-media" delay={160}>
          <div className="parallax" data-parallax="0.05">
            <div className="float-slow">
              <MockWindow title="Chess Studio — mode zen" className="shadow-xl">
                <img
                  src={asset('shots/zen.jpg')}
                  alt="Le plateau de Chess Studio en mode zen : seul le plateau et les horloges sont visibles."
                  width={2000}
                  height={2434}
                  loading="lazy"
                  decoding="async"
                />
              </MockWindow>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export function Analysis() {
  return (
    <section id="moteur" className="section" aria-labelledby="moteur-title">
      <div className="wrap split is-reversed">
        <Reveal className="split-media" delay={100}>
          <div className="parallax" data-parallax="0.05">
            <div className="float-slow delay-2">
              <MockWindow title="Chess Studio — Maestro, salon d’analyse">
                <img
                  src={asset('shots/analyse.jpg')}
                  alt="Revue d’une partie dans Maestro : liste des coups, plateau et Stockfish en analyse."
                  width={2000}
                  height={1525}
                  loading="lazy"
                  decoding="async"
                />
              </MockWindow>
            </div>
          </div>
        </Reveal>

        <div className="split-copy">
          <SectionHead id="moteur-title" index="02" eyebrow="Moteur et analyse" title={<>Stockfish, au service de <em>chaque coup.</em></>}>
            Stockfish s’exécute dans votre navigateur, en WebAssembly. Il alimente l’analyse en direct pendant la partie
            et la revue de vos parties dans Maestro : précision, classement des coups et moments critiques.
          </SectionHead>
          <FeatureList
            items={[
              { icon: <Glyph name="chart" />, title: 'Revue façon chess.com', text: 'Précision, classement des coups (!!, !, ?!, ?, ??), moments critiques et graphique d’évaluation.' },
              { icon: <Glyph name="layers" />, title: 'Jusqu’à quatre variantes', text: 'Plusieurs lignes candidates, classées par le moteur, pour comparer vos options.' },
              { icon: <Glyph name="book" />, title: 'PGN et FEN', text: 'Import de PGN ou de FEN, export PGN annoté, coups théoriques reconnus dans le livre d’ouvertures local.' },
              { icon: <Glyph name="bolt" />, title: 'Studio Engine en repli', text: 'Le moteur maison 4.1 prend le relais si Stockfish n’est pas disponible.' },
            ]}
          />
        </div>
      </div>
    </section>
  )
}

const PERSONALITIES = [
  'Agressif',
  'Positionnel',
  'Défensif',
  'Tactique',
  'Pragmatique',
  'Créatif',
  'Équilibré',
  'Romantique',
  'Scientifique',
  'Contre-attaquant',
]

const SAMPLE_BOTS = [
  { name: 'Bébé Pion', style: 'Pragmatique', elo: '≈ 400', text: 'Découvre les règles en jouant presque au hasard.' },
  { name: 'Ada', style: 'Pragmatique', elo: '≈ 750', text: 'Prudente et simple : elle prend ce qu’on lui laisse.' },
  { name: 'Boris', style: 'Agressif', elo: '≈ 1 100', text: 'Fonceur : il adore les échanges et les attaques directes.' },
]

export function Personalities() {
  return (
    <section id="personnalites" className="section" aria-labelledby="personnalites-title">
      <div className="wrap">
        <SectionHead id="personnalites-title" index="03" eyebrow="Adversaires" title={<>Des personnalités, <em>pas seulement</em> des niveaux.</>}>
          55 bots répartis sur quatre niveaux, de Facile à Expert, avec une force estimée entre environ 400 et 2 630 Elo.
          Dix personnalités de jeu façonnent le style de chacun : il ne s’agit pas seulement d’un réglage de force.
        </SectionHead>

        <div className="personality-layout">
          <Reveal className="bot-cards" delay={120}>
            {SAMPLE_BOTS.map((bot) => (
              <article key={bot.name} className="card spot bot-card">
                <div className="bot-head">
                  <span className="bot-mark" aria-hidden>
                    <Glyph name="sparkle" size={16} />
                  </span>
                  <span>
                    <strong>{bot.name}</strong>
                    <span className="muted small">
                      {bot.style} · {bot.elo} Elo
                    </span>
                  </span>
                </div>
                <p>{bot.text}</p>
              </article>
            ))}
          </Reveal>

          <Reveal className="card personality-card" delay={200}>
            <h3 className="h3-small">Dix personnalités de jeu</h3>
            <ul className="personality-chips">
              {PERSONALITIES.map((p) => (
                <li key={p} className="chip-p">
                  {p}
                </li>
              ))}
            </ul>
            <p className="muted small">Chaque personnalité pondère différemment l’évaluation et l’ordre de recherche du moteur maison.</p>
          </Reveal>
        </div>

        <Reveal className="arena" delay={120}>
          <div className="parallax" data-parallax="0.04">
            <MockWindow title="Chess Studio — L’Arène">
              <img
                src={asset('shots/arene.jpg')}
                alt="L’Arène : choix des deux adversaires pour un duel entre moteurs, avec Stockfish et les bots."
                width={2000}
                height={1525}
                loading="lazy"
                decoding="async"
              />
            </MockWindow>
          </div>
          <p className="caption">L’Arène fait s’affronter deux bots, ou un bot contre Stockfish.</p>
        </Reveal>
      </div>
    </section>
  )
}

export function Customization() {
  // Le sélecteur de skin réutilise le plateau réel du site : ce que vous voyez est le rendu de l'application.
  return (
    <section id="personnalisation" className="section" aria-labelledby="personnalisation-title">
      <div className="wrap">
        <SectionHead id="personnalisation-title" index="05" eyebrow="Personnalisation" title={<>Votre plateau, <em>à vos couleurs.</em></>}>
          Onze collections d’échiquiers, chacune avec son jeu de pièces dédié et sa pièce signature. Douze accents, des
          modes clair et sombre dessinés séparément, et deux styles d’interface.
        </SectionHead>
      </div>
      <SkinPicker />
    </section>
  )
}

function SkinPicker() {
  const [settings, update] = useSiteSettings()
  const [skinId, setSkinId] = useState(SKINS[0].id)
  const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0]
  const accent = accentFor(settings.accentId)

  return (
    <div className="wrap skin-picker">
      <Reveal className="skin-preview" delay={80}>
        <div className="float-slow">
          <MockWindow title={`Aperçu — ${skin.name}`} className="shadow-xl">
            <div className="preview-body">
              <ChessBoard label={`Aperçu du skin ${skin.name}`} skin={skin} controls />
            </div>
          </MockWindow>
        </div>
        <p className="preview-caption">
          <strong>{skin.name}</strong> · {skin.signature}
          <span className="muted"> — {skin.description}</span>
        </p>
      </Reveal>

      <Reveal className="skin-controls" delay={160}>
        <h3 className="h3-small">Skins de plateau</h3>
        <div className="skin-grid" role="group" aria-label="Choisir un skin de plateau">
          {SKINS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`skin-btn ${s.id === skin.id ? 'is-active' : ''}`}
              aria-pressed={s.id === skin.id}
              onClick={() => setSkinId(s.id)}
            >
              <span className="swatch" aria-hidden>
                <i style={{ background: s.light }} />
                <i style={{ background: s.dark }} />
                <i style={{ background: s.dark }} />
                <i style={{ background: s.light }} />
              </span>
              <span className="skin-name">{s.name}</span>
            </button>
          ))}
        </div>

        <h3 className="h3-small">Accent</h3>
        <div className="accent-row" role="group" aria-label="Choisir la couleur d’accent du site">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              className={`accent-dot ${a.id === accent.id ? 'is-active' : ''}`}
              style={{ background: a.dark.accent }}
              aria-label={`${a.name} : ${a.description}`}
              aria-pressed={a.id === accent.id}
              title={a.name}
              onClick={() => update({ accentId: a.id })}
            />
          ))}
        </div>
        <p className="muted small">
          Accent actif : <strong className="accent-name">{accent.name}</strong>. Il colore tout le site et reste mémorisé sur cet appareil.
        </p>

        <h3 className="h3-small pt-sm">Animation des pièces</h3>
        <div className="seg" role="group" aria-label="Vitesse des animations">
          {(Object.keys(ANIM_SPEEDS) as AnimSpeed[]).map((k) => (
            <button
              key={k}
              type="button"
              className="seg-btn"
              aria-pressed={settings.animSpeed === k}
              onClick={() => update({ animSpeed: k })}
            >
              {ANIM_SPEEDS[k].label}
            </button>
          ))}
        </div>
      </Reveal>
    </div>
  )
}
