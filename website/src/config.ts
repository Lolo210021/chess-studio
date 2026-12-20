/**
 * Configuration du site. APP_URL pointe vers l'application Chess Studio ;
 * par défaut, l'adresse locale de `npm run preview` (port 4173, voir README).
 * À définir au déploiement : VITE_APP_URL=https://votre-domaine/ npm run build
 */
const envUrl = import.meta.env.VITE_APP_URL as string | undefined
/** En développement, l'application tourne sur 5173 (npm run dev) ; en build de production, sur 4173 (npm run preview). */
export const APP_URL = (envUrl && envUrl.trim() !== '' ? envUrl : import.meta.env.DEV ? 'http://localhost:5173/' : 'http://localhost:4173/').replace(/\/?$/, '/')
export const APP_VERSION = '0.8.1'

/** Lien vers une page de l'application (routage par hash). */
export const appPage = (hash: string) => `${APP_URL}#/${hash.replace(/^\//, '')}`

/** Ressource statique du site, relative à la base de déploiement. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`

/** Libellés français des pièces, pour l'accessibilité. */
export const PIECE_NAMES: Record<string, string> = {
  k: 'roi',
  q: 'dame',
  r: 'tour',
  b: 'fou',
  n: 'cavalier',
  p: 'pion',
}
