// Dźwięki liczone na żywo, bez plików, i wibracje. Walka potrzebuje huku i ślizgu nut,
// których nie ma w `efekty.ts` pozostałych gier, dlatego ten plik jest osobny.

let audio: AudioContext | null = null

/** Wywołaj przy dotknięciu i przy puszczeniu palca: telefon pozwala włączyć dźwięk tylko wtedy. */
export function unlock() {
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') void audio.resume().catch(() => {})
  } catch {
    // Bez dźwięku gra działa tak samo.
  }
}

interface Tone {
  /** Częstotliwość na początku i na końcu. */
  from: number
  to?: number
  ms?: number
  type?: OscillatorType
  volume?: number
  after?: number
}

export function tone({ from, to = from, ms = 160, type = 'triangle', volume = 0.18, after = 0 }: Tone) {
  if (audio?.state !== 'running') return
  const at = audio.currentTime + after / 1000
  const end = at + ms / 1000
  const wave = audio.createOscillator()
  const gain = audio.createGain()
  wave.type = type
  wave.frequency.setValueAtTime(from, at)
  wave.frequency.exponentialRampToValueAtTime(to, end)
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.001, end)
  wave.connect(gain).connect(audio.destination)
  wave.start(at)
  wave.stop(end)
}

export const chord = (notes: number[], gap = 70, ms = 260, volume = 0.17) =>
  notes.forEach((from, i) => tone({ from, ms, volume, after: i * gap }))

/** Szum: huk młota, trzask zbroi, świst turlania. Im niższe `cut`, tym głuchszy. */
export function noise(ms: number, cut: number, volume: number) {
  if (audio?.state !== 'running') return
  const buffer = audio.createBuffer(1, Math.ceil((audio.sampleRate * ms) / 1000), audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
  const source = audio.createBufferSource()
  const filter = audio.createBiquadFilter()
  const gain = audio.createGain()
  source.buffer = buffer
  filter.type = 'lowpass'
  filter.frequency.value = cut
  gain.gain.value = volume
  source.connect(filter).connect(gain).connect(audio.destination)
  source.start()
}

/** Wibracja, tam gdzie telefon ją ma. iPhone nie ma, więc to tylko dodatek. */
export function buzz(pattern: number | number[]) {
  navigator.vibrate?.(pattern)
}

export const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
