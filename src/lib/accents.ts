/**
 * Couleurs d'accent de Chess Studio.
 *
 * Chaque accent existe en deux déclinaisons dessinées séparément pour les
 * thèmes sombre et clair : le laiton clair ne fonctionne pas sur ivoire, et
 * inversement. Les valeurs sont volontairement restreintes à des teintes
 * patinées — l'utilisateur choisit une atmosphère, pas une couleur criarde.
 */
export interface AccentVariants {
  accent: string
  hover: string
  soft: string
  line: string
  contrast: string
}

export interface AccentPreset {
  id: string
  name: string
  description: string
  dark: AccentVariants
  light: AccentVariants
}

const rgba = (r: number, g: number, b: number, a: number) => `rgba(${r}, ${g}, ${b}, ${a})`

export const ACCENTS: AccentPreset[] = [
  {
    id: 'laiton',
    name: 'Laiton',
    description: 'La signature de l’Atelier.',
    dark: { accent: '#c9a86a', hover: '#dcbd87', soft: rgba(201, 168, 106, 0.12), line: rgba(201, 168, 106, 0.28), contrast: '#17130b' },
    light: { accent: '#8a6528', hover: '#6f501d', soft: rgba(138, 101, 40, 0.1), line: rgba(138, 101, 40, 0.28), contrast: '#fbfaf6' },
  },
  {
    id: 'jade',
    name: 'Jade',
    description: 'Vert de salle de tournoi.',
    dark: { accent: '#6fc3a4', hover: '#8ad6b9', soft: rgba(111, 195, 164, 0.12), line: rgba(111, 195, 164, 0.28), contrast: '#061a13' },
    light: { accent: '#1f7a5c', hover: '#17664b', soft: rgba(31, 122, 92, 0.1), line: rgba(31, 122, 92, 0.26), contrast: '#ffffff' },
  },
  {
    id: 'ardoise',
    name: 'Ardoise',
    description: 'Bleu de diagramme.',
    dark: { accent: '#82a9dc', hover: '#9bbdf0', soft: rgba(130, 169, 220, 0.12), line: rgba(130, 169, 220, 0.28), contrast: '#08121f' },
    light: { accent: '#2f5f9e', hover: '#264e83', soft: rgba(47, 95, 158, 0.1), line: rgba(47, 95, 158, 0.26), contrast: '#ffffff' },
  },
  {
    id: 'bordeaux',
    name: 'Bordeaux',
    description: 'Rouge de fauteuil club.',
    dark: { accent: '#cf8a8a', hover: '#e0a3a3', soft: rgba(207, 138, 138, 0.12), line: rgba(207, 138, 138, 0.28), contrast: '#1d0b0b' },
    light: { accent: '#8e3232', hover: '#7a2828', soft: rgba(142, 50, 50, 0.1), line: rgba(142, 50, 50, 0.26), contrast: '#ffffff' },
  },
  {
    id: 'amethyste',
    name: 'Améthyste',
    description: 'Violet de bibliothèque.',
    dark: { accent: '#b79bdd', hover: '#c9b1e8', soft: rgba(183, 155, 221, 0.12), line: rgba(183, 155, 221, 0.28), contrast: '#150b21' },
    light: { accent: '#6a4b9e', hover: '#593e87', soft: rgba(106, 75, 158, 0.1), line: rgba(106, 75, 158, 0.26), contrast: '#ffffff' },
  },
  {
    id: 'cuivre',
    name: 'Cuivre',
    description: 'Métal chaud, presque orange.',
    dark: { accent: '#dda072', hover: '#ecb58b', soft: rgba(221, 160, 114, 0.12), line: rgba(221, 160, 114, 0.28), contrast: '#1c0e06' },
    light: { accent: '#a0522d', hover: '#894525', soft: rgba(160, 82, 45, 0.1), line: rgba(160, 82, 45, 0.26), contrast: '#ffffff' },
  },
  {
    id: 'olive',
    name: 'Olive',
    description: 'Vert militaire assagi.',
    dark: { accent: '#b6c383', hover: '#c8d39a', soft: rgba(182, 195, 131, 0.12), line: rgba(182, 195, 131, 0.28), contrast: '#14180a' },
    light: { accent: '#5f6f2a', hover: '#4f5c22', soft: rgba(95, 111, 42, 0.1), line: rgba(95, 111, 42, 0.26), contrast: '#ffffff' },
  },
  {
    id: 'safran',
    name: 'Safran',
    description: 'Épice dorée, chaleureuse.',
    dark: { accent: '#e2b04a', hover: '#efc46b', soft: rgba(226, 176, 74, 0.12), line: rgba(226, 176, 74, 0.28), contrast: '#1c1405' },
    light: { accent: '#a06a12', hover: '#83560a', soft: rgba(160, 106, 18, 0.1), line: rgba(160, 106, 18, 0.26), contrast: '#ffffff' },
  },
  {
    id: 'rose',
    name: 'Rose',
    description: 'Rose poudré, sans excès.',
    dark: { accent: '#e3a0b4', hover: '#f0b5c6', soft: rgba(227, 160, 180, 0.12), line: rgba(227, 160, 180, 0.28), contrast: '#200a10' },
    light: { accent: '#a34860', hover: '#8c3a50', soft: rgba(163, 72, 96, 0.1), line: rgba(163, 72, 96, 0.26), contrast: '#ffffff' },
  },
  {
    id: 'turquoise',
    name: 'Turquoise',
    description: 'Bleu-vert de cabine.',
    dark: { accent: '#61c6c9', hover: '#82d6d8', soft: rgba(97, 198, 201, 0.12), line: rgba(97, 198, 201, 0.28), contrast: '#041a1b' },
    light: { accent: '#1f7a7e', hover: '#17666a', soft: rgba(31, 122, 126, 0.1), line: rgba(31, 122, 126, 0.26), contrast: '#ffffff' },
  },
  {
    id: 'lavande',
    name: 'Lavande',
    description: 'Violet de salon, très doux.',
    dark: { accent: '#b3a3e0', hover: '#c7b9ec', soft: rgba(179, 163, 224, 0.12), line: rgba(179, 163, 224, 0.28), contrast: '#130d22' },
    light: { accent: '#5f4a9e', hover: '#4f3c86', soft: rgba(95, 74, 158, 0.1), line: rgba(95, 74, 158, 0.26), contrast: '#ffffff' },
  },
  {
    id: 'graphite',
    name: 'Graphite',
    description: 'Neutre technique, presque monochrome.',
    dark: { accent: '#aab2bc', hover: '#c1c8d0', soft: rgba(170, 178, 188, 0.12), line: rgba(170, 178, 188, 0.28), contrast: '#101317' },
    light: { accent: '#4b5563', hover: '#3c4551', soft: rgba(75, 85, 99, 0.1), line: rgba(75, 85, 99, 0.26), contrast: '#ffffff' },
  },
]

export const DEFAULT_ACCENT = 'laiton'

export function getAccent(id: string | undefined): AccentPreset {
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]
}

/** Applique l'accent sur <html> pour le thème résolu ('sombre' | 'clair'). */
export function applyAccent(id: string | undefined, theme: 'sombre' | 'clair') {
  if (typeof document === 'undefined') return
  const preset = getAccent(id)
  const v = theme === 'sombre' ? preset.dark : preset.light
  const root = document.documentElement.style
  root.setProperty('--accent', v.accent)
  root.setProperty('--accent-hover', v.hover)
  root.setProperty('--accent-soft', v.soft)
  root.setProperty('--accent-line', v.line)
  root.setProperty('--accent-contrast', v.contrast)
  root.setProperty('--ring', v.line)
}

/**
 * Luxe suit le design system Apple : un seul accent chromatique.
 * On écrit les variables en inline pour remplacer proprement un accent
 * Classique déjà appliqué (les variables inline gagnent sur la feuille CSS).
 */
export function applyAppleAccent(theme: 'sombre' | 'clair') {
  if (typeof document === 'undefined') return
  const root = document.documentElement.style
  if (theme === 'sombre') {
    root.setProperty('--accent', '#2997ff')
    root.setProperty('--accent-hover', '#5ab0ff')
    root.setProperty('--accent-soft', 'rgba(41, 151, 255, 0.14)')
    root.setProperty('--accent-line', 'rgba(41, 151, 255, 0.42)')
    root.setProperty('--accent-contrast', '#ffffff')
    root.setProperty('--ring', '#2997ff')
  } else {
    root.setProperty('--accent', '#0071e3')
    root.setProperty('--accent-hover', '#0077ed')
    root.setProperty('--accent-soft', 'rgba(0, 113, 227, 0.1)')
    root.setProperty('--accent-line', 'rgba(0, 113, 227, 0.35)')
    root.setProperty('--accent-contrast', '#ffffff')
    root.setProperty('--ring', '#0071e3')
  }
}
