import React, { lazy } from 'react'
import ReactDOM from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router-dom'
import App from './App'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { I18nProvider } from './lib/i18n'
import { useStore } from './store/useStore'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import './autonomy.css'

/** Fournit la langue courante à toute l'app ; repli français sans provider. */
function I18nRoot({ children }: { children: React.ReactNode }) {
  const lang = useStore((s) => s.settings.language)
  return <I18nProvider lang={lang}>{children}</I18nProvider>
}

// Découpage par route : l'accueil ne paie plus les données de puzzles,
// l'analyse, l'arène ou le jeu en ligne.
const HomePage = lazy(() => import('./pages/Home'))
const PlayPage = lazy(() => import('./pages/Play'))
const PuzzlesPage = lazy(() => import('./pages/Puzzles'))
const TrainingPage = lazy(() => import('./pages/Training'))
const CreatorPage = lazy(() => import('./pages/Creator'))
const SettingsPage = lazy(() => import('./pages/Settings'))
const StudioEnginePage = lazy(() => import('./pages/StudioEngine'))
const ArenaPage = lazy(() => import('./pages/Arena'))
const AccountPage = lazy(() => import('./pages/Account'))
const OnlinePlayPage = lazy(() => import('./pages/OnlinePlay'))
const AnalysePage = lazy(() => import('./pages/Analyse'))
const LegalPage = lazy(() => import('./pages/Legal'))
const LibraryPage = lazy(() => import('./pages/Library'))
const ChangelogPage = lazy(() => import('./pages/Changelog'))
const NotFoundPage = lazy(() => import('./pages/NotFound'))

const router = createHashRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'jouer', element: <PlayPage /> },
      { path: 'puzzles', element: <PuzzlesPage /> },
      { path: 'entrainement', element: <TrainingPage /> },
      { path: 'createur', element: <CreatorPage /> },
      { path: 'bibliotheque', element: <LibraryPage /> },
      { path: 'parametres', element: <SettingsPage /> },
      { path: 'moteur', element: <StudioEnginePage /> },
      { path: 'arene', element: <ArenaPage /> },
      { path: 'compte', element: <AccountPage /> },
      { path: 'enligne', element: <OnlinePlayPage /> },
      { path: 'analyse', element: <AnalysePage /> },
      { path: 'legal', element: <LegalPage /> },
      { path: 'changelog', element: <ChangelogPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

// La frontière Suspense vit dans <App /> autour de <Outlet /> : la coque
// (barre latérale, en-tête, pied de page) reste montée pendant qu'une route
// paresseuse se charge. React Router 7 gère nativement les transitions dans
// React.startTransition, donc l'ancienne page reste affichée jusqu'au commit
// de la nouvelle au lieu de démonter App à chaque première visite.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nRoot>
      <ErrorBoundary>
        <RouterProvider router={router} />
      </ErrorBoundary>
    </I18nRoot>
  </React.StrictMode>,
)

// PWA : la coque (`index.html`, assets Vite hachés, icônes) et les chunks de
// routes lazy sont mis en cache par `public/sw.js` après la première visite.
// Enregistré uniquement dans le build de production : en développement, le
// service worker masquerait les rechargements à chaud de Vite.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {
      // Installation PWA facultative : l'application reste utilisable sans.
    })
  })
}
