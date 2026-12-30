// Własna muzyka i dźwięki liczone w przeglądarce, bez plików. Na telefonie ruszają dopiero po dotknięciu.
let audio: AudioContext | null = null
let noise: AudioBuffer | null = null
/** Muzyka ma swoją gałkę, żeby po wywrotce uciąć ją w całości. */
let band: GainNode | null = null

/** Wołaj przy dotknięciu i puszczeniu: iPhone włącza dźwięk dopiero po puszczeniu palca. */
export function unlock() {
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') void audio.resume().catch(() => {})
  } catch {
    audio = null
  }
}

function tone(from: number, to: number, start: number, seconds: number, volume: number, type: OscillatorType, out?: AudioNode) {
  if (audio?.state !== 'running') return
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(from, start)
  oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds)
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds)
  oscillator.connect(gain).connect(out ?? audio.destination)
  oscillator.start(start)
  oscillator.stop(start + seconds)
}

function hiss(hertz: number, start: number, seconds: number, volume: number, type: BiquadFilterType, out?: AudioNode) {
  if (audio?.state !== 'running') return
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const source = audio.createBufferSource()
  const filter = audio.createBiquadFilter()
  const gain = audio.createGain()
  source.buffer = noise
  filter.type = type
  filter.frequency.value = hertz
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds)
  source.connect(filter).connect(gain).connect(out ?? audio.destination)
  source.start(start, Math.random() * 0.5, seconds)
}

const SCALE = [0, 3, 5, 7, 10]
const pitch = (root: number, step: number) => root * 2 ** (Math.floor(step / 5) + SCALE[step % 5]! / 12)
const BASS = [0, 0, 3, 4]

/** Galop: krótka, krótka, długa. Melodia wraca co dwa takty. */
const RIFF = [5, -1, 5, 7, 5, -1, 3, -1, 4, -1, 2, 3, 0, -1, -1, -1, 5, -1, 5, 7, 8, -1, 7, -1, 5, 4, 3, 2, 0, -1, 0, -1]
const ROOT = 196
let beat = 0
let nextAt = 0
let sixteenth = 0.11

export const music = {
  start() {
    if (audio?.state !== 'running') return
    music.stop()
    band = audio.createGain()
    band.gain.value = 0.5
    band.connect(audio.destination)
    beat = 0
    nextAt = audio.currentTime + 0.03
  },
  playing: () => band !== null,
  /** Od wejścia szefa gra szybciej. */
  hurry(fast: boolean) {
    sixteenth = fast ? 0.092 : 0.11
  },
  /** Wołaj co klatkę: dokłada nuty na najbliższą chwilę. */
  tick() {
    if (!band || audio?.state !== 'running') return
    if (nextAt < audio.currentTime - 0.3) nextAt = audio.currentTime
    while (nextAt < audio.currentTime + 0.15) {
      const step = beat % 16
      const bar = Math.floor(beat / 16)
      if (step % 4 === 0) tone(150, 42, nextAt, 0.13, 0.5, 'sine', band)
      if (step % 8 === 4) hiss(1900, nextAt, 0.11, 0.2, 'bandpass', band)
      if (step % 4 === 2) hiss(8000, nextAt, 0.04, 0.12, 'highpass', band)
      const low = pitch(ROOT / 4, BASS[bar % 4]!)
      if (step % 4 !== 1) tone(low, low, nextAt, sixteenth * 0.85, 0.2, 'sawtooth', band)
      const note = RIFF[beat % 32]!
      if (note >= 0 && beat >= 16) {
        const high = pitch(ROOT * 2, note)
        tone(high, high * 0.995, nextAt, sixteenth * 1.7, 0.1, 'square', band)
      }
      beat++
      nextAt += sixteenth
    }
  },
  stop() {
    band?.disconnect()
    band = null
  },
}

const now = () => audio?.currentTime ?? 0
export const sound = {
  shot() {
    hiss(2400, now(), 0.035, 0.09, 'bandpass')
    tone(520, 210, now(), 0.05, 0.05, 'triangle')
  },
  hit: () => tone(300, 160, now(), 0.06, 0.12, 'square'),
  /** Im dłuższa seria, tym wyżej. */
  kill(chain: number) {
    hiss(1300, now(), 0.09, 0.22, 'lowpass')
    const high = pitch(330, chain % 15)
    tone(high, high * 1.5, now(), 0.1, 0.12, 'triangle')
  },
  power: () => [0, 2, 4].forEach((step, i) => tone(pitch(520, step), pitch(520, step), now() + i * 0.05, 0.16, 0.16, 'triangle')),
  level: () => [0, 4, 7].forEach((step, i) => tone(pitch(390, step), pitch(390, step), now() + i * 0.06, 0.2, 0.15, 'square')),
  boom() {
    hiss(700, now(), 0.5, 0.7, 'lowpass')
    tone(160, 38, now(), 0.5, 0.5, 'sine')
  },
  boss: () => [0, 0.22, 0.44].forEach((later) => tone(98, 82, now() + later, 0.2, 0.35, 'sawtooth')),
  hurt() {
    hiss(900, now(), 0.25, 0.4, 'lowpass')
    tone(420, 70, now(), 0.35, 0.3, 'sawtooth')
  },
  win: () => [0, 2, 4, 5, 7].forEach((step, i) => tone(pitch(520, step), pitch(520, step), now() + i * 0.09, 0.3, 0.16, 'triangle')),
  lose: () => tone(320, 60, now(), 0.6, 0.18, 'sawtooth'),
}
