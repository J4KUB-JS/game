// Własne dźwięki liczone w przeglądarce, bez plików. Na telefonie ruszają dopiero po dotknięciu.
let audio: AudioContext | null = null
let hiss: GainNode | null = null
let jetting = false

/** Wołaj przy dotknięciu i puszczeniu: iPhone włącza dźwięk dopiero po puszczeniu palca. */
export function unlock() {
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') void audio.resume().catch(() => {})
  } catch {
    audio = null
  }
}

function tone(from: number, to: number, delay: number, seconds: number, volume: number, type: OscillatorType) {
  if (audio?.state !== 'running') return
  const start = audio.currentTime + delay
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(from, start)
  oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds)
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds)
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start(start)
  oscillator.stop(start + seconds)
}

/** Kolejne stopnie pentatoniki: każdy wyższy i żaden nie fałszuje. */
const SCALE = [0, 2, 4, 7, 9]
const note = (step: number) => 392 * 2 ** (Math.floor(step / 5) + SCALE[step % 5]! / 12)
const bell = (step: number, delay = 0) => {
  tone(note(step), note(step), delay, 0.3, 0.18, 'triangle')
  tone(note(step) * 2, note(step) * 2, delay, 0.18, 0.05, 'sine')
}

export const sound = {
  /** Szum plecaka, dopóki trzyma się palec. */
  jet(on: boolean) {
    if (on === jetting || (on && audio?.state !== 'running')) return
    jetting = on
    if (!audio) return
    if (!hiss) {
      const noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const source = audio.createBufferSource()
      const filter = audio.createBiquadFilter()
      hiss = audio.createGain()
      hiss.gain.value = 0
      source.buffer = noise
      source.loop = true
      filter.type = 'bandpass'
      filter.frequency.value = 700
      source.connect(filter).connect(hiss).connect(audio.destination)
      source.start()
    }
    hiss.gain.setTargetAtTime(on ? 0.12 : 0, audio.currentTime, 0.04)
  },
  /** Kolejny kapsel z rzędu dzwoni wyżej. */
  grab: (nth: number) => bell(Math.min(12, 3 + nth)),
  warn: () => [0, 0.16, 0.32].forEach((delay) => tone(880, 880, delay, 0.09, 0.12, 'square')),
  shoot() {
    tone(220, 900, 0, 0.09, 0.24, 'triangle')
    tone(1600, 300, 0.05, 0.4, 0.07, 'sawtooth')
  },
  frenzy: () => [2, 4, 5, 7, 9, 10].forEach((step, i) => bell(step, i * 0.05)),
  smash() {
    tone(2200, 700, 0, 0.16, 0.1, 'square')
    tone(180, 60, 0, 0.2, 0.24, 'triangle')
  },
  crash() {
    tone(500, 70, 0, 0.35, 0.28, 'sawtooth')
    tone(1900, 1200, 0, 0.1, 0.1, 'square')
  },
  rush: () => [5, 5, 7].forEach((step, i) => bell(step, i * 0.1)),
  tick: () => tone(1100, 1100, 0, 0.05, 0.12, 'square'),
  win: () => [2, 4, 5, 7, 10].forEach((step, i) => bell(step, i * 0.08)),
  lose: () => tone(320, 60, 0, 0.6, 0.2, 'sawtooth'),
}
