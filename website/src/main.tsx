import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { applyToDocument, getSiteSettings } from './lib/siteSettings'
import './styles.css'

applyToDocument(getSiteSettings())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
