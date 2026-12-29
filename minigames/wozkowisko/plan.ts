// Plan okolicy toru: strefy, płoty, dekoracje i łaty na asfalcie. Wynika z kształtu toru, liczy się raz na grę.

import type { Tor } from './typy.ts'

export const INK = '#17120e'

export type Rzecz =
  | 'auto'
  | 'blok'
  | 'brama'
  | 'drzewo'
  | 'girlanda'
  | 'kebab'
  | 'kibice'
  | 'lampaL'
  | 'lampaP'
  | 'myjnia'
  | 'neon'
  | 'pacholek'
  | 'sklep'
  | 'sosna'
  | 'strzalkaL'
  | 'strzalkaP'
  | 'sznur'
  | 'tablica'
  | 'wiata'
  | 'zjazd'

export interface Ozdoba {
  co: Rzecz
  /** Odmiana obrazka. */
  v: number
  /** Bok jezdni jak u wózków i wielkość. */
  x: number
  u: number
  /** Odbija się w mokrym asfalcie. */
  odbicie: boolean
  /** Po której stronie stoi latarnia; 0 to nie latarnia. */
  lampa: number
}

/** Kolory pobocza i jezdni w dwóch pasach na zmianę. */
export interface Strefa {
  g: [string, string]
  r: [string, string]
  mokro?: true
}

/** Kolory desek i ich dołu na zmianę oraz wysokość. */
export interface Plot {
  kolor: [string, string]
  dol: [string, string]
  h: number
}

/** Miejsce na jezdni: ułamek odcinka i bok. */
export type Punkt = [number, number]
/** Rzecz namalowana na asfalcie: wielokąty jednego koloru albo linia o szerokości `w`. */
export type Slad = { pola: Punkt[][]; c: string; drobne?: true } | { linia: Punkt[]; w: number; c: string }

export interface Plan {
  strefy: Strefa[]
  /** Płot po lewej i po prawej. */
  ploty: [(Plot | null)[], (Plot | null)[]]
  ozdoby: Ozdoba[][]
  asfalt: Slad[][]
  /** Pierwszy odcinek garażu i pierwszy za nim; dwa zera: nie ma go. */
  garaz: [number, number]
  /** Wysokość drogi i kierunek jazdy (suma zakrętów) na początku odcinka. */
  wys: Float64Array
  kierunek: Float64Array
}

const JEZDNIA: [string, string] = ['#646a8c', '#5d6384']
export const STREFY = {
  plac: { g: ['#574f8c', '#4e467f'], r: JEZDNIA },
  parking: { g: ['#3c4478', '#353c6c'], r: JEZDNIA },
  osiedle: { g: ['#2f6652', '#295b49'], r: JEZDNIA },
  neony: { g: ['#2b2f66', '#262a5c'], r: ['#474c7c', '#424773'], mokro: true },
  garaz: { g: ['#4a4a66', '#43435d'], r: JEZDNIA },
  park: { g: ['#3a6a4a', '#335f42'], r: JEZDNIA },
} satisfies Record<string, Strefa>

export const PLOTY = {
  pasy: { kolor: ['#e8391c', '#fff6ea'], dol: ['#a51d0a', '#c4b8c8'], h: 250 },
  uwaga: { kolor: ['#ffc928', '#2b2444'], dol: ['#c48a10', '#1a1630'], h: 260 },
  reklama: { kolor: ['#1f3bff', '#ffc928'], dol: ['#1429b8', '#d99a10'], h: 230 },
  deski: { kolor: ['#8a5a3c', '#9c6846'], dol: ['#643c28', '#754a30'], h: 420 },
  zywoplot: { kolor: ['#2f8a5a', '#2a7e52'], dol: ['#1c5a48', '#194f40'], h: 400 },
  zarowki: { kolor: ['#5a4a8c', '#64539a'], dol: ['#3e3268', '#463a74'], h: 200 },
  neon: { kolor: ['#2a2558', '#2a2558'], dol: ['#1c1842', '#1c1842'], h: 240 },
} satisfies Record<string, Plot>

/** Kawałek toru bez zmiany kierunku. */
interface Kawalek {
  /** Strona zakrętu: -1, 0 (prosta) albo 1. */
  s: number
  a: number
  b: number
  /** Najciaśniejsze miejsce. */
  m: number
  /** Co tu stoi: nazwa strefy, `spinka` (najciaśniejszy zakręt) albo `prosta1`, `prosta2`… */
  k: string
}

const ZAKRETY = ['parking', 'osiedle', 'neony', 'neony', 'parking', 'park'] as const
const PROSTE = ['plac', 'parking', 'osiedle', 'neony', 'parking', 'plac'] as const

export function zaplanuj(tor: Tor): Plan {
  const { T, N, at } = tor
  const modN = (i: number) => ((i % N) + N) % N
  // Odbity tor zaczyna się od zakrętu w lewo. Okolicę układamy jak dla zwykłego i na końcu zamieniamy strony.
  const strona = (T.find((o) => Math.abs(o.c) > 0.6)?.c ?? 1) < 0 ? -1 : 1
  const zakret = (i: number) => at(i).c * strona

  const wys = new Float64Array(N)
  const kierunek = new Float64Array(N + 1)
  const fale = Math.max(4, Math.round(N / 75))
  const kawalki: Kawalek[] = []
  for (let i = 0; i < N; i++) {
    const c = zakret(i)
    kierunek[i + 1] = kierunek[i]! + at(i).c
    // Łagodne pagórki zostają w rysunku, fizyka ich nie zna
    wys[i] = at(i).y * 2.4 + 100 * Math.sin((i / N) * 6.28318 * fale)
    const s = Math.abs(c) < 0.6 ? 0 : Math.sign(c)
    const ostatni = kawalki.at(-1)
    if (ostatni?.s === s) {
      ostatni.b = i + 1
      ostatni.m = Math.max(ostatni.m, Math.abs(c))
    } else kawalki.push({ s, a: i, b: i + 1, m: Math.abs(c), k: '' })
  }

  const strefy: Strefa[] = Array(N).fill(STREFY.plac)
  let garaz: [number, number] = [0, 0]
  const spinka = kawalki.reduce((a, b) => (b.m > a.m ? b : a))
  const przedSpinka = kawalki.indexOf(spinka) - 1
  let zakretow = 0
  let prostych = 0
  kawalki.forEach((r, j) => {
    let strefa: keyof typeof STREFY
    if (r === spinka) {
      strefa = 'parking'
      r.k = 'spinka'
    } else if (r.s) {
      strefa = r.k = ZAKRETY[zakretow++ % ZAKRETY.length]!
    } else if (j === przedSpinka && r.b - r.a > 30) {
      strefa = r.k = 'garaz'
      garaz = [r.a + 5, r.b - 7]
    } else {
      strefa = PROSTE[prostych++ % PROSTE.length]!
      r.k = `prosta${prostych}`
    }
    // Przed metą zawsze jest plac startowy
    strefy.fill(STREFY[strefa], r.a, Math.min(r.b, N - 33))
  })

  const ozdoby: Ozdoba[][] = Array.from({ length: N }, () => [])
  const lewy: (Plot | null)[] = Array(N).fill(null)
  const prawy: (Plot | null)[] = Array(N).fill(null)
  const dodaj = (gdzie: number, co: Rzecz, x: number, u: number, v = 0, lampa = 0) => {
    const i = modN(Math.round(gdzie))
    const odbicie = !!strefy[i]!.mokro && (co === 'neon' || co === 'myjnia' || lampa !== 0)
    ozdoby[i]!.push({ co, x, u, v, lampa, odbicie })
  }
  const plot = (a: number, b: number, bok: number, rodzaj: keyof typeof PLOTY) => {
    for (let i = a; i < b; i++) (bok > 0 ? prawy : lewy)[modN(i)] = PLOTY[rodzaj]
  }

  for (const { s, a, b, k } of kawalki) {
    const m = ((a + b) / 2) | 0
    // Zewnętrzna strona zakrętu
    const o = -s
    if (s) {
      plot(a - 4, b + 3, o, 'pasy')
      for (let i = a + 3; i < b - 2; i += 9) dodaj(i, s > 0 ? 'strzalkaP' : 'strzalkaL', o * 2.02, 6.4)
    }
    if (k === 'osiedle') {
      plot(a + 4, b - 4, -o, 'deski')
      for (let i = a; i < b; i += 16) {
        dodaj(i, 'blok', o * (4.6 + (i % 3) * 0.5), 16, (i >> 4) % 3)
        dodaj(i + 8, 'blok', -o * 5.2, 16, (i >> 3) % 3)
      }
      for (let i = a + 2; i < b; i += 6) dodaj(i, i % 4 ? 'drzewo' : 'sosna', (i % 12 < 6 ? 1 : -1) * (2.45 + (i % 5) * 0.15), 8)
    } else if (k === 'neony') {
      plot(a + 2, b - 2, -o, 'neon')
      for (let i = a + 4, j = 0; i < b; i += 11, j++) dodaj(i, 'neon', (j % 2 ? 1 : -1) * 2.6, 8.5, (j + (s > 0 ? 0 : 1)) % 3)
      for (let i = a; i < b; i += 9) dodaj(i, 'auto', (i % 2 ? 1 : -1) * 3.6, 5, i % 6)
      dodaj(m, 'myjnia', -o * 4.2, 11)
    } else if (k === 'spinka') {
      plot(a + 2, b - 2, -o, 'reklama')
      for (let i = a + 6; i < b - 6; i += 7) dodaj(i, 'kibice', o * 2.35, 4.8, i % 4)
      for (let i = a + 2; i < b; i += 13) dodaj(i, 'auto', -o * 2.5, 5, i % 6)
      dodaj(a + 14, 'tablica', -o * 3, 9, 2)
      dodaj(m, 'wiata', -o * 2.4, 7)
      dodaj(m + 30, 'sznur', -o * 2.6, 6)
      for (let i = a + 20; i < b; i += 34) dodaj(i, 'blok', o * 5.5, 17, i % 3)
      for (let i = a + 9; i < b; i += 26) dodaj(i, 'drzewo', -o * 3.4, 9)
    } else if (k === 'park') {
      plot(a + 2, b + 2, -o, 'zywoplot')
      for (let i = a; i < b; i += 5) dodaj(i, i % 3 ? 'sosna' : 'drzewo', (i % 2 ? 1 : -1) * (2.5 + (i % 4) * 0.3), 8.5)
      dodaj(m, 'tablica', -o * 3.2, 9, 0)
    } else if (s) {
      for (let i = a + 1; i < b; i += 5) dodaj(i, 'auto', -o * 2.15, 4.9, (i * 3) % 6)
      for (let i = a + 3; i < b; i += 6) dodaj(i, 'auto', o * 3.1, 4.9, (i * 5 + 1) % 6)
      dodaj(m - 14, 'wiata', -o * 3.4, 7)
      dodaj(m + 20, 'tablica', o * 3.6, 9, 1)
      dodaj(m + 4, 'sznur', -o * 3.5, 6)
    } else if (k === 'garaz' || k === 'prosta1' || b === N) {
      // Garaż ma własne ściany, a prostą startową ustawiamy niżej
    } else if (k === 'prosta2') {
      for (const e of [-1, 1]) plot(a + 3, b - 3, e, 'zarowki')
      dodaj(m, 'kebab', 2.9, 10.5)
      dodaj(m + 9, 'kibice', 2.3, 4.8, 2)
      dodaj(m - 6, 'drzewo', -2.5, 8)
      dodaj(m + 6, 'drzewo', -2.6, 9)
    } else if (k === 'prosta3') {
      for (const e of [-1, 1]) plot(a + 2, b - 2, e, 'uwaga')
      dodaj(a + 6, 'zjazd', 0, 8.6)
      for (let i = a + 3; i < b; i += 6) dodaj(i, 'sosna', (i % 2 ? 1 : -1) * 2.6, 9)
    } else if (b - a > 25) {
      for (const e of [-1, 1]) plot(a + 3, b - 3, e, 'zarowki')
      for (let i = a + 5; i < b - 3; i += 9) dodaj(i, 'girlanda', 0, 5.3)
      dodaj(a + 10, 'wiata', 2.5, 7.5)
      dodaj(a + 22, 'wiata', -2.5, 7.5)
      dodaj(a + 16, 'sznur', -2.5, 6)
      dodaj(a + 28, 'sznur', 2.6, 6)
    }
  }

  // Start: brama, sklep, tłum i reklamy
  plot(-32, 34, -1, 'reklama')
  plot(-32, 20, 1, 'reklama')
  dodaj(1, 'brama', 0, 8.8)
  dodaj(34, 'sklep', 4.5, 11.5)
  for (let i = -30; i < 30; i += 4) {
    dodaj(i, 'kibice', -2.12, 4.8, ((i + 30) / 4) % 4)
    if (i < 18) dodaj(i + 2, 'kibice', 2.12, 4.8, ((i + 34) / 4) % 4)
  }
  dodaj(40, 'sznur', -2.5, 6)
  dodaj(46, 'wiata', -2.7, 7.5)
  dodaj(-12, 'blok', -5, 15, 0)
  dodaj(10, 'blok', -6, 16, 2)
  dodaj(-40, 'girlanda', 0, 5.3)

  const [wjazd, wyjazd] = garaz
  // Latarnie wszędzie poza garażem i napisem przed garbem
  for (let i = 9; i < N - 14; i += 18) {
    if (wyjazd && i > wjazd - 8 && i < wyjazd + 4) continue
    if ([i - 5, i, i + 5].some((j) => ozdoby[modN(j)]!.some((o) => o.co === 'zjazd'))) continue
    const e = i % 36 > 17 && i < N - 36 ? 1 : -1
    dodaj(i, e > 0 ? 'lampaP' : 'lampaL', e * 1.62, 8.2, 0, e)
  }
  if (wyjazd) {
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) dodaj(wjazd - 9 + i * 2, 'pacholek', e * (1.25 + i * 0.08), 5)
    for (let i = wjazd - 1; i <= wyjazd + 1; i++) {
      ozdoby[i] = []
      lewy[i] = prawy[i] = null
    }
  }
  // Dalsze od drogi najpierw, bliższe je zasłonią
  for (const o of ozdoby) o.sort((a, b) => Math.abs(b.x) - Math.abs(a.x))
  if (strona < 0) for (const lista of ozdoby) lista.forEach(odbij)

  return {
    strefy,
    ploty: strona < 0 ? [prawy, lewy] : [lewy, prawy],
    ozdoby,
    asfalt: zaplanujAsfalt(tor, strefy),
    garaz,
    wys,
    kierunek,
  }
}

const DRUGA: Partial<Record<Rzecz, Rzecz>> = { lampaL: 'lampaP', lampaP: 'lampaL', strzalkaL: 'strzalkaP', strzalkaP: 'strzalkaL' }

/** Przenosi ozdobę na drugą stronę drogi. Napisy zostają czytelne, bo odwraca się tylko to, co ma kierunek. */
function odbij(o: Ozdoba) {
  o.x = -o.x
  o.lampa = -o.lampa
  o.co = DRUGA[o.co] ?? o.co
}

const PASY = [
  [-0.88, -0.4],
  [-0.28, 0.28],
  [0.4, 0.88],
] as const

/** Łaty, pęknięcia, studzienki, kałuże, ślady opon i strzałki, w kolejności malowania. */
function zaplanujAsfalt(tor: Tor, strefy: Strefa[]): Slad[][] {
  const { N } = tor
  const asfalt: Slad[][] = Array.from({ length: N }, () => [])
  let ziarno = 11
  const q = () => (ziarno = (ziarno * 16807) % 2147483647) / 2147483647
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  /** Owal o środku na boku `x`, zaczynający się `f` odcinka dalej. `fala` psuje mu brzeg. */
  const owal = (x: number, rx: number, rd: number, fala = 0, f = 0) =>
    Array.from({ length: 18 }, (_, j): Punkt => {
      const a = (j / 18) * 6.2832
      const w = 1 + fala * 0.16 * Math.sin(a * 3 + x * 9)
      return [f + rd + Math.sin(a) * rd * w, x + Math.cos(a) * rx * w]
    })
  const prostokat = (f1: number, f2: number, x1: number, x2: number): Punkt[] => [
    [f1, x1],
    [f2, x1],
    [f2, x2],
    [f1, x2],
  ]

  // Linia startu zostaje czysta
  for (let i = 6; i < N - 4; i++) {
    const mokro = strefy[i]!.mokro
    const jasny = mokro ? '#6a70b4' : '#8b91b4'
    const ciemny = mokro ? '#34386a' : '#4a4e70'
    const pas = () => PASY[(q() * 3) | 0]!
    const slady = asfalt[i]!
    const pole = (c: string, ...pola: Punkt[][]) => slady.push({ pola, c })

    for (const [c, ile] of [
      [jasny, 3],
      [ciemny, 6],
    ] as const) {
      const pola = Array.from({ length: ile }, () => {
        const x = (q() - 0.5) * 1.8
        const f = q()
        const w = 0.006 + q() * 0.014
        return prostokat(f, f + 0.08 + q() * 0.12, x - w, x + w)
      })
      slady.push({ pola, c, drobne: true })
    }

    const [lewy, prawy] = pas()
    const srodek = (lewy + prawy) / 2
    if (i % 8 === 3) {
      // Łata: ciemny brzeg i jaśniejszy środek. Punkty w połowie długości trzymają ją na drodze na wzniesieniu.
      const h = 1.5 + q() * 1.4
      const a = mix(lewy, prawy, q() * 0.35)
      const b = mix(lewy, prawy, 0.65 + q() * 0.35)
      const lata = (m: number, o: number): Punkt[] => [
        [m, a + o],
        [h / 2, a + o],
        [h - m, a + o],
        [h - m, b - o],
        [h / 2, b - o],
        [m, b - o],
      ]
      pole(ciemny, lata(0, 0))
      pole(i % 16 === 3 ? (mokro ? '#50568c' : '#6e7498') : mokro ? '#3c4070' : '#555b7c', lata(0.09, 0.014))
    }
    if (i % 11 === 6) {
      // Pęknięcie z odnogą
      let x = mix(lewy, prawy, q())
      let f = 0
      const linia: Punkt[] = [[f, x]]
      for (let j = 0; j < 6; j++) {
        f += 0.12 + q() * 0.4
        x += (q() - 0.5) * 0.17
        linia.push([f, x])
      }
      const [f3, x3] = linia[3]!
      slady.push({ linia, w: 16, c: ciemny })
      slady.push({ linia: [[f3, x3], [f3 + 0.5, x3 + (q() - 0.5) * 0.3]], w: 12, c: ciemny }) // prettier-ignore
    }
    if (i % 37 === 20) {
      // Studzienka
      pole(INK, owal(srodek, 0.125, 0.44))
      pole('#474c72', owal(srodek, 0.105, 0.36, 0, 0.09))
      pole('#9aa0c4', ...[0.24, 0.44, 0.64].map((f) => prostokat(f, f + 0.09, srodek - 0.06, srodek + 0.06)))
    }
    if (mokro && i % 9 === 5) {
      // Kałuża, w której odbijają się neony
      pole('#2a2768', owal(srodek, 0.21, 1.1, 0.35))
      pole(i % 2 ? '#ff3d8b' : '#ffc928', owal(srodek + 0.02, 0.12, 0.13, 0, 0.5))
      pole('#2fd3c9', owal(srodek - 0.03, 0.14, 0.13, 0, 1.05))
      pole('#8a6cff', owal(srodek + 0.03, 0.08, 0.13, 0, 1.6))
      pole('#fff', owal(srodek - 0.06, 0.03, 0.13, 0, 2))
    }
    const c = tor.at(i).c
    if (Math.abs(c) > 1.2 && i % 46 < 20 && i % 2 === 0) {
      // Ślady driftu na wejściu w zakręt
      for (const o of [0, 0.17]) {
        const x = (k: number) => Math.sign(c) * (-0.1 + 0.62 * Math.sin((((i % 46) + k) / 20) * 3.1416)) + o - 0.08
        slady.push({ linia: [[0, x(0)], [1, x(1)], [2.05, x(2.05)]], w: 34, c: mokro ? '#25285a' : '#3f4364' }) // prettier-ignore
      }
    }
    if (Math.abs(c) < 0.3 && i % 26 === 14) {
      // Strzałka kierunku na prostej
      const strzalka: Punkt[] = [
        [0, -0.045],
        [1.5, -0.045],
        [1.5, -0.15],
        [2.9, 0],
        [1.5, 0.15],
        [1.5, 0.045],
        [0, 0.045],
      ]
      pole('#f4f1ff', strzalka)
    }
  }
  return asfalt
}
