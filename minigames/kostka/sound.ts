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

let tune: number[] = []
let root = 220
let beat = 0
let nextAt = 0
let sixteenth = 0.1
let startedAt = 0

export const music = {
  /** Gra od początku. Po każdej wywrotce tak samo, więc można się nauczyć mapy na słuch. */
  start(notes: number[], base: number, pace: number) {
    if (audio?.state !== 'running') return
    music.stop()
    band = audio.createGain()
    band.gain.value = 0.55
    band.connect(audio.destination)
    tune = notes
    root = base
    beat = 0
    sixteenth = 60 / (138 * pace) / 4
    nextAt = startedAt = audio.currentTime + 0.03
  },
  playing: () => band !== null,
  /** Od 1 tuż po uderzeniu stopy do 0 przed następnym. Bez dźwięku liczy się zegar. */
  pulse() {
    const beats = band && audio ? (audio.currentTime - startedAt) / (sixteenth * 4) : performance.now() / 435
    return 1 - (((beats % 1) + 1) % 1)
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
      const low = pitch(root / 4, BASS[bar % 4]!)
      if (step % 4 !== 0) tone(low, low, nextAt, sixteenth * 0.9, 0.2, 'sawtooth', band)
      const note = tune[step]!
      // Melodia wchodzi po czterech uderzeniach i co drugi takt skacze wyżej.
      if (note >= 0 && beat >= 16) {
        const high = pitch(root * (bar % 4 === 3 ? 2 : 1), note + BASS[bar % 4]!)
        tone(high, high, nextAt, sixteenth * 1.6, 0.13, 'square', band)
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
  jump: () => tone(330, 620, now(), 0.09, 0.1, 'triangle'),
  orb: () => tone(700, 1500, now(), 0.14, 0.18, 'triangle'),
  pad: () => tone(260, 1200, now(), 0.2, 0.2, 'triangle'),
  flip: () => tone(1100, 240, now(), 0.22, 0.16, 'sine'),
  splash() {
    hiss(900, now(), 0.35, 0.5, 'lowpass')
    tone(420, 90, now(), 0.25, 0.25, 'sine')
    tone(200, 620, now() + 0.16, 0.12, 0.14, 'sine')
  },
  crash() {
    hiss(1400, now(), 0.35, 0.5, 'lowpass')
    ;[2300, 3100, 1800].forEach((hertz, i) => tone(hertz, hertz * 0.7, now() + i * 0.04, 0.15, 0.09, 'square'))
    tone(190, 45, now(), 0.3, 0.3, 'sawtooth')
  },
  record: () => [0, 2, 4, 5].forEach((step, i) => tone(pitch(660, step), pitch(660, step), now() + i * 0.06, 0.22, 0.14, 'triangle')),
  win: () => [0, 2, 4, 5, 7].forEach((step, i) => tone(pitch(520, step), pitch(520, step), now() + i * 0.09, 0.3, 0.16, 'triangle')),
  lose: () => tone(320, 60, now(), 0.6, 0.18, 'sawtooth'),
}
