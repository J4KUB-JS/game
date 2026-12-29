// Dźwięki liczone na żywo, bez plików, i wibracje.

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
  from: number
  to?: number
  ms?: number
  type?: OscillatorType
  volume?: number
  after?: number
}

export function tone({ from, to = from, ms = 160, type = 'triangle', volume = 0.16, after = 0 }: Tone) {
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

export const chord = (notes: number[], gap = 80) => notes.forEach((from, i) => tone({ from, ms: 300, after: i * gap }))

/** Wibracja, tam gdzie telefon ją ma. iPhone nie ma, więc to tylko dodatek. */
export function buzz(pattern: number | number[]) {
  navigator.vibrate?.(pattern)
}
