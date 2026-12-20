import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SOUND_THEMES, playSound, type SoundName } from '../sounds'
import type { SoundTheme } from '../../types'

// Contrats des sonorités 0.8.1 : trois timbres (`bois`, `cristal`, `minimal`),
// synthèse WebAudio sans fichier externe, silencieux si AudioContext est absent.

interface FakeOscillator {
  type: OscillatorType
  frequency: { value: number }
  connect: (node: unknown) => unknown
  start: () => void
  stop: () => void
}

const oscillators: FakeOscillator[] = []

class FakeParam {
  value = 0
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
}

class FakeNode {
  connect(node: unknown): unknown {
    return node
  }
}

class FakeGain extends FakeNode {
  gain = new FakeParam()
}

class FakePanner extends FakeNode {
  pan = new FakeParam()
}

class FakeCompressor extends FakeNode {
  threshold = new FakeParam()
  knee = new FakeParam()
  ratio = new FakeParam()
  attack = new FakeParam()
  release = new FakeParam()
}

class FakeBufferSource extends FakeNode {
  buffer: unknown = null
  start() {}
}

class FakeFilter extends FakeNode {
  type = 'bandpass'
  frequency = new FakeParam()
  Q = new FakeParam()
}

class FakeOscillatorNode extends FakeNode implements FakeOscillator {
  type: OscillatorType = 'sine'
  frequency = new FakeParam()
  start() {}
  stop() {}
  constructor() {
    super()
    oscillators.push(this)
  }
}

class FakeAudioContext {
  currentTime = 0
  state = 'running'
  sampleRate = 44100
  destination = {}
  resume = vi.fn(async () => {})
  createGain() {
    return new FakeGain()
  }
  createStereoPanner() {
    return new FakePanner()
  }
  createDynamicsCompressor() {
    return new FakeCompressor()
  }
  createOscillator() {
    return new FakeOscillatorNode()
  }
  createBuffer(_channels: number, length: number, _rate: number) {
    return { getChannelData: () => new Float32Array(length) }
  }
  createBufferSource() {
    return new FakeBufferSource()
  }
  createBiquadFilter() {
    return new FakeFilter()
  }
}

function firstFrequencyFor(theme: SoundTheme, name: SoundName = 'check'): number {
  oscillators.length = 0
  playSound(name, true, theme)
  expect(oscillators.length).toBeGreaterThan(0)
  return oscillators[0].frequency.value
}

beforeEach(() => {
  oscillators.length = 0
  vi.stubGlobal('AudioContext', FakeAudioContext)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Sons — trois sonorités (soundTheme)', () => {
  it('expose exactement bois, cristal et minimal avec un libellé et une description', () => {
    expect(SOUND_THEMES).toHaveLength(3)
    expect(SOUND_THEMES.map((t) => t.id)).toEqual(['bois', 'cristal', 'minimal'])
    for (const theme of SOUND_THEMES) {
      expect(theme.label.length).toBeGreaterThan(2)
      expect(theme.description.length).toBeGreaterThan(10)
    }
  })

  it('applique réellement le timbre choisi : cristal plus aigu, minimal plus grave que bois', () => {
    const bois = firstFrequencyFor('bois')
    const cristal = firstFrequencyFor('cristal')
    const minimal = firstFrequencyFor('minimal')

    expect(bois).toBeCloseTo(880)
    expect(cristal).toBeCloseTo(880 * 1.5)
    expect(minimal).toBeCloseTo(880 * 0.78)
    expect(cristal).toBeGreaterThan(bois)
    expect(minimal).toBeLessThan(bois)
  })

  it('joue tous les sons nommés avec chaque sonorité sans lever d’erreur', () => {
    const names: SoundName[] = ['move', 'capture', 'castle', 'promote', 'check', 'brilliant', 'win', 'lose', 'solve', 'error', 'lowTime']
    for (const theme of SOUND_THEMES) {
      for (const name of names) {
        expect(() => playSound(name, true, theme.id)).not.toThrow()
      }
    }
  })

  it('reste silencieux quand les sons sont désactivés et tolère l’absence d’AudioContext', () => {
    oscillators.length = 0
    playSound('move', false, 'bois')
    expect(oscillators).toHaveLength(0)

    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)
    expect(() => playSound('move', true, 'cristal')).not.toThrow()
  })
})
