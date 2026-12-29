import { COLORS } from '../../src/shared/config.ts'
import type { Mood } from '../wspolne/Postac.tsx'
import { INK, elipsa, tusz, type Plotno } from './pedzel.ts'

// Postacie z całej gry, przepisane z minigames/wspolne/Postac.tsx, bo na płótnie nie da się narysować Reacta.
// Zmieniasz kształt tam, zmień i tu: postacie.test.ts porównuje oba rysunki kształt po kształcie.

export type Bryla =
  | { d: string }
  | { prostokat: readonly [x: number, y: number, w: number, h: number, r: number] }
  | { elipsa: readonly [x: number, y: number, rx: number, ry: number] }
  | { punkty: string }

/** Kolor, który zależy od gracza: jego tło albo tusz z `COLORS`. */
type Kolor = 'gracz' | 'tusz' | `#${string}`

export interface Ksztalt {
  bryla: Bryla
  wypelnienie?: Kolor
  kreska?: Kolor
  grubosc?: number
  krycie?: number
}

export interface Rysopis {
  /** Sylwetka z obrysem. Bez koloru jest w kolorze gracza, a `null` to sama kreska. */
  cialo: { bryla: Bryla; kolor?: `#${string}` | null }[]
  ozdoby: Ksztalt[]
  /** Środek twarzy i jej wielkość. */
  twarz: readonly [x: number, y: number, skala: number]
  /** Skąd wyrastają ręce: odległość od osi i wysokość. Tego nie ma w Postac.tsx. */
  barki: readonly [bok: number, y: number]
  /** Obrót całej sylwetki i ozdób w stopniach wokół punktu. */
  obrot?: readonly [stopnie: number, x: number, y: number]
}

const okrag = (x: number, y: number, r: number): Bryla => ({ elipsa: [x, y, r, r] })

export const NOGI = 'M38 92v13h-7M62 92v13h7'

const ZABKI = Array.from({ length: 28 }, (_, i) => {
  const kat = (i / 28) * 2 * Math.PI
  const r = i % 2 ? 38 : 46
  return `${50 + r * Math.cos(kat)},${52 + r * Math.sin(kat)}`
}).join(' ')

/** W kolejności z `COLORS`. */
export const POSTACIE: Rysopis[] = [
  // Kufel
  {
    cialo: [
      { bryla: { d: 'M72 42h10a13 13 0 0 1 13 13v12a13 13 0 0 1-13 13h-10v-11h7a5 5 0 0 0 5-5v-6a5 5 0 0 0-5-5h-7z' } },
      { bryla: { prostokat: [16, 26, 60, 70, 9] } },
      {
        bryla: { d: 'M16 40a13 13 0 0 1 2-25 16 16 0 0 1 28-8 15 15 0 0 1 26 7 13 13 0 0 1 4 26q-8 8-15 0-8 10-16 0-8 9-15 0-7 6-14 0z' },
        kolor: '#fff',
      },
    ],
    ozdoby: [],
    twarz: [46, 62, 0.95],
    barki: [33, 66],
  },
  // Butelka
  {
    cialo: [
      { bryla: { d: 'M41 0h18v24c0 12 17 14 17 32v32a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8V56c0-18 17-20 17-32z' } },
      { bryla: { prostokat: [37, -8, 26, 13, 3] }, kolor: '#ffe45c' },
    ],
    ozdoby: [{ bryla: { d: 'M33 58v26' }, kreska: '#fff', grubosc: 5, krycie: 0.6 }],
    twarz: [52, 62, 0.86],
    barki: [25, 64],
  },
  // Piana
  {
    cialo: [{ bryla: { d: 'M26 94a19 19 0 0 1-9-36 21 21 0 0 1 17-31 22 22 0 0 1 37 0 21 21 0 0 1 14 31 19 19 0 0 1-11 36z' } }],
    ozdoby: [{ bryla: { d: 'M30 38q4-8 12-7M75 78q6-3 5-10' }, kreska: INK, grubosc: 4, krycie: 0.35 }],
    twarz: [50, 60, 1.05],
    barki: [38, 68],
  },
  // Kapsel
  {
    cialo: [{ bryla: { punkty: ZABKI } }],
    ozdoby: [{ bryla: okrag(50, 52, 31), kreska: '#ffe45c', grubosc: 4 }],
    twarz: [50, 50, 0.92],
    barki: [39, 64],
  },
  // Koktajl
  {
    cialo: [
      { bryla: { d: 'M66 20 78-6' }, kolor: null },
      { bryla: { d: 'M56-2A24 24 0 0 1 98 12z' }, kolor: '#ffe45c' },
      { bryla: { d: 'M4 16h92L57 66v20h16v10H27V86h16V66z' } },
    ],
    ozdoby: [],
    twarz: [50, 33, 0.8],
    barki: [25, 44],
  },
  // Ogórek
  {
    cialo: [{ bryla: { d: 'M50 4q-2-14 14-14-1 12-14 14z' }, kolor: '#8fe06a' }, { bryla: { prostokat: [24, 2, 52, 94, 26] } }],
    ozdoby: [
      { bryla: okrag(36, 22, 3.5), wypelnienie: '#8fe06a' },
      { bryla: okrag(60, 16, 3.5), wypelnienie: '#8fe06a' },
      { bryla: okrag(35, 74, 3.5), wypelnienie: '#8fe06a' },
      { bryla: okrag(52, 84, 3.5), wypelnienie: '#8fe06a' },
      { bryla: okrag(65, 72, 3.5), wypelnienie: '#8fe06a' },
    ],
    twarz: [50, 44, 0.88],
    barki: [25, 60],
  },
  // Winogrono
  {
    cialo: [
      { bryla: { d: 'M50 14q4-24 32-20 0 20-32 20z' }, kolor: '#8fe06a' },
      { bryla: okrag(24, 34, 18) },
      { bryla: okrag(76, 34, 18) },
      { bryla: okrag(50, 28, 18) },
      { bryla: okrag(35, 58, 18) },
      { bryla: okrag(65, 58, 18) },
      { bryla: okrag(50, 80, 18) },
    ],
    ozdoby: [{ bryla: { d: 'M15 29q3-5 8-5M41 21q3-5 8-5' }, kreska: '#fff', grubosc: 4, krycie: 0.7 }],
    twarz: [50, 46, 0.98],
    barki: [31, 58],
  },
  // Kostka
  {
    cialo: [{ bryla: { prostokat: [13, 20, 74, 74, 13] } }],
    ozdoby: [
      { bryla: { d: 'M24 46V34q0-4 4-4h14M52 30h4' }, kreska: '#fff', grubosc: 6 },
      { bryla: { d: 'M77 70v10q0 5-5 5h-6' }, kreska: '#fff', grubosc: 6, krycie: 0.7 },
    ],
    twarz: [51, 58, 1],
    barki: [37, 64],
    obrot: [-7, 50, 57],
  },
]

const kreska = (d: string): Ksztalt => ({ bryla: { d }, kreska: 'tusz', grubosc: 5 })

const oczy = (r: number, bok: number, zrenica: number) =>
  [-13, 13].flatMap((x): Ksztalt[] => [
    { bryla: okrag(x, -3, r), wypelnienie: '#fff', kreska: INK, grubosc: 4 },
    { bryla: okrag(x + bok, -2, zrenica), wypelnienie: INK },
  ])

/** Twarze wokół punktu (0,0). */
export const TWARZE: Record<Mood, Ksztalt[]> = {
  ok: [...oczy(10, 2, 5), kreska('M-9 14q9 10 18 0')],
  scared: [...oczy(12, 0, 3), { bryla: { elipsa: [0, 18, 5, 6] }, wypelnienie: INK, kreska: 'tusz', grubosc: 5 }],
  hit: [kreska('M-21-8l11 11M-10-8l-11 11M10-8 21 3M21-8 10 3'), kreska('M-10 19q5-7 10 0t10 0')],
  effort: [
    kreska('M-21-9-9-3l-12 6M21-9 9-3l12 6'),
    { bryla: { prostokat: [-12, 12, 24, 11, 4] }, wypelnienie: '#fff', kreska: INK, grubosc: 4 },
    { bryla: { d: 'M-4 12v11M4 12v11' }, kreska: INK, grubosc: 3 },
  ],
  happy: [
    kreska('M-22 1q6-12 12 0M10 1q6-12 12 0'),
    { bryla: { d: 'M-12 10h24q-1 15-12 15T-12 10z' }, wypelnienie: '#d92b12', kreska: INK, grubosc: 4 },
  ],
}

export const kolorGracza = (i: number) => COLORS[i] ?? COLORS[0]
export const rysopis = (i: number) => POSTACIE[i] ?? POSTACIE[0]!

function sciezkaBryly(b: Bryla) {
  if ('d' in b) return new Path2D(b.d)
  if ('punkty' in b) return new Path2D(`M${b.punkty}Z`)
  const p = new Path2D()
  if ('prostokat' in b) p.roundRect(...b.prostokat)
  else p.ellipse(...b.elipsa, 0, 0, 2 * Math.PI)
  return p
}

function maluj(g: Plotno, i: number, ksztalty: Ksztalt[]) {
  const { bg, ink } = kolorGracza(i)
  const farba = (k: Kolor) => (k === 'gracz' ? bg : k === 'tusz' ? ink : k)
  for (const k of ksztalty) {
    const p = sciezkaBryly(k.bryla)
    g.globalAlpha = k.krycie ?? 1
    if (k.wypelnienie) {
      g.fillStyle = farba(k.wypelnienie)
      g.fill(p)
    }
    if (k.kreska) {
      g.strokeStyle = farba(k.kreska)
      g.lineWidth = k.grubosc ?? 1
      g.stroke(p)
    }
  }
  g.globalAlpha = 1
}

/** Sylwetka jak z naklejki, bez twarzy, w układzie z Postac.tsx (-6 -20 112 134). */
export function malujCialo(g: Plotno, i: number) {
  const { cialo, ozdoby, obrot } = rysopis(i)
  const skrec = () => {
    if (!obrot) return
    const [stopnie, x, y] = obrot
    g.translate(x, y)
    g.rotate((stopnie * Math.PI) / 180)
    g.translate(-x, -y)
  }
  g.save()
  skrec()
  maluj(
    g,
    i,
    cialo.map(({ bryla }) => ({ bryla, kreska: '#fff', grubosc: 16 })),
  )
  g.restore()
  tusz(g, 6)
  g.stroke(new Path2D(NOGI))
  g.save()
  skrec()
  maluj(
    g,
    i,
    cialo.map(({ bryla, kolor }): Ksztalt => ({
      bryla,
      wypelnienie: kolor === null ? undefined : (kolor ?? 'gracz'),
      kreska: INK,
      grubosc: 5,
    })),
  )
  maluj(g, i, ozdoby)
  g.restore()
}

export function malujTwarz(g: Plotno, i: number, mina: Mood, mruga: boolean) {
  if (!mruga) return maluj(g, i, TWARZE[mina])
  tusz(g, 4)
  for (const x of [-13, 13]) elipsa(g, x, -3, 10, 1.5, '#fff')
  // Po oczach w opisie zostaje tylko buzia
  maluj(g, i, TWARZE.ok.slice(-1))
}
