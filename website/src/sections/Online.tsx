import { SectionHead } from '../components/SectionHead'
import { MockWindow } from '../components/MockWindow'
import { Glyph } from '../components/Icon'
import { Reveal } from '../hooks/motion'
import { asset } from '../config'

const STEPS: { title: string; text: string }[] = [
  { title: 'Créer l’invitation', text: 'L’hôte génère une offre de connexion et la transmet par un canal privé.' },
  { title: 'Répondre', text: 'L’invité colle l’invitation dans l’application et renvoie sa réponse à l’hôte.' },
  { title: 'Jouer', text: 'Le canal direct s’ouvre : les coups voyagent de pair à pair, validés des deux côtés.' },
]

export function Multiplayer() {
  return (
    <section id="en-ligne" className="section" aria-labelledby="en-ligne-title">
      <div className="wrap">
        <SectionHead id="en-ligne-title" index="04" eyebrow="Multijoueur" title={<>Jouer à deux, <em>sans serveur de jeu.</em></>}>
          Une partie en ligne se crée en trois temps. L’hôte génère une invitation, l’invité la colle, et une connexion
          WebRTC directe relie les deux navigateurs. Les coups sont vérifiés par les règles des échecs : un pair ne peut
          pas jouer un coup illégal.
        </SectionHead>

        <Reveal className="link-diagram" delay={120}>
          <div className="node" aria-hidden>
            <span className="node-ico">
              <Glyph name="users" size={20} />
            </span>
            <strong>Hôte</strong>
            <span className="muted small">Blancs</span>
          </div>
          <div className="wire" aria-hidden>
            <span className="packet packet-out">invitation</span>
            <span className="packet packet-back">réponse</span>
            <span className="wire-line" />
          </div>
          <div className="node" aria-hidden>
            <span className="node-ico">
              <Glyph name="link" size={20} />
            </span>
            <strong>Invité</strong>
            <span className="muted small">Noirs</span>
          </div>
        </Reveal>

        <ol className="steps">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} className="step" delay={160 + i * 110}>
              <span className="step-num">{i + 1}</span>
              <strong>{s.title}</strong>
              <span className="muted">{s.text}</span>
            </Reveal>
          ))}
        </ol>

        <p className="footnote">
          Pas de serveur relais : sur certains réseaux très restrictifs, la connexion directe peut échouer. Le mode Duo
          permet aussi de jouer à deux sur un même écran.
        </p>

        <Reveal className="wide-media" delay={120}>
          <div className="parallax" data-parallax="0.04">
            <MockWindow title="Chess Studio — jouer en ligne">
              <img
                src={asset('shots/enligne.jpg')}
                alt="Page Jouer en ligne : créer une invitation ou rejoindre une partie à partir d’une invitation reçue."
                width={2000}
                height={1525}
                loading="lazy"
                decoding="async"
              />
            </MockWindow>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
