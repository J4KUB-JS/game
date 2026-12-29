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
  /** Stuknięcie szkła i syk. */
  drop() {
    tone(1500, 1100, 0, 0.06, 0.14, 'triangle')
    tone(2600, 3400, 0.05, 0.14, 0.03, 'sawtooth')
  },
  /** Korek i chlust. Cudze wybuchy są cichsze. */
  boom(mine: boolean) {
    const volume = mine ? 0.3 : 0.14
    tone(320, 60, 0, 0.22, volume, 'triangle')
    tone(900, 200, 0, 0.07, volume * 0.6, 'square')
  },
  splashed() {
    tone(500, 90, 0, 0.35, 0.28, 'sawtooth')
  },
  scored: () => [4, 6, 8].forEach((step, i) => bell(step, i * 0.06)),
  power: () => [2, 5].forEach((step, i) => bell(step, i * 0.07)),
  flood: () => tone(140, 320, 0, 0.7, 0.22, 'sine'),
  tick: () => tone(1100, 1100, 0, 0.05, 0.12, 'square'),
  win: () => [2, 4, 5, 7, 10].forEach((step, i) => bell(step, i * 0.08)),
  lose: () => tone(320, 60, 0, 0.6, 0.2, 'sawtooth'),
}
