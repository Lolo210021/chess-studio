import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Comportement modal commun : focus initial, piège de focus sur Tab, fermeture
 * par Échap, restitution du focus à l'élément déclencheur à la fermeture.
 *
 * À appeler avant tout retour anticipé (`if (!open) return null`) : `open`
 * vaut alors `false` et le hook ne fait rien.
 */
export function useDialogFocus(open: boolean, onClose: () => void): RefObject<HTMLDivElement> {
  const dialogRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)
  // `onClose` est souvent une arrow inline : la garder dans une ref évite de
  // rejouer l'effet (et donc de voler le focus) à chaque rendu du parent.
  const closeRef = useRef(onClose)

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const root = dialogRef.current
    if (!root) return
    const opener = document.activeElement
    restoreRef.current = opener instanceof HTMLElement ? opener : null
    const focusables = () => Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
    // useEffect s'exécute après le montage du DOM : le focus peut être posé
    // directement (un rAF serait une frame de retard inutile).
    const initial = focusables()
    ;(initial[0] ?? root).focus()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        closeRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      const inside = current instanceof Node && root.contains(current)
      if (e.shiftKey && (!inside || current === first)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (!inside || current === last)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      const back = restoreRef.current
      restoreRef.current = null
      if (back && document.contains(back)) back.focus()
    }
  }, [open])

  return dialogRef
}
