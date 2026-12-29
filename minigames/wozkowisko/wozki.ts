import type { Mood } from '../wspolne/Postac.tsx'
import { poziom, TUNE } from './fizyka.ts'
import {
  INK,
  KROJ,
  elipsa,
  figura,
  kolo,
  linie,
  miedzy,
  obrazek,
  ogranicz,
  tusz,
  wielokat,
  type Plotno,
  type Pole,
  type Punkt,
} from './pedzel.ts'
import { kolorGracza, malujCialo, malujTwarz, rysopis } from './postacie.ts'
import { LUPY, malujDoReki, malujKaluze, malujKapsel, malujOchroniarza, malujTorbe } from './przedmioty.ts'
import { SEG, VM } from './tor.ts'
import type { Aktor, Kamera, Przedmiot, RysunkiWozkow, Scena } from './typy.ts'

/** Kolor poziomu driftu: brak, pierwszy, drugi, trzeci. */
export const SP = ['#9fe8ff', '#9fe8ff', '#ffc928', '#ff3d8b']
/** Poświata pod kołami na kolejnych poziomach. */
const POSWIATA = ['#e8ecff', '#2fd3c9', '#ff9a2e', '#ff3d8b']
const DRUT = '#d3dcee'

/** Tyle razy świat powiększa wózek względem skali drogi. */
const SKALA_WOZKA = 4.5
/** Wielkość postaci w koszu względem rysunku z Postac.tsx. */
const SKALA_POSTACI = 0.74
/** Rzut w milisekundach: do kiedy przedmiot wyskakuje nad głowę, kiedy rusza z ręki i kiedy znika. */
export const RZUT = { gora: 130, start: 240, koniec: 660 }
/** Tyle ms po wypuszczeniu z ręki dalej leci już prawdziwy strzał. */
const PRZEJECIE_MS = 120
const BUM_MS = 420

// Wózek stoi w (0,0). Bryła w układzie: X w prawo, Y w górę, Z do przodu.
type Punkt3 = readonly [x: number, y: number, z: number]
/** Górne rogi kosza, potem dolne. */
const ROGI: Punkt3[] = [
  [-48, 72, -38],
  [48, 72, -38],
  [41, 70, 52],
  [-41, 70, 52],
  [-35, 33, -30],
  [35, 33, -30],
  [29, 39, 38],
  [-29, 39, 38],
]
/** Ściany kosza jako numery rogów: dwa dolne, prawy górny, lewy górny. Pierwsza jest tylna, z numerem. */
const SCIANY = [
  [4, 5, 1, 0],
  [7, 4, 0, 3],
  [6, 7, 3, 2],
  [5, 6, 2, 1],
] as const
const KOLA: Punkt3[] = [
  [-35, 0, -33],
  [35, 0, -33],
  [27, 0, 42],
  [-27, 0, 42],
]
const CIEN: Punkt3[] = [
  [-48, 0, -60],
  [48, 0, -60],
  [44, 0, 62],
  [-44, 0, 62],
]

const POLE_CIALA: Pole = [-14, -28, 128, 144]
const POLE_TWARZY: Pole = [-32, -22, 64, 54]
const POLE_LUPU: Pole = [-84, -134, 168, 144]

/** Imię nad cudzym wózkiem: do ilu odcinków je widać i ile ma pikseli. */
const IMIE_ZASIEG = 60
const IMIE_MIN = 11
const IMIE_MAX = 16
const IMIE_LITER = 12
/** Najdłuższy napis w wielokrotności wysokości liter. */
const IMIE_SZEROKOSC = 8

const przyciemnij = (kolor: string) => {
  const pelny = kolor.length < 5 ? kolor.replace(/\w/g, '$&$&') : kolor
  const czesci = [1, 3, 5].map((i) => Math.round(parseInt(pelny.slice(i, i + 2), 16) * 0.66))
  return `#${czesci.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

/** Plastik wózka jest w kolorze gracza, a czarny Kapsel dostaje grafit i żółty rant jak na postaci. */
function plastik(i: number) {
  const { bg, ink } = kolorGracza(i)
  const czarny = bg === INK
  const rant = czarny ? '#ffe45c' : bg
  return { tablica: czarny ? '#37303c' : bg, rant, ciemny: rant === '#fff' ? '#b9c3da' : przyciemnij(rant), numer: ink }
}

/** Pamięć rysunku jednego wózka między klatkami. */
interface Pamiec {
  t: number
  /** Przysiad przy zrywie, od 0 do 1. */
  przysiad: number
  hop: number
  ladowanie: number
  /** `t0` ostatniego rzutu, który już ugiął wózek. */
  rzut: number
  /** W którą stronę patrzy postać: 0 tyłem, π przodem do kamery. */
  obrot: number
  imie: { widac: number; ma: boolean; t: number; d: number; x: number; y: number; w: number; h: number }
}

type Rzut = (x: number, y: number, z: number) => [x: number, y: number, skala: number]

/** Wszystko, co o wózku trzeba wiedzieć w tej klatce, policzone raz. */
interface Poza {
  g: Plotno
  k: Aktor
  now: number
  calm: boolean
  i: number
  barwy: ReturnType<typeof plastik>
  /** Piksele CSS na jednostkę rysunku i wynikająca z nich dokładność: 0 daleko, 1 średnio, 2 blisko. */
  skala: number
  dokladnosc: number
  /** Prędkość względem zwykłej. */
  v: number
  /** Wychylenie ze znakiem, jego wielkość i to, jak bardzo to już drift. */
  wych: number
  wychAbs: number
  drift: number
  poziom: number
  spin: boolean
  zryw: boolean
  meta: boolean
  /** Jak mocno odpycha się nogą przy ruszaniu. */
  odpycha: number
  podskok: number
  przysiad: number
  mina: Mood
  /** Użyty przedmiot i milisekundy od chwili użycia. */
  rzuca: { co: Przedmiot; ms: number } | null
  /** Obrót wózka i postaci. */
  kat: number
  cos: number
  sin: number
  obrotPostaci: number
  rzut: Rzut
  rogi: Punkt[]
  kola: [x: number, y: number, skala: number][]
}

const polowa = (a: Punkt, b: Punkt): Punkt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

function cienWozka({ g, rzut }: Poza) {
  const p = CIEN.map((q): Punkt => {
    const [x, y] = rzut(...q)
    return [x, y]
  })
  g.fillStyle = '#0c0e2288'
  g.beginPath()
  g.moveTo(...polowa(p[3]!, p[0]!))
  p.forEach((q, j) => g.quadraticCurveTo(...q, ...polowa(q, p[(j + 1) % 4]!)))
  g.fill()
}

/** Poświata driftu i kurz spod tylnych kół. */
function spodKol(p: Poza) {
  const { g, k, now, calm, kola } = p
  if (k.drift && !p.spin && p.wychAbs > 0.4) {
    const drga = calm ? 1 : 0.85 + Math.random() * 0.3
    const kolor = POSWIATA[p.poziom]! + (p.poziom ? '70' : '38')
    for (const [x, y] of kola.slice(0, 2)) elipsa(g, x, y, (18 + p.poziom * 13) * drga, (8 + p.poziom * 5) * drga, kolor, false)
  }
  const kurzy = k.off || (k.drift && !p.poziom) || p.spin
  if (!p.dokladnosc || calm || p.v <= 0.15 || !kurzy) return
  for (let j = 0; j < (p.dokladnosc > 1 ? 5 : 3); j++) {
    const t = (now / 420 + j * 0.37) % 1
    const [x, y] = kola[j % 2]!
    const kolor = k.off ? `rgba(196,164,122,${0.75 * (1 - t)})` : `rgba(225,232,255,${0.5 * (1 - t)})`
    const r = (6 + t * 13) * (k.off ? 1.15 : 0.85)
    kolo(g, x + (j % 2 ? 1 : -1) * t * 24 - p.wych * t * 30, y - 4 - t * (k.off ? 26 : 15), r, kolor, false)
  }
}

function rysujKola(p: Poza, ktore: number[]) {
  const { g, now } = p
  for (const m of ktore) {
    const [x, y, s] = p.kola[m]!
    const trzepot = p.calm ? 0 : Math.sin(now / (24 + m * 3) + m * 2 + p.i) * 0.55 * p.v
    const rx = (5 + 6 * Math.abs(Math.sin(p.kat + trzepot))) * s
    const ry = 11 * s
    tusz(g, 4)
    elipsa(g, x, y - ry, rx, ry, '#2a2320')
    if (p.dokladnosc) elipsa(g, x, y - ry, rx * 0.5, ry * 0.55, p.barwy.rant, false)
  }
}

function plomien(
  g: Plotno,
  x: number,
  y: number,
  dlugosc: number,
  szerokosc: number,
  obrot: number,
  barwy: string[],
  t: number,
  calm: boolean,
) {
  g.save()
  g.translate(x, y)
  g.rotate(obrot)
  barwy.forEach((kolor, j) => {
    const q = 1 - j * 0.29
    const h = dlugosc * q * (1 + (calm ? 0 : Math.sin(t * 1.7 + j * 2) * 0.12))
    const b = szerokosc * q
    const s = calm ? 0 : Math.sin(t + j) * szerokosc * 0.35
    g.beginPath()
    g.moveTo(-b, 0)
    g.quadraticCurveTo(-b * 1.4, h * 0.3, -b * 0.95 + s * 0.3, h * 0.62)
    g.lineTo(-b * 0.5 + s * 0.2, h * 0.5)
    g.quadraticCurveTo(-b * 0.2 + s * 0.2, h * 0.8, s, h)
    g.quadraticCurveTo(b * 0.3 + s * 0.4, h * 0.75, b * 0.5, h * 0.48)
    g.lineTo(b + s * 0.3, h * 0.7)
    g.quadraticCurveTo(b * 1.4, h * 0.3, b, 0)
    g.quadraticCurveTo(0, -b * 0.9, -b, 0)
    g.fillStyle = kolor
    g.fill()
    if (!j) {
      tusz(g)
      g.stroke()
    }
  })
  g.restore()
}

/** Ogień zrywu: turkusowy zwykły, pomarańczowy po kebabie. */
function plomienie({ g, k, now, calm, i, zryw, rzut }: Poza) {
  if (!zryw) return
  const kebab = k.top > 80
  const t = now / 38 + i
  const sila = ogranicz(k.boost * 4, 0.35, 1) * (kebab ? 1.25 : 1)
  const [x, y] = rzut(0, 0, -52)
  elipsa(g, x, y + 8, 64, 26, kebab ? '#ff7a1f38' : '#2fd3c938', false)
  const barwy = kebab ? ['#ff5a1f', '#ffb01f', '#fff6b8'] : ['#12b8c4', '#6ff5e6', '#ffffff']
  for (const e of [-1, 1]) {
    const [px, py] = rzut(e * 21, 18, -42)
    plomien(g, px, py, 54 * sila, 13, -e * 0.3, barwy, t + e, calm)
  }
}

function rama({ g, dokladnosc, rzut }: Poza) {
  const rurka = (a: Punkt3, b: Punkt3) => {
    const [ax, ay] = rzut(...a)
    const [bx, by] = rzut(...b)
    return [ax, ay, bx, by]
  }
  const rurki: number[][] = []
  for (const e of [-1, 1]) {
    rurki.push([...rurka([e * 35, 33, -30], [e * 36, 18, -36]), ...rzut(e * 27, 18, 42).slice(0, 2)])
    rurki.push(rurka([e * 34, 18, -10], [e * 24, 36, 20]))
  }
  rurki.push(rurka([-36, 18, -36], [36, 18, -36]), rurka([-27, 18, 42], [27, 18, 42]))
  if (dokladnosc > 1) rurki.push(rurka([-12, 18, -36], [-9, 18, 42]), rurka([12, 18, -36], [9, 18, 42]))
  linie(g, INK, 10, rurki)
  linie(g, '#a9b7d0', 4.5, rurki)
}

function raczka({ g, i, barwy, dokladnosc, rzut, rogi }: Poza) {
  const [lx, ly] = rzut(-46, 82, -50)
  const [px, py] = rzut(46, 82, -50)
  const prety = [
    [...rogi[0]!, lx, ly],
    [...rogi[1]!, px, py],
  ]
  linie(g, INK, 12, prety)
  linie(g, DRUT, 5.5, prety)
  linie(g, INK, 17, [[lx, ly, px, py]])
  linie(g, barwy.rant, 9.5, [[lx, ly, px, py]])
  if (!dokladnosc) return
  // Blask zawsze od lewej strony ekranu, także gdy wózek stoi tyłem
  const [a, b]: [Punkt, Punkt] =
    lx < px
      ? [
          [lx, ly],
          [px, py],
        ]
      : [
          [px, py],
          [lx, ly],
        ]
  const blask = (od: number, ile: number) => [
    miedzy(a[0], b[0], od),
    miedzy(a[1], b[1], od) - 2.4,
    miedzy(a[0], b[0], ile),
    miedzy(a[1], b[1], ile) - 2.4,
  ]
  linie(g, i === 2 ? '#b9c3da' : '#ffffffcc', 2.6, [blask(0.03, 0.3), blask(0.72, 0.8)])
}

/** Tablica z numerem, rozpięta na ścianie kosza. */
function tablica(p: Poza, na: (s: number, h: number) => Punkt, tylna: boolean) {
  const { g, barwy } = p
  const [lewo, prawo, dol, gora] = tylna ? [0.2, 0.8, 0.32, 0.98] : ([0.24, 0.76, 0.2, 0.84] as const)
  wielokat(g, [na(lewo!, dol!), na(prawo!, dol!), na(prawo!, gora!), na(lewo!, gora!)], barwy.tablica)
  tusz(g)
  g.stroke()
  if (p.skala <= 0.38) return
  const h = (dol! + gora!) / 2
  const [sx, sy] = na(0.5, h)
  const [ax, ay] = na(0.3, h)
  const [bx, by] = na(0.7, h)
  const [cx, cy] = na(0.5, h - 0.25)
  const [dx, dy] = na(0.5, h + 0.25)
  g.save()
  g.transform((bx - ax) / 34, (by - ay) / 34, (cx - dx) / 19, (cy - dy) / 19, sx, sy)
  g.font = `26px ${KROJ}`
  g.textAlign = 'center'
  g.fillStyle = barwy.numer
  g.fillText(String(p.i + 1), 0, 9)
  g.restore()
}

/** Ściana kosza jako siatka rozpięta na czterech rogach. */
function sciana(p: Poza, nr: number, bliska: boolean) {
  const { g, dokladnosc, barwy } = p
  const [a, b, c, d] = SCIANY[nr]!.map((j) => p.rogi[j]!) as [Punkt, Punkt, Punkt, Punkt]
  const na = (s: number, h: number): Punkt => {
    const x = a[0] + (b[0] - a[0]) * s
    const y = a[1] + (b[1] - a[1]) * s
    return [x + (d[0] + (c[0] - d[0]) * s - x) * h, y + (d[1] + (c[1] - d[1]) * s - y) * h]
  }
  const druty: number[][] = []
  const pionowych = [3, 5, 7][dokladnosc]!
  for (let i = 1; i < pionowych; i++) druty.push([...na(i / pionowych, 0), ...na(i / pionowych, 1)])
  for (const h of [[], [0.45], [0.3, 0.64]][dokladnosc]!) druty.push([...na(0, h), ...na(1, h)])
  const rant = [...d, ...c]

  if (!bliska) {
    wielokat(g, [a, b, c, d], '#2b3560')
    linie(g, '#7c8bb8', 2.4, druty)
    linie(g, INK, 11, [rant])
    linie(g, barwy.ciemny, 5, [rant])
    return
  }
  const blisko = dokladnosc > 1
  wielokat(g, [a, b, c, d], '#1b234870')
  if (blisko) linie(g, INK, 6, druty)
  linie(g, '#eaf0fc', blisko ? 2.8 : 3.6, druty)
  const brzeg = [...d, ...a, ...b, ...c]
  linie(g, INK, 10.5, [brzeg])
  linie(g, DRUT, 5, [brzeg])
  // Z ostrego kąta tablica byłaby kreską, a z daleka wystarczy ta z tyłu
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) > (blisko ? 24 : 32) && (dokladnosc || !nr)) tablica(p, na, !nr)
  linie(g, INK, 13, [rant])
  linie(g, barwy.rant, 6.5, [rant])
  if (!blisko) return
  const [l, r] = d[0] < c[0] ? [d, c] : [c, d]
  linie(g, '#ffffffb0', 2, [
    [miedzy(l[0], r[0], 0.05), miedzy(l[1], r[1], 0.05) - 1.4, miedzy(l[0], r[0], 0.4), miedzy(l[1], r[1], 0.4) - 1.4],
  ])
}

function lup(p: Poza) {
  const { g, i, now, calm, v } = p
  const maluj = LUPY[i]
  if (!maluj) return
  const strona = i % 2 ? -1 : 1
  const [x, y] = p.rzut(strona * 33, 46, 24)
  g.save()
  g.translate(x, y - p.podskok * 7 - (calm ? 0 : Math.abs(Math.sin(now / 90 + i)) * 2.5 * v))
  g.rotate((calm || !p.dokladnosc ? 0 : Math.sin(now / 61 + i * 2) * 0.05 * v) + p.wych * 0.09 + strona * 0.12)
  g.scale((strona * p.cos < 0 ? -1 : 1) * 0.62, 0.62)
  if (i === 6 && !calm) {
    // Głośnik pulsuje w rytm
    const u = 1 + Math.max(0, Math.sin(now / 95)) * 0.05
    g.scale(u, u)
  }
  obrazek(g, `łup ${i}`, p.skala > 0.36, POLE_LUPU, maluj)
  if (i === 3 && p.dokladnosc && !calm)
    // Dym z grilla
    for (const e of [-14, 16]) {
      const t = (now / 900 + (e > 0 ? 0.5 : 0)) % 1
      kolo(g, e + Math.sin(t * 6) * 5, -54 - t * 50, 8 + t * 11, `rgba(235,240,255,${0.7 * (1 - t)})`, false)
    }
  g.restore()
}

/** Postać w koszu: gdzie stoi, jak się przechyla i rozciąga. */
function postawa(p: Poza) {
  const { i, now, calm, wych, drift, meta, odpycha } = p
  let kolysanie = 0
  if (!calm) {
    if (meta) kolysanie = Math.abs(Math.sin(now / 130 + i)) * 13
    else if (odpycha) kolysanie = Math.abs(Math.sin(now / 150 + i)) * 5 * odpycha
    else kolysanie = Math.sin(now / 170 + i) * 1.2
  }
  const [x, y, s] = p.rzut(wych * 20 * drift + wych * 3, 62 - p.przysiad * 2 + kolysanie + p.podskok * 9, -2 + p.przysiad * 8)
  const drzy = p.mina === 'scared' && !calm ? Math.sin(now / 22) * 2 : 0
  let przechyl = wych * (0.12 + 0.34 * drift)
  if (!calm) {
    if (p.spin) przechyl += Math.sin(now / 75) * 0.22
    if (meta) przechyl += Math.sin(now / 200 + i) * 0.12
    if (odpycha) przechyl += Math.sin(now / 150 + i) * 0.08 * odpycha
  }
  const sx = SKALA_POSTACI * (1 + p.przysiad * 0.07) * s
  const sy = SKALA_POSTACI * (1 - p.przysiad * 0.09 + (calm ? 0 : Math.sin(now / 170 + i) * 0.012)) * s
  const cos = Math.cos(przechyl)
  const sin = Math.sin(przechyl)
  return {
    x: x + drzy,
    y,
    sx,
    sy,
    przechyl,
    /** Bokiem postać jest węższa. */
    szerokosc: 0.74 + 0.26 * Math.abs(Math.cos(p.obrotPostaci)),
    /** Punkt z rysunku w Postac.tsx na wózku. */
    punkt: (px: number, py: number): Punkt => {
      const dx = (px - 50) * sx
      const dy = (py - 105) * sy
      return [x + drzy + dx * cos - dy * sin, y + dx * sin + dy * cos]
    },
  }
}
type Postawa = ReturnType<typeof postawa>

function postac(p: Poza, s: Postawa) {
  const { g, i, mina } = p
  const duzy = p.skala > 0.36
  const przodem = -Math.cos(p.obrotPostaci)
  g.save()
  g.translate(s.x, s.y)
  g.rotate(s.przechyl)
  g.scale(s.sx, s.sy)
  g.save()
  g.scale(przodem < 0 ? -s.szerokosc : s.szerokosc, 1)
  g.translate(-50, -105)
  obrazek(g, `ciało ${i}`, duzy, POLE_CIALA, (plotno) => malujCialo(plotno, i))
  g.restore()
  if (przodem > 0.1) {
    const [x, y, skala] = rysopis(i).twarz
    const q = Math.min(1, przodem ** 0.6 * 1.08)
    const mruga = mina === 'ok' && (p.now + i * 700) % 2900 < 110
    g.translate((x - 50) * q + Math.sin(p.obrotPostaci) * 17, y - 105)
    g.scale(skala * q, skala)
    obrazek(g, `twarz ${i} ${mruga ? 'mruga' : mina}`, duzy, POLE_TWARZY, (plotno) => malujTwarz(plotno, i, mina, mruga))
  }
  g.restore()
}

/** Kończyna: łuk tuszem w białej obwódce, jak nogi postaci. */
function konczyna(g: Plotno, a: Punkt, zgiecie: Punkt, b: Punkt, grubosc: number) {
  g.beginPath()
  g.moveTo(...a)
  g.quadraticCurveTo(...zgiecie, ...b)
  g.strokeStyle = '#fff'
  g.lineWidth = grubosc + 6
  g.stroke()
  g.strokeStyle = INK
  g.lineWidth = grubosc
  g.stroke()
}

/** Ręce trzymają kosz, machają na mecie, a w drifcie jedna leci w górę. Ta schowana w koszu rysuje się przed postacią. */
function rece(p: Poza, s: Postawa, zaPostacia: boolean) {
  if (!p.dokladnosc) return
  const { g, now, calm, wych, drift, meta, spin, mina } = p
  const [bok, bark] = rysopis(p.i).barki
  for (const e of [-1, 1]) {
    const schowana = drift > 0.3 && e * wych > 0 && !spin && !meta && mina !== 'scared'
    if (schowana !== zaPostacia) continue
    const poczatek = s.punkt(50 + e * bok * s.szerokosc, bark)
    const [hx, hy] = p.rzut(e * 46, 75, -14)
    let dlon: Punkt = [p.cos < 0 ? -hx : hx, hy]
    if (meta) dlon = s.punkt(50 + e * 62, bark - 46 + (calm ? 0 : Math.sin(now / 95 + e) * 9))
    else if (spin && !calm) dlon = s.punkt(50 + e * 68, bark - 8 + Math.sin(now / 48 + e * 2) * 30)
    else if (e > 0 && p.rzuca && p.rzuca.ms < RZUT.start + 160) {
      // Ręka trzyma przedmiot nad głową, a potem idzie za rzutem
      const { co, ms } = p.rzuca
      const wGorze = s.punkt(50 + 30, bark - 74)
      const po = co === 'kebab' ? s.punkt(66, 62) : co === 'piwo' ? s.punkt(50 + 74, bark - 4) : s.punkt(50 + 22, bark - 92)
      const wznies = ogranicz(ms / 110)
      const macha = ogranicz((ms - RZUT.start) / 90)
      dlon = [0, 1].map((o) => miedzy(miedzy(dlon[o]!, wGorze[o]!, wznies), po[o]!, macha)) as unknown as Punkt
    } else if (mina === 'scared') dlon = s.punkt(50 + e * 56, bark - 44 + (calm ? 0 : Math.sin(now / 40 + e) * 4))
    else if (drift > 0.3 && e * wych < 0) {
      const wGorze = s.punkt(50 + e * 66, bark - 40 + (calm ? 0 : Math.sin(now / 100) * 6))
      dlon = [miedzy(dlon[0], wGorze[0], drift), miedzy(dlon[1], wGorze[1], drift)]
    }
    const [mx, my] = polowa(poczatek, dlon)
    konczyna(g, poczatek, [mx + e * 7, my + (meta || spin ? 8 : -7)], dlon, 6.5)
    kolo(g, ...dlon, 6.5 * 0.95, INK, false)
  }
}

/** Noga odpycha się od ziemi przy ruszaniu, a w ostrym drifcie szura po asfalcie. */
function noga(p: Poza) {
  const { g, now, calm, rzut } = p
  const rusza = p.odpycha > 0.05
  const e = rusza ? 1 : p.drift > 0.5 ? Math.sign(p.wych) : 0
  if (!p.dokladnosc || !e || p.cos < 0 || (rusza ? p.odpycha : p.drift) <= 0.4) return
  const krok = calm ? 0.8 : now / 150 + p.i
  const [sx, sy] = rusza
    ? rzut(56, 2 + Math.max(0, Math.sin(krok)) * 18, -22 - Math.cos(krok) * 34)
    : rzut(e * (92 + (calm ? 0 : Math.sin(now / 90) * 3)), 52, -4)
  const [ox, oy] = rzut(e * 44, 77, -4)
  const [kx, ky] = rusza ? rzut(e * 66, 62, -14) : rzut(e * 70, 88, -4)
  konczyna(g, [ox, oy], [kx + e * 8, ky], [sx, sy], 7)
  elipsa(g, sx + e * 4, sy - 2, 10, 5.5, INK, false, rusza ? 0 : -e * 0.9)
}

function kosz(p: Poza, s: Postawa) {
  const { g, rogi } = p
  wielokat(g, rogi.slice(4), '#1b2348')
  tusz(g, 6)
  g.stroke()
  const bliskie = SCIANY.map((sc) => {
    const [a, b, , d] = sc.map((j) => rogi[j]!) as [Punkt, Punkt, Punkt, Punkt]
    return (a[0] - b[0]) * (d[1] - b[1]) - (a[1] - b[1]) * (d[0] - b[0]) > 0
  })
  bliskie.forEach((bliska, nr) => bliska || sciana(p, nr, false))
  lup(p)
  rece(p, s, true)
  postac(p, s)
  bliskie.forEach((bliska, nr) => bliska && sciana(p, nr, true))
  rece(p, s, false)
  noga(p)
}

const ISKRA = 'M0-26L5-8 22-14 10 0 26 8 7 8 4 26-4 9-20 16-10 2-26-6-8-7Z'

/** Snop iskier spod tylnych kół: im wyższy poziom driftu, tym dłuższy i grubszy. */
function iskry({ g, k, now, calm, kola, poziom: n, spin, dokladnosc }: Poza) {
  if (!k.drift || !n || spin || !dokladnosc) return
  const kolor = SP[n]!
  kola.slice(0, 2).forEach(([x, y], nr) => {
    const drga = calm ? 0 : (Math.random() - 0.5) * (n > 2 ? 9 : 3)
    g.save()
    g.translate(x + drga, y - 6)
    // Iskry lecą na zewnątrz zakrętu i do kamery
    const smugi: number[][] = []
    for (let j = 0; j < 2 + n * 2; j++) {
      const t = calm ? 0.55 : (now / (230 - n * 25) + j * 0.618 + nr * 0.31) % 1
      const kat = 0.75 + (j % 5) * 0.28
      const dal = (16 + t * (34 + n * 22)) * (0.75 + (j % 3) * 0.2)
      const ogon = (10 + n * 7) * (1 - t * 0.6)
      const c = -k.drift * Math.cos(kat)
      const s = Math.sin(kat) * 0.62 - 0.35 + t * 0.35
      smugi.push([c * dal, s * dal, c * (dal + ogon), s * (dal + ogon)])
    }
    if (dokladnosc > 1) linie(g, INK, 6 + n * 2.2, smugi)
    linie(g, kolor, 3 + n * 1.7, smugi)
    if (dokladnosc > 1) linie(g, '#fff', 1 + n * 0.6, smugi)
    g.rotate(calm ? 0 : Math.random() * 6)
    const q = (0.5 + n * 0.3) * (calm ? 1 : 0.8 + Math.random() * 0.4)
    g.scale(q, q)
    tusz(g, 5)
    figura(g, ISKRA, kolor, dokladnosc > 1)
    kolo(g, 0, 0, 9, '#fff', false)
    g.restore()
  })
}

/** Użyty przedmiot: wyskakuje duży nad głowę, zawisa w ręce i rusza tam, gdzie działa. */
function rzucany({ g, k, i, rzuca, now, calm }: Poza, s: Postawa) {
  if (!rzuca) return
  const { co, ms } = rzuca
  const wyskok = ogranicz(ms / RZUT.gora)
  const strzal = co === 'kapsel' || co === 'ochrona'
  const lot = ogranicz((ms - RZUT.start) / (strzal ? PRZEJECIE_MS : RZUT.koniec - RZUT.start))
  // Sprężyna: na chwilę większy, niż ma zostać
  let q = calm ? 1 : 1 - (1 - wyskok) ** 3 + Math.sin(wyskok * Math.PI) * 0.35
  let [x, y] = s.punkt(74, -56)
  let obrot = calm || lot ? 0 : Math.sin(ms / 45) * 0.08
  let krycie = 1
  if (co === 'kebab') {
    // Trzy gryzy i nie ma
    const [ux, uy] = s.punkt(58, 58)
    const w = ogranicz(lot * 3)
    x = miedzy(x, ux, w)
    y = miedzy(y, uy, w)
    q *= lot ? Math.max(0, 1 - Math.ceil(lot * 3) * 0.24 - lot * 0.2) : 1
    obrot -= w * 0.5
  } else if (co === 'piwo') {
    x += lot * 34
    y += lot * lot * 215 - Math.sin(lot * Math.PI) * 26
    q *= 1 - lot * 0.15
    obrot += lot * 2.3
    krycie = ogranicz((1 - lot) * 5)
  } else {
    // Do przodu, czyli w górę ekranu i coraz mniejszy
    x -= lot * 24
    y += lot * (co === 'ochrona' ? 30 : -34) - Math.sin(lot * Math.PI) * 38
    q *= 1 - lot * 0.78
    obrot += co === 'kapsel' && !calm ? lot * 11 : 0
    krycie = ogranicz((1 - lot) * 4)
  }
  if (lot >= 1) return
  g.save()
  // Mruganie po trafieniu nie może ukryć tego, co właśnie rzucam
  g.globalAlpha = (k.me ? 1 : g.globalAlpha) * krycie
  if (!lot) {
    g.save()
    g.translate(x, y)
    g.rotate(calm ? 0 : now / 500)
    g.scale(2.6 * q, 2.6 * q)
    figura(g, ISKRA, '#fff2a8aa', false)
    g.restore()
  }
  if (co === 'piwo' && lot > 0.1) {
    // Piwo chlapie z kufla po łuku
    for (let j = 0; j < 7; j++) {
      const t = lot - 0.05 - j * 0.045
      if (t <= 0) continue
      tusz(g, 4)
      kolo(g, x + 26 + j * 5 - (j % 2) * 16, y - 12 + j * 9 * lot - t * 14, 11 - j, j % 3 ? '#f29a1f' : '#fff')
    }
  } else if (lot > 0.05 && co !== 'kebab') {
    const [px, py] = s.punkt(74, -56)
    linie(g, '#ffffffaa', 9 * (1 - lot), [[miedzy(px, x, 0.2), miedzy(py, y, 0.2), miedzy(px, x, 0.8), miedzy(py, y, 0.8)]])
  }
  g.save()
  g.translate(x, y)
  g.rotate(obrot)
  g.scale(1.15 * q, 1.15 * q)
  if (q > 0.02) malujDoReki(g, co)
  g.restore()
  if (co === 'kebab' && lot > 0.1) {
    const [ux, uy] = s.punkt(50, 62)
    for (let j = 0; j < 9; j++) {
      const t = ogranicz(lot * 1.3 - (j % 3) * 0.13)
      if (!t || t >= 1) continue
      const kat = j * 2.4 + i
      tusz(g, 3)
      kolo(g, ux + Math.cos(kat) * t * 78, uy - 26 * Math.sin(t * 3.1) + t * t * 62 + Math.sin(kat) * 24 * t, 7 * (1 - t * 0.5), ['#e8b45c', '#1e9c4d', '#a8481c'][j % 3]!)
    }
  }
  g.restore()
}

/** Komiksowy wybuch na wózku: gwiazda, a z niej pierścień. */
function wybuch({ g, k, now, calm, dokladnosc }: Poza) {
  if (!k.bum) return
  const t = (now - k.bum.t0) / BUM_MS
  if (t < 0 || t >= 1) return
  const { kolor, sila } = k.bum
  const r = 45 + 62 * sila
  const rosnie = 1 - (1 - t) ** 3
  g.save()
  g.translate(0, -62)
  if (sila > 0.4 && t < 0.62) {
    g.save()
    g.globalAlpha *= ogranicz((0.62 - t) * 6)
    g.rotate(calm ? 0.2 : 0.2 + t * 0.5)
    for (const [q, barwa] of [
      [1, kolor],
      [0.62, '#fff'],
    ] as const) {
      g.beginPath()
      for (let j = 0; j < 22; j++) {
        const promien = r * q * (0.45 + 0.75 * rosnie) * (j % 2 ? 0.62 : j % 4 ? 0.9 : 1.12)
        g.lineTo(Math.cos((j / 11) * Math.PI) * promien, Math.sin((j / 11) * Math.PI) * promien)
      }
      g.closePath()
      g.fillStyle = barwa
      g.fill()
      if (q === 1) {
        tusz(g, 6)
        g.stroke()
      }
    }
    g.restore()
  }
  g.globalAlpha *= 1 - t * t
  const pierscien = r * (0.55 + 0.85 * rosnie)
  const obwod = (kolorObwodu: string, grubosc: number) => {
    g.strokeStyle = kolorObwodu
    g.lineWidth = grubosc
    g.beginPath()
    g.ellipse(0, 0, pierscien, pierscien * 0.86, 0, 0, 7)
    g.stroke()
  }
  const gruby = 16 * (1 - t) + 2
  if (dokladnosc) obwod(INK, gruby + 7)
  obwod(kolor, gruby)
  obwod('#fff', gruby * 0.35)
  g.restore()
}

/** Celownik na wózku, w który leci mój strzał. Z daleka rośnie, żeby dało się go zauważyć. */
function celownik({ g, now, calm, skala }: Poza) {
  const q = Math.max(1, 0.3 / skala) * (calm ? 1 : 1 + Math.sin(now / 75) * 0.09)
  g.save()
  g.translate(0, -78)
  g.scale(q, q)
  g.rotate(calm ? 0 : now / 420)
  for (const [kolor, grubosc] of [
    [INK, 21],
    ['#fff', 14],
    ['#ff2f14', 8],
  ] as const) {
    g.strokeStyle = kolor
    g.lineWidth = grubosc
    g.beginPath()
    g.arc(0, 0, 80, 0, 7)
    for (let j = 0; j < 4; j++) {
      const c = Math.cos((j * Math.PI) / 2)
      const z = Math.sin((j * Math.PI) / 2)
      g.moveTo(c * 58, z * 58)
      g.lineTo(c * 104, z * 104)
    }
    g.stroke()
  }
  g.restore()
}

/** Gwiazdki nad głową po trafieniu. */
function gwiazdki({ g, now, calm, spin, dokladnosc }: Poza, s: Postawa) {
  if (!spin || !dokladnosc) return
  const [x, y] = s.punkt(50, -22)
  for (let j = 0; j < 3; j++) {
    const t = (calm ? 0 : now / 170) + j * 2.1
    g.save()
    g.translate(x + Math.cos(t) * 36, y + Math.sin(t) * 9)
    tusz(g, 4)
    figura(g, 'M0-10L3-3 10-3 5 2 7 9 0 5-7 9-5 2-10-3-3-3Z', '#ffe45c')
    g.restore()
  }
}

/** Biała tabliczka z imieniem jako gotowy obrazek, bo obrys liter w każdej klatce kosztuje najwięcej. */
function tabliczka(imie: string, px: number, D: number) {
  const pomiar = document.createElement('canvas')
  const g = pomiar.getContext('2d')!
  const kroj = `${px}px ${KROJ}`
  g.font = kroj
  const litery = Array.from(imie)
  let napis = litery.length > IMIE_LITER ? `${litery.slice(0, IMIE_LITER - 1).join('')}…` : imie
  for (let ile = Math.min(litery.length, IMIE_LITER) - 1; ile > 0 && g.measureText(napis).width > px * IMIE_SZEROKOSC; ile--)
    napis = `${litery.slice(0, ile).join('').trimEnd()}…`
  const w = Math.ceil(g.measureText(napis).width + px * 1.1 + 4)
  const h = Math.ceil(px * 1.35 + 4)
  pomiar.width = w * D
  pomiar.height = h * D
  g.scale(D, D)
  tusz(g, 2.5)
  g.fillStyle = '#fff'
  g.beginPath()
  g.roundRect(1.25, 1.25, w - 2.5, h - 2.5, px * 0.55)
  g.fill()
  g.stroke()
  g.font = kroj
  g.textAlign = 'center'
  g.fillStyle = INK
  g.fillText(napis, w / 2, h / 2 + px * 0.36)
  return { obraz: pomiar, w, h }
}

export function stworzWozki(kamera: Kamera): RysunkiWozkow {
  const pamieci = new Map<string, Pamiec>()
  const tabliczki = new Map<string, ReturnType<typeof tabliczka>>()
  const krojGotowy = new Set<string>()

  const skalaRysunku = () => kamera.x.getTransform().a / kamera.D

  /** Tabliczka zrobiona przed wczytaniem kroju miałaby zwykłe litery, więc po wczytaniu powstaje nowa. */
  function wezTabliczke(imie: string, px: number) {
    if (!krojGotowy.has(imie) && document.fonts.check(`${px}px ${KROJ}`, imie)) krojGotowy.add(imie)
    const klucz = `${imie}|${px}|${kamera.D}|${krojGotowy.has(imie)}`
    let gotowa = tabliczki.get(klucz)
    if (!gotowa) tabliczki.set(klucz, (gotowa = tabliczka(imie, px, kamera.D)))
    return gotowa
  }

  /** Skala, z jaką widać wózek tego telefonu. */
  function skalaMojego(d: number) {
    const daleko = (d - kamera.camD) * SEG
    return daleko < 120 ? SKALA_WOZKA : (kamera.F / daleko) * SKALA_WOZKA
  }

  /** O ile wózek obraca bieg drogi pod nim i to, z której strony patrzy na niego kamera. */
  function obrotDrogi(d: number, ekranX: number) {
    const { base, X_, W, F } = kamera
    const n = Math.floor(d) - base
    if (n < 0 || n + 1 >= X_.length) return 0
    const kat = Math.atan((X_[n + 1]! - X_[n]!) / SEG) - Math.atan((ekranX - W / 2) / F) * 0.8
    return Number.isFinite(kat) ? ogranicz(kat, -1.1, 1.1) : 0
  }

  function imie(k: Aktor, pam: Pamiec['imie'], now: number, skala: number, ekran: DOMMatrix, me: Aktor, dt: number, mijany: number) {
    const daleko = k.d - me.d
    if (k.me || k.bot || !k.name || mijany >= 1 || daleko > IMIE_ZASIEG + 4) {
      pam.ma = false
      return
    }
    const { x: g, D, W } = kamera
    const x = ekran.e / D
    const y = ekran.f / D
    if (x < -W * 0.1 || x > W * 1.1) {
      pam.ma = false
      return
    }
    const litery = ogranicz(skala * IMIE_MAX, IMIE_MIN, IMIE_MAX)
    const gotowa = wezTabliczke(k.name, Math.round(litery))
    const q = litery / Math.round(litery)
    const w = gotowa.w * q
    const h = gotowa.h * q
    // Przy krawędzi ekranu tabliczka zostaje na nim, a potem odjeżdża razem z wózkiem
    const srodek = x + ogranicz(ogranicz(x, w / 2 + 4, W - w / 2 - 4) - x, -w / 2, w / 2)
    const gora = y - 166 * skala - h
    // Bliższe imię wygrywa. Świat rysuje od najdalszego, więc bliższe sąsiadki pamiętamy z poprzedniej klatki
    let zaslonieta = false
    for (const { imie: o } of pamieci.values())
      if (
        o !== pam &&
        o.ma &&
        now - o.t < 200 &&
        o.d < k.d &&
        Math.abs(o.x - srodek) < (o.w + w) / 2 &&
        Math.abs(o.y - gora) < (o.h + h) / 2
      )
        zaslonieta = true
    pam.widac += ((zaslonieta ? 0 : 1) - pam.widac) * Math.min(1, dt * 12)
    Object.assign(pam, { ma: !zaslonieta, t: now, d: k.d, x: srodek, y: gora, w, h })
    const krycie = pam.widac * (1 - mijany) * ogranicz((IMIE_ZASIEG + 4 - daleko) / 4)
    if (krycie < 0.02) return
    g.save()
    g.globalAlpha *= krycie
    g.scale(1 / skala, 1 / skala)
    g.drawImage(gotowa.obraz, srodek - x - w / 2, gora - y, w, h)
    g.restore()
  }

  function kart(k: Aktor, now: number, scena: Scena) {
    const { x: g, D, calm } = kamera
    const { i } = k
    const ekran = g.getTransform()
    const skala = ekran.a / D
    const dokladnosc = skala > 0.6 ? 2 : skala > 0.2 ? 1 : 0
    const v = k.v / VM
    const spin = k.spin > 0
    const zryw = k.boost > 0 && !spin
    const wych = ogranicz(k.lean, -1.2, 1.2)
    const wychAbs = Math.abs(wych)
    const drift = ogranicz((wychAbs - 0.55) * 2.6)
    const n = k.drift ? poziom(k.charge) : 0
    const meta = k.done > 0 && !spin
    const odpycha = !zryw && !meta && !spin && !drift && v > 0.02 ? ogranicz((0.62 - v) * 4) : 0
    const ms = k.rzuca ? now - k.rzuca.t0 : -1
    const rzuca = k.rzuca && !spin && ms >= 0 && ms < RZUT.koniec ? { co: k.rzuca.co, ms } : null
    let mina: Mood = 'ok'
    if (spin) mina = 'hit'
    else if (scena.shots.some((s) => s.to === k.id)) mina = 'scared'
    else if (meta || zryw || rzuca) mina = 'happy'
    else if (drift > 0.3 || odpycha > 0.3) mina = 'effort'

    let kat = wych * (0.45 + 0.34 * wychAbs) + obrotDrogi(k.d, ekran.e / D)
    if (spin) kat += 4 * Math.PI * (1 - k.spin ** 1.6)
    else if (n && !calm) kat += Math.sin(now / 45) * 0.02 * n
    const cos = Math.cos(kat)
    const sin = Math.sin(kat)

    // Postać zagląda do kamery, gdy coś się dzieje, i co chwilę bez powodu
    const zerka = mina !== 'ok' || v < 0.03 || (now / 1000 + i * 1.7) % 5 < (k.me ? 1.6 : 3)
    const strona = wychAbs > 0.3 ? Math.sign(wych) : i % 2 ? 1 : -1
    let obrotCel = kat
    if (spin) obrotCel = strona * (3.14 + (calm ? 0 : Math.sin(now / 110) * 0.5))
    else if (zerka) obrotCel = strona * (drift ? 2.55 : 2.75)

    // Po dłuższej przerwie wszystko od razu wskakuje na miejsce
    let pam = pamieci.get(k.id)
    if (!pam) {
      pam = {
        t: now - 1000,
        przysiad: 0,
        hop: 0,
        ladowanie: -Infinity,
        rzut: 0,
        obrot: obrotCel,
        imie: { widac: 1, ma: false, t: 0, d: 0, x: 0, y: 0, w: 0, h: 0 },
      }
      pamieci.set(k.id, pam)
    }
    const dt = ogranicz((now - pam.t) / 1000)
    pam.t = now
    pam.przysiad += ((zryw ? 1 : 0) - pam.przysiad) * Math.min(1, dt * 14)
    pam.obrot += (obrotCel - pam.obrot) * Math.min(1, dt * 11)
    if (pam.hop > 0 && k.hop <= 0) pam.ladowanie = now
    pam.hop = k.hop
    // Odrzut w chwili, gdy przedmiot wychodzi z ręki
    if (rzuca && ms >= RZUT.start && pam.rzut !== k.rzuca!.t0) {
      pam.rzut = k.rzuca!.t0
      pam.ladowanie = now
    }
    const podskok = k.hop > 0 ? Math.sin(ogranicz(k.hop / TUNE.hop) * Math.PI) : 0
    const poLadowaniu = ogranicz((now - pam.ladowanie) / 240)
    const ugiecie = calm ? 0 : (1 - poLadowaniu) * Math.sin(poLadowaniu * Math.PI) * 1.6

    const rzut: Rzut = (X, Y, Z) => {
      const z = Z * cos - X * sin
      const s = 1 / (1 + z * 0.0022)
      return [(X * cos + Z * sin) * s, (-Y - z * 0.5) * s, s]
    }
    const p: Poza = {
      g,
      k,
      now,
      calm,
      i,
      barwy: plastik(i),
      skala,
      dokladnosc,
      v,
      wych,
      wychAbs,
      drift,
      poziom: n,
      spin,
      zryw,
      meta,
      odpycha,
      podskok,
      przysiad: pam.przysiad,
      mina,
      rzuca,
      kat,
      cos,
      sin,
      obrotPostaci: pam.obrot,
      rzut,
      rogi: ROGI.map((q): Punkt => {
        const [x, y] = rzut(...q)
        return [x, y]
      }),
      kola: KOLA.map((q) => rzut(...q)),
    }

    // Wózek bliżej kamery niż mój robi się przezroczysty, żeby mnie nie zasłaniał
    const mijany = k.me ? 0 : ogranicz((skala / skalaMojego(scena.me.d) - 1.08) / 0.45)
    g.save()
    g.globalAlpha *= 1 - 0.72 * mijany
    if (k.safe > 0 && !spin) g.globalAlpha *= calm ? 0.6 : Math.floor(now / 70) % 2 ? 0.45 : 1
    cienWozka(p)
    spodKol(p)
    const telepie = calm || !dokladnosc ? 0 : Math.sin(now / 27 + i) * 1.3 * v + (k.off ? Math.sin(now / 19 + i) * 2.4 * v : 0)
    g.translate(0, -podskok * 31 + telepie)
    g.rotate(-wych * 0.1 * drift + (spin && !calm ? Math.sin(now / 60) * 0.05 : 0))
    g.scale(1 - podskok * 0.07 + ugiecie * 0.17, 1 + podskok * 0.12 - ugiecie * 0.26)

    const s = postawa(p)
    if (cos < 0) {
      // Przodem do kamery: rączka i płomienie są z tyłu
      plomienie(p)
      rysujKola(p, [0, 1])
      raczka(p)
      rama(p)
      rysujKola(p, [2, 3])
      kosz(p, s)
    } else {
      rysujKola(p, sin > 0 ? [3, 2] : [2, 3])
      rama(p)
      kosz(p, s)
      rysujKola(p, sin > 0 ? [0, 1] : [1, 0])
      plomienie(p)
      raczka(p)
    }
    iskry(p)
    gwiazdki(p, s)
    rzucany(p, s)
    g.restore()
    wybuch(p)
    if (!k.me && scena.shots.some((strzal) => strzal.by === scena.me.id && strzal.to === k.id)) celownik(p)

    imie(k, pam.imie, now, skala, ekran, scena.me, dt, mijany)
  }

  /** To, co leci, ma być widać z daleka. */
  const powieksz = (q: number, rysuj: () => void) => {
    kamera.x.scale(q, q)
    rysuj()
  }

  return {
    kart,
    crate: (now) => malujTorbe(kamera.x, now, kamera.calm, skalaRysunku() > 0.3),
    mud: () => malujKaluze(kamera.x, skalaRysunku() > 0.3),
    cap: (now) => powieksz(1.45, () => malujKapsel(kamera.x, now, kamera.calm)),
    guard: (now) => powieksz(1.2, () => malujOchroniarza(kamera.x, now, kamera.calm, skalaRysunku() > 0.3)),
  }
}
