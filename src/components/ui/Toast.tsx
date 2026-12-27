import { useEffect, useState, createContext, useContext, type ReactNode } from 'react'
import { Icon } from './Icon'

interface ToastItem { id: number; message: string; kind: 'info' | 'error' | 'success' }
interface ToastCtx { notify: (message: string, kind?: ToastItem['kind']) => void }

const ToastContext = createContext<ToastCtx>({ notify: () => undefined })

export function useToast(): ToastCtx {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const notify = (message: string, kind: ToastItem['kind'] = 'info') => {
    const id = Date.now() + Math.random()
    setItems((prev) => [...prev.slice(-3), { id, message, kind }])
  }

  useEffect(() => {
    if (items.length === 0) return
    const t = setTimeout(() => setItems((prev) => prev.slice(1)), 3500)
    return () => clearTimeout(t)
  }, [items])

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        className="toast-container pointer-events-none fixed left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2"
        role="status"
        aria-live="polite"
      >
        {items.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto slide-in flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] shadow-2xl"
            style={{
              background: 'var(--surface-3)',
              color: 'var(--text)',
              border: `1px solid ${t.kind === 'error' ? 'rgba(208,106,95,.35)' : t.kind === 'success' ? 'rgba(143,191,127,.3)' : 'var(--border)'}`,
            }}
          >
            <span
              className="mt-0.5 shrink-0"
              style={{ color: t.kind === 'error' ? 'var(--danger)' : t.kind === 'success' ? 'var(--ok)' : 'var(--accent)' }}
              aria-hidden
            >
              <Icon name={t.kind === 'error' ? 'x' : t.kind === 'success' ? 'check' : 'info'} size={15} />
            </span>
            <span className="leading-snug">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
