// Własne dźwięki liczone w przeglądarce, bez plików. Na telefonie ruszają dopiero po dotknięciu.
let audio: AudioContext | null = null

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
  grab: () => tone(420, 520, 0, 0.05, 0.12, 'triangle'),
  /** Skrzypienie przy zbyt szybkim ciągnięciu. */
  creak: () => tone(150, 95, 0, 0.1, 0.12, 'sawtooth'),
  out() {
    tone(300, 900, 0, 0.1, 0.18, 'triangle')
  },
  place(value: number) {
    tone(160, 80, 0, 0.1, 0.25, 'triangle')
    ;(value >= 60 ? [5, 7, 9, 10] : value >= 30 ? [4, 6, 8] : [3, 5]).forEach((step, i) => bell(step, 0.04 + i * 0.06))
  },
  thud: () => tone(150, 60, 0, 0.14, 0.24, 'triangle'),
  other: () => tone(150, 90, 0, 0.07, 0.07, 'triangle'),
  fall() {
    ;[0, 0.09, 0.17, 0.27, 0.4].forEach((delay, i) => tone(260 - i * 30, 50, delay, 0.2, 0.24, i % 2 ? 'square' : 'sawtooth'))
  },
  alarm: () => tone(620, 620, 0, 0.07, 0.1, 'square'),
  rush: () => [5, 5, 7].forEach((step, i) => bell(step, i * 0.1)),
  tick: () => tone(1100, 1100, 0, 0.05, 0.12, 'square'),
  win: () => [2, 4, 5, 7, 10].forEach((step, i) => bell(step, i * 0.08)),
  lose: () => tone(320, 60, 0, 0.6, 0.2, 'sawtooth'),
}
