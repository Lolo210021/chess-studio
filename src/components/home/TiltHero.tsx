import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * Inclinaison 3D légère de la scène d'accueil : le cadre suit le pointeur avec
 * un léger parallaxe, sans particules ni animation permanente. Le rendu reste
 * sur le compositeur (variables CSS) : aucun re-render pendant le mouvement.
 */
export function TiltHero({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(mq.matches)
    update()
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [])

  const reset = useCallback(() => {
    const el = ref.current
    if (!el) return
    el.style.removeProperty('--tilt-x')
    el.style.removeProperty('--tilt-y')
    el.style.removeProperty('--tilt-scale')
    el.style.removeProperty('--tilt-shine-x')
    el.style.removeProperty('--tilt-shine-y')
  }, [])

  // Filet natif pour les pertes de focus clavier : `focusout`/`blur` sur
  // l'élément garantissent la remise à zéro même si l'événement synthétique
  // React n'est pas déclenché (focus programmatique, changement de fenêtre).
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onFocusOut = () => reset()
    el.addEventListener('focusout', onFocusOut)
    el.addEventListener('blur', onFocusOut)
    return () => {
      el.removeEventListener('focusout', onFocusOut)
      el.removeEventListener('blur', onFocusOut)
    }
  }, [reset])

  const move = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType === 'touch') return
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    // Inclinaison très discrète : 3° sur l'axe horizontal et 4° sur l'axe
    // vertical au maximum, pour un simple relief sans distraire du texte.
    el.style.setProperty('--tilt-x', `${((0.5 - y) * 6).toFixed(2)}deg`)
    el.style.setProperty('--tilt-y', `${((x - 0.5) * 8).toFixed(2)}deg`)
    el.style.setProperty('--tilt-shine-x', `${(x * 100).toFixed(1)}%`)
    el.style.setProperty('--tilt-shine-y', `${(y * 100).toFixed(1)}%`)
  }, [reduced])

  return (
    <div
      ref={ref}
      className="tilt-hero mx-auto w-full"
      tabIndex={0}
      aria-label="Aperçu de la position analysée par Studio Engine"
      onPointerMove={move}
      onPointerLeave={reset}
      onBlur={reset}
      onKeyDown={(e) => { if (e.key === 'Tab') reset() }}
    >
      {children}
      <span className="tilt-shine" aria-hidden />
    </div>
  )
}
