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
  tone(note(step), note(step), delay, 0.35, 0.2, 'triangle')
  tone(note(step) * 2, note(step) * 2, delay, 0.2, 0.06, 'sine')
}

export const sound = {
  thud: () => tone(170, 55, 0, 0.14, 0.4, 'sine'),
  perfect(streak: number) {
    const step = Math.min(streak, 10)
    bell(step)
    bell(step + 2, 0.07)
  },
  gold: () => [5, 7, 9, 10].forEach((step, i) => bell(step, 0.1 + i * 0.05)),
  tick: () => tone(1100, 1100, 0, 0.05, 0.12, 'square'),
  miss: () => tone(320, 60, 0, 0.55, 0.2, 'sawtooth'),
  finale: () => [0, 2, 3, 5, 7, 10].forEach((step, i) => bell(step, i * 0.08)),
}
