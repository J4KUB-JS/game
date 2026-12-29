// Dźwięki, konfetti i trzęsienie. Dźwięki są liczone na żywo, bez plików.
// Ten sam plik mają `zdrowie`, `taca` i `rzut`, bo minigra nie sięga poza swój folder.

let audio: AudioContext | null = null

/** Wywołaj przy dotknięciu: iPhone pozwala włączyć dźwięk tylko wtedy. */
export function unlock() {
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') void audio.resume().catch(() => {})
  } catch {
    // Bez dźwięku gra działa tak samo.
  }
}

/** Gra nuty jedna po drugiej, co `gapMs`. Gdy dźwięk jest jeszcze zablokowany, nie robi nic. */
export function play(notes: number[], gapMs = 70, type: OscillatorType = 'triangle') {
  if (audio?.state !== 'running') return
  for (const [i, note] of notes.entries()) {
    const at = audio.currentTime + (i * gapMs) / 1000
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.type = type
    tone.frequency.value = note
    volume.gain.setValueAtTime(0.18, at)
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.25)
    tone.connect(volume).connect(audio.destination)
    tone.start(at)
    tone.stop(at + 0.25)
  }
}

/** Coraz wyższe nuty gamy pentatonicznej, do nagradzania serii. */
export const rising = (step: number) => 440 * 2 ** ([0, 2, 4, 7, 9][step % 5]! / 12 + Math.min(2, Math.floor(step / 5)))
export const WIN = [523, 659, 784, 1047]
export const FAIL = [196, 147, 98]

/** Wibracja, tam gdzie telefon ją ma. iPhone nie ma, więc to tylko dodatek. */
export function buzz(pattern: number | number[]) {
  navigator.vibrate?.(pattern)
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function shake(element: HTMLElement | null) {
  if (!element || calm()) return
  element.animate(
    [0, -12, 10, -7, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: 320 },
  )
}

/** Konfetti z punktu podanego w procentach `host`. To ozdoba, więc losuje zwykłym Math.random. */
export function burst(host: HTMLElement | null, x: number, y: number, count: number, colors: string[]) {
  if (!host || calm()) return
  for (let i = 0; i < count; i++) {
    const bit = document.createElement('i')
    const size = 7 + Math.random() * 9
    bit.style.cssText = `position:absolute;left:${x}%;top:${y}%;width:${size}px;height:${size}px;pointer-events:none;z-index:2;border:2px solid var(--ink);border-radius:${i % 2 ? '50%' : '3px'};background:${colors[i % colors.length]}`
    host.append(bit)
    const angle = Math.random() * 2 * Math.PI
    const way = 50 + Math.random() * 150
    const dx = Math.cos(angle) * way
    const dy = Math.sin(angle) * way - 60
    bit.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(300deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx * 1.3}px, ${dy + 220}px) rotate(700deg)`, opacity: 0 },
      ],
      { duration: 700 + Math.random() * 400, easing: 'ease-out' },
    ).onfinish = () => bit.remove()
  }
}
