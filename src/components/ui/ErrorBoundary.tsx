import { Component, type ReactNode } from 'react'

interface State { error: Error | null }

/** Empêche tout écran blanc : affiche une erreur lisible + une issue de secours. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('[Chess Studio] Erreur inattendue :', error)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
          <span className="font-display text-5xl" style={{ color: 'var(--accent)' }} aria-hidden>♞</span>
          <h1 className="font-display text-2xl font-semibold">Oups, une erreur est survenue</h1>
          <p className="max-w-md text-sm text-[var(--text-soft)]">
            L’application a rencontré un problème (souvent lié à des données locales d’une ancienne version).
            Vous pouvez réessayer, ou réinitialiser les données locales.
          </p>
          <pre className="max-w-lg overflow-auto rounded-lg bg-[var(--surface-2)] p-3 text-left text-xs text-red-300">{String(this.state.error)}</pre>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={() => { this.setState({ error: null }); location.reload() }}>Réessayer</button>
            <button
              className="btn-danger"
              onClick={() => {
                try { localStorage.removeItem('chess-studio') } catch { /* ignore */ }
                this.setState({ error: null })
                location.reload()
              }}
            >
              Réinitialiser les données locales
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
