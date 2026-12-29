// Turniej na serwerze: trzy rundy, w każdej wszyscy walczą naraz w parach.

import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { mysl, nowyBot, type Bot } from './bot.ts'
import { AKCJE, pakuj, pakujEv, rozpakuj, type SpakowanaWalka } from './paczka.ts'
import { krok, nowaWalka, type Akcja, type Wejscie } from './walka.ts'

export const DURATION_MS = 40_000
export const RUNDY = 3
/** Wszystko niżej w krokach po 1/60 s. */
export const WSTEP = 150
export const PRZERWA = 80
export const WALKA = 500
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
  /** Punkty za walki: 2 za wygraną, 1 za remis. */
  pkt: number
  /** Suma różnic życia ze wszystkich walk. */
  roznica: number
  rywale: string[]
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
export interface TState {
  k: number
  runda: number
  faza: 'walka' | 'final'
  /** Krok, w którym zaczęła się ta faza. */
  odK: number
  g: Record<string, Gracz>
  pary: Para[]
  seed: number
  poziom: number
}

/** Najlepsi pierwsi. */
export const tabela = (s: TState) =>
  Object.values(s.g).filter((g) => g.id !== BOT).sort((a, b) => b.pkt - a.pkt || b.roznica - a.roznica)

/** Wygrani na wygranych, bez powtórek, o ile się da. Bot trafia do kogoś, kto jeszcze z nim nie walczył. */
export function dobierz(gracze: Gracz[]): [string, string][] {
  let najlepsze: [string, string][] = []
  let koszt = Infinity
  const szukaj = (zostali: Gracz[], pary: [string, string][], suma: number) => {
    if (suma >= koszt) return
    const [a, ...reszta] = zostali
    if (!a) {
      najlepsze = pary
      koszt = suma
      return
    }
    reszta.forEach((b, i) => {
      const powtorki = a.rywale.filter((id) => id === b.id).length
      // Bot nie ma swojego miejsca w tabeli: najchętniej bierze najsłabszego
      const roznica = a.id === BOT || b.id === BOT ? 0.3 * Math.min(a.id === BOT ? 9 : a.pkt, b.id === BOT ? 9 : b.pkt) : (a.pkt - b.pkt) ** 2
      szukaj(reszta.filter((_, j) => j !== i), [...pary, [a.id, b.id]], suma + powtorki * 100 + roznica + i * 0.001)
    })
  }
  szukaj(gracze, [], 0)
  return najlepsze
}

function nowaRunda(s: TState) {
  s.runda++
  s.faza = 'walka'
  s.odK = s.k
  const bot = s.g[BOT]
  const kolejka = [...tabela(s), ...(bot ? [bot] : [])]
  s.pary = dobierz(kolejka).map((kto) => {
    const w = nowaWalka(WALKA)
    kto.forEach((id, i) => {
      const g = s.g[id]!
      g.bot = null
      g.rywale.push(kto[1 - i]!)
      w.w[i]!.moc = g.moc
    })
    return { ...pakuj(w), kto, od: s.k + (s.runda === 1 ? WSTEP : PRZERWA), kon: 0, ev: [] }
  })
}

export function init(players: MinigamePlayer[], difficulty: number, seed: number): TState {
  const los = seededRandom(seed)
  const ids = players.map(({ id }) => ({ id, r: los() })).sort((a, b) => a.r - b.r).map(({ id }) => id)
  if (ids.length % 2) ids.push(BOT)
  const g = Object.fromEntries(ids.map((id): [string, Gracz] => [id, {
    id, pkt: 0, roznica: 0, rywale: [], q: [], t: 0, nr: 0, luz: 3, slychac: -999, run: '', moc: 1, bot: null,
  }]))
  const s: TState = { k: 0, runda: 0, faza: 'walka', odK: 0, g, pary: [], seed, poziom: 2 + difficulty * 0.55 }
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
  p.kto.forEach((id, i) => {
    const g = s.g[id]!
    g.pkt += wygral < 0 ? 1 : wygral === i ? 2 : 0
    g.roznica = Math.round((g.roznica + w[i]!.hp - w[1 - i]!.hp) * 10) / 10
  })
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
    p.kto.forEach((id, i) => (walka.w[i]!.moc = s.g[id]!.moc))
    krok(walka, wej)
    if (!walka.koniec && s.k >= p.od + WALKA + DOGRYWKA) {
      walka.koniec = true
      const [a, b] = walka.w
      walka.wygral = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1
      walka.ev.push({ typ: 'koniec', kto: 0, x: 0, y: 0, sila: 0 })
    }
    Object.assign(p, pakuj(walka))
    for (const e of walka.ev) p.ev.push(pakujEv(e, s.k))
    if (walka.koniec && !p.kon) {
      p.kon = s.k
      rozlicz(s, p)
    }
  })
  if (!s.pary.every((p) => p.kon && s.k >= p.kon + PO_WALCE)) return
  // We dwoje gra się do dwóch wygranych
  const wszyscy = tabela(s)
  const rozstrzygniete = wszyscy.length === 2 && wszyscy[0]!.pkt - wszyscy[1]!.pkt > 2 * (RUNDY - s.runda)
  if (s.runda < RUNDY && !rozstrzygniete) return nowaRunda(s)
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
  // Najpierw wygrane walki, przy równych różnica życia
  return Object.fromEntries(tabela(s).map((g) => [g.id, g.pkt * 1000 + g.roznica]))
}
