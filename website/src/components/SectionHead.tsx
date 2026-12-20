import type { ReactNode } from 'react'
import { Reveal } from '../hooks/motion'

/** En-tête de section : numéro, surtitre, titre éditorial et texte d'accompagnement. */
export function SectionHead({
  id,
  index,
  eyebrow,
  title,
  children,
  align = 'left',
}: {
  id: string
  index: string
  eyebrow: string
  title: ReactNode
  children?: ReactNode
  align?: 'left' | 'center'
}) {
  return (
    <Reveal className={`section-head ${align === 'center' ? 'is-center' : ''}`}>
      <p className="eyebrow">
        <span className="eyebrow-index">{index}</span> {eyebrow}
      </p>
      <h2 id={id} className="h2">
        {title}
      </h2>
      {children && <p className="lead">{children}</p>}
    </Reveal>
  )
}

/** Liste de fonctions : pictogramme, titre court et phrase factuelle. */
export function FeatureList({ items }: { items: { icon: ReactNode; title: string; text: string }[] }) {
  return (
    <ul className="feature-list">
      {items.map((item, i) => (
        <Reveal as="li" key={item.title} className="feature" delay={120 + i * 90}>
          <span className="feature-ico" aria-hidden>
            {item.icon}
          </span>
          <span>
            <strong>{item.title}</strong>
            <span className="feature-text">{item.text}</span>
          </span>
        </Reveal>
      ))}
    </ul>
  )
}
