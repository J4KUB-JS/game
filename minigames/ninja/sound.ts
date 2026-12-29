// Własne dźwięki liczone w przeglądarce, bez plików. Na telefonie ruszają dopiero po dotknięciu.
let audio: AudioContext | null = null
let noise: AudioBuffer | null = null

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

/** Szum przez filtr: świst noża, chlust soku, wybuch. */
function hiss(from: number, to: number, seconds: number, volume: number, type: BiquadFilterType) {
  if (audio?.state !== 'running') return
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const start = audio.currentTime
  const source = audio.createBufferSource()
  const filter = audio.createBiquadFilter()
  const gain = audio.createGain()
  source.buffer = noise
  filter.type = type
  filter.frequency.setValueAtTime(from, start)
  filter.frequency.exponentialRampToValueAtTime(to, start + seconds)
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds)
  source.connect(filter).connect(gain).connect(audio.destination)
  source.start(start, Math.random() * 0.5, seconds)
}

const SCALE = [0, 2, 4, 7, 9]
const note = (step: number) => 440 * 2 ** (Math.floor(step / 5) + SCALE[step % 5]! / 12)
const bell = (step: number, delay = 0) => tone(note(step), note(step), delay, 0.25, 0.16, 'triangle')

export const sound = {
  swish: () => hiss(1200, 4200, 0.13, 0.12, 'bandpass'),
  cut(combo: number, bottle: boolean) {
    hiss(2600, 500, 0.16, 0.3, 'lowpass')
    tone(420, 130, 0, 0.09, 0.16, 'triangle')
    if (bottle) [2100, 2900, 3700].forEach((hertz, i) => tone(hertz, hertz * 0.9, i * 0.03, 0.12, 0.06, 'square'))
    if (combo > 1) bell(Math.min(12, combo))
  },
  gold: () => [4, 6, 8, 10].forEach((step, i) => bell(step, i * 0.05)),
  bomb() {
    hiss(900, 60, 0.6, 0.55, 'lowpass')
    tone(150, 35, 0, 0.5, 0.35, 'sawtooth')
  },
  storm: () => [0, 2, 4, 5, 7, 9].forEach((step, i) => bell(step, i * 0.05)),
  melon(hits: number) {
    hiss(1800, 400, 0.12, 0.28, 'lowpass')
    bell(Math.min(14, Math.floor(hits / 2)))
  },
  burst() {
    hiss(3000, 120, 0.7, 0.5, 'lowpass')
    bell(9, 0.1)
  },
  win: () => [2, 4, 5, 7, 10].forEach((step, i) => bell(step, i * 0.08)),
  lose: () => tone(320, 60, 0, 0.6, 0.18, 'sawtooth'),
}
