import type { CSSProperties } from 'react'

export type LucideAssetName = 'sparkles' | 'swords' | 'trophy'

/**
 * Asset SVG chargé depuis `public/` et coloré avec `currentColor`.
 * Le masque CSS évite de figer le stroke des SVG dans une couleur de thème.
 * Licence ISC : voir `public/icons/lucide/LICENSE.txt`.
 */
export function LucideAsset({ name, className = '' }: { name: LucideAssetName; className?: string }) {
  return <MaskAsset src={`./icons/lucide/${name}.svg`} className={className} />
}

/**
 * Variante générique de `LucideAsset` : même mécanisme de masque CSS
 * (classe `.lucide-asset` de index.css), mais une URL libre sous `public/`.
 * Permet d'intégrer d'autres collections (icônes Tabler, pièces SVG) sans
 * créer un nouveau système d'icônes.
 */
export function MaskAsset({ src, size, className = '' }: { src: string; size?: number; className?: string }) {
  const style = {
    WebkitMaskImage: `url("${src}")`,
    maskImage: `url("${src}")`,
    ...(size ? { fontSize: size } : {}),
  } as CSSProperties

  return <span className={`lucide-asset ${className}`} style={style} aria-hidden />
}
