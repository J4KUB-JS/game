// Uderzenia i muzyka z samego WebAudio. Rusza dopiero po pierwszym dotknięciu ekranu.

import type { Zdarzenie } from './walka.ts'

const HZ = (n: number) => 440 * 2 ** ((n - 69) / 12)
/** Riff basu w szesnastkach, dwa takty; 0 to pauza. */
const BAS = [40, 0, 40, 52, 0, 40, 43, 0, 40, 0, 40, 52, 0, 47, 45, 43, 36, 0, 36, 48, 0, 36, 43, 0, 38, 0, 38, 50, 0, 45, 47, 50]
const MELODIA = [76, 0, 0, 79, 0, 0, 83, 0, 81, 0, 79, 0, 76, 0, 0, 0, 72, 0, 0, 76, 0, 0, 79, 0, 78, 0, 76, 0, 74, 0, 71, 0]

export function stworzDzwiek() {
  let c: AudioContext | null = null
  let glowny: GainNode
  let muzyka: GainNode
  let szum: AudioBuffer
  let gra = 0
  let krok = 0
  let kiedy = 0

  function start() {
    if (!c) {
      const Klasa = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Klasa) return
      c = new Klasa()
      const limit = c.createDynamicsCompressor()
      limit.threshold.value = -10
      limit.ratio.value = 8
      glowny = c.createGain()
      glowny.gain.value = 0.8
      glowny.connect(limit).connect(c.destination)
      muzyka = c.createGain()
      muzyka.gain.value = 0.32
      muzyka.connect(glowny)
      szum = c.createBuffer(1, c.sampleRate, c.sampleRate)
      const d = szum.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (c.state !== 'running') void c.resume()
  }

  function ton(typ: OscillatorType, od: number, dokad: number, s: number, moc: number, t = 0, cel: AudioNode = glowny) {
    if (!c) return
    const p = c.currentTime + t
    const o = c.createOscillator()
    const v = c.createGain()
    o.type = typ
    o.frequency.setValueAtTime(od, p)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, dokad), p + s)
    v.gain.setValueAtTime(0.0001, p)
    v.gain.linearRampToValueAtTime(moc, p + 0.004)
    v.gain.exponentialRampToValueAtTime(0.0001, p + s)
    o.connect(v).connect(cel)
    o.start(p)
    o.stop(p + s + 0.02)
  }
  function szumi(typ: BiquadFilterType, od: number, dokad: number, s: number, moc: number, t = 0, q = 1, cel: AudioNode = glowny) {
    if (!c) return
    const p = c.currentTime + t
    const z = c.createBufferSource()
    const f = c.createBiquadFilter()
    const v = c.createGain()
    z.buffer = szum
    z.loop = true
    f.type = typ
    f.Q.value = q
    f.frequency.setValueAtTime(od, p)
    f.frequency.exponentialRampToValueAtTime(Math.max(30, dokad), p + s)
    v.gain.setValueAtTime(moc, p)
    v.gain.exponentialRampToValueAtTime(0.0001, p + s)
    z.connect(f).connect(v).connect(cel)
    z.start(p, Math.random() * 0.8)
    z.stop(p + s + 0.02)
  }
  /** Cios: trzask, ciało i dół. Im mocniejszy, tym niżej i dłużej. */
  function cios(m: number) {
    szumi('highpass', 2600, 1400, 0.035 + m * 0.03, 0.5 + m * 0.3)
    szumi('bandpass', 900 - m * 350, 220, 0.09 + m * 0.13, 0.9, 0, 0.8)
    ton('sine', 210 - m * 60, 42, 0.12 + m * 0.24, 0.7 + m * 0.5)
    if (m > 0.75) ton('triangle', 95, 30, 0.5, 0.8, 0.01)
  }

  function zdarzenia(ev: Zdarzenie[]) {
    if (!c) return
    for (const e of ev) {
      if (e.typ === 'trafienie') cios(e.sila)
      if (e.typ === 'superhit') {
        cios(e.sila)
        if (e.sila === 1) {
          szumi('lowpass', 1800, 60, 1.1, 1.3)
          ton('sine', 120, 24, 1.1, 1.4)
        }
      }
      if (e.typ === 'ruch') szumi('bandpass', e.co === 'doskok' || e.co === 'odskok' ? 500 : 1100, e.n === 3 || e.co === 'podbicie' ? 2600 : 2000, 0.12, 0.22, 0, 1.6)
      if (e.typ === 'blok') {
        ton('triangle', 420, 240, 0.1, 0.45)
        szumi('bandpass', 1900, 900, 0.07, 0.5, 0, 3)
      }
      if (e.typ === 'kontra') {
        for (const n of [84, 91, 96]) ton('triangle', HZ(n), HZ(n), 0.7, 0.3)
        szumi('highpass', 5000, 7000, 0.3, 0.3)
        ton('sine', 160, 40, 0.3, 0.8)
      }
      if (e.typ === 'odbicie') {
        cios(1)
        ton('sine', 80, 900, 0.35, 0.5)
        for (const n of [76, 83, 88, 95]) ton('triangle', HZ(n), HZ(n), 0.6, 0.2, 0.05)
        szumi('highpass', 1500, 7000, 0.5, 0.5)
      }
      if (e.typ === 'przelamanie') {
        cios(1)
        for (let k = 0; k < 6; k++) ton('triangle', 2600 - k * 260, 1200, 0.1, 0.2, k * 0.03)
      }
      if (e.typ === 'idealnie') [76, 83, 88].forEach((n, k) => ton('square', HZ(n), HZ(n), 0.14, 0.14, k * 0.05))
      if (e.typ === 'sciana' || e.typ === 'ziemia') {
        ton('sine', 110, 34, 0.24, 0.5 + e.sila * 0.6)
        szumi('lowpass', 700, 90, 0.2, 0.3 + e.sila * 0.5)
      }
      if (e.typ === 'pelny' && e.kto === 0) [64, 71, 76, 83].forEach((n, k) => ton('sawtooth', HZ(n), HZ(n), 0.2, 0.11, k * 0.05))
      if (e.typ === 'super') {
        ton('sawtooth', 70, 640, 0.75, 0.3)
        szumi('bandpass', 300, 5200, 0.8, 0.5, 0, 1.4)
        ton('sine', 90, 30, 0.5, 1)
        for (const n of [64, 71, 76]) ton('sawtooth', HZ(n), HZ(n), 0.8, 0.09, 0.14)
      }
      if (e.typ === 'ko') {
        cios(1)
        ton('sine', 100, 22, 1.5, 1.3)
        szumi('lowpass', 2400, 50, 1.4, 0.9)
      }
      if (e.typ === 'koniec') gong()
    }
  }
  function gong() {
    for (const [f, m] of [[523, 0.4], [787, 0.24], [1240, 0.14]] as const) ton('triangle', f, f * 0.995, 1.1, m)
  }

  function planuj() {
    if (!c || !gra || c.state !== 'running' || document.hidden) return
    if (kiedy < c.currentTime) kiedy = c.currentTime + 0.05
    while (kiedy < c.currentTime + 0.2) {
      const t = kiedy - c.currentTime
      const k = krok % 32
      if (k % 4 === 0) ton('sine', 150, 44, 0.13, 1.1, t, muzyka)
      if (k % 8 === 4) szumi('bandpass', 1700, 900, 0.12, 0.9, t, 0.7, muzyka)
      if (k % 2 === 0) szumi('highpass', 8000, 8000, 0.03, 0.3, t, 1, muzyka)
      if (BAS[k]) ton('sawtooth', HZ(BAS[k]!), HZ(BAS[k]!), 0.12, 0.34, t, muzyka)
      if (krok % 64 >= 32 && MELODIA[k]) ton('square', HZ(MELODIA[k]!), HZ(MELODIA[k]!), 0.17, 0.17, t, muzyka)
      krok++
      kiedy += 60 / 158 / 4
    }
  }

  return {
    start, zdarzenia, gong,
    odlicz: (wazne: boolean) => ton('square', wazne ? 880 : 440, wazne ? 880 : 440, wazne ? 0.35 : 0.12, 0.2),
    koniec(wygrana: boolean) {
      ;(wygrana ? [67, 72, 76, 79, 84] : [60, 58, 55, 51]).forEach((n, k) => ton('sawtooth', HZ(n), HZ(n), 0.3, 0.17, k * (wygrana ? 0.1 : 0.17)))
    },
    muzyka(wlacz: boolean) {
      clearInterval(gra)
      gra = 0
      if (!wlacz) return
      krok = kiedy = 0
      gra = window.setInterval(planuj, 60)
    },
    /** Przycisza muzykę pod superatak. */
    przycisz: (tak: boolean) => c && muzyka.gain.setTargetAtTime(tak ? 0.08 : 0.32, c.currentTime, 0.05),
    stop() {
      clearInterval(gra)
      void c?.close()
      c = null
    },
  }
}
