// Dźwięk i wibracje Wózkowiska. Wszystko liczy na żywo WebAudio, bez plików, a melodia jest własna.

import { poziom, TUNE, type EvTyp } from './fizyka.ts'
import { VM } from './tor.ts'
import type { Aktor } from './typy.ts'

export type Efekt =
  | EvTyp
  | 'box'
  | 'got'
  | 'use_kebab'
  | 'use_piwo'
  | 'use_kapsel'
  | 'use_ochrona'
  | 'aim'
  | 'beep'
  | 'dodge'
  | 'shield'
  | 'spin'
  | 'bump'
  | 'up'
  | 'down'
  | 'tick'
  | 'start'
  | 'no'
  | 'hitfar'

export type Muzyka = '' | 'race' | 'last'

export interface Dzwiek {
  /** Wywołaj przy dotknięciu: telefon pozwala włączyć dźwięk tylko wtedy. */
  odblokuj(): void
  /** `last` podejmuje melodię w tym samym miejscu, tylko szybciej i wyżej. */
  muzyka(m: Muzyka): void
  /** Kółka i opony własnego wózka, co klatkę. `null` je wycisza. */
  toczenie(me: Aktor | null): void
  /** Efekt razem z wibracją. `n`: poziom w `level` i `zoom`, miejsce w `finish`, bliskość 0-1 w `beep`, głośność 0-1 w `hitfar`. */
  efekt(nazwa: Efekt, n?: number): void
  /** Zwalnia wszystko. Potem żadna metoda już nic nie robi. */
  stop(): void
}

// Polka-ska: 16 taktów po 8 ósemek, w półtonach MIDI. 0 to pauza albo wybrzmiewanie.
const MELODIA = [
  [69, 74, 0, 74, 76, 77, 0, 74],
  [81, 0, 81, 80, 81, 0, 77, 0],
  [82, 0, 79, 0, 74, 79, 82, 0],
  [81, 79, 77, 76, 74, 0, 0, 0],
  [74, 77, 0, 82, 0, 81, 79, 77],
  [76, 79, 0, 84, 0, 82, 81, 79],
  [81, 0, 73, 0, 76, 0, 79, 0],
  [77, 76, 73, 76, 69, 0, 0, 0],
  [72, 77, 81, 0, 81, 0, 79, 81],
  [79, 0, 76, 0, 72, 0, 0, 0],
  [70, 74, 79, 0, 79, 0, 77, 79],
  [77, 0, 72, 0, 69, 0, 0, 0],
  [79, 79, 0, 82, 0, 81, 79, 0],
  [77, 77, 0, 81, 0, 79, 77, 0],
  [76, 0, 77, 0, 79, 0, 73, 0],
  [74, 0, 74, 0, 74, 0, 0, 0],
]
const D = [50, 53, 57] as const
const G = [43, 46, 50] as const
const B = [46, 50, 53] as const
const C = [48, 52, 55] as const
const A = [45, 49, 52] as const
const F = [41, 45, 48] as const
const AKORDY = [D, D, G, D, B, C, A, A, F, C, G, F, G, D, A, D]
const TEMPO = { race: 148, last: 172 }
const OSEMEK = MELODIA.length * 8

const akord = (takt: number) => AKORDY[takt % AKORDY.length]!
const hz = (nuta: number) => 440 * 2 ** ((nuta - 69) / 12)

/** Nuty trąbki: [częstotliwość, sekundy, opóźnienie]. */
type Fanfara = [number, number, number][]
const WYGRANA: Fanfara = [
  [523, 0.14, 0],
  [523, 0.14, 0.15],
  [523, 0.14, 0.3],
  [698, 0.3, 0.45],
  [659, 0.14, 0.77],
  [698, 0.14, 0.92],
  [880, 0.7, 1.07],
]
const PODIUM: Fanfara = [
  [523, 0.14, 0],
  [659, 0.14, 0.15],
  [784, 0.28, 0.3],
  [659, 0.12, 0.6],
  [784, 0.6, 0.74],
]
const POCIESZENIE: Fanfara = [
  [392, 0.3, 0],
  [370, 0.3, 0.33],
  [349, 0.3, 0.66],
  [330, 0.95, 0.99],
]
const OSTATNIE_OKRAZENIE: Fanfara = [
  [587, 0.12, 0],
  [587, 0.12, 0.13],
  [784, 0.12, 0.26],
  [988, 0.12, 0.39],
  [1175, 0.45, 0.52],
]

/** Wibracje w milisekundach. iPhone ich nie ma, więc to tylko dodatek. */
const WIBRACJE: Partial<Record<Efekt, (n: number) => number | number[]>> = {
  // Drugie stuknięcie wypada w chwili lądowania.
  drift: () => [10, Math.round(TUNE.hop * 1000) - 10, 24],
  level: (n) => (n === 1 ? 16 : n === 2 ? [18, 35, 24] : [20, 30, 24, 30, 55]),
  zoom: (n) => 25 + 25 * n,
  pad: () => 14,
  jump: () => 12,
  land: () => 25,
  trick: () => 25,
  wall: () => 30,
  rocket: () => [15, 15, 40],
  lap: () => [20, 40, 20],
  finish: (n) => (n < 4 ? [40, 40, 40, 40, 120] : 60),
  box: () => 10,
  got: () => [12, 25, 28],
  use_kebab: () => [20, 60, 90],
  use_piwo: () => [14, 80, 35],
  use_kapsel: () => [14, 80, 45],
  use_ochrona: () => [30, 60, 30, 60, 40],
  aim: () => [30, 40, 30],
  shield: () => 20,
  spin: () => [110, 50, 60, 70, 40],
  bump: () => 8,
  start: () => 12,
  // Tylko mój celny rzut, cudze trafienia ręki nie ruszają.
  hitfar: (v) => (v === 1 ? [25, 30, 60] : 0),
}

function wibruj(nazwa: Efekt, n: number) {
  const wzor = WIBRACJE[nazwa]?.(n)
  // Przed pierwszym dotknięciem przeglądarka i tak odmawia, a do tego pisze o tym w konsoli.
  if (wzor && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(wzor)
}

/** Druty koszyka: częstotliwość i siła. */
const DRUTY = [
  [1730, 1],
  [2480, 0.7],
  [3370, 0.5],
  [4150, 0.35],
] as const

/** Grzechot koszyka: kółka stukają o kostkę, a druty dzwonią. */
function nagrajGrzechot(ctx: BaseAudioContext) {
  const sr = ctx.sampleRate
  const bufor = ctx.createBuffer(1, sr * 2, sr)
  const dane = bufor.getChannelData(0)
  let pomruk = 0
  for (let i = 0; i < dane.length; i++) {
    pomruk += (Math.random() * 2 - 1 - pomruk) * 0.06
    dane[i] = pomruk * 1.1
  }
  for (let t = 0; t < 2; t += 0.045 + Math.random() * 0.07) {
    const start = Math.floor(t * sr)
    const sila = 0.06 + Math.random() * 0.15
    const druty = DRUTY.map(([f, v]) => ({ f: f * (0.93 + Math.random() * 0.14), v }))
    for (let i = 0; i < sr * 0.05; i++) {
      const u = i / sr
      let probka = (Math.random() - 0.5) * 1.6 * Math.exp(-u * 300)
      for (const { f, v } of druty) probka += v * Math.sin(u * f * 2 * Math.PI)
      dane[(start + i) % dane.length]! += sila * Math.exp(-u * 95) * probka
    }
  }
  return bufor
}

/** Jedno nienaoliwione kółko piszczy dwa razy na obrót. */
function nagrajPisk(ctx: BaseAudioContext) {
  const sr = ctx.sampleRate
  const bufor = ctx.createBuffer(1, Math.floor(sr * 0.62), sr)
  const dane = bufor.getChannelData(0)
  const piski = [
    { od: 0.02, ile: 0.1, f0: 1500, f1: 2050 },
    { od: 0.2, ile: 0.07, f0: 1950, f1: 1650 },
  ]
  let faza = 0
  for (const { od, ile, f0, f1 } of piski) {
    const start = Math.floor(od * sr)
    const probek = Math.floor(ile * sr)
    for (let i = 0; i < probek; i++) {
      const u = i / probek
      faza += ((f0 + (f1 - f0) * u + 60 * Math.sin((i / sr) * 220)) * 2 * Math.PI) / sr
      dane[start + i] = Math.sin(u * Math.PI) ** 1.5 * (Math.sin(faza) + 0.35 * Math.sin(2 * faza) + 0.2 * Math.sin(3 * faza)) * 0.5
    }
  }
  return bufor
}

function nagrajSzum(ctx: BaseAudioContext) {
  const bufor = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const dane = bufor.getChannelData(0)
  for (let i = 0; i < dane.length; i++) dane[i] = Math.random() * 2 - 1
  return bufor
}

/** Do 0,6 nic nie zmienia, wyżej łagodnie dociska, więc głośnik telefonu nie charczy. */
function krzywaOgranicznika() {
  const krzywa = new Float32Array(1025)
  for (let i = 0; i < krzywa.length; i++) {
    const v = i / 512 - 1
    const m = Math.abs(v)
    krzywa[i] = Math.sign(v) * (m < 0.6 ? m : 0.6 + 0.35 * Math.tanh((m - 0.6) / 0.35))
  }
  return krzywa
}

type Stol = ReturnType<typeof zbudujStol>

/** Stół mikserski: efekty, muzyka i toczenie idą przez kompresor i miękki ogranicznik. */
function zbudujStol(ctx: AudioContext) {
  const glosnosc = (value: number, dokad: AudioNode) => {
    const wezel = ctx.createGain()
    wezel.gain.value = value
    wezel.connect(dokad)
    return wezel
  }
  const filtr = (type: BiquadFilterType, frequency: number, Q: number, dokad: AudioNode) => {
    const wezel = ctx.createBiquadFilter()
    wezel.type = type
    wezel.frequency.value = frequency
    wezel.Q.value = Q
    wezel.connect(dokad)
    return wezel
  }
  const petla = (bufor: AudioBuffer, dokad: AudioNode) => {
    const zrodlo = ctx.createBufferSource()
    zrodlo.buffer = bufor
    zrodlo.loop = true
    zrodlo.connect(dokad)
    zrodlo.start()
    return zrodlo
  }
  const oscylator = (type: OscillatorType, frequency: number, dokad: AudioNode) => {
    const wezel = ctx.createOscillator()
    wezel.type = type
    wezel.frequency.value = frequency
    wezel.connect(dokad)
    wezel.start()
    return wezel
  }

  const ogranicznik = ctx.createWaveShaper()
  ogranicznik.curve = krzywaOgranicznika()
  ogranicznik.connect(ctx.destination)
  const kompresor = ctx.createDynamicsCompressor()
  kompresor.threshold.value = -15
  kompresor.knee.value = 12
  kompresor.ratio.value = 6
  kompresor.attack.value = 0.004
  kompresor.release.value = 0.16
  kompresor.connect(glosnosc(1.2, ogranicznik))

  const szum = nagrajSzum(ctx)
  // Muzyka przechodzi przez drugą głośność, która cichnie pod ważnymi efektami.
  const muzyka = glosnosc(1, glosnosc(0.4, kompresor))

  const grzechotGlosnosc = glosnosc(0, kompresor)
  const grzechotJasnosc = filtr('highshelf', 1800, 1, grzechotGlosnosc)
  grzechotJasnosc.gain.value = -6
  const piskGlosnosc = glosnosc(0, kompresor)

  // Pisk opon: rezonujący szum i drżący ton.
  const oponyGlosnosc = glosnosc(0, kompresor)
  const oponyFiltr = filtr('bandpass', 900, 9, oponyGlosnosc)
  petla(szum, glosnosc(2.2, oponyFiltr))
  const oponyTon = oscylator('sawtooth', 620, glosnosc(0.35, oponyFiltr))
  const drzenie = ctx.createGain()
  drzenie.gain.value = 45
  drzenie.connect(oponyTon.frequency)
  drzenie.connect(oponyFiltr.frequency)
  oscylator('triangle', 23, drzenie)

  return {
    szum,
    efekty: glosnosc(1.9, kompresor),
    muzyka,
    melodia: filtr('lowpass', 2600, 0.8, muzyka),
    akordy: filtr('bandpass', 1100, 0.5, muzyka),
    grzechotGlosnosc,
    grzechotJasnosc,
    grzechot: petla(nagrajGrzechot(ctx), grzechotJasnosc),
    piskGlosnosc,
    pisk: petla(nagrajPisk(ctx), piskGlosnosc),
    oponyGlosnosc,
    oponyFiltr,
    oponyTon,
  }
}

interface Ton {
  t?: number
  typ?: OscillatorType
  v?: number
  /** Częstotliwość na końcu, gdy ton się ślizga. */
  do?: number
  /** Opóźnienie w sekundach. */
  po?: number
  szyna?: AudioNode
}

interface Szum {
  /** Częstotliwość filtra na początku i na końcu. */
  od: number
  do?: number
  filtr?: BiquadFilterType
  q?: number
  po?: number
  szyna?: AudioNode
}

export function stworzDzwiek(): Dzwiek {
  let ctx: AudioContext | null = null
  let stol: Stol | null = null
  let koniec = false

  let utwor: Muzyka = ''
  let nastepna = 0
  let osemka = 0
  let powtorka = 0
  let ostatnieToczenie = -1

  function odblokuj() {
    if (koniec) return
    try {
      if (!ctx) {
        const nowy = new AudioContext({ latencyHint: 'interactive' })
        ctx = nowy
        stol = zbudujStol(nowy)
      }
      if (ctx.state !== 'running' && !document.hidden) void ctx.resume().catch(() => {})
    } catch {
      // Bez dźwięku gra działa tak samo.
    }
  }

  /** Dźwięk i stół, o ile telefon już pozwala grać. */
  const gra = () => (ctx && stol && ctx.state === 'running' && !document.hidden ? { ctx, stol } : null)

  /** Szybki atak i wybrzmiewanie. */
  function obwiednia(ctx: AudioContext, v: number, od: number, t: number, atak: number, dokad: AudioNode) {
    const wezel = ctx.createGain()
    wezel.gain.setValueAtTime(0, od)
    wezel.gain.linearRampToValueAtTime(v, od + atak)
    wezel.gain.exponentialRampToValueAtTime(0.001, od + t)
    wezel.connect(dokad)
    return wezel
  }

  function ton(f: number, { t = 0.18, typ = 'triangle', v = 0.16, do: cel = f, po = 0, szyna }: Ton) {
    const teraz = gra()
    if (!teraz) return
    const od = teraz.ctx.currentTime + po
    const wezel = teraz.ctx.createOscillator()
    wezel.type = typ
    wezel.frequency.setValueAtTime(f, od)
    if (cel !== f) wezel.frequency.exponentialRampToValueAtTime(cel, od + t)
    wezel.connect(obwiednia(teraz.ctx, v, od, t, 0.005, szyna ?? teraz.stol.efekty))
    wezel.start(od)
    wezel.stop(od + t + 0.01)
  }

  function szum(t: number, v: number, { od: f, do: cel = f, filtr = 'bandpass', q = 1, po = 0, szyna }: Szum) {
    const teraz = gra()
    if (!teraz) return
    const od = teraz.ctx.currentTime + po
    const wezel = teraz.ctx.createBiquadFilter()
    wezel.type = filtr
    wezel.Q.value = q
    wezel.frequency.setValueAtTime(f, od)
    wezel.frequency.exponentialRampToValueAtTime(cel, od + t)
    wezel.connect(obwiednia(teraz.ctx, v, od, t, 0.006, szyna ?? teraz.stol.efekty))
    const zrodlo = teraz.ctx.createBufferSource()
    zrodlo.buffer = teraz.stol.szum
    zrodlo.loop = true
    zrodlo.connect(wezel)
    zrodlo.start(od, Math.random() * 0.9)
    zrodlo.stop(od + t + 0.01)
  }

  /** Trąbka: dwa lekko rozstrojone głosy, filtr otwiera się i zamyka. */
  function trabka(f: number, t: number, v: number, po = 0, cel = f) {
    const teraz = gra()
    if (!teraz) return
    const { ctx, stol } = teraz
    const od = ctx.currentTime + po
    const glos = ctx.createGain()
    glos.gain.setValueAtTime(0, od)
    glos.gain.linearRampToValueAtTime(v, od + 0.02)
    glos.gain.setValueAtTime(v, od + t * 0.7)
    glos.gain.linearRampToValueAtTime(0, od + t)
    glos.connect(stol.efekty)
    const filtr = ctx.createBiquadFilter()
    filtr.type = 'lowpass'
    filtr.Q.value = 2
    filtr.frequency.setValueAtTime(500, od)
    filtr.frequency.linearRampToValueAtTime(3200, od + 0.05)
    filtr.frequency.exponentialRampToValueAtTime(1100, od + t)
    filtr.connect(glos)
    for (const rozstrojenie of [-7, 7]) {
      const wezel = ctx.createOscillator()
      wezel.type = 'sawtooth'
      wezel.detune.value = rozstrojenie
      wezel.frequency.setValueAtTime(f, od)
      if (cel !== f) wezel.frequency.linearRampToValueAtTime(cel, od + t)
      wezel.connect(filtr)
      wezel.start(od)
      wezel.stop(od + t + 0.01)
    }
  }

  /** Fanfara na dwa głosy, drugi o kwartę niżej. */
  function fanfara(nuty: Fanfara) {
    for (const [f, t, po] of nuty) {
      trabka(f, t, 0.09, po)
      trabka(f * 0.75, t, 0.05, po)
    }
  }

  /** Nuty jedna po drugiej, co `co` sekund. */
  const nuty = (lista: number[], co: number, opis: Ton) => lista.forEach((f, i) => ton(f, { ...opis, po: (opis.po ?? 0) + i * co }))

  /** Muzyka cichnie do `ile` na `t` sekund, żeby efekt wybrzmiał. */
  function przycisz(ile: number, t: number) {
    const teraz = gra()
    if (!teraz) return
    const od = teraz.ctx.currentTime
    const { gain } = teraz.stol.muzyka
    gain.cancelScheduledValues(od)
    gain.setTargetAtTime(ile, od, 0.015)
    gain.setTargetAtTime(1, od + t, 0.16)
  }

  /** Uderzenie: szybki zjazd w dół. Zaczyna wysoko, bo głośnik telefonu samego basu nie zagra. */
  function kop(v: number, po = 0, f = 260) {
    ton(f, { t: 0.2, typ: 'sine', v, do: 48, po })
    szum(0.045, v * 0.55, { od: 1300, do: 350, filtr: 'lowpass', po })
  }

  /** Świst zamachu przed rzutem. */
  const zamach = () => szum(0.14, 0.2, { od: 500, do: 2600, q: 2 })

  function ladowanie() {
    szum(0.12, 0.4, { od: 420, do: 180, filtr: 'lowpass' })
    ton(110, { t: 0.14, typ: 'sine', v: 0.35, do: 50 })
    nuty([1500, 2100, 1800], 0.04, { t: 0.1, v: 0.06 })
  }

  const EFEKTY: Record<Efekt, (n: number) => void> = {
    drift() {
      ton(210, { t: 0.13, v: 0.22, do: 430 })
      szum(0.1, 0.14, { od: 700, do: 1700, q: 2 })
      // Lądowanie: łup, zadarcie opon i brzęk koszyka.
      kop(0.3, TUNE.hop, 230)
      szum(0.2, 0.3, { od: 1500, do: 900, q: 4, po: TUNE.hop })
      nuty([1730, 2480], 0.03, { t: 0.08, v: 0.045, po: TUNE.hop })
    },
    level(n) {
      // Jedna nuta, dwie, a na końcu cały akord z iskrami.
      const kolejne = [[784], [880, 1319], [988, 1480, 1976]][n - 1] ?? [784]
      kop(0.14 + 0.08 * n)
      nuty(kolejne, 0.06, { t: 0.14, typ: 'square', v: 0.075 })
      nuty(kolejne, 0.06, { t: 0.2 + 0.08 * n, v: 0.13 })
      if (n === 3) szum(0.35, 0.13, { od: 7000, do: 4500, filtr: 'highpass', po: 0.12 })
    },
    zoom(n) {
      przycisz(0.35, 0.25 + 0.15 * n)
      kop(0.3 + 0.1 * n, 0, 300)
      ton(170, { t: 0.3 + 0.12 * n, typ: 'sawtooth', v: 0.13, do: 480 + 260 * n })
      szum(0.35 + 0.15 * n, 0.16 + 0.05 * n, { od: 500, do: 3600 })
      if (n === 3) trabka(1047, 0.22, 0.05, 0.05)
    },
    pad() {
      ;[523, 784, 1175].forEach((f, i) => ton(f, { t: 0.13, typ: 'square', v: 0.07, do: f * 1.12, po: i * 0.05 }))
      szum(0.4, 0.18, { od: 700, do: 4200 })
    },
    jump() {
      ton(260, { t: 0.32, v: 0.18, do: 720 })
      szum(0.3, 0.12, { od: 900, do: 2600 })
    },
    land: ladowanie,
    trick() {
      ladowanie()
      nuty([784, 988, 1319, 1568], 0.05, { t: 0.16, typ: 'square', v: 0.07, po: 0.04 })
    },
    wall() {
      szum(0.16, 0.35, { od: 500, do: 200, q: 0.7 })
      ton(120, { t: 0.12, typ: 'square', v: 0.13, do: 60 })
    },
    slip() {
      szum(0.55, 0.24, { od: 350, do: 2600, q: 1.6 })
      ton(260, { t: 0.4, v: 0.13, do: 760 })
    },
    rocket() {
      szum(0.6, 0.3, { od: 400, do: 3800 })
      ton(180, { t: 0.6, typ: 'sawtooth', v: 0.13, do: 900 })
    },
    lap() {
      przycisz(0.12, 1.1)
      fanfara(OSTATNIE_OKRAZENIE)
    },
    finish(miejsce) {
      if (miejsce === 1) {
        for (const [f, t, po] of WYGRANA) {
          trabka(f, t, 0.09, po)
          trabka(f * 1.26, t, 0.05, po)
          trabka(f / 2, t, 0.06, po)
        }
        for (const po of [0, 0.45, 1.07]) szum(0.5, 0.12, { od: 5000, do: 3500, filtr: 'highpass', po })
      } else if (miejsce < 4) fanfara(PODIUM)
      // Każda nuta trochę opada, ostatnia zjeżdża na dobre.
      else POCIESZENIE.forEach(([f, t, po], i) => trabka(f, t, 0.1, po, i === 3 ? 294 : f * 0.985))
    },
    // Torba się rozrywa, a potem terkocze losowanie, aż do `got`.
    box() {
      szum(0.13, 0.3, { od: 1100, do: 420, q: 0.8 })
      ton(240, { t: 0.08, typ: 'square', v: 0.12, do: 90 })
      ton(1568, { t: 0.12, v: 0.08, po: 0.05 })
      // Losowanie trwa 0,9 s, a bęben zwalnia, więc stuknięcia się rozchodzą.
      for (let i = 1; i < 11; i++)
        ton(620 + Math.random() * 420, { t: 0.035, typ: 'square', v: 0.05, po: 0.84 * (0.45 * (i / 10) + 0.55 * (i / 10) ** 2) })
    },
    got() {
      kop(0.3)
      nuty([784, 1175, 1568], 0.06, { t: 0.24, v: 0.15 })
    },
    use_kebab() {
      przycisz(0.4, 0.6)
      zamach()
      kop(0.36, 0.12, 320)
      szum(0.9, 0.3, { od: 300, do: 4500, po: 0.08 })
      ton(90, { t: 0.8, typ: 'sawtooth', v: 0.17, do: 520 })
      ton(1100, { t: 0.5, v: 0.06, do: 1900, po: 0.08 })
    },
    use_piwo() {
      przycisz(0.5, 0.4)
      zamach()
      szum(0.16, 0.22, { od: 5200, do: 3000, filtr: 'highpass' })
      // Chlust o asfalt i bulgotanie.
      kop(0.22, 0.26, 200)
      szum(0.3, 0.32, { od: 1600, do: 500, q: 0.7, po: 0.26 })
      ;[420, 340, 280, 360].forEach((f, i) => ton(f, { t: 0.09, typ: 'sine', v: 0.24, do: f * 0.6, po: 0.32 + i * 0.09 }))
    },
    use_kapsel() {
      przycisz(0.5, 0.4)
      zamach()
      // Wystrzał kapsla, a potem dzwoni w locie.
      kop(0.28, 0.18, 340)
      szum(0.06, 0.38, { od: 2600, do: 900, po: 0.18 })
      ton(900, { t: 0.08, typ: 'sine', v: 0.3, do: 300, po: 0.18 })
      ton(2637, { t: 0.5, v: 0.1, do: 1900, po: 0.22 })
    },
    // Dwa gwizdki ochroniarza, każdy z terkoczącą kulką.
    use_ochrona() {
      przycisz(0.35, 0.6)
      for (const po of [0, 0.32]) nuty([2090, 2350, 2090, 2350, 2090], 0.05, { t: 0.055, typ: 'square', v: 0.11, po })
      // I ciężkie buty ruszają w pogoń.
      for (const po of [0.24, 0.42, 0.56]) kop(0.2, po, 190)
    },
    aim() {
      przycisz(0.4, 0.4)
      for (const po of [0, 0.14, 0.28]) ton(1245, { t: 0.09, typ: 'square', v: 0.09, do: 1175, po })
    },
    beep(blisko) {
      ton(1000 + blisko * 500, { t: 0.05, typ: 'square', v: 0.1 })
    },
    dodge() {
      ton(500, { t: 0.25, v: 0.16, do: 1500 })
      ton(1500, { t: 0.2, v: 0.1, do: 2000, po: 0.16 })
    },
    shield() {
      szum(0.25, 0.35, { od: 3800, do: 1500, filtr: 'highpass' })
      nuty([1900, 2700, 3300], 0.03, { t: 0.2, v: 0.07 })
    },
    spin() {
      przycisz(0.12, 1)
      kop(0.6, 0, 340)
      szum(0.26, 0.45, { od: 900, do: 250, q: 0.6 })
      ton(1250, { t: 1.05, v: 0.17, do: 150, po: 0.06 })
      // Opony piszczą na każdym obrocie, a butelki w koszyku jeszcze dzwonią.
      for (const po of [0.12, 0.42, 0.74]) szum(0.22, 0.2, { od: 1500, do: 800, q: 6, po })
      nuty([1900, 1500, 2200, 1300], 0.2, { t: 0.09, v: 0.08, po: 0.24 })
    },
    bump() {
      for (const f of [1130, 1710, 2590]) ton(f, { t: 0.14, v: 0.035, do: f * 0.97 })
      szum(0.06, 0.13, { od: 600, do: 300 })
      ton(130, { t: 0.08, typ: 'square', v: 0.06, do: 70 })
    },
    up() {
      nuty([740, 1109], 0.07, { t: 0.12, v: 0.12 })
    },
    down() {
      ton(330, { t: 0.14, v: 0.12, do: 247 })
    },
    tick() {
      ton(880, { t: 0.06, typ: 'square', v: 0.1 })
    },
    start() {
      ton(1047, { t: 0.5, typ: 'square', v: 0.1 })
      ton(1568, { t: 0.5, v: 0.12 })
    },
    no() {
      ton(170, { t: 0.08, typ: 'square', v: 0.1, do: 130 })
    },
    hitfar(v) {
      if (v < 1) return ton(900, { t: 0.45, v: 0.09 * v, do: 220 })
      // Mój rzut doszedł: uderzenie, brzęk i dwie nuty w górę.
      przycisz(0.4, 0.5)
      kop(0.45, 0, 300)
      szum(0.12, 0.3, { od: 2800, do: 900 })
      ton(1900, { t: 0.3, v: 0.08, do: 1500 })
      nuty([988, 1480], 0.09, { t: 0.24, typ: 'square', v: 0.075, po: 0.08 })
    },
  }

  /** Jedna ósemka: bas, akord, melodia i perkusja. */
  function zagrajOsemke({ muzyka, melodia, akordy }: Stol, po: number, q: number) {
    const takt = Math.floor(osemka / 8)
    const i = osemka % 8
    const ostatnie = utwor === 'last'
    const wyzej = ostatnie ? 2 : 0
    const [prima, tercja, kwinta] = akord(takt)

    if (i % 4 === 0 || (i === 6 && takt % 2)) {
      const nastepna = akord(takt + 1)[0]
      const nuta = i === 0 ? prima : i === 4 ? kwinta - (kwinta > 50 ? 12 : 0) : nastepna + (nastepna > prima ? -1 : 1)
      const bas = hz(nuta - (nuta > 47 ? 12 : 0) + wyzej)
      ton(bas, { t: q * 1.5, v: 0.42, po, szyna: muzyka })
      ton(bas, { t: q * 0.7, typ: 'square', v: 0.05, po, szyna: melodia })
    }
    if (i % 2) {
      for (const n of [prima, tercja, kwinta]) {
        ton(hz(n + (n < 48 ? 24 : 12) + wyzej), { t: q * 0.55, typ: 'sawtooth', v: 0.13, po, szyna: akordy })
      }
    }

    const nuta = MELODIA[takt]![i]!
    if (nuta) {
      let dlugosc = 1
      while (i + dlugosc < 8 && !MELODIA[takt]![i + dlugosc] && dlugosc < 3) dlugosc++
      const t = q * dlugosc * 0.95
      // Co drugi raz pierwsza połowa schodzi oktawę niżej i dochodzi drugi głos.
      const druga = powtorka % 2 === 1
      const f = hz(nuta + (druga && takt < 8 ? -12 : 0) + wyzej)
      ton(f, { t, typ: 'square', v: 0.085, po, szyna: melodia })
      ton(f * 1.006, { t, typ: 'sawtooth', v: 0.06, po, szyna: melodia })
      if (druga) ton(hz(nuta + wyzej + (takt < 8 ? 0 : 12)), { t: t * 0.6, typ: 'sine', v: 0.06, po, szyna: muzyka })
      if (ostatnie && takt > 7) ton(hz(nuta + wyzej - 5), { t: t * 0.8, typ: 'square', v: 0.03, po, szyna: melodia })
    }

    if (i % 4 === 0) ton(125, { t: 0.13, typ: 'sine', v: 0.5, do: 42, po, szyna: muzyka })
    if (i % 4 === 2) {
      szum(0.1, 0.16, { od: 1900, do: 1500, q: 0.7, po, szyna: muzyka })
      ton(210, { t: 0.07, v: 0.14, do: 130, po, szyna: muzyka })
    }
    if (i % 2 || ostatnie) szum(0.035, i % 2 ? 0.09 : 0.05, { od: 8500, filtr: 'highpass', q: 0.7, po, szyna: muzyka })
    if (takt % 4 === 3 && i > 5) szum(0.07, 0.13, { od: 1700, q: 0.7, po, szyna: muzyka })
    // Brzęk butelek na końcu frazy.
    if (takt % 4 === 3 && (i === 5 || i === 6)) {
      for (const f of [2350, 3710]) ton(f * (i === 5 ? 1 : 1.12), { t: 0.22, typ: 'sine', v: 0.035, po, szyna: muzyka })
    }

    if (++osemka === OSEMEK) {
      osemka = 0
      powtorka++
    }
  }

  // Nuty idą do kolejki z zapasem 0,22 s, bo zegar strony się spóźnia, a zegar dźwięku nie.
  const zegar = setInterval(() => {
    const teraz = gra()
    if (!teraz || !utwor) return
    const czas = teraz.ctx.currentTime
    if (nastepna < czas - 0.02) nastepna = czas + 0.06
    while (nastepna < czas + 0.22) {
      const q = 60 / TEMPO[utwor] / 2
      // Słabe ósemki trochę się spóźniają, stąd kołysanie.
      const spoznienie = osemka % 2 ? q * 0.1 : 0
      zagrajOsemke(teraz.stol, Math.max(0, nastepna - czas) + spoznienie, q)
      nastepna += q
    }
  }, 40)

  function widocznosc() {
    if (document.hidden) void ctx?.suspend().catch(() => {})
    else void ctx?.resume().catch(() => {})
  }
  document.addEventListener('visibilitychange', widocznosc)

  // iPhone odblokowuje dźwięk dopiero po oderwaniu palca.
  const DOTYK = ['pointerup', 'touchend', 'click']
  const opcje = { capture: true, passive: true }
  for (const typ of DOTYK) window.addEventListener(typ, odblokuj, opcje)
  // Ktoś już stukał w pokoju, więc muzyka może ruszyć razem ze startem.
  if (navigator.userActivation?.hasBeenActive) odblokuj()

  return {
    odblokuj,
    muzyka(m) {
      if (m === utwor) return
      const dalej = utwor === 'race' && m === 'last'
      utwor = m
      if (dalej) return
      osemka = 0
      powtorka = 0
      nastepna = (ctx?.currentTime ?? 0) + 0.06
    },
    toczenie(me) {
      const teraz = gra()
      if (!teraz) return
      const czas = teraz.ctx.currentTime
      // Częściej ucho nie usłyszy, a kolejka zmian by rosła.
      if (czas - ostatnieToczenie < 0.03) return
      ostatnieToczenie = czas
      const { stol } = teraz
      const ustaw = (parametr: AudioParam, wartosc: number, t = 0.06) => parametr.setTargetAtTime(wartosc, czas, t)
      const pred = me ? me.v / VM : 0
      const drift = !!me?.drift && me.spin <= 0
      const lvl = me && drift ? poziom(me.charge) : 0
      let grzechot = 0
      if (me && pred >= 0.03) {
        grzechot = 0.04 + 0.16 * Math.min(1, pred)
        if (me.off) grzechot *= 1.7
        if (me.hop > 0) grzechot *= 0.25
      }
      ustaw(stol.grzechotGlosnosc.gain, grzechot)
      ustaw(stol.grzechot.playbackRate, 0.45 + pred * 0.62)
      ustaw(stol.grzechotJasnosc.gain, -9 + Math.min(1.3, pred) * 8)
      ustaw(stol.piskGlosnosc.gain, pred > 0.05 ? 0.035 * (drift ? 0.3 : 1) : 0)
      ustaw(stol.pisk.playbackRate, 0.55 + pred * 0.55)
      ustaw(stol.oponyGlosnosc.gain, drift && me.hop <= 0 ? 0.1 + lvl * 0.028 : 0, 0.035)
      ustaw(stol.oponyTon.frequency, 620 + lvl * 165, 0.05)
      ustaw(stol.oponyFiltr.frequency, 900 + lvl * 230, 0.05)
    },
    efekt(nazwa, n = 1) {
      if (koniec) return
      EFEKTY[nazwa](n)
      wibruj(nazwa, n)
    },
    stop() {
      koniec = true
      clearInterval(zegar)
      document.removeEventListener('visibilitychange', widocznosc)
      for (const typ of DOTYK) window.removeEventListener(typ, odblokuj, opcje)
      void ctx?.close().catch(() => {})
      ctx = null
      stol = null
    },
  }
}
