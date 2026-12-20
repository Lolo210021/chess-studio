import { useEffect, useRef } from 'react'

/**
 * Halo bleu « Apple » qui suit le pointeur dans l'interface Luxe.
 *
 * - uniquement sur les menus / pages de travail, jamais dans /jouer ;
 * - aucune particule, aucun re-render React : deux variables CSS et un RAF ;
 * - suit le doigt ? Non : sur tactile il n'y a pas de survol, on laisse la
 *   surface intacte ;
 * - `prefers-reduced-motion` : halo statique et discret.
 */
export function PointerGlow({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    const reduced = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      el.style.setProperty('--glow-x', '50%')
      el.style.setProperty('--glow-y', '42%')
      return
    }
    let targetX = window.innerWidth * 0.5
    let targetY = window.innerHeight * 0.38
    let x = targetX
    let y = targetY
    let running = false
    const tick = () => {
      x += (targetX - x) * 0.16
      y += (targetY - y) * 0.16
      el.style.setProperty('--glow-x', `${x.toFixed(1)}px`)
      el.style.setProperty('--glow-y', `${y.toFixed(1)}px`)
      if (Math.abs(targetX - x) > 0.5 || Math.abs(targetY - y) > 0.5) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        rafRef.current = null
        running = false
      }
    }
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      targetX = event.clientX
      targetY = event.clientY
      if (!running) {
        running = true
        rafRef.current = requestAnimationFrame(tick)
      }
    }
    const onLeave = () => {
      targetX = window.innerWidth * 0.5
      targetY = window.innerHeight * 0.38
      if (!running) {
        running = true
        rafRef.current = requestAnimationFrame(tick)
      }
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    window.addEventListener('blur', onLeave)
    el.style.setProperty('--glow-x', `${x}px`)
    el.style.setProperty('--glow-y', `${y}px`)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onLeave)
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [enabled])

  return enabled ? <div ref={ref} className="pointer-glow" aria-hidden /> : null
}
