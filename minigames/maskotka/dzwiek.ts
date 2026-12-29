// Każde oczko tyka, a rząd kończy się nutą: im szerszy, tym niższa.

const HZ = (n: number) => 440 * 2 ** ((n - 69) / 12)
const SKALA = [79, 76, 74, 72, 69, 67, 64, 62, 60]

export function stworzDzwiek() {
  let c: AudioContext | null = null
  let glowny: GainNode
  let szum: AudioBuffer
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
    const p = c.currentTime + t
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
    const p = c.currentTime + t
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
  const nuta = (n: number, moc = 0.3, t = 0) => {
    ton('triangle', HZ(n), HZ(n), 0.4, moc, t)
    ton('sine', HZ(n + 12), HZ(n + 12), 0.2, moc * 0.35, t)
  }
  return {
    start,
    oczko: () => szumi(3200, 0.03, 0.16),
    rzad(szer: number) {
      nuta(SKALA[Math.round(Math.min(1, szer) * (SKALA.length - 1))]!, 0.32)
      ton('sine', 130, 60, 0.12, 0.35)
    },
    koniecWzoru: () => ton('sine', 900, 220, 0.3, 0.25),
    wypycha() {
      for (let i = 0; i < 5; i++) ton('sine', 160 + i * 70, 300 + i * 90, 0.14, 0.3, i * 0.12)
      nuta(84, 0.3, 0.68)
    },
    przyszyte(nr: number) {
      ton('sine', 500, 130, 0.1, 0.5)
      nuta(72 + [0, 2, 4, 7, 9][nr % 5]!, 0.28, 0.05)
    },
    upadek: () => ton('sine', 170, 50, 0.18, 0.5),
    liczy: (p: number) => ton('triangle', 260 + p * 7, 260 + p * 7, 0.05, 0.12),
    wynik(dobrze: boolean) {
      if (dobrze) [72, 76, 79, 84, 88].forEach((n, i) => nuta(n, 0.3, i * 0.1))
      else [67, 66, 65, 60].forEach((n, i) => nuta(n, 0.28, i * 0.16))
    },
    stop() {
      void c?.close()
      c = null
    },
  }
}
