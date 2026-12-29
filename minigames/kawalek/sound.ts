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

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
/** Własne melodie na 32 rzędy, zapisane stopniami gamy: 0 to dźwięk podstawowy, 7 to ten sam oktawę wyżej. */
const TUNES = [
  [0, 4, 2, 4, 5, 4, 2, 1, 0, 4, 2, 4, 7, 6, 4, 4, 5, 7, 5, 3, 4, 5, 4, 2, 1, 3, 2, 1, 4, 2, 1, 0],
  [4, 2, 0, 2, 4, 7, 4, 2, 3, 1, 5, 3, 4, 2, 1, 4, 4, 2, 0, 4, 7, 8, 9, 7, 5, 3, 6, 4, 2, 1, 1, 0],
  [0, 0, 4, 2, 5, 5, 4, 2, 1, 1, 3, 5, 4, 7, 4, 2, 9, 7, 8, 6, 7, 5, 4, 2, 3, 5, 4, 1, 2, 4, 1, 0],
]
/** Każdy przy stole gra inny głos: melodię, tercję, oktawę niżej albo oktawę wyżej. */
const VOICES: { shift: number; type: OscillatorType; volume: number }[] = [
  { shift: 0, type: 'triangle', volume: 0.24 },
  { shift: 2, type: 'triangle', volume: 0.2 },
  { shift: -7, type: 'square', volume: 0.09 },
  { shift: 7, type: 'sine', volume: 0.2 },
]

function pitch(seed: number, row: number, shift: number) {
  const tune = TUNES[Math.abs(Math.trunc(seed)) % TUNES.length]!
  // Każde kolejne powtórzenie melodii idzie ton wyżej.
  const lift = Math.floor(row / tune.length) * 2
  const degree = tune[row % tune.length]! + shift
  const octave = Math.floor(degree / 7)
  return 330 * 2 ** (octave + (MAJOR[degree - octave * 7]! + lift) / 12)
}

export const sound = {
  /** Nuta z melodii. Jej wysokość zależy od rzędu, więc pominięty kufel zostawia dziurę w piosence. */
  note(seed: number, row: number, voice: number, seconds = 0.35) {
    const { shift, type, volume } = VOICES[voice % VOICES.length]!
    const hertz = pitch(seed, row, shift)
    tone(hertz, hertz, 0, seconds, volume, type)
    tone(hertz * 2, hertz * 2, 0, seconds * 0.5, volume * 0.25, 'sine')
  },
  star: () => [0, 0.06, 0.12].forEach((delay, i) => tone(1320 * 1.25 ** i, 1320 * 1.25 ** i, delay, 0.16, 0.1, 'triangle')),
  wrong() {
    tone(196, 180, 0, 0.35, 0.16, 'sawtooth')
    tone(208, 188, 0, 0.35, 0.16, 'sawtooth')
  },
  up: () => [0, 0.07, 0.14, 0.21].forEach((delay, i) => tone(523 * 2 ** (i / 4), 523 * 2 ** (i / 4), delay, 0.2, 0.12, 'triangle')),
  win: () => [0, 4, 7, 12, 16].forEach((step, i) => tone(440 * 2 ** (step / 12), 440 * 2 ** (step / 12), i * 0.08, 0.35, 0.16, 'triangle')),
  lose: () => tone(320, 60, 0, 0.6, 0.18, 'sawtooth'),
}
