// Każde trafione oczko to kolejna nutka melodii, więc równe szydełkowanie samo gra piosenkę.

import type { Zdarzenie } from './logika.ts'

const HZ = (n: number) => 440 * 2 ** ((n - 69) / 12)
const MELODIA = [72, 76, 79, 76, 81, 79, 76, 74, 72, 74, 76, 79, 77, 76, 74, 67, 69, 72, 76, 72, 81, 79, 77, 76, 74, 76, 77, 79, 83, 81, 79, 74]
const BAS = [48, 55, 57, 53, 48, 52, 53, 55]

export function stworzDzwiek() {
  let c: AudioContext | null = null
  let glowny: GainNode
  let szum: AudioBuffer

  function start() {
    if (!c) {
      const Klasa = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Klasa) return
      c = new Klasa()
      const limit = c.createDynamicsCompressor()
      limit.threshold.value = -12
      glowny = c.createGain()
      glowny.gain.value = 0.7
      glowny.connect(limit).connect(c.destination)
      szum = c.createBuffer(1, c.sampleRate, c.sampleRate)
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
  function szumi(typ: BiquadFilterType, hz: number, s: number, moc: number, t = 0) {
    if (!c) return
    const p = c.currentTime + t
    const z = c.createBufferSource()
    const f = c.createBiquadFilter()
    const v = c.createGain()
    z.buffer = szum
    f.type = typ
    f.frequency.value = hz
    v.gain.setValueAtTime(moc, p)
    v.gain.exponentialRampToValueAtTime(0.0001, p + s)
    z.connect(f).connect(v).connect(glowny)
    z.start(p, Math.random() * 0.8)
    z.stop(p + s + 0.02)
  }
  const nuta = (n: number, moc = 0.3, t = 0) => {
    ton('triangle', HZ(n), HZ(n), 0.32, moc, t)
    ton('sine', HZ(n + 12), HZ(n + 12), 0.16, moc * 0.4, t)
  }

  return {
    start,
    odlicz: (ostatni: boolean) => nuta(ostatni ? 84 : 72, 0.35),
    zdarzenia(ev: Zdarzenie[], ja: number) {
      for (const e of ev) {
        if (e.typ === 'kot') {
          ton('sawtooth', 520, 980, 0.22, 0.16)
          ton('sawtooth', 980, 430, 0.45, 0.16, 0.22)
        }
        if (e.typ === 'koniec') [72, 76, 79, 84].forEach((n, i) => nuta(n, 0.3, i * 0.11))
        if ((e.typ === 'atak' || e.typ === 'obrona' || e.typ === 'odbicie') && e.cel === ja) {
          if (e.typ === 'atak') for (const t of [0, 0.16, 0.32]) ton('square', 330, 330, 0.09, 0.13, t)
          else [67, 74, 79].forEach((n, i) => nuta(n + (e.typ === 'odbicie' ? 5 : 0), 0.3, i * 0.06))
        }
        if (e.typ === 'spruty' && e.kto === ja) [79, 83, 86].forEach((n, i) => nuta(n, 0.22, i * 0.07))
        if (e.kto !== ja || !('i' in e)) {
          if (e.kto !== ja) continue
          if (e.typ === 'pudlo') ton('triangle', 150, 90, 0.12, 0.35)
          if (e.typ === 'bieg') [76, 79, 84].forEach((n, i) => nuta(n, 0.2, i * 0.05))
          if (e.typ === 'haczyk') [84, 88, 91, 96].forEach((n, i) => nuta(n, 0.2, i * 0.06))
          if (e.typ === 'atak') ton('sine', 300, 1300, 0.25, 0.3)
          continue
        }
        const n = MELODIA[e.i % MELODIA.length]!
        if (e.typ === 'mijam') {
          szumi('highpass', 6000, 0.035, 0.12)
          if (e.i % 4 === 0) {
            ton('sine', 120, 48, 0.16, 0.5)
            const b = BAS[Math.floor(e.i / 4) % BAS.length]! - 12
            ton('triangle', HZ(b), HZ(b), 0.4, 0.34)
          }
        }
        if (e.typ === 'oczko') {
          nuta(n, e.idealnie ? 0.42 : 0.3)
          if (e.idealnie) ton('sine', HZ(n + 24), HZ(n + 24), 0.12, 0.09)
          szumi('bandpass', 1800, 0.05, 0.25)
        }
        if (e.typ === 'chwyt') {
          nuta(n, 0.34)
          ton('triangle', HZ(n - 12), HZ(n - 5), 0.45, 0.16)
        }
        if (e.typ === 'dziura') {
          ton('sawtooth', 190, 95, 0.16, 0.16)
          szumi('lowpass', 700, 0.12, 0.4)
        }
        if (e.typ === 'pruje') ton('square', 240 + (e.i % 16) * 42, 200 + (e.i % 16) * 36, 0.05, 0.12)
      }
    },
    stop() {
      void c?.close()
      c = null
    },
  }
}
