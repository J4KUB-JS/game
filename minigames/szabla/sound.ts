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

/** Szum przez filtr: świst szabli, piana, tłuczone szkło. */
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
  /** Korek: krótkie pyknięcie i syk piany. Im dłuższa seria, tym wyższy dzwonek. */
  pop(streak: number, clean: boolean) {
    tone(260, 1100, 0, 0.055, 0.4, 'sine')
    hiss(5200, 1800, 0.3, 0.16, 'highpass')
    bell(Math.min(14, streak))
    if (clean) bell(Math.min(16, streak + 2), 0.05)
  },
  gold: () => [4, 6, 8, 10].forEach((step, i) => bell(step, i * 0.05)),
  crack() {
    hiss(6500, 2500, 0.22, 0.4, 'highpass')
    ;[2100, 3300, 2700, 4100].forEach((hertz, i) => tone(hertz, hertz * 0.85, i * 0.035, 0.12, 0.07, 'square'))
  },
  /** Chlust i obrażona krowa. */
  milk() {
    hiss(1500, 200, 0.4, 0.45, 'lowpass')
    tone(150, 205, 0.08, 0.22, 0.22, 'sawtooth')
    tone(205, 125, 0.3, 0.55, 0.24, 'sawtooth')
  },
  level: () => [5, 7, 9].forEach((step, i) => bell(step, i * 0.06)),
  /** Fanfara przed salwą. */
  salvo: () => [0, 0, 0, 3, 5].forEach((step, i) => tone(note(step), note(step), [0, 0.12, 0.24, 0.36, 0.54][i]!, i > 2 ? 0.3 : 0.1, 0.13, 'sawtooth')),
  shake(count: number) {
    hiss(2600, 1200, 0.07, 0.22, 'bandpass')
    bell(Math.min(16, Math.floor(count / 2)))
  },
  burst() {
    tone(180, 900, 0, 0.09, 0.5, 'sine')
    hiss(4500, 900, 1.3, 0.4, 'highpass')
    bell(9, 0.1)
  },
  win: () => [2, 4, 5, 7, 10].forEach((step, i) => bell(step, i * 0.08)),
  lose: () => tone(320, 60, 0, 0.6, 0.18, 'sawtooth'),
}
