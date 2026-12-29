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

/** Szum przez filtr: lód w shakerze, świst lotu, wybuch. */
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

export const sound = {
  /** Grzechot lodu. Im goręcej, tym wyżej. */
  rattle(heat: number) {
    hiss(3200 + heat * 2600, 2400, 0.07, 0.16 + heat * 0.14, 'bandpass')
    tone(500 + heat * 700, 480 + heat * 600, 0, 0.06, 0.05 + heat * 0.1, 'square')
  },
  throw: () => hiss(500, 2800, 0.24, 0.2, 'bandpass'),
  /** Wypłata: tym więcej monet, im więcej punktów. */
  bank: (points: number) => {
    for (let i = 0; i < Math.min(6, 1 + points / 15); i++) tone(780 + i * 130, 790 + i * 130, 0.05 + i * 0.055, 0.14, 0.14, 'triangle')
  },
  catch: () => {
    tone(1500, 900, 0, 0.12, 0.14, 'triangle')
    hiss(2600, 900, 0.1, 0.2, 'bandpass')
  },
  bounce: () => {
    tone(420, 1700, 0, 0.13, 0.25, 'triangle')
    tone(2100, 2000, 0.03, 0.2, 0.1, 'square')
  },
  early: () => tone(230, 130, 0, 0.25, 0.16, 'sawtooth'),
  boom(mine: boolean) {
    const volume = mine ? 1 : 0.4
    hiss(1400, 60, 0.7, 0.6 * volume, 'lowpass')
    tone(170, 32, 0, 0.55, 0.4 * volume, 'sawtooth')
  },
  win: () => [660, 830, 990, 1320].forEach((hertz, i) => tone(hertz, hertz, i * 0.09, 0.3, 0.16, 'triangle')),
  lose: () => tone(320, 60, 0, 0.6, 0.18, 'sawtooth'),
}
