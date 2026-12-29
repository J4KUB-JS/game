import { seededRandom } from '../../src/shared/random.ts'
import { torOf, VM } from './tor.ts'
import type { Kaluza, Przedmiot, State, Strzal, Wozek, Zdarzenie } from './typy.ts'

/** Stan serwera: do wspólnego dochodzi licznik kałuż z toru, które już widać. */
export interface Stan extends State {
  stale: number
}

/** Po tylu ms ciszy telefonu wózek jedzie sam. */
export const CISZA_MS = 900
/** Od tylu sekund przed trafieniem strzał już nie skręca, więc odbicie w bok ratuje. */
const LOCK_S = 0.8
/** Tyle serwer czeka ponad `eta` na odpowiedź telefonu, który jest celem. */
const ANSWER_S = 1.5
/** Kapsel szuka celu najwyżej tak daleko z przodu, a prosto leci tyle sekund. */
const RANGE = 160
const STRAIGHT_S = 1.6
/** Rozlane piwo wysycha po tylu sekundach. */
const DRY_S = 16
/** Kałuże z toru pokazujemy z takim wyprzedzeniem, dalej niż sięga widok. Wszystkie naraz tylko pchałyby stan. */
const VIEW = 220
const KEEP_EVENTS = 7

export const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Trudność od 0 do 1. */
export const hardOf = (state: State) => (state.hard - 1) / 9

/** Losowanie, którego licznik leży w stanie, więc te same ruchy dają tę samą grę. */
export function los(state: State): number {
  const r = seededRandom(state.rng)()
  state.rng = (state.rng + 0x6d2b79f5) >>> 0
  return r
}

/** Od pierwszego do ostatniego: najpierw ci na mecie, potem po drodze. */
export function kolejnosc<W extends Wozek>(k: W[]): W[] {
  return [...k].sort((a, b) => (b.done ? 1e6 - b.done : b.d) - (a.done ? 1e6 - a.done : a.d))
}

const TORBA: [Przedmiot, number][][] = [
  // Pierwszy dostaje obronę, środek walkę, ogon doganianie.
  [
    ['piwo', 0.7],
    ['kebab', 1],
  ],
  [
    ['kapsel', 0.45],
    ['piwo', 0.75],
    ['kebab', 1],
  ],
  [
    ['kapsel', 0.45],
    ['kebab', 0.85],
    ['ochrona', 0.93],
    ['piwo', 1],
  ],
  [
    ['kebab', 0.6],
    ['ochrona', 0.82],
    ['kapsel', 1],
  ],
]

/** Co jest w torbie dla miejsca `place` z `of`; `r` to los od 0 do 1. */
export function losuj(place: number, of: number, r: number): Przedmiot {
  const back = of > 1 ? ((place - 1) / (of - 1)) * 7 : 0
  const bag = TORBA[back < 0.5 ? 0 : back < 2.5 ? 1 : back < 4.5 ? 2 : 3]!
  return bag.find(([, till]) => r < till)?.[0] ?? 'kebab'
}

export function oglos(state: State, ev: Omit<Zdarzenie, 'n'>) {
  state.ev = [...state.ev, { n: state.nr++, ...ev }].slice(-KEEP_EVENTS)
}

/** Kałuże na całym wyścigu, na obu okrążeniach w tych samych miejscach, więc drugie można przewidzieć. */
export function kaluzyToru(seed: number, hard: number): Kaluza[] {
  const count = Math.round(hard * 14)
  const { N, LAPS, PAD, JUMP } = torOf(seed)
  const random = seededRandom(seed ^ 0x5eed)
  const from = 105
  const room = (N - from - 20) / Math.max(1, count)
  const lap = Array.from({ length: count }, (_, i) => {
    // Każda ma swój kawałek toru, więc dwie obok siebie nigdy nie zagrodzą jezdni.
    const d = Math.round(from + (i + 0.2 + random() * 0.6) * room)
    let x = Math.round((random() * 1.4 - 0.7) * 100) / 100
    const pad = PAD.find(([at, side]) => Math.abs(at - d) < 14 && Math.abs(side - x) < 0.6)
    if (pad) x = -pad[1]
    return { d, x }
  }).filter(({ d }) => !JUMP.some((at) => d > at - 5 && d < at + 45))
  return Array.from({ length: LAPS }, (_, n) => lap.map(({ d, x }) => ({ d: d + n * N, x: x + 0 })))
    .flat()
    .map((spot, i) => ({ id: i + 1, ...spot, by: '', t: 0 }))
}

/** Odsłania kałuże przed czołówką, a sprząta wyschnięte i te, które minęli już wszyscy. */
export function pilnujKaluz(state: Stan, all: Kaluza[]) {
  const racing = state.k.filter((k) => !k.done).map((k) => k.d)
  const lead = Math.max(...racing)
  const tail = Math.min(...racing)
  while (state.stale < all.length && all[state.stale]!.d < lead + VIEW) state.mud.push(all[state.stale++]!)
  state.mud = state.mud.filter((mud) => mud.d > tail - 8 && (mud.by === '' || state.ms / 1000 - mud.t < DRY_S))
}

export function rozlej(state: State, k: Wozek) {
  state.mud.push({ id: state.nr++, d: k.d - 3.2, x: k.x, by: k.id, t: state.ms / 1000 })
  oglos(state, { typ: 'rozlane', id: k.id, by: k.id })
}

/** Bączek wózka, który prowadzi serwer. */
export function wywroc(state: State, k: Wozek, by: string, czym: Przedmiot): boolean {
  if (k.safe > 0 || k.done) return false
  Object.assign(k, { spin: 1, safe: 2.4, drift: 0, charge: 0, boost: 0 })
  oglos(state, { typ: 'trafiony', id: k.id, by, czym })
  return true
}

export function strzel(state: State, k: Wozek, kind: Strzal['kind'], to: Wozek | null) {
  const gap = to ? Math.max(0, to.d - k.d) : 0
  const human = to && !to.bot
  // Człowiek dostaje czas na unik, a gdy cel jest daleko, strzał i tak ma zdążyć przed metą.
  const eta = !to ? 0 : human ? clamp(gap / 45, mix(1.5, 1.15, hardOf(state)), 4) : clamp(gap / (kind === 'kapsel' ? 60 : 75), 0.35, 4)
  state.shots.push({ id: state.nr++, kind, by: k.id, to: to?.id ?? '', d: k.d + 2, x: k.x, t: 0, eta })
  oglos(state, { typ: 'strzal', id: to?.id ?? '', by: k.id, czym: kind })
  // Boty nie dokładają się do strzału, który już leci.
  const link = human ? state.gracze[to.id] : undefined
  if (link) link.spokoj = Math.max(link.spokoj, 4000)
}

const nearest = (list: Wozek[]) => list.reduce<Wozek | null>((best, o) => (!best || o.d < best.d ? o : best), null)

/** W kogo celuje gracz. Najpierw ludzie, bo o to chodzi przy stole. */
export function cel(state: State, k: Wozek, kind: Strzal['kind']): Wozek | null {
  const others = state.k.filter((o) => o !== k && !o.done)
  const people = others.filter((o) => !o.bot)
  const ahead = others.filter((o) => o.d > k.d)
  if (kind === 'kapsel') {
    const near = ahead.filter((o) => o.d - k.d < RANGE)
    return nearest(near.filter((o) => !o.bot)) ?? nearest(near)
  }
  const leader = kolejnosc(people)[0] ?? null
  if (leader && leader.d > k.d) return leader
  return nearest(ahead) ?? leader
}

/** Strzały lecą i trafiają boty. O trafieniu człowieka decyduje jego telefon, tu czekamy na odpowiedź. */
export function lecaStrzaly(state: State, dt: number) {
  const gone = new Set<number>()
  for (const shot of state.shots) {
    const from = shot.d
    const to = state.k.find((k) => k.id === shot.to)
    shot.t += dt
    if (!to) {
      shot.d += 115 * dt
      if (shot.t > STRAIGHT_S) gone.add(shot.id)
    } else {
      const left = shot.eta - shot.t
      if (left > 0) {
        // Znika dokładnie tyle odstępu, żeby dolecieć w zapowiedzianej chwili.
        shot.d += to.v * dt
        shot.d += (to.d - shot.d) * Math.min(1, dt / (left + dt))
        if (left > LOCK_S || to.bot) shot.x += (to.x - shot.x) * Math.min(1, dt * (shot.kind === 'kapsel' ? 6 : 9))
      } else shot.d += (VM + 30) * dt
      if (to.done || left < -ANSWER_S) gone.add(shot.id)
      else if (to.bot && left <= 0) {
        gone.add(shot.id)
        const rams = to.boost > 0 && to.top > 80
        if (rams || !wywroc(state, to, shot.by, shot.kind)) oglos(state, { typ: 'uciekl', id: to.id, by: shot.by, czym: shot.kind })
      }
    }
    // Kapsel, który nie goni człowieka, trafia też bota po drodze.
    if (shot.kind !== 'kapsel' || gone.has(shot.id) || (to && !to.bot)) continue
    const struck = state.k.find(
      (k) => k.bot && k.id !== shot.by && k.d >= from - 0.8 && k.d <= shot.d + 0.8 && Math.abs(k.x - shot.x) < 0.3,
    )
    if (struck && wywroc(state, struck, shot.by, shot.kind)) gone.add(shot.id)
  }
  state.shots = state.shots.filter((shot) => !gone.has(shot.id))
}
