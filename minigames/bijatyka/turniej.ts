// Turniej na serwerze: drabinka. Wygrany gra dalej o tytuł, a kto odpadł, bije się w tym czasie o niższe miejsca.

import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { mysl, nowyBot, type Bot } from './bot.ts'
import { AKCJE, pakuj, pakujEv, rozpakuj, type SpakowanaWalka } from './paczka.ts'
import { krok, nowaWalka, type Akcja, type Wejscie } from './walka.ts'

export const DURATION_MS = 60_000
/** Wszystko niżej w krokach po 1/60 s. */
export const WSTEP = 150
/** Między rundami: najpierw drabinka, potem plansza z parą. */
export const PLANSZA = 80
export const PRZERWA = 90 + PLANSZA
/** Dłuższe walki się ciągną, choćby był na nie czas. We dwoje jest tylko jedna, więc może trwać dłużej. */
const NAJDLUZEJ = 16 * 60
const POJEDYNEK = 20 * 60
const PO_WALCE = 66
const FINAL = 140
/** Tyle może trwać dogrywka na dokończenie superataku. */
const DOGRYWKA = 80
/** Sekunda zapasu na telefon, którego zegar się spóźnia. */
const OSTATNI = (DURATION_MS / 1000 - 1) * 60
/** Bez znaku z telefonu przez tyle kroków awatara prowadzi bot. */
const CISZA = 90
export const BOT = 'bot'

/** Krok, w którym ruch ma zadziałać, numer akcji i czy palec trzyma. */
export type Ruch = [k: number, akcja: number, trzyma: number]
export interface Pad {
  q: Ruch[]
  t: number
}
export interface Gracz extends Pad {
  id: string
  /** Różnica życia w ostatniej walce. */
  roznica: number
  /** Numer ostatniego ruchu, który dotarł. */
  nr: number
  /** Ile kroków przed czasem przychodzą ruchy. Po tym telefon ustawia swój zegar. */
  luz: number
  slychac: number
  /** Znak telefonu, który steruje. Widz ma inny. */
  run: string
  moc: number
  /** Tylko gdy awatara prowadzi bot. */
  bot: Bot | null
}
export interface Para extends SpakowanaWalka {
  kto: [string, string]
  /** Od tego kroku można bić. */
  od: number
  /** Krok rozstrzygnięcia, 0 gdy walka trwa. */
  kon: number
  ev: number[][]
}
export interface Mecz {
  kto: [string, string]
  /** Miejsce wygranego w `kto`, -1 gdy walka trwa. */
  wygral: number
}
export interface TState {
  k: number
  runda: number
  faza: 'walka' | 'final'
  /** Krok, w którym zaczęła się ta faza. */
  odK: number
  g: Record<string, Gracz>
  /** Kto z kim się miesza o miejsca. Pierwsza grupa gra o tytuł, następne o coraz niższe miejsca. */
  grupy: string[][]
  /** Walki o tytuł są pierwsze, w kolejności z drabinki. */
  pary: Para[]
  /** Walki o tytuł z każdej rundy. */
  drabina: Mecz[][]
  /** Przegrani, którzy weszli dalej na wolne miejsce w drabince. */
  szansa: string[]
  /** Ile kroków trwa jedna walka. */
  walka: number
  seed: number
  poziom: number
}

/** Dwie osoby to od razu finał, cztery to dwie rundy, a osiem trzy. */
export const ileRund = (osob: number) => Math.max(1, Math.ceil(Math.log2(osob)))
const osoby = (s: TState) => Object.keys(s.g).length - +(BOT in s.g)

export function dlugoscWalki(osob: number, ms = DURATION_MS) {
  const rund = ileRund(osob)
  const naBicie = (ms / 1000 - 1) * 60 - WSTEP - (rund - 1) * PRZERWA - rund * (DOGRYWKA + PO_WALCE) - FINAL
  return Math.floor(Math.min(rund === 1 ? POJEDYNEK : NAJDLUZEJ, naBicie / rund))
}

/** W dłuższej walce ciosy ważą mniej, żeby starczyło życia na więcej niż jedno combo. */
const waga = (walka: number) => Math.min(1, (500 / walka) ** 0.4)

/** Najlepsi pierwsi. */
export const tabela = (s: TState) => s.grupy.flat().map((id) => s.g[id]!)

function nowaRunda(s: TState) {
  s.runda++
  s.faza = 'walka'
  s.odK = s.k
  s.pary = s.grupy.flatMap((grupa) => {
    // Bez pary zostaje najwyżej jedna osoba na rundę i ona bije się z botem
    const kolejka = grupa.length % 2 ? [...grupa, BOT] : grupa
    return Array.from({ length: kolejka.length / 2 }, (_, i): Para => {
      const kto: [string, string] = [kolejka[i * 2]!, kolejka[i * 2 + 1]!]
      for (const id of kto) s.g[id]!.bot = null
      return { ...pakuj(nowaWalka(s.walka)), kto, od: s.k + (s.runda === 1 ? WSTEP : PRZERWA), kon: 0, ev: [] }
    })
  })
  s.drabina.push(s.pary.slice(0, Math.ceil(s.grupy[0]!.length / 2)).map(({ kto }) => ({ kto, wygral: -1 })))
}

/** Każda grupa dzieli się na tych, którzy grają o jej wyższe miejsca, i resztę. */
function awanse(s: TState) {
  const zostalo = ileRund(osoby(s)) - s.runda
  s.szansa = []
  s.grupy = s.grupy.flatMap((grupa, nr) => {
    const walki = s.pary.filter(({ kto }) => kto.some((id) => grupa.includes(id)))
    const wyzej = nr ? Math.ceil(grupa.length / 2) : 2 ** zostalo
    const wygrany = (p: Para) => p.kto[rozpakuj(p).wygral as 0 | 1]
    // Puste miejsce w drabince, także to po wygranym bocie, bierze przegrany, któremu najmniej zabrakło
    const przegrani = grupa.filter((id) => !walki.some((p) => wygrany(p) === id)).sort((a, b) => s.g[b]!.roznica - s.g[a]!.roznica)
    const dalej = Array.from({ length: Math.min(wyzej, grupa.length) }, (_, i) => {
      const p = walki[i]
      if (p && wygrany(p) !== BOT) return wygrany(p)
      const id = przegrani.shift()!
      if (!nr) s.szansa.push(id)
      return id
    })
    // Ostatnia dwójka spoza drabinki gra rewanż, bo inaczej oboje zostaliby bez pary
    if (nr && zostalo && grupa.length === 2) return [[...dalej, ...przegrani]]
    return [dalej, przegrani].filter((g) => g.length)
  })
}

export function init(players: MinigamePlayer[], difficulty: number, seed: number): TState {
  const los = seededRandom(seed)
  const ids = players.map(({ id }) => ({ id, r: los() })).sort((a, b) => a.r - b.r).map(({ id }) => id)
  const wszyscy = ids.length % 2 ? [...ids, BOT] : ids
  const g = Object.fromEntries(wszyscy.map((id): [string, Gracz] => [id, {
    id, roznica: 0, q: [], t: 0, nr: 0, luz: 3, slychac: -999, run: '', moc: 1, bot: null,
  }]))
  const s: TState = { k: 0, runda: 0, faza: 'walka', odK: 0, g, grupy: [ids], pary: [], drabina: [], szansa: [], walka: dlugoscWalki(ids.length), seed, poziom: 2 + difficulty * 0.55 }
  nowaRunda(s)
  return s
}

/** Wyjmuje z kolejki to, co ma zadziałać w kroku `k`. Najwyżej jedna akcja na krok. */
export function wejscie(p: Pad, k: number): Wejscie {
  let akcja: Akcja | null = null
  while (!akcja && p.q[0] && p.q[0][0] <= k) {
    const [, a, t] = p.q.shift()!
    akcja = AKCJE[a] ?? null
    p.t = t
  }
  return { akcja, trzyma: p.t > 0 }
}

export function input(stan: TState, id: string, ruch: unknown): TState {
  const g = stan.g[id]
  if (!g || id === BOT || typeof ruch !== 'object' || !ruch) return stan
  const { k, a, t, n, r, h } = ruch as Record<string, unknown>
  if (!Number.isInteger(k) || !Number.isInteger(n) || typeof r !== 'string') return stan
  const zapas = Math.max(-60, Math.min(60, (k as number) - stan.k))
  const nowy: Gracz = {
    ...g,
    slychac: stan.k,
    run: r.slice(0, 12),
    nr: n as number,
    // Spadek widać od razu, a poprawa przychodzi powoli
    luz: Math.round((zapas < g.luz ? zapas : g.luz + (zapas - g.luz) * 0.08) * 100) / 100,
    moc: typeof h === 'number' && h >= 0 && h <= 1 ? 1 - 0.15 * h : g.moc,
    q: [...g.q],
  }
  const akcja = Number.isInteger(a) && AKCJE[a as number] ? (a as number) : 0
  const trzyma = t ? 1 : 0
  const ostatni = nowy.q.at(-1)?.[2] ?? g.t
  if ((akcja || trzyma !== ostatni) && nowy.q.length < 12) nowy.q.push([stan.k + zapas, akcja, trzyma])
  return { ...stan, g: { ...stan.g, [id]: nowy } }
}

function rozlicz(s: TState, p: Para) {
  const { w, wygral } = rozpakuj(p)
  p.kto.forEach((id, i) => (s.g[id]!.roznica = Math.round((w[i]!.hp - w[1 - i]!.hp) * 10) / 10))
  const mecz = s.drabina.at(-1)!.find(({ kto }) => kto === p.kto || kto.join() === p.kto.join())
  if (mecz) mecz.wygral = wygral
}

function jeden(s: TState) {
  s.k++
  if (s.faza === 'final') return
  s.pary.forEach((p, nr) => {
    p.ev = p.ev.filter(([k]) => k! > s.k - 36)
    if (s.k < p.od) return
    const walka = rozpakuj(p)
    const wej = p.kto.map((id, i) => {
      const g = s.g[id]!
      if (id !== BOT && s.k - g.slychac < CISZA) {
        g.bot = null
        return wejscie(g, s.k)
      }
      g.q = []
      g.bot ??= nowyBot()
      const ruch = mysl(walka, i as 0 | 1, g.bot, s.poziom, seededRandom(s.seed + s.k * 97 + nr * 13 + i))
      g.t = ruch.trzyma ? 1 : 0
      return ruch
    }) as [Wejscie, Wejscie]
    p.kto.forEach((id, i) => (walka.w[i]!.moc = s.g[id]!.moc * waga(s.walka)))
    krok(walka, wej)
    if (!walka.koniec && s.k >= p.od + s.walka + DOGRYWKA) {
      walka.koniec = true
      const [a, b] = walka.w
      walka.wygral = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1
      walka.ev.push({ typ: 'koniec', kto: 0, x: 0, y: 0, sila: 0 })
    }
    // Dalej idzie dokładnie jedna osoba, więc remis rozstrzyga los
    if (walka.koniec && walka.wygral < 0) walka.wygral = (p.kto.includes(BOT) ? 1 - p.kto.indexOf(BOT) : (s.seed + nr) & 1) as 0 | 1
    Object.assign(p, pakuj(walka))
    for (const e of walka.ev) p.ev.push(pakujEv(e, s.k))
    if (walka.koniec && !p.kon) {
      p.kon = s.k
      rozlicz(s, p)
    }
  })
  if (!s.pary.every((p) => p.kon && s.k >= p.kon + PO_WALCE)) return
  awanse(s)
  if (s.runda < ileRund(osoby(s))) return nowaRunda(s)
  s.faza = 'final'
  s.odK = s.k
}

export function tick(stan: TState, dtMs: number): TState {
  const s = structuredClone(stan)
  for (let i = Math.round((dtMs * 60) / 1000); i > 0; i--) jeden(s)
  return s
}

export function scores(s: TState): Record<string, number> | null {
  if (s.k < OSTATNI && !(s.faza === 'final' && s.k >= s.odK + FINAL)) return null
  return Object.fromEntries(tabela(s).map((g, i, wszyscy) => [g.id, wszyscy.length - i]))
}
