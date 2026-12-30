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

/** W kolejności z `COLORS`. */
export const POSTACIE: Rysopis[] = [
  // Kufel
  {
    cialo: [
      { bryla: { d: 'M72 40h9a14 14 0 0 1 14 14v14a14 14 0 0 1-14 14h-9V70h6a5 5 0 0 0 5-5v-8a5 5 0 0 0-5-5h-6z' } },
      { bryla: { d: 'M14 28h64l-3 60a8 8 0 0 1-8 8H25a8 8 0 0 1-8-8z' } },
      { bryla: { d: 'M14 41a13 13 0 0 1 3-26A16 16 0 0 1 45 6a15 15 0 0 1 27 7 14 14 0 0 1 6 27q-5 4-9 1v9a5.5 5.5 0 0 1-11 0v-7q-6 6-13 1-7 5-13 0v3a5 5 0 0 1-10 0v-4q-4 1-8-1z' }, kolor: '#fff' },
    ],
    ozdoby: [
      { bryla: { d: 'M19 84h54l-.4 5a5 5 0 0 1-5 4.5H25a5 5 0 0 1-5-4.5z' }, wypelnienie: '#fff', krycie: 0.4 },
      { bryla: { d: 'M75 46l-2 36h-8l1-29q5-1 5-7z' }, wypelnienie: INK, krycie: 0.2 },
      { bryla: { d: 'M23 56l1 22' }, kreska: '#fff', grubosc: 5, krycie: 0.75 },
      { bryla: { d: 'M81 46q8 1 8 9' }, kreska: '#fff', grubosc: 3.5, krycie: 0.7 },
      { bryla: { d: 'M24 27q1-6 7-6M50 16q5-4 10 0M58 31q6 2 10-3' }, kreska: INK, grubosc: 3, krycie: 0.25 },
    ],
    twarz: [46, 65, 0.92],
    barki: [32, 68],
  },
  // Butelka
  {
    cialo: [
      { bryla: { d: 'M40 0h20v20c0 14 17 17 17 35v33a8 8 0 0 1-8 8H31a8 8 0 0 1-8-8V55c0-18 17-21 17-35z' } },
      { bryla: { d: 'M38-14h24l4 13-4 3-4-2-4 3-4-3-4 3-4-3-4 2-4-3z' }, kolor: '#ffe45c' },
    ],
    ozdoby: [
      { bryla: { d: 'M42.5 12h15v9q0 4 2 7H40.5q2-3 2-7z' }, wypelnienie: '#fff3d6' },
      { bryla: { d: 'M25.5 48.5h49v37h-49z' }, wypelnienie: INK, krycie: 0.28 },
      { bryla: { d: 'M25.5 47h49M25.5 86h49' }, kreska: '#fff3d6', grubosc: 4.5 },
      { bryla: { d: 'M44-8h9' }, kreska: '#fff', grubosc: 3.5 },
      { bryla: { d: 'M37 31q-6 5-7 12' }, kreska: '#fff', grubosc: 4.5, krycie: 0.75 },
      { bryla: { d: 'M65 34q8 7 8 12h-6q0-6-4-10z' }, wypelnienie: INK, krycie: 0.22 },
    ],
    twarz: [50, 65, 0.86],
    barki: [26, 66],
  },
  // Piana
  {
    cialo: [
      { bryla: { d: 'M17 52h66v38a6 6 0 0 1-6 6H23a6 6 0 0 1-6-6z' }, kolor: '#ffb02e' },
      { bryla: { d: 'M17 74a5.5 5.5 0 0 1-5-6v-6A17 17 0 0 1 8 31 18 18 0 0 1 24 13a19 19 0 0 1 28-9 19 19 0 0 1 28 9 18 18 0 0 1 13 19 17 17 0 0 1-5 30v13a5.5 5.5 0 0 1-11 0v-7q-7 5-13 1v4a5 5 0 0 1-10 0v-3q-8 4-15-1v9a5.5 5.5 0 0 1-11 0v-6q-5 3-11 2z' } },
    ],
    ozdoby: [
      { bryla: { d: 'M89 35q3 14-8 20-12 5-22 3 17-3 21-17 6-1 9-6z' }, wypelnienie: INK, krycie: 0.13 },
      { bryla: { d: 'M75 80h5v9q0 4-4 4h-7q5-4 6-13z' }, wypelnienie: INK, krycie: 0.18 },
      { bryla: { d: 'M17 32q0-9 9-11M42 12q6-4 12-1' }, kreska: INK, grubosc: 3.5, krycie: 0.3 },
      { bryla: okrag(79, 28, 4.5), kreska: INK, grubosc: 3, krycie: 0.3 },
      { bryla: okrag(70, 18, 3), kreska: INK, grubosc: 2.5, krycie: 0.3 },
      { bryla: okrag(19, 52, 3.5), kreska: INK, grubosc: 2.5, krycie: 0.3 },
      { bryla: { d: 'M23 82v5' }, kreska: '#fff', grubosc: 4, krycie: 0.8 },
      { bryla: okrag(45, 86, 2.8), wypelnienie: '#fff', krycie: 0.85 },
      { bryla: okrag(57, 81, 2.3), wypelnienie: '#fff', krycie: 0.85 },
      { bryla: okrag(66, 88, 2.3), wypelnienie: '#fff', krycie: 0.85 },
    ],
    twarz: [50, 41, 1],
    barki: [34, 70],
  },
  // Kapsel
  {
    cialo: [
      { bryla: { d: 'M89.6 46Q104 52 89.6 58L89.6 58Q101.6 67.9 86 69.4L86 69.4Q94.6 82.4 79.3 79.2L79.3 79.2Q83.7 94.2 70 86.6L70 86.6Q69.7 102.3 58.9 91L58.9 91Q54 105.8 47 91.9L47 91.9Q38 104.6 35.4 89.2L35.4 89.2Q23 98.8 25.1 83.3L25.1 83.3Q10.4 88.7 17 74.5L17 74.5Q1.3 75.4 11.8 63.8L11.8 63.8Q-3.4 60 10 52L10 52Q-3.4 44 11.8 40.2L11.8 40.2Q1.3 28.6 17 29.5L17 29.5Q10.4 15.3 25.1 20.7L25.1 20.7Q23 5.2 35.4 14.8L35.4 14.8Q38 -0.6 47 12.1L47 12.1Q54 -1.8 58.9 13L58.9 13Q69.7 1.7 70 17.4L70 17.4Q83.7 9.8 79.3 24.8L79.3 24.8Q94.6 21.6 86 34.6L86 34.6Q101.6 36.1 89.6 46z' } },
    ],
    ozdoby: [
      { bryla: { d: 'M89.6 58L84.6 57.2M86 69.4L81.5 67.2M79.3 79.2L75.7 75.8M70 86.6L67.5 82.3M58.9 91L57.8 86.1M47 91.9L47.4 86.9M35.4 89.2L37.2 84.6M25.1 83.3L28.2 79.4M17 74.5L21.1 71.7M11.8 63.8L16.6 62.3M10 52L15 52M11.8 40.2L16.6 41.7M17 29.5L21.1 32.3M25.1 20.7L28.2 24.6M35.4 14.8L37.2 19.4M47 12.1L47.4 17.1M58.9 13L57.8 17.9M70 17.4L67.5 21.7M79.3 24.8L75.7 28.2M86 34.6L81.5 36.8M89.6 46L84.6 46.8' }, kreska: '#fff', grubosc: 3, krycie: 0.4 },
      { bryla: okrag(50, 52, 33), wypelnienie: '#fff', krycie: 0.13 },
      { bryla: okrag(50, 52, 33), kreska: '#ffe45c', grubosc: 4 },
      { bryla: { d: 'M25 41q4-10 14-14' }, kreska: '#fff', grubosc: 4.5, krycie: 0.8 },
      { bryla: { d: 'M50 23l2.4 4.800 5.300.8-3.800 3.700.9 5.300-4.800-2.5-4.800 2.5.9-5.300-3.800-3.700 5.300-.8z' }, wypelnienie: '#ffe45c' },
    ],
    twarz: [50, 56, 0.88],
    barki: [39, 66],
  },
  // Koktajl
  {
    cialo: [
      { bryla: { d: 'M61 12A22 22 0 1 1 97 20z' }, kolor: '#ffe45c' },
      { bryla: { d: 'M46 58h8v26q17 2 17 12H29q0-10 17-12z' }, kolor: '#d9f1ff' },
      { bryla: { d: 'M2 10h96L56 65H44z' }, kolor: '#d9f1ff' },
      { bryla: { d: 'M11 21h78L55 65H45z' } },
    ],
    ozdoby: [
      { bryla: { d: 'M80 13l-9-12M81 12L83-3M83 13l10-9' }, kreska: '#ff9d1e', grubosc: 3 },
      { bryla: { d: 'M79 24h7L55 62h-4z' }, wypelnienie: INK, krycie: 0.18 },
      { bryla: { d: 'M23 28l9 12' }, kreska: '#fff', grubosc: 4.5, krycie: 0.8 },
      { bryla: { d: 'M9 15.5h50' }, kreska: '#fff', grubosc: 3 },
    ],
    twarz: [50, 35, 0.78],
    barki: [25, 44],
  },
  // Ogórek
  {
    cialo: [
      { bryla: { d: 'M22 14Q14 46 25 76q6 20 25 20t25-20q11-30 3-62z' } },
      { bryla: { elipsa: [50, 9, 28, 13] }, kolor: '#dcf2a0' },
    ],
    ozdoby: [
      { bryla: { elipsa: [50, 9, 20, 7.5] }, wypelnienie: '#f3fbcf' },
      { bryla: { d: 'M39 8l3 1M47 5l1 2.5M57 5l-1 2.5M62 9l-3 .5M44 13l2-1.5M55 13l-1-2' }, kreska: '#8fae3a', grubosc: 3 },
      { bryla: { d: 'M75 26q5 26-5 49-5 14-18 16 9-10 13-26 4-18 3-37z' }, wypelnienie: INK, krycie: 0.2 },
      { bryla: { d: 'M27 31q-2 9-1 17' }, kreska: '#fff', grubosc: 4.5, krycie: 0.65 },
      { bryla: okrag(41, 30, 3.5), wypelnienie: '#8fe06a' },
      { bryla: okrag(63, 33, 3), wypelnienie: '#8fe06a' },
      { bryla: okrag(31, 66, 3.5), wypelnienie: '#8fe06a' },
      { bryla: okrag(70, 62, 3), wypelnienie: '#8fe06a' },
      { bryla: okrag(42, 81, 3.5), wypelnienie: '#8fe06a' },
      { bryla: okrag(58, 78, 3), wypelnienie: '#8fe06a' },
    ],
    twarz: [49, 50, 0.88],
    barki: [28, 62],
  },
  // Winogrono
  {
    cialo: [
      { bryla: { d: 'M46 14l-3-22 9-3 3 25z' }, kolor: '#a9662f' },
      { bryla: { d: 'M52 9q0-10 9-11 2-10 13-8 8-5 14 2 9 3 5 12 0 9-10 9-7 7-15 2-11 3-16-6z' }, kolor: '#5cc247' },
      { bryla: okrag(22, 34, 14) },
      { bryla: okrag(78, 34, 14) },
      { bryla: okrag(36, 24, 14) },
      { bryla: okrag(64, 24, 14) },
      { bryla: okrag(17, 55, 14) },
      { bryla: okrag(83, 55, 14) },
      { bryla: okrag(29, 73, 14) },
      { bryla: okrag(71, 73, 14) },
      { bryla: okrag(50, 84, 14) },
      { bryla: okrag(50, 51, 25) },
    ],
    ozdoby: [
      { bryla: { d: 'M58 6q14-5 27-4M71 4l3-7M73 4l5 6' }, kreska: INK, grubosc: 2.5, krycie: 0.45 },
      { bryla: { d: 'M15 32q1-5 6-6M31 18q3-3 6-2M60 17q3-2 6-1M10 53q0-5 5-6M22 72q0-4 4-6M43 83q1-4 5-5M31 42q3-9 11-11' }, kreska: '#fff', grubosc: 3.5, krycie: 0.75 },
      { bryla: { d: 'M89 32q1 9-8 12M94 53q1 9-8 12M81 74q-1 7-8 8M61 86q-2 7-9 8M72 53q-1 15-14 20' }, kreska: INK, grubosc: 4, krycie: 0.28 },
    ],
    twarz: [50, 52, 0.9],
    barki: [36, 64],
  },
  // Kostka
  {
    cialo: [
      { bryla: { d: 'M10 25L27 6q2-3 6-3h54q8 0 5 6L77 25z' }, kolor: '#d6fffb' },
      { bryla: { d: 'M76 25L91 6q4-2 4 4v54q0 4-3 7L76 92z' }, kolor: '#189e98' },
      { bryla: { prostokat: [8, 23, 70, 73, 9] } },
    ],
    ozdoby: [
      { bryla: { d: 'M32 10h22M62 10h6' }, kreska: '#fff', grubosc: 4 },
      { bryla: { d: 'M17 50V37q0-5 5-5h16M47 32h4' }, kreska: '#fff', grubosc: 5.5 },
      { bryla: { d: 'M69 76v6q0 5-5 5h-9' }, kreska: '#fff', grubosc: 4.5, krycie: 0.7 },
      { bryla: { d: 'M62 30l-4 8 6 5-3 7M17 80l8-4 5 5' }, kreska: '#fff', grubosc: 3, krycie: 0.75 },
      { bryla: { d: 'M85 28v26' }, kreska: '#fff', grubosc: 3.5, krycie: 0.4 },
    ],
    twarz: [42, 61, 0.98],
    barki: [41, 66],
  },
]

const kreska = (d: string): Ksztalt => ({ bryla: { d }, kreska: 'tusz', grubosc: 5 })

const oczy = (r: number, bok: number, zrenica: number, blysk = false) =>
  [-13, 13].flatMap((x): Ksztalt[] => [
    { bryla: okrag(x, -3, r), wypelnienie: '#fff', kreska: INK, grubosc: 4 },
    { bryla: okrag(x + bok, -2, zrenica), wypelnienie: INK },
    ...(blysk ? [{ bryla: okrag(x, -4, 1.8), wypelnienie: '#fff' } as const] : []),
  ])

/** Twarze wokół punktu (0,0). */
export const TWARZE: Record<Mood, Ksztalt[]> = {
  ok: [...oczy(10, 2, 5.5, true), kreska('M-9 14q9 10 18 0')],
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
