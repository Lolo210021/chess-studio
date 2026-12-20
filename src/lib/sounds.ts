/**
 * Sons de Chess Studio — synthèse WebAudio, aucun fichier externe.
 *
 * Trois sonorités au choix (réglage `soundTheme`) :
 *  - `bois`    : impact mat et chaleureux, timbres doux (défaut) ;
 *  - `cristal` : hauteurs plus claires, décroissance longue, éclat métallique ;
 *  - `minimal` : clics secs, très courts et discrets, sans résonance.
 * Tout passe par un compresseur léger pour que les sons restent doux même sur
 * haut-parleur d'ordinateur portable.
 */
import type { SoundTheme } from '../types'

let ctx: AudioContext | null = null
let master: GainNode | null = null

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.7
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -18
      comp.knee.value = 12
      comp.ratio.value = 3
      comp.attack.value = 0.003
      comp.release.value = 0.18
      master.connect(comp).connect(ctx.destination)
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function output(): AudioNode | null {
  const ac = audio()
  return ac && master ? master : null
}

/** Note enveloppée (attaque douce, décroissance naturelle). */
function tone(
  freq: number,
  start: number,
  duration: number,
  opts: { type?: OscillatorType; gain?: number; attack?: number; pan?: number } = {},
): void {
  const ac = audio()
  const out = output()
  if (!ac || !out) return
  const { type = 'sine', gain = 0.12, attack = 0.004, pan = 0 } = opts
  const osc = ac.createOscillator()
  const g = ac.createGain()
  const p = ac.createStereoPanner()
  osc.type = type
  osc.frequency.value = freq
  p.pan.value = pan
  const t = ac.currentTime + start
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(gain, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(g).connect(p).connect(out)
  osc.start(t)
  osc.stop(t + duration + 0.05)
}

/** Bruit filtré : l’impact « bois » des pièces. */
function knock(start: number, opts: { freq?: number; q?: number; gain?: number; duration?: number } = {}): void {
  const ac = audio()
  const out = output()
  if (!ac || !out) return
  const { freq = 900, q = 1.2, gain = 0.22, duration = 0.09 } = opts
  const length = Math.max(1, Math.floor(ac.sampleRate * duration))
  const buffer = ac.createBuffer(1, length, ac.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3)
  }
  const src = ac.createBufferSource()
  src.buffer = buffer
  const filter = ac.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = freq
  filter.Q.value = q
  const g = ac.createGain()
  g.gain.value = gain
  const t = ac.currentTime + start
  src.connect(filter).connect(g).connect(out)
  src.start(t)
}

export const SOUND_THEMES: { id: SoundTheme; label: string; description: string }[] = [
  { id: 'bois', label: 'Bois', description: 'Impact mat et chaleureux, timbres doux — la sonorité historique.' },
  { id: 'cristal', label: 'Cristal', description: 'Hauteurs claires et résonance longue, éclat de verre sur les coups et les victoires.' },
  { id: 'minimal', label: 'Minimal', description: 'Clics secs et très courts, discrets, sans résonance.' },
]

interface ThemeProfile {
  /** Type d’onde par défaut des notes. */
  type: OscillatorType
  /** Multiplicateur de hauteur. */
  pitch: number
  /** Multiplicateur de gain des notes. */
  toneGain: number
  /** Multiplicateur de décroissance des notes. */
  toneDecay: number
  /** Multiplicateur de fréquence du bruit d’impact. */
  knockFreq: number
  /** Résonance du filtre d’impact. */
  knockQ: number
  /** Multiplicateur de gain du bruit d’impact. */
  knockGain: number
  /** Multiplicateur de durée du bruit d’impact. */
  knockDuration: number
  /** Ajoute un éclat aigu sur les sons de réussite. */
  shimmer: boolean
}

const PROFILES: Record<SoundTheme, ThemeProfile> = {
  bois: {
    type: 'sine', pitch: 1, toneGain: 1, toneDecay: 1,
    knockFreq: 1, knockQ: 1.1, knockGain: 1, knockDuration: 1, shimmer: false,
  },
  cristal: {
    type: 'sine', pitch: 1.5, toneGain: 0.72, toneDecay: 1.25,
    knockFreq: 2.1, knockQ: 2.4, knockGain: 0.5, knockDuration: 0.6, shimmer: true,
  },
  minimal: {
    type: 'triangle', pitch: 0.78, toneGain: 0.55, toneDecay: 0.55,
    knockFreq: 1.5, knockQ: 1.6, knockGain: 0.45, knockDuration: 0.45, shimmer: false,
  },
}

export type SoundName =
  | 'move'
  | 'capture'
  | 'castle'
  | 'promote'
  | 'check'
  | 'brilliant'
  | 'win'
  | 'lose'
  | 'solve'
  | 'error'
  | 'lowTime'

/** Joue un son nommé (silencieux si AudioContext indisponible). */
export function playSound(name: SoundName, enabled: boolean, theme: SoundTheme = 'bois'): void {
  if (!enabled) return
  const profile = PROFILES[theme] ?? PROFILES.bois
  const v = 0.9 + Math.random() * 0.2 // micro-variation : jamais deux coups identiques

  const themedType = (base: OscillatorType): OscillatorType => {
    if (theme === 'cristal') return 'sine'
    if (theme === 'minimal' && (base === 'sawtooth' || base === 'square')) return 'triangle'
    return base
  }
  const t = (
    freq: number,
    start: number,
    duration: number,
    opts: { type?: OscillatorType; gain?: number; pan?: number } = {},
  ) => {
    tone(freq * profile.pitch, start, duration * profile.toneDecay, {
      type: themedType(opts.type ?? profile.type),
      gain: (opts.gain ?? 0.1) * profile.toneGain,
      pan: opts.pan,
    })
  }
  const k = (
    start: number,
    opts: { freq?: number; q?: number; gain?: number; duration?: number } = {},
  ) => {
    knock(start, {
      freq: (opts.freq ?? 850) * profile.knockFreq,
      q: (opts.q ?? 1.2) * profile.knockQ,
      gain: (opts.gain ?? 0.22) * profile.knockGain,
      duration: (opts.duration ?? 0.07) * profile.knockDuration,
    })
  }

  switch (name) {
    case 'move':
      k(0, { freq: 850 * v, q: 1.1, gain: 0.2, duration: 0.07 })
      t(190 * v, 0, 0.06, { type: 'sine', gain: 0.05 })
      break
    case 'capture':
      k(0, { freq: 650 * v, q: 0.9, gain: 0.3, duration: 0.11 })
      k(0.05, { freq: 320, q: 1.4, gain: 0.16, duration: 0.08 })
      t(95, 0.01, 0.12, { type: 'triangle', gain: 0.06 })
      break
    case 'castle':
      k(0, { freq: 800 * v, gain: 0.18, duration: 0.06 })
      k(0.11, { freq: 760 * v, gain: 0.16, duration: 0.06 })
      break
    case 'promote':
      t(523.25, 0, 0.18, { type: 'triangle', gain: 0.1 })
      t(659.25, 0.08, 0.18, { type: 'triangle', gain: 0.1 })
      t(783.99, 0.16, 0.3, { type: 'triangle', gain: 0.11 })
      if (profile.shimmer) t(1567.98, 0.22, 0.5, { type: 'sine', gain: 0.05, pan: 0.15 })
      break
    case 'check':
      t(880, 0, 0.16, { type: 'sine', gain: 0.1 })
      t(1318.5, 0.1, 0.3, { type: 'sine', gain: 0.08, pan: 0.15 })
      break
    case 'brilliant':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => t(f, i * 0.085, 0.42, { type: 'sine', gain: 0.11, pan: i * 0.12 - 0.18 }))
      t(1567.98, 0.34, 0.5, { type: 'sine', gain: 0.06, pan: 0.2 })
      if (profile.shimmer) t(2093, 0.44, 0.45, { type: 'sine', gain: 0.035, pan: -0.25 })
      break
    case 'win':
      [392, 523.25, 659.25, 783.99].forEach((f, i) => t(f, i * 0.11, 0.5, { type: 'triangle', gain: 0.1 }))
      if (profile.shimmer) t(1567.98, 0.4, 0.6, { type: 'sine', gain: 0.045, pan: 0.2 })
      break
    case 'lose':
      [392, 349.23, 293.66, 233.08].forEach((f, i) => t(f, i * 0.13, 0.48, { type: 'sine', gain: 0.1 }))
      break
    case 'solve':
      t(659.25, 0, 0.14, { type: 'triangle', gain: 0.1 })
      t(987.77, 0.1, 0.34, { type: 'triangle', gain: 0.1 })
      if (profile.shimmer) t(1318.5, 0.16, 0.36, { type: 'sine', gain: 0.04, pan: 0.15 })
      break
    case 'error':
      t(180, 0, 0.12, { type: 'sawtooth', gain: 0.06 })
      t(140, 0.08, 0.16, { type: 'sawtooth', gain: 0.05 })
      break
    case 'lowTime':
      t(1200, 0, 0.05, { type: 'square', gain: 0.03 })
      break
  }
}
