import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react'

/** Vrai si l'utilisateur demande moins de mouvement (préférence système). */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Apparition au défilement : la classe `is-in` déclenche la transition CSS. */
export function Reveal({
  children,
  delay = 0,
  as: Tag = 'div',
  className = '',
  style,
}: {
  children?: ReactNode
  delay?: number
  as?: ElementType
  className?: string
  style?: CSSProperties
}) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
      setShown(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true)
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.08 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <Tag
      ref={ref}
      className={`reveal ${shown ? 'is-in' : ''} ${className}`.trim()}
      style={{ ...style, '--d': `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  )
}

/**
 * Effets globaux : halo qui suit le pointeur (souris fine uniquement),
 * parallaxe des captures au défilement, et variables --mx/--my pour les cartes.
 * Le halo est un élément unique déplacé par transform ; la boucle d'animation
 * ne tourne que pendant un déplacement. Tout est désactivé avec prefers-reduced-motion.
 */
export function useGlobalMotion() {
  useEffect(() => {
    if (prefersReducedMotion()) return

    // Les mockups flottants ne tournent que lorsqu'ils sont visibles.
    const floats = document.querySelectorAll<HTMLElement>('.float, .float-slow')
    const floatIo =
      'IntersectionObserver' in window
        ? new IntersectionObserver((entries) => {
            for (const e of entries) e.target.classList.toggle('is-off', !e.isIntersecting)
          })
        : null
    floats.forEach((el) => floatIo?.observe(el))

    const fine = window.matchMedia('(pointer: fine)').matches
    const glow = document.querySelector<HTMLElement>('.cursor-glow')
    let tx = window.innerWidth / 2
    let ty = window.innerHeight / 3
    let cx = tx
    let cy = ty
    let raf = 0

    const glowStep = () => {
      cx += (tx - cx) * 0.14
      cy += (ty - cy) * 0.14
      if (glow) glow.style.transform = `translate3d(${(cx - 300).toFixed(1)}px, ${(cy - 300).toFixed(1)}px, 0)`
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5 ? requestAnimationFrame(glowStep) : 0
    }

    const onPointer = (e: PointerEvent) => {
      tx = e.clientX
      ty = e.clientY
      if (fine && glow && !raf) raf = requestAnimationFrame(glowStep)
      const card = (e.target as HTMLElement | null)?.closest<HTMLElement>('.spot')
      if (card) {
        const b = card.getBoundingClientRect()
        card.style.setProperty('--mx', `${e.clientX - b.left}px`)
        card.style.setProperty('--my', `${e.clientY - b.top}px`)
      }
    }

    let parallaxQueued = false
    const parallax = () => {
      parallaxQueued = false
      const mid = window.innerHeight / 2
      document.querySelectorAll<HTMLElement>('[data-parallax]').forEach((el) => {
        const speed = Number(el.dataset.parallax) || 0.06
        const b = el.getBoundingClientRect()
        if (b.bottom < -200 || b.top > window.innerHeight + 200) return
        const offset = (b.top + b.height / 2 - mid) * -speed
        el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`
      })
    }
    const onScroll = () => {
      if (parallaxQueued) return
      parallaxQueued = true
      requestAnimationFrame(parallax)
    }

    if (fine) window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    parallax()

    return () => {
      cancelAnimationFrame(raf)
      floatIo?.disconnect()
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
}

/** Inclinaison 3D douce qui suit le pointeur au-dessus d'un élément. */
export function useTilt<T extends HTMLElement>(strength = 5) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion() || !window.matchMedia('(pointer: fine)').matches) return
    let frame = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const b = el.getBoundingClientRect()
        const px = (e.clientX - b.left) / b.width - 0.5
        const py = (e.clientY - b.top) / b.height - 0.5
        el.style.setProperty('--ry', `${(px * strength).toFixed(2)}deg`)
        el.style.setProperty('--rx', `${(-py * strength).toFixed(2)}deg`)
        el.style.setProperty('--gx', `${((px + 0.5) * 100).toFixed(1)}%`)
        el.style.setProperty('--gy', `${((py + 0.5) * 100).toFixed(1)}%`)
      })
    }
    const onLeave = () => {
      el.style.setProperty('--ry', '0deg')
      el.style.setProperty('--rx', '0deg')
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [strength])
  return ref
}
