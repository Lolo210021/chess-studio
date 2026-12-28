import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, BrainCircuit, Command, Globe, House, Palette, Search, Settings, Sparkles, Swords, Target, Trophy, User, X, Zap, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useI18n } from '../../lib/i18n'

interface CommandItem {
  to: string
  labelKey: string
  groupKey: string
  icon: LucideIcon
}

const ITEMS: CommandItem[] = [
  { to: '/', labelKey: 'app.nav.accueil', groupKey: 'app.nav.pratiquer', icon: House },
  { to: '/jouer', labelKey: 'app.nav.jouer', groupKey: 'app.nav.pratiquer', icon: Swords },
  { to: '/puzzles', labelKey: 'app.nav.puzzles', groupKey: 'app.nav.pratiquer', icon: Target },
  { to: '/entrainement', labelKey: 'app.nav.entrainement', groupKey: 'app.nav.pratiquer', icon: BrainCircuit },
  { to: '/analyse', labelKey: 'app.nav.analyse', groupKey: 'app.nav.explorer', icon: BrainCircuit },
  { to: '/arene', labelKey: 'app.nav.arene', groupKey: 'app.nav.explorer', icon: Trophy },
  { to: '/bibliotheque', labelKey: 'app.nav.bibliotheque', groupKey: 'app.nav.pratiquer', icon: BookOpen },
  { to: '/enligne', labelKey: 'app.nav.enligne', groupKey: 'app.nav.explorer', icon: Globe },
  { to: '/createur', labelKey: 'app.nav.createur', groupKey: 'app.nav.progresser', icon: Palette },
  { to: '/moteur', labelKey: 'app.nav.moteur', groupKey: 'app.nav.explorer', icon: Zap },
  { to: '/compte', labelKey: 'app.compte', groupKey: 'app.nav.progresser', icon: User },
  { to: '/parametres', labelKey: 'app.parametres', groupKey: 'app.nav.progresser', icon: Settings },
]

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

/** Palette de navigation accessible, ouverte avec Cmd/Ctrl + K. */
export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const items = useMemo(() => ITEMS.map((item) => ({ ...item, label: t(item.labelKey), group: t(item.groupKey) })), [t])
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    if (!needle) return items
    return items.filter((item) => `${item.label} ${item.group}`.toLocaleLowerCase().includes(needle))
  }, [items, query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => setActiveIndex(0), [query])

  const select = (item: (typeof items)[number]) => {
    navigate(item.to)
    onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="autonomy-command-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.section
            className="autonomy-command-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Palette de commandes"
            initial={{ opacity: 0, y: -18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === 'Escape') onClose()
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((index) => Math.min(index + 1, filtered.length - 1))
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((index) => Math.max(index - 1, 0))
              }
              if (event.key === 'Enter' && filtered[activeIndex]) {
                event.preventDefault()
                select(filtered[activeIndex])
              }
            }}
          >
            <div className="autonomy-command-input">
              <Search size={18} />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rechercher une page, un mode, une action…"
                aria-label="Rechercher une commande"
              />
              <button type="button" onClick={onClose} aria-label="Fermer la palette"><X size={16} /></button>
            </div>
            <div className="autonomy-command-hint"><Command size={12} /> Navigation rapide · ↑ ↓ pour naviguer · ↵ pour ouvrir</div>
            <div className="autonomy-command-results">
              {filtered.length === 0 ? (
                <p className="autonomy-command-empty">Aucune commande trouvée.</p>
              ) : filtered.map((item, index) => {
                const Icon = item.icon
                return (
                  <button
                    type="button"
                    key={item.to}
                    className={`autonomy-command-result ${index === activeIndex ? 'active' : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => select(item)}
                    aria-selected={index === activeIndex}
                  >
                    <span className="autonomy-command-result-icon"><Icon size={17} /></span>
                    <span><strong>{item.label}</strong><small>{item.group}</small></span>
                    <Sparkles size={13} />
                  </button>
                )
              })}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
