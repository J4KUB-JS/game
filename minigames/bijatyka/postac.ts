// Wojownik na płótnie: awatar gracza z rękami i nogami, które pracują w każdym ciosie.
// Układ: (0,0) między stopami, x w stronę rywala, y w dół.

import type { Mood } from '../wspolne/Postac.tsx'
import { INK, kolo, miedzy, obrazek, ogranicz, type Plotno } from '../wozkowisko/pedzel.ts'
import { POSTACIE, kolorGracza, malujTwarz, rysopis } from '../wozkowisko/postacie.ts'
import { ODSKOK, SUPER_CIOSY, ruchTeraz, type Walka } from './walka.ts'

export const SKALA = 1.16

export interface Poza {
  x: number
  y: number
  kat: number
  sx: number
  sy: number
  /** Ręka z przodu i z tyłu: x, y, wielkość pięści. */
  przod: [number, number, number]
  tyl: [number, number, number]
  nogaP: [number, number]
  nogaT: [number, number]
  mina: Mood
}

const plynnie = (t: number) => t * t * (3 - 2 * t)
const wyrzut = (t: number) => 1 - (1 - t) ** 3

function mieszaj(a: Poza, b: Poza, t: number): Poza {
  const m = (p: number, q: number) => miedzy(p, q, t)
  const tab = <T extends number[]>(p: T, q: T) => p.map((v, i) => m(v, q[i]!)) as T
  return {
    x: m(a.x, b.x), y: m(a.y, b.y), kat: m(a.kat, b.kat), sx: m(a.sx, b.sx), sy: m(a.sy, b.sy),
    przod: tab(a.przod, b.przod), tyl: tab(a.tyl, b.tyl), nogaP: tab(a.nogaP, b.nogaP), nogaT: tab(a.nogaT, b.nogaT),
    mina: t < 0.5 ? a.mina : b.mina,
  }
}

const poza = (p: Partial<Poza>): Poza => ({
  x: 0, y: 0, kat: 0.06, sx: 1, sy: 1, przod: [44, -56, 1], tyl: [24, -46, 1], nogaP: [22, 0], nogaT: [-22, 0], mina: 'ok', ...p,
})

/** Zamach i uderzenie każdego ciosu. */
const CIOS: [Poza, Poza][] = [
  [poza({ x: -8, kat: -0.12, przod: [22, -64, 1], mina: 'effort' }), poza({ x: 20, kat: 0.2, sx: 1.05, przod: [98, -70, 1.7], tyl: [8, -50, 1], nogaP: [40, 0], mina: 'effort' })],
  [poza({ x: -4, kat: -0.16, tyl: [-30, -62, 1.1], mina: 'effort' }), poza({ x: 26, kat: 0.3, sx: 1.06, przod: [22, -48, 1], tyl: [106, -64, 1.8], nogaP: [42, 0], nogaT: [-34, 0], mina: 'effort' })],
  [poza({ x: -6, kat: 0.16, sy: 0.93, nogaP: [-4, -10], mina: 'effort' }), poza({ x: 14, y: -6, kat: -0.42, przod: [6, -80, 1], tyl: [-34, -44, 1], nogaP: [116, -72], nogaT: [-14, 0], mina: 'effort' })],
  [poza({ x: -26, kat: -0.42, sx: 1.05, sy: 0.88, przod: [36, -58, 1], tyl: [-66, -46, 1.5], nogaT: [-36, 0], mina: 'effort' }), poza({ x: 40, y: -4, kat: 0.52, sx: 1.1, sy: 1.02, przod: [-12, -44, 1], tyl: [124, -76, 2.7], nogaP: [54, 0], nogaT: [-50, -4], mina: 'effort' })],
]
const GORA: [Poza, Poza][] = [
  [poza({ kat: -0.2, tyl: [-28, -80, 1.1], nogaP: [20, -22], nogaT: [-20, -8], mina: 'effort' }), poza({ x: 12, kat: 0.34, tyl: [96, -80, 1.8], przod: [10, -50, 1], nogaP: [10, -26], nogaT: [-34, -14], mina: 'effort' })],
  [poza({ kat: 0.2, nogaP: [-10, -24], nogaT: [-24, -10], mina: 'effort' }), poza({ x: 8, kat: -0.6, przod: [-20, -70, 1], tyl: [-40, -40, 1], nogaP: [104, -70], nogaT: [-6, -20], mina: 'effort' })],
  [poza({ y: -18, kat: -0.5, sy: 1.08, przod: [2, -142, 1.8], tyl: [-18, -140, 1.8], nogaP: [14, -26], nogaT: [-18, -20], mina: 'effort' }), poza({ x: 24, y: 6, kat: 0.85, sy: 1.02, przod: [104, -28, 2.4], tyl: [92, -14, 2.4], nogaP: [2, -30], nogaT: [-34, -34], mina: 'effort' })],
]
const PODB: [Poza, Poza] = [
  poza({ y: 10, kat: 0.3, sx: 1.12, sy: 0.76, przod: [40, -16, 1.4], tyl: [-22, -34, 1], nogaP: [34, 0], nogaT: [-30, 0], mina: 'effort' }),
  poza({ x: 26, y: -26, kat: -0.26, sx: 0.92, sy: 1.18, przod: [66, -168, 2.5], tyl: [-30, -40, 1], nogaP: [18, -22], nogaT: [-18, 0], mina: 'effort' }),
]
const DOSK: [Poza, Poza] = [
  poza({ x: -22, kat: -0.3, sx: 1.08, sy: 0.84, przod: [10, -52, 1], tyl: [-40, -50, 1], nogaP: [10, 0], nogaT: [-44, 0], mina: 'effort' }),
  poza({ x: 16, y: -12, kat: 0.95, sx: 0.95, sy: 1.08, przod: [92, -46, 2], tyl: [78, -22, 1.6], nogaP: [-34, -30], nogaT: [-66, -20], mina: 'effort' }),
]
const LADUJE = poza({ y: 4, kat: -0.34, sx: 1.06, sy: 0.92, przod: [52, -110, 1.5], tyl: [-46, -100, 1.5], nogaP: [36, 0], nogaT: [-34, 0], mina: 'effort' })

/** Poza w tej chwili. `t` w krokach może mieć ułamek, żeby na ekranie 120 Hz było płynnie. */
export function policzPoze(s: Walka, i: 0 | 1, zegar: number, awatar: number): Poza {
  const w = s.w[i]
  const oddech = Math.sin(zegar / 11 + i * 2)
  const garda = poza({ y: oddech * 1.6, sy: 1 + oddech * 0.014, przod: [44 + oddech * 2, -56 + oddech * 3, 1], tyl: [24, -46 - oddech * 2, 1] })
  if (s.kino > 0 && s.kinoKto === i) return mieszaj(garda, { ...LADUJE, y: 4 + Math.sin(zegar * 1.7) * 1.2 }, ogranicz((62 - s.kino) / 12))
  if (s.koniec && s.wygral === i && (w.st === 'stoi' || w.st === 'blok')) {
    const skok = Math.abs(Math.sin(zegar / 9))
    return poza({ y: -skok * 22, kat: Math.sin(zegar / 18) * 0.1, przod: [44, -132 - skok * 8, 1.4], tyl: [-40, -128 - skok * 8, 1.4], nogaP: [20, -skok * 22], nogaT: [-20, -skok * 22], mina: 'happy' })
  }
  const ruch = ruchTeraz(w)
  if (ruch) {
    const [zamach, cios] = w.st === 'cios' ? CIOS[w.n]! : w.st === 'powietrze' ? GORA[w.n]! : w.st === 'podbicie' ? PODB : DOSK
    if (w.t <= ruch.start) return mieszaj(garda, zamach, wyrzut(ogranicz(w.t / Math.max(1, ruch.start - 1))))
    const poCiosie = w.t - ruch.start
    if (poCiosie <= ruch.akt + 3) return mieszaj(zamach, cios, wyrzut(ogranicz(poCiosie / 2)))
    return mieszaj(cios, garda, plynnie(ogranicz((poCiosie - ruch.akt - 3) / ruch.po)))
  }
  switch (w.st) {
    case 'blok':
      if (w.trzymaOd < 5 && w.stun <= 0) return garda
      return poza({ x: -6 - w.stun * 0.8, y: 4, kat: -0.12, sy: 0.93, przod: [42, -78, 1.35], tyl: [36, -44, 1.35], nogaP: [26, 0], nogaT: [-32, 0], mina: 'effort' })
    case 'odskok': {
      const t = ogranicz(w.t / ODSKOK.ruch)
      const luk = Math.sin(t * Math.PI)
      return poza({ y: -luk * 34, kat: -0.42 * luk, sx: 0.96, sy: 1 + luk * 0.06, przod: [44, -84, 1], tyl: [10, -90, 1], nogaP: [34, -luk * 46], nogaT: [-8, -luk * 30], mina: 'ok' })
    }
    case 'oberwal': {
      const q = ogranicz(w.stun / 22)
      const drga = Math.sin(zegar * 2.4) * q * 3
      return poza({ x: -14 * q + drga, kat: -0.42 * q, sx: 1 - 0.06 * q, sy: 1 + 0.05 * q, przod: [30 + 20 * q, -90 - 14 * q, 1], tyl: [-20 - 24 * q, -86, 1], nogaP: [30, -14 * q], nogaT: [-26, 0], mina: 'hit' })
    }
    case 'zgluszony':
      return poza({ x: Math.sin(zegar / 6) * 7, kat: Math.sin(zegar / 8) * 0.2 - 0.06, sy: 0.96, przod: [36, -28, 1], tyl: [-30, -28, 1], mina: 'hit' })
    case 'zlapany':
      return poza({ x: Math.sin(zegar * 1.9) * 5, kat: -0.35 + Math.sin(zegar / 3) * 0.12, przod: [44, -112, 1], tyl: [-44, -100, 1], nogaP: [28, -26], nogaT: [-26, -12], mina: 'hit' })
    case 'leci': {
      const kat = -1.05 - ogranicz(w.vy / 16, -1, 1) * 0.75 - (Math.abs(w.vx) > 4 ? w.t * 0.12 : 0)
      return poza({ x: -Math.sin(kat) * 52, y: -34, kat, przod: [54, -104, 1], tyl: [-46, -98, 1], nogaP: [32, -30], nogaT: [-30, -22], mina: 'hit' })
    }
    case 'lezy': {
      const wstaje = w.hp > 0 ? plynnie(ogranicz((w.t - 20) / 16)) : 0
      const plask = Math.exp(-w.t / 4)
      return mieszaj(poza({ x: 52, y: -24, kat: -1.52, sx: 1 - plask * 0.18, sy: 1 + plask * 0.08, przod: [30, -118, 1], tyl: [-40, -104, 1], nogaP: [28, -6], nogaT: [-26, 4], mina: 'hit' }), garda, wstaje)
    }
    case 'odbicie': {
      const q = Math.exp(-w.t / 9)
      return poza({ y: -22 * q, sx: 1 + 0.2 * q, sy: 1 + 0.12 * q, przod: [44 + 40 * q, -92, 1 + q], tyl: [-40 - 40 * q, -92, 1 + q], nogaP: [22 + 20 * q, -10 * q], nogaT: [-22 - 20 * q, -10 * q], mina: 'effort' })
    }
    case 'super': {
      // Tylko Piana bije sama. Reszta dyryguje tym, co leci na rywala
      if (awatar !== 2 && w.t < SUPER_CIOSY.at(-1)! - 10) {
        const takt = Math.sin(zegar / 2.6)
        return mieszaj(garda, poza({ x: -12, y: -4 + takt * 3, kat: -0.16, sy: 1.04, przod: [66, -112 + takt * 12, 1.7], tyl: [-34, -118 - takt * 12, 1.5], nogaP: [30, 0], nogaT: [-32, 0], mina: 'effort' }), ogranicz(w.t / 5))
      }
      const nr = SUPER_CIOSY.findIndex((k) => w.t <= k)
      if (nr === 7) return w.t > 60 ? mieszaj(garda, GORA[2]![0], ogranicz((w.t - 60) / 8)) : garda
      const [zamach, cios] = CIOS[Math.max(0, nr) % 3]!
      return nr < 0 ? mieszaj(GORA[2]![1], garda, ogranicz((w.t - 82) / 16)) : mieszaj(zamach, cios, w.t % 6 < 3 ? 1 : 0.4)
    }
    default: {
      const idzie = Math.abs(w.vx) > 1
      if (!idzie) return garda
      const k = zegar / 4.2
      return { ...garda, kat: 0.12, y: -Math.abs(Math.sin(k)) * 5, nogaP: [Math.sin(k) * 26 + 4, -Math.max(0, Math.cos(k)) * 14], nogaT: [-Math.sin(k) * 26 - 4, -Math.max(0, -Math.cos(k)) * 14] }
    }
  }
}

const sciezki = new Map<object, Path2D>()
function bryla(b: (typeof POSTACIE)[number]['cialo'][number]['bryla']) {
  let p = sciezki.get(b)
  if (p) return p
  if ('d' in b) p = new Path2D(b.d)
  else if ('punkty' in b) p = new Path2D(`M${b.punkty}Z`)
  else {
    p = new Path2D()
    if ('prostokat' in b) p.roundRect(...b.prostokat)
    else p.ellipse(...b.elipsa, 0, 0, 7)
  }
  sciezki.set(b, p)
  return p
}

/** Sylwetka awatara bez nóg, bo te ruszają się osobno. */
function malujTulow(g: Plotno, i: number, sam: string | null) {
  const { cialo, ozdoby, obrot } = rysopis(i)
  const { bg, ink } = kolorGracza(i)
  if (obrot) {
    const [stopnie, x, y] = obrot
    g.translate(x, y)
    g.rotate((stopnie * Math.PI) / 180)
    g.translate(-x, -y)
  }
  g.strokeStyle = sam ?? '#fff'
  g.lineWidth = 14
  for (const { bryla: b } of cialo) g.stroke(bryla(b))
  for (const { bryla: b, kolor } of cialo) {
    if (kolor !== null) {
      g.fillStyle = sam ?? kolor ?? bg
      g.fill(bryla(b))
    }
    g.strokeStyle = sam ?? INK
    g.lineWidth = 5
    g.stroke(bryla(b))
  }
  if (sam) return
  for (const o of ozdoby) {
    g.globalAlpha = o.krycie ?? 1
    const farba = (k: string) => (k === 'gracz' ? bg : k === 'tusz' ? ink : k)
    if (o.wypelnienie) {
      g.fillStyle = farba(o.wypelnienie)
      g.fill(bryla(o.bryla))
    }
    if (o.kreska) {
      g.strokeStyle = farba(o.kreska)
      g.lineWidth = o.grubosc ?? 1
      g.stroke(bryla(o.bryla))
    }
  }
  g.globalAlpha = 1
}

const POLE = [-14, -30, 128, 144] as const

function konczyna(g: Plotno, a: [number, number], b: readonly number[], zgiecie: number, sam: string | null) {
  const mx = (a[0] + b[0]!) / 2
  const my = (a[1] + b[1]!) / 2
  const dx = b[0]! - a[0]
  const dy = b[1]! - a[1]
  const d = Math.hypot(dx, dy) || 1
  g.beginPath()
  g.moveTo(...a)
  g.quadraticCurveTo(mx - (dy / d) * zgiecie, my + (dx / d) * zgiecie, b[0]!, b[1]!)
  for (const [kolor, w] of [['#fff', 15], [INK, 8.5]] as const) {
    g.strokeStyle = sam ?? kolor
    g.lineWidth = w
    g.stroke()
  }
}

function piesc(g: Plotno, [x, y, r]: readonly number[], i: number, sam: string | null) {
  const { bg } = kolorGracza(i)
  const R = 12.5 * r!
  kolo(g, x!, y!, R + 5, sam ?? '#fff', false)
  kolo(g, x!, y!, R + 2, sam ?? INK, false)
  kolo(g, x!, y!, R - 1.5, sam ?? (bg === INK ? '#4a4048' : bg), false)
  if (sam) return
  g.fillStyle = '#ffffff66'
  g.beginPath()
  g.ellipse(x! - R * 0.25, y! - R * 0.38, R * 0.42, R * 0.24, -0.5, 0, 7)
  g.fill()
}

function but(g: Plotno, [x, y]: readonly number[], sam: string | null) {
  g.fillStyle = sam ?? '#fff'
  g.beginPath()
  g.roundRect(x! - 11, y! - 14, 34, 19, 9)
  g.fill()
  g.fillStyle = sam ?? INK
  g.beginPath()
  g.roundRect(x! - 7, y! - 10, 26, 11, [8, 9, 3, 3])
  g.fill()
}

/** Rysuje w układzie wojownika. `sam` to jeden kolor na całą sylwetkę: błysk po ciosie albo powidok. */
export function malujWojownika(g: Plotno, i: number, p: Poza, lustro: boolean, sam: string | null, mruga = false) {
  const { barki, twarz } = rysopis(i)
  g.save()
  g.scale(SKALA, SKALA)
  g.lineJoin = g.lineCap = 'round'
  const cos = Math.cos(p.kat)
  const sin = Math.sin(p.kat)
  // Środek obrotu jest w biodrach
  const BIODRA = -22
  const punkt = (x: number, y: number): [number, number] => {
    const px = x * p.sx
    const py = (y - BIODRA) * p.sy
    return [p.x + px * cos - py * sin, p.y + BIODRA + px * sin + py * cos]
  }
  const barkY = barki[1] - 118
  const [bp, bt] = [punkt(barki[0] * 0.75, barkY), punkt(-barki[0] * 0.8, barkY)]
  const lata = p.kat < -0.9
  const stopa = (n: readonly number[]): [number, number] => (lata ? punkt(n[0]!, n[1]!) : [n[0]! + p.x * 0.2, n[1]!])
  const reka = (r: readonly number[]): [number, number, number] => (lata ? [...punkt(r[0]!, r[1]!), r[2]!] : [r[0]! + p.x * 0.3, r[1]! + p.y, r[2]!])

  const tyl = reka(p.tyl)
  const tylZPrzodu = tyl[0] > 56
  const nt = stopa(p.nogaT)
  const np = stopa(p.nogaP)
  konczyna(g, punkt(-12, -26), nt, -7, sam)
  but(g, nt, sam)
  if (!tylZPrzodu) {
    konczyna(g, bt, tyl, 12, sam)
    piesc(g, tyl, i, sam)
  }
  konczyna(g, punkt(12, -26), np, -7, sam)
  but(g, np, sam)

  g.save()
  g.translate(p.x, p.y + BIODRA)
  g.rotate(p.kat)
  g.scale(p.sx, p.sy)
  g.translate(-50, -96)
  // Kufel ma ucho z tyłu, więc po prawej stronie sylwetki się nie odbijają
  if (!lustro) {
    g.translate(100, 0)
    g.scale(-1, 1)
  }
  if (sam) malujTulow(g, i, sam)
  else obrazek(g, `tułów ${i}`, true, POLE, (q) => malujTulow(q, i, null))
  g.restore()
  if (!sam) {
    g.save()
    g.translate(p.x, p.y + BIODRA)
    g.rotate(p.kat)
    g.scale(p.sx, p.sy)
    const [tx, ty, ts] = twarz
    g.translate((lustro ? tx - 50 : 50 - tx) + 9, ty - 96)
    g.scale(ts, ts)
    obrazek(g, `twarz ${i} ${mruga ? 'mruga' : p.mina}`, true, [-34, -24, 68, 58], (q) => malujTwarz(q, i, p.mina, mruga))
    g.restore()
  }
  if (tylZPrzodu) {
    konczyna(g, bt, tyl, 12, sam)
    piesc(g, tyl, i, sam)
  }
  const przod = reka(p.przod)
  konczyna(g, bp, przod, 12, sam)
  piesc(g, przod, i, sam)
  g.restore()
}
