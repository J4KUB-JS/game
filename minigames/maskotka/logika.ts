// Zasady „Maskotki”: wzory, robótka rząd po rzędzie, przyszywanie i ocena. Bez grafiki i dźwięku.

import { seededRandom } from '../../src/shared/random.ts'

export const RZEDOW = 18
/** Maskotka w jednostkach rysunku: połowa największej szerokości i wysokość. */
export const PROMIEN = 150
export const WYSOKOSC = RZEDOW * 20
export const NAJWEZEJ = 0.08

/** Wspólny czas gry w sekundach: wzór, robótka, wypychanie, przyszywanie i rewia. */
export const WZOR_S = 4
export const WYPYCHA_S = 1.2
export const SZYCIE_S = 12
export const REWIA_S = 10
/** Tyle serwer czeka na część puszczoną w ostatniej chwili. */
export const ZAPAS_S = 0.6
/** Ile trwa ten rząd. Pierwsze są wolniejsze, żeby złapać, o co chodzi. */
export const ileRzad = (i: number) => 1.2 - (0.3 * i) / (RZEDOW - 1)
const ROBOTKA_S = Array.from({ length: RZEDOW }, (_, i) => ileRzad(i)).reduce((a, b) => a + b, 0)
export const SZYCIE_OD = WZOR_S + ROBOTKA_S + WYPYCHA_S
export const SZYCIE_DO = SZYCIE_OD + SZYCIE_S
export const DURATION_MS = 55_000

export type Faza = 'wzor' | 'robotka' | 'wypycha' | 'szycie' | 'rewia'
/** Ile rzędów powinno być zrobionych w tej chwili i jaka część następnego. */
export function robotka(t: number) {
  let s = t - WZOR_S
  let n = 0
  while (n < RZEDOW && s >= ileRzad(n)) s -= ileRzad(n++)
  return { n, ile: n < RZEDOW ? Math.max(0, s / ileRzad(n)) : 0 }
}
/** Jak długo widać wzór. Trudniejszy wieczór i prowadzenie skracają podgląd. */
export const podgladS = (difficulty: number, handicap: number) => (3.8 - 0.12 * difficulty) * (1 - 0.25 * handicap)

export type Rodzaj = 'oko' | 'nos' | 'ucho' | 'uszysko' | 'dziob' | 'skrzydlo' | 'usmiech' | 'kokarda' | 'marchewka' | 'guzik' | 'kropka' | 'wisienka' | 'uszko' | 'ryjek' | 'kwiatek'
export const NAZWY: Record<Rodzaj, string> = {
  oko: 'oko', nos: 'nos', ucho: 'ucho', uszysko: 'długie ucho', dziob: 'dziób', skrzydlo: 'skrzydło', usmiech: 'uśmiech', kokarda: 'kokardę', marchewka: 'marchewkę', guzik: 'guzik', kropka: 'kropkę', wisienka: 'wisienkę', uszko: 'ucho', ryjek: 'ryjek', kwiatek: 'kwiatek',
}
/** `x` od -1 do 1 w promieniach, `y` od 0 na dole do 1 na górze. */
export interface Czesc {
  co: Rodzaj
  x: number
  y: number
}
export interface Wzor {
  nazwa: string
  /** Wysokość i połowa szerokości, od dołu. */
  ksztalt: [number, number][]
  czesci: Czesc[]
}
export interface Maskotka {
  rzedy: number[]
  czesci: Czesc[]
}

const para = (co: Rodzaj, x: number, y: number): Czesc[] => [{ co, x: -x, y }, { co, x, y }]
export const WZORY: Wzor[] = [
  { nazwa: 'Miś', ksztalt: [[0, 0.5], [0.12, 0.78], [0.3, 0.8], [0.46, 0.55], [0.54, 0.5], [0.66, 0.78], [0.8, 0.82], [0.92, 0.6], [1, 0.3]], czesci: [...para('ucho', 0.55, 0.96), ...para('oko', 0.3, 0.8), { co: 'nos', x: 0, y: 0.69 }] },
  { nazwa: 'Kaczka', ksztalt: [[0, 0.6], [0.15, 1], [0.32, 0.92], [0.46, 0.48], [0.54, 0.36], [0.68, 0.58], [0.82, 0.62], [0.94, 0.42], [1, 0.2]], czesci: [...para('oko', 0.24, 0.86), { co: 'dziob', x: 0, y: 0.74 }, ...para('skrzydlo', 0.72, 0.27)] },
  { nazwa: 'Babeczka', ksztalt: [[0, 0.5], [0.34, 0.7], [0.42, 0.72], [0.5, 1], [0.6, 0.92], [0.67, 0.64], [0.76, 0.74], [0.86, 0.42], [0.92, 0.4], [1, 0.2]], czesci: [...para('oko', 0.24, 0.3), { co: 'usmiech', x: 0, y: 0.17 }, { co: 'wisienka', x: 0, y: 1.03 }, { co: 'kropka', x: -0.4, y: 0.55 }] },
  { nazwa: 'Bałwan', ksztalt: [[0, 0.7], [0.14, 0.95], [0.28, 0.85], [0.39, 0.45], [0.5, 0.68], [0.6, 0.6], [0.68, 0.36], [0.81, 0.56], [0.92, 0.48], [1, 0.25]], czesci: [...para('oko', 0.2, 0.86), { co: 'marchewka', x: 0, y: 0.78 }, { co: 'guzik', x: 0, y: 0.52 }, { co: 'guzik', x: 0, y: 0.22 }] },
  { nazwa: 'Grzyb', ksztalt: [[0, 0.45], [0.2, 0.52], [0.42, 0.4], [0.5, 0.45], [0.58, 0.95], [0.68, 1], [0.82, 0.8], [0.94, 0.5], [1, 0.25]], czesci: [...para('oko', 0.2, 0.36), { co: 'usmiech', x: 0, y: 0.22 }, { co: 'kropka', x: -0.45, y: 0.7 }, { co: 'kropka', x: 0.32, y: 0.83 }] },
  { nazwa: 'Królik', ksztalt: [[0, 0.5], [0.14, 0.76], [0.32, 0.68], [0.48, 0.4], [0.56, 0.42], [0.7, 0.66], [0.84, 0.62], [0.95, 0.42], [1, 0.22]], czesci: [...para('uszysko', 0.28, 1.08), ...para('oko', 0.26, 0.82), { co: 'nos', x: 0, y: 0.71 }] },
  { nazwa: 'Kot', ksztalt: [[0, 0.62], [0.14, 0.82], [0.32, 0.7], [0.46, 0.46], [0.55, 0.52], [0.7, 0.86], [0.82, 0.84], [0.93, 0.62], [1, 0.4]], czesci: [...para('uszko', 0.5, 0.98), ...para('oko', 0.32, 0.79), { co: 'nos', x: 0, y: 0.68 }] },
  { nazwa: 'Świnka', ksztalt: [[0, 0.42], [0.1, 0.7], [0.28, 0.98], [0.5, 1], [0.7, 0.88], [0.86, 0.66], [1, 0.3]], czesci: [...para('uszko', 0.52, 0.92), ...para('oko', 0.34, 0.7), { co: 'ryjek', x: 0, y: 0.52 }] },
  { nazwa: 'Kaktus', ksztalt: [[0, 0.62], [0.2, 0.72], [0.27, 0.82], [0.32, 0.8], [0.38, 0.46], [0.58, 0.6], [0.8, 0.56], [0.93, 0.4], [1, 0.22]], czesci: [...para('oko', 0.22, 0.72), { co: 'usmiech', x: 0, y: 0.58 }, { co: 'kwiatek', x: 0.12, y: 1 }] },
  { nazwa: 'Duch', ksztalt: [[0, 1], [0.08, 0.94], [0.2, 0.84], [0.45, 0.78], [0.65, 0.8], [0.8, 0.72], [0.92, 0.52], [1, 0.28]], czesci: [...para('oko', 0.26, 0.76), { co: 'usmiech', x: 0, y: 0.6 }, { co: 'kokarda', x: 0, y: 0.38 }] },
]

export const numerWzoru = (seed: number) => Math.floor(seededRandom(seed)() * WZORY.length)
/** Wzór tej rundy. Za każdym razem trochę inny, żeby nie dało się go nauczyć na pamięć. */
export function wybierz(seed: number): Wzor {
  const w = WZORY[numerWzoru(seed)]!
  const los = seededRandom(seed + 1)
  const strona = los() < 0.5 ? -1 : 1
  return {
    nazwa: w.nazwa,
    ksztalt: w.ksztalt.map(([y, a]) => [y, Math.min(1, Math.round(a * (0.88 + los() * 0.24) * 100) / 100)]),
    czesci: w.czesci.map((c) => ({ ...c, x: c.x * strona })),
  }
}

/** Szerokość wzoru na tej wysokości, bez kantów. */
export function szerokosc(w: Wzor, y: number) {
  const k = w.ksztalt
  let i = 1
  while (i < k.length - 1 && k[i]![0] < y) i++
  const [y0, a] = k[i - 1]!
  const [y1, b] = k[i]!
  const t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)))
  return a + (b - a) * (1 - Math.cos(t * Math.PI)) / 2
}
export const zWzoru = (w: Wzor): Maskotka => ({ rzedy: Array.from({ length: RZEDOW }, (_, i) => szerokosc(w, (i + 0.5) / RZEDOW)), czesci: w.czesci })

const PROP = WYSOKOSC / PROMIEN
/** Ile procent wzoru wyszło: 60 punktów za kształt i 40 za przyszyte części. */
export function ocena(w: Wzor, m: Maskotka) {
  const cel = zWzoru(w).rzedy
  const blad = cel.reduce((s, c, i) => s + Math.abs(c - (m.rzedy[i] ?? 0)), 0) / RZEDOW
  const ksztalt = Math.max(0, 1 - Math.max(0, blad - 0.015) / 0.24)
  // Dwoje takich samych oczu można przyszyć w dowolnej kolejności, więc każda część szuka swojego najbliższego miejsca
  const wolne = [...m.czesci]
  let suma = 0
  for (const c of w.czesci) {
    let naj = -1
    let ile = Infinity
    wolne.forEach((x, i) => {
      const d = x.co === c.co ? Math.hypot(x.x - c.x, (x.y - c.y) * PROP) : Infinity
      if (d < ile) [naj, ile] = [i, d]
    })
    if (naj < 0) continue
    wolne.splice(naj, 1)
    suma += Math.max(0, 1 - Math.max(0, ile - 0.05) / 0.6)
  }
  return Math.round(60 * ksztalt + 40 * (suma / w.czesci.length))
}

const OPISY: [number, string[]][] = [
  [92, ['Jak ze sklepu', 'Babcia jest dumna']],
  [80, ['Prawie jak wzór', 'Na prezent się nada']],
  [65, ['Ma swój urok', 'Z daleka ujdzie']],
  [48, ['Po praniu', 'Kuzyn z daleka']],
  [28, ['Kartofel', 'Coś nie wyszło']],
  [-1, ['Co to jest?', 'Straszy dzieci']],
]
export const opis = (proc: number, los: number) => OPISY.find(([od]) => proc >= od)![1][los % 2]!

/** Maskotka bota: im słabszy, tym gorzej pamięta wzór. */
export function bota(w: Wzor, q: number, seed: number): Maskotka {
  const los = seededRandom(seed)
  const n = () => los() + los() - 1
  const moc = 0.55 - q * 0.45
  const cel = zWzoru(w)
  let dryf = n() * moc * 0.5
  return {
    rzedy: cel.rzedy.map((_, i) => {
      dryf = dryf * 0.75 + n() * moc
      // Spóźnia się za wzorem o kawałek rzędu
      const y = Math.max(0, (i + 0.5 - (1 - q) * 1.6) / RZEDOW)
      return Math.min(1, Math.max(NAJWEZEJ, szerokosc(w, y) + dryf * 0.8))
    }),
    czesci: cel.czesci.map((c) => ({ co: c.co, x: Math.max(-1, Math.min(1, c.x + n() * moc * 1.5)), y: Math.max(0.05, Math.min(1.1, c.y + n() * moc * 0.7)) })),
  }
}
