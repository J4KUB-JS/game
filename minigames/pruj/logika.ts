// Zasady „Nie pruj!”. Szydełko samo jedzie po rzędzie, a gracz trafia w oczka. Bez grafiki i dźwięku.

import { seededRandom } from '../../src/shared/random.ts'

export const CZAS = 40
/** Oczek w rzędzie. */
export const RZAD = 8
/** Oczek na sekundę na kolejnych biegach. */
export const TEMPO = [2.3, 2.9, 3.5, 4.2]
const NA_BIEG = 10
/** O ile sekund można się pomylić. */
const DOBRZE = 0.13
const IDEALNIE = 0.055
/** Ile trafień daje haczyk i ile haczyków można nosić. */
export const NA_HACZYK = 14
export const MAKS_HACZYKOW = 2
/** Najpierw nitka się napina i jest czas na obronę, potem szalik się pruje. */
export const NAPINA = 1
export const PRUJE = 1.9
const PRUCIE = 7
/** Kto złapie kłębek w ostatniej chwili, odsyła prucie z powrotem. */
export const W_PORE = 0.4
const ODWET = 5
export const KOT = 21
export const KOT_IDZIE = 1.7

/** o: stuknij, s: przytrzymaj do końca, =: druga połowa słupka, .: samo się robi. */
export type Pole = 'o' | 's' | '=' | '.'
/** 0 jeszcze nie, 1 przerwa, 2 dobre, 3 idealne, -1 dziura. */
export type Oczko = -1 | 0 | 1 | 2 | 3
const CM = { [-1]: 0, 0: 0, 1: 0.5, 2: 1, 3: 1.5 }

const LATWE = ['ooo.ooo.', 'oo.oo.o.', 's=o.s=o.', 'ooo.s=o.']
const SREDNIE = ['oooo.oo.', 's=oos=o.', 'oos=ooo.', 'ooooo.o.', 's=s=ooo.']
const TRUDNE = ['ooooooo.', 'oos=oooo', 's=oooos=', 'oooos=o.', 's=ooos=.']

export type Zdarzenie =
  | { typ: 'oczko'; kto: number; i: number; idealnie: boolean; slupek: boolean }
  | { typ: 'chwyt' | 'dziura' | 'mijam' | 'pruje'; kto: number; i: number }
  | { typ: 'pudlo' | 'bieg' | 'haczyk' | 'kot' | 'koniec'; kto: number }
  | { typ: 'atak' | 'obrona' | 'odbicie' | 'spruty'; kto: number; cel: number }

interface Bot {
  /** 0 niezdara, 1 mistrz. */
  q: number
  nastepne: number
  blad: number
  czeka: number
  obrona: number
}
export interface Gracz {
  poz: number
  oczka: Oczko[]
  cm: number
  seria: number
  najdluzsza: number
  bieg: number
  punkty: number
  haczyki: number
  /** Numer trzymanego słupka albo -1. */
  slupek: number
  slupekIdealny: boolean
  klebek: boolean
  /** Od kiedy trzyma kłębek. */
  odKiedy: number
  stoi: number
  bot: Bot | null
}
/** `kto` -1 to kot. */
export interface Atak {
  kto: number
  cel: number
  t: number
  napina: number
  spruto: number
}
export interface Gra {
  t: number
  wzor: Pole[]
  g: Gracz[]
  ataki: Atak[]
  kot: boolean
  koniec: boolean
  los: () => number
  ev: Zdarzenie[]
}

export function nowa(ile: number, trudnosc: number, seed: number, ludzie = 1): Gra {
  const los = seededRandom(seed)
  const wzor: Pole[] = []
  let poprzedni = ''
  for (let r = 0; r < 40; r++) {
    const pula = r < 2 ? LATWE.slice(0, 2 + r * 2) : r < 5 ? [...LATWE.slice(2), ...SREDNIE] : r < 9 ? SREDNIE : [...SREDNIE, ...TRUDNE]
    const wybor = pula.filter((one) => one !== poprzedni)
    poprzedni = wybor[Math.floor(los() * wybor.length)]!
    wzor.push(...([...poprzedni] as Pole[]))
  }
  return {
    t: 0,
    wzor,
    ataki: [],
    kot: false,
    koniec: false,
    los,
    ev: [],
    g: Array.from({ length: ile }, (_, i) => ({
      poz: -2.5, oczka: [], cm: 0, seria: 0, najdluzsza: 0, bieg: 0, punkty: 0, haczyki: 0, slupek: -1, slupekIdealny: false, klebek: false, odKiedy: -9, stoi: 0,
      bot: i < ludzie ? null : { q: Math.min(1, Math.max(0, trudnosc / 10 + (los() - 0.5) * 0.35)), nastepne: -1, blad: 0, czeka: 0, obrona: -1 },
    })),
  }
}

export const tempo = (p: Gracz) => TEMPO[p.bieg]! * (p.klebek ? 0.5 : 1)
export const pruty = (s: Gra, i: number) => s.ataki.some((a) => a.cel === i && a.t >= a.napina && !s.g[i]!.klebek)

function wpisz(p: Gracz, i: number, o: Oczko) {
  p.oczka[i] = o
  p.cm += CM[o]
}

function trafione(s: Gra, kto: number, i: number, idealnie: boolean, slupek: boolean) {
  const p = s.g[kto]!
  p.seria++
  p.najdluzsza = Math.max(p.najdluzsza, p.seria)
  p.punkty += idealnie ? 1.4 : 1
  s.ev.push({ typ: 'oczko', kto, i, idealnie, slupek })
  if (p.punkty >= NA_HACZYK && p.haczyki < MAKS_HACZYKOW) {
    p.punkty = 0
    p.haczyki++
    s.ev.push({ typ: 'haczyk', kto })
  }
  const bieg = Math.min(TEMPO.length - 1, Math.floor(p.seria / NA_BIEG))
  if (bieg > p.bieg) {
    p.bieg = bieg
    s.ev.push({ typ: 'bieg', kto })
  }
}
function zepsute(p: Gracz) {
  p.bieg = Math.max(0, p.bieg - 1)
  p.seria = p.bieg * NA_BIEG
}
function dziura(s: Gra, kto: number, i: number) {
  const p = s.g[kto]!
  wpisz(p, i, -1)
  if (s.wzor[i] === 's') wpisz(p, i + 1, -1)
  zepsute(p)
  s.ev.push({ typ: 'dziura', kto, i })
}

export function dotknij(s: Gra, kto: number) {
  const p = s.g[kto]!
  if (s.koniec || p.stoi > 0 || p.slupek >= 0 || pruty(s, kto)) return
  const v = tempo(p)
  let i = -1
  let ile = DOBRZE
  for (let k = Math.max(0, Math.floor(p.poz) - 1); k <= p.poz + 1; k++) {
    if (p.oczka[k] || (s.wzor[k] !== 'o' && s.wzor[k] !== 's')) continue
    const blad = Math.abs(p.poz - k - 0.5) / v
    if (blad <= ile) [i, ile] = [k, blad]
  }
  if (i < 0) {
    if (p.poz < 0) return
    // Bez kary dałoby się po prostu bębnić w ekran
    p.stoi = 0.22
    zepsute(p)
    s.ev.push({ typ: 'pudlo', kto })
    return
  }
  const idealnie = ile <= IDEALNIE
  if (s.wzor[i] === 'o') {
    wpisz(p, i, idealnie ? 3 : 2)
    trafione(s, kto, i, idealnie, false)
  } else {
    p.slupek = i
    p.slupekIdealny = idealnie
    s.ev.push({ typ: 'chwyt', kto, i })
  }
}

function koniecSlupka(s: Gra, kto: number, udany: boolean) {
  const p = s.g[kto]!
  const i = p.slupek
  p.slupek = -1
  if (udany) {
    const o = p.slupekIdealny ? 3 : 2
    wpisz(p, i, o)
    wpisz(p, i + 1, o)
    trafione(s, kto, i + 1, p.slupekIdealny, true)
  } else dziura(s, kto, i)
}
export function pusc(s: Gra, kto: number) {
  const p = s.g[kto]!
  if (p.slupek >= 0) koniecSlupka(s, kto, (p.slupek + 1.5 - p.poz) / tempo(p) <= 0.18)
}

export function zlap(s: Gra, kto: number, trzyma: boolean) {
  const p = s.g[kto]!
  if (p.klebek === trzyma) return
  p.klebek = trzyma
  if (trzyma) p.odKiedy = s.t
}

export const mozeZaczepic = (s: Gra, kto: number, cel: number) =>
  !s.koniec && kto !== cel && s.g[kto]!.haczyki > 0 && s.t < CZAS - 1.5 && !s.ataki.some((a) => a.cel === cel)
export function zaczep(s: Gra, kto: number, cel: number) {
  if (!mozeZaczepic(s, kto, cel)) return false
  s.g[kto]!.haczyki--
  s.ataki.push({ kto, cel, t: 0, napina: NAPINA, spruto: 0 })
  s.ev.push({ typ: 'atak', kto, cel })
  return true
}

/** Cofa robótkę o tyle oczek. */
function spruj(s: Gra, kto: number, ile: number) {
  const p = s.g[kto]!
  if (p.slupek >= 0) p.slupek = -1
  const od = Math.ceil(p.poz)
  p.poz = Math.max(0, p.poz - ile)
  let n = 0
  for (let i = Math.max(od, p.oczka.length - 1); i >= Math.floor(p.poz); i--) {
    const o = p.oczka[i]
    if (o === undefined) continue
    p.cm -= CM[o]
    p.oczka.length = i
    s.ev.push({ typ: 'pruje', kto, i })
    n++
  }
  // Połowa słupka nie zostaje sama
  const ostatnie = p.oczka.length - 1
  if (s.wzor[ostatnie] === 's') {
    p.cm -= CM[p.oczka[ostatnie] ?? 0]
    p.oczka.length = ostatnie
    p.poz = Math.min(p.poz, ostatnie)
  }
  p.stoi = 0.35
  return n
}

function robotka(s: Gra, kto: number, dt: number) {
  const p = s.g[kto]!
  if (pruty(s, kto)) return
  if (p.stoi > 0) {
    p.stoi -= dt
    // Po pruciu szydełko czeka na miejscu, po pudle jedzie dalej
    if (p.oczka.length <= Math.floor(p.poz)) return
  }
  const bylo = p.poz
  const v = tempo(p)
  p.poz += v * dt
  for (let i = Math.max(0, Math.floor(bylo) - 1); i <= p.poz; i++) {
    if (bylo < i + 0.5 && p.poz >= i + 0.5) s.ev.push({ typ: 'mijam', kto, i })
    if (p.oczka[i]) continue
    const pole = s.wzor[i]
    if (pole === '.' && p.poz >= i + 0.5) wpisz(p, i, 1)
    else if ((pole === 'o' || pole === 's') && p.slupek !== i && p.poz > i + 0.5 + DOBRZE * v) dziura(s, kto, i)
  }
  if (p.slupek >= 0 && p.poz >= p.slupek + 1.5 + 0.1 * v) koniecSlupka(s, kto, true)
}

function mysl(s: Gra, kto: number, b: Bot, dt: number) {
  const p = s.g[kto]!
  // Szydełkuje: na każde oczko losuje swój błąd
  let i = Math.max(0, p.oczka.length)
  while (p.oczka[i] || s.wzor[i] === '.' || s.wzor[i] === '=') i++
  if (b.nastepne !== i) {
    b.nastepne = i
    const pudlo = s.los() < 0.15 - b.q * 0.12
    b.blad = pudlo ? 9 : (s.los() + s.los() - 1) * (0.11 - b.q * 0.05)
  }
  if (p.slupek < 0 && p.poz >= i + 0.5 + b.blad * tempo(p)) dotknij(s, kto)

  // Broni się, gdy ktoś ciągnie
  const a = s.ataki.find((one) => one.cel === kto)
  if (a && b.obrona < 0) b.obrona = s.los() < 0.35 + b.q * 0.4 ? a.napina - 0.55 + s.los() * 0.5 : a.napina + 0.4 + s.los() * 1.2
  if (a && a.t >= b.obrona) zlap(s, kto, true)
  if (!a) {
    b.obrona = -1
    zlap(s, kto, false)
  }
  // Zaczepia: zwykle najdłuższy szalik, czasem kogokolwiek
  if (p.haczyki && s.t > 9) {
    b.czeka += dt
    if (b.czeka > 1.5 + (1 - b.q) * 3) {
      const inni = s.g.map((_, n) => n).filter((n) => mozeZaczepic(s, kto, n))
      const najdluzszy = [...inni].sort((x, y) => s.g[y]!.cm - s.g[x]!.cm)[0]
      const cel = s.los() < 0.55 ? najdluzszy : inni[Math.floor(s.los() * inni.length)]
      if (cel !== undefined) zaczep(s, kto, cel)
      b.czeka = -s.los() * 3
    }
  }
}

function prucie(s: Gra, dt: number) {
  for (const a of s.ataki) {
    const p = s.g[a.cel]!
    const przed = a.t < a.napina
    a.t += dt
    if (a.t < a.napina) continue
    if (p.klebek) {
      const wPore = przed && a.kto >= 0 && s.t - p.odKiedy <= W_PORE
      s.ev.push({ typ: wPore ? 'odbicie' : 'obrona', kto: a.kto, cel: a.cel })
      if (wPore) spruj(s, a.kto, ODWET)
      a.t = 99
    } else {
      a.spruto += spruj(s, a.cel, PRUCIE * dt)
      if (a.t >= a.napina + PRUJE) {
        s.ev.push({ typ: 'spruty', kto: a.kto, cel: a.cel })
        a.t = 99
      }
    }
  }
  s.ataki = s.ataki.filter((a) => a.t < 90)
}

export function krok(s: Gra, dt: number) {
  if (s.koniec) return
  s.t += dt
  if (!s.kot && s.t >= KOT) {
    s.kot = true
    s.ev.push({ typ: 'kot', kto: -1 })
    // Kogo już ktoś pruje, tego kot zostawia w spokoju
    s.g.forEach((_, cel) => {
      if (!s.ataki.some((a) => a.cel === cel)) s.ataki.push({ kto: -1, cel, t: 0, napina: KOT_IDZIE, spruto: 0 })
    })
  }
  s.g.forEach((p, i) => {
    if (p.bot) mysl(s, i, p.bot, dt)
    robotka(s, i, dt)
  })
  prucie(s, dt)
  if (s.t >= CZAS) {
    s.koniec = true
    s.ev.push({ typ: 'koniec', kto: -1 })
  }
}

/** Najdłuższy szalik pierwszy. */
export const miejsca = (s: Gra) => s.g.map((p, i) => ({ i, cm: p.cm })).sort((a, b) => b.cm - a.cm)
