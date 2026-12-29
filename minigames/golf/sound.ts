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
  shot: (power: number) => tone(180 + power * 160, 420 + power * 500, 0, 0.12, 0.12 + power * 0.14, 'triangle'),
  /** Strzał wycelowany i czeka. */
  lock: () => tone(620, 930, 0, 0.08, 0.16, 'triangle'),
  /** Stuk lodu o bandę: im mocniej, tym głośniej i wyżej. */
  knock(force: number) {
    const power = Math.min(1, force / 160)
    tone(700 + power * 700, 300, 0, 0.06, 0.05 + power * 0.16, 'square')
  },
  /** Krążek o krążek. */
  clash(force: number) {
    const power = Math.min(1, force / 160)
    tone(260, 90, 0, 0.12, 0.12 + power * 0.18, 'square')
    tone(1400, 700, 0, 0.05, 0.08 + power * 0.1, 'triangle')
  },
  bumper: () => {
    bell(6)
    tone(240, 480, 0, 0.12, 0.2, 'triangle')
  },
  /** Plusk i coraz wyższe dzwonki. */
  cup() {
    tone(900, 140, 0, 0.22, 0.3, 'sine')
    ;[2, 4, 5, 7, 10].forEach((step, i) => bell(step, 0.08 + i * 0.07))
  },
  /** Nowa tura: można celować. */
  turn: () => bell(3),
  rival: () => tone(520, 260, 0, 0.18, 0.14, 'sine'),
  tick: () => tone(1100, 1100, 0, 0.05, 0.12, 'square'),
  lose: () => tone(320, 60, 0, 0.6, 0.2, 'sawtooth'),
}
