// Walka spakowana w listy liczb: osiem osób to wtedy około kilobajta na stan zamiast kilku.

import type { Akcja, Stan, Walka, Wojownik, Zdarzenie } from './walka.ts'

const STANY: Stan[] = ['stoi', 'blok', 'cios', 'doskok', 'odskok', 'podbicie', 'powietrze', 'super', 'oberwal', 'zgluszony', 'leci', 'lezy', 'zlapany', 'odbicie']
export const AKCJE: (Akcja | null)[] = [null, 'cios', 'doskok', 'odskok', 'podbicie', 'super', 'odbicie']
const TYPY: Zdarzenie['typ'][] = ['trafienie', 'blok', 'kontra', 'przelamanie', 'sciana', 'ziemia', 'super', 'superhit', 'ruch', 'idealnie', 'ko', 'pelny', 'koniec', 'odbicie']
const CO: (Zdarzenie['co'] | undefined)[] = [undefined, 'cios', 'doskok', 'odskok', 'podbicie', 'super', 'powietrze']
const LICZBY = ['x', 'y', 'vx', 'vy', 'hp', 'pasek', 't', 'n', 'odTrafienia', 'rytm', 'stun', 'seria', 'serieDmg', 'nietyk', 'trzymaOd', 'kontraZa', 'buforT', 'moc', 'odbicia'] as const
const FLAGI = ['trafil', 'kontra', 'odbity', 'podbity'] as const

const okr = (v: number) => Math.round(v * 100) / 100

export type Spakowany = number[]
export interface SpakowanaWalka {
  w: [Spakowany, Spakowany]
  /** czas, stop, kino, kinoKto, koniec, wygral, po */
  s: number[]
}

const pakujW = (w: Wojownik): Spakowany => [
  STANY.indexOf(w.st),
  AKCJE.indexOf(w.bufor),
  FLAGI.reduce((suma, f, i) => suma + (w[f] ? 1 << i : 0), 0),
  ...LICZBY.map((k) => okr(k === 'odTrafienia' ? Math.min(99, w[k]) : w[k])),
]

function rozpakujW(d: Spakowany): Wojownik {
  const w = { st: STANY[d[0]!]!, bufor: AKCJE[d[1]!]! } as Wojownik
  FLAGI.forEach((f, i) => (w[f] = (d[2]! & (1 << i)) > 0))
  LICZBY.forEach((k, i) => (w[k] = d[i + 3]!))
  return w
}

export const pakuj = (s: Walka): SpakowanaWalka => ({
  w: [pakujW(s.w[0]), pakujW(s.w[1])],
  s: [s.czas, s.stop, s.kino, s.kinoKto, +s.koniec, s.wygral, s.po],
})

export function rozpakuj({ w, s }: SpakowanaWalka): Walka {
  const [czas, stop, kino, kinoKto, koniec, wygral, po] = s as [number, number, number, 0 | 1, number, -1 | 0 | 1, number]
  return { w: [rozpakujW(w[0]), rozpakujW(w[1])], czas, stop, kino, kinoKto, koniec: koniec > 0, wygral, po, ev: [] }
}

export const pakujEv = (e: Zdarzenie, k: number) => [k, TYPY.indexOf(e.typ), e.kto, Math.round(e.x), Math.round(e.y), okr(e.sila), CO.indexOf(e.co), e.n ?? -1, +!!e.przylapany]
export function rozpakujEv(d: number[]): Zdarzenie {
  const [, typ, kto, x, y, sila, co, n, przylapany] = d as [number, number, 0 | 1, number, number, number, number, number, number]
  return { typ: TYPY[typ]!, kto, x, y, sila, co: CO[co], n: n < 0 ? undefined : n, przylapany: przylapany > 0 }
}
