import type { ReactNode } from 'react'

/** Cadre de fenêtre macOS autour d'une capture ou d'un composant réel. */
export function MockWindow({
  title,
  children,
  className = '',
  tone = 'default',
}: {
  title: string
  children: ReactNode
  className?: string
  tone?: 'default' | 'glass'
}) {
  return (
    <figure className={`mock ${tone === 'glass' ? 'is-glass' : ''} ${className}`.trim()}>
      <div className="mock-bar" aria-hidden>
        <i className="dot dot-r" />
        <i className="dot dot-y" />
        <i className="dot dot-g" />
        <span className="mock-title">{title}</span>
      </div>
      <div className="mock-body">{children}</div>
    </figure>
  )
}
