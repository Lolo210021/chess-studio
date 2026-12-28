import { motion } from 'framer-motion'
import { BrainCircuit, Crown, Sparkles } from 'lucide-react'

/** Visual animé du dashboard : orbites, grille et noyau local. */
export function AutonomyVisual() {
  return (
    <div className="autonomy-visual" aria-hidden="true">
      <div className="autonomy-visual-grid" />
      {[0, 1, 2].map((ring) => (
        <motion.span
          key={ring}
          className={`autonomy-orbit autonomy-orbit-${ring}`}
          animate={{ rotate: ring % 2 === 0 ? 360 : -360 }}
          transition={{ duration: 22 + ring * 8, repeat: Infinity, ease: 'linear' }}
        >
          <span className="autonomy-orbit-dot" />
        </motion.span>
      ))}
      <motion.div
        className="autonomy-core"
        animate={{ y: [0, -12, 0], rotate: [-2, 2, -2] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Crown size={52} strokeWidth={1.25} />
        <BrainCircuit size={22} className="autonomy-core-circuit" />
      </motion.div>
      <motion.span
        className="autonomy-spark autonomy-spark-a"
        animate={{ scale: [1, 1.5, 1], opacity: [0.35, 1, 0.35] }}
        transition={{ duration: 3.5, repeat: Infinity }}
      >
        <Sparkles size={18} />
      </motion.span>
      <motion.span
        className="autonomy-spark autonomy-spark-b"
        animate={{ scale: [1.3, 0.8, 1.3], opacity: [0.25, 0.8, 0.25] }}
        transition={{ duration: 4.5, repeat: Infinity }}
      >
        <Sparkles size={14} />
      </motion.span>
      <div className="autonomy-visual-caption">
        <span className="autonomy-status-dot" /> LOCAL // LIVE
      </div>
    </div>
  )
}
