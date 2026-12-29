// Muzyczka do biegania, brzęk punktów i syrena, gdy ktoś Cię okrada.

const HZ = (n: number) => 440 * 2 ** ((n - 69) / 12)
const BAS = [36, 36, 43, 36, 39, 39, 46, 39, 41, 41, 48, 41, 43, 43, 38, 43]
const MELODIA = [72, 0, 75, 0, 79, 77, 0, 75, 72, 0, 70, 72, 0, 0, 67, 0]

export function stworzDzwiek() {
  let c: AudioContext | null = null
  let glowny: GainNode
  let szum: AudioBuffer
  let krok = 0
  let kiedy = 0
  function start() {
    if (!c) {
      const Klasa = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Klasa) return
      c = new Klasa()
      glowny = c.createGain()
      glowny.gain.value = 0.7
      glowny.connect(c.createDynamicsCompressor()).connect(c.destination)
      szum = c.createBuffer(1, c.sampleRate / 2, c.sampleRate)
      const d = szum.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (c.state !== 'running') void c.resume()
  }
  function ton(typ: OscillatorType, od: number, dokad: number, s: number, moc: number, t = 0) {
    if (!c) return
    const p = c.currentTime + Math.max(0, t)
    const o = c.createOscillator()
    const v = c.createGain()
    o.type = typ
    o.frequency.setValueAtTime(od, p)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, dokad), p + s)
    v.gain.setValueAtTime(0.0001, p)
    v.gain.linearRampToValueAtTime(moc, p + 0.005)
    v.gain.exponentialRampToValueAtTime(0.0001, p + s)
    o.connect(v).connect(glowny)
    o.start(p)
    o.stop(p + s + 0.02)
  }
  function szumi(hz: number, s: number, moc: number, t = 0) {
    if (!c) return
    const p = c.currentTime + Math.max(0, t)
    const z = c.createBufferSource()
    const f = c.createBiquadFilter()
    const v = c.createGain()
    z.buffer = szum
    f.type = 'bandpass'
    f.frequency.value = hz
    v.gain.setValueAtTime(moc, p)
    v.gain.exponentialRampToValueAtTime(0.0001, p + s)
    z.connect(f).connect(v).connect(glowny)
    z.start(p, Math.random() * 0.2)
    z.stop(p + s + 0.02)
  }
  const nuta = (n: number, moc = 0.25, t = 0) => {
    ton('triangle', HZ(n), HZ(n), 0.3, moc, t)
    ton('sine', HZ(n + 12), HZ(n + 12), 0.18, moc * 0.4, t)
  }
  return {
    start,
    /** Wołane co klatkę, dokłada ósemki na ćwierć sekundy naprzód. */
    muzyka(final: boolean) {
      if (!c || c.state !== 'running') return
      const co = final ? 0.17 : 0.215
      if (kiedy < c.currentTime) kiedy = c.currentTime + 0.05
      while (kiedy < c.currentTime + 0.25) {
        const t = kiedy - c.currentTime
        const wyzej = final ? 2 : 0
        ton('triangle', HZ(BAS[krok % 16]! + wyzej), HZ(BAS[krok % 16]! + wyzej), 0.16, 0.2, t)
        if (krok % 2) szumi(7000, 0.03, 0.05, t)
        if (krok % 4 === 0) ton('sine', 120, 45, 0.11, 0.3, t)
        const m = MELODIA[krok % 16]!
        if (m && (final || krok % 64 >= 16)) ton('square', HZ(m + wyzej), HZ(m + wyzej), 0.1, 0.028, t)
        krok++
        kiedy += co
      }
    },
    punkt: (ile: number) => nuta(76 + Math.min(12, ile), 0.07),
    wzial: () => ton('sine', 300, 760, 0.12, 0.35),
    moje(typ: number) {
      ton('sine', 160, 60, 0.14, 0.5)
      ;[72, 76, 79, 84, 88, 91].slice(0, 2 + Math.ceil(typ * 0.7)).forEach((n, i) => nuta(n, 0.24, 0.04 + i * 0.06))
    },
    ukradzione: () => [67, 72, 76, 79].forEach((n, i) => nuta(n, 0.28, i * 0.06)),
    alarm() {
      for (let i = 0; i < 3; i++) {
        ton('square', 880, 880, 0.09, 0.1, i * 0.18)
        ton('square', 620, 620, 0.09, 0.1, i * 0.18 + 0.09)
      }
    },
    szarza() {
      szumi(1400, 0.18, 0.4)
      ton('sawtooth', 160, 420, 0.13, 0.1)
    },
    rzut: () => szumi(900, 0.16, 0.3),
    bec(blisko: boolean) {
      const m = blisko ? 1 : 0.3
      ton('sine', 210, 38, 0.26, 0.9 * m)
      szumi(700, 0.12, 0.8 * m)
      if (blisko) [0, 1, 2].forEach((i) => ton('sine', 1500 + i * 240, 1300 + i * 240, 0.1, 0.07, 0.15 + i * 0.09))
    },
    legenda: () => [60, 67, 72, 76, 79, 84].forEach((n, i) => nuta(n, 0.3, i * 0.08)),
    koniec: () => [72, 72, 72, 79].forEach((n, i) => nuta(n, 0.35, i * 0.14)),
    wynik(dobrze: boolean) {
      if (dobrze) [72, 76, 79, 84, 88, 91].forEach((n, i) => nuta(n, 0.3, i * 0.09))
      else [67, 66, 65, 60].forEach((n, i) => nuta(n, 0.26, i * 0.16))
    },
    stop() {
      void c?.close()
      c = null
    },
  }
}
