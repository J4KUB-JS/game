import type { MinigamePlayer, SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

export const DURATION_MS = 37_500
/** W tej chwili wybucha każdy shaker, który ktoś trzyma. Ten w locie wybucha po złapaniu. */
export const PLAY_MS = 31_000
const OVERTIME_MS = 3000
const FINALE_MS = 2600

export const BOOM_LOSS = 80
export const BOUNCE_BONUS = 10
/** Każde odbicie grzeje shaker, więc długa wymiana to coraz większe ryzyko. */
const BOUNCE_HEAT = 350
/** Nowy shaker wjeżdża tyle po wybuchu. */
const REFILL_MS = 1000
/** Pod sam koniec nowych już nie ma. */
const LAST_REFILL = PLAY_MS - 2500
/** Tyle spóźnienia przez sieć serwer jeszcze uznaje. */
export const LATE_MS = 200
/** Po za wczesnym stuknięciu shaker klei się do rąk. */
const STICKY_MS = 1100

export interface Shaker {
  n: number
  /** Kto go trzyma albo do kogo leci. null: czeka na nową dostawę. */
  to: string | null
  /** Kto rzucił. null: przyjechał z baru i nie da się go odbić. */
  from: string | null
  start: number
  land: number
  /** Jak długo go już trzymano. Gdy przekroczy lont, wybucha. */
  heat: number
  /** Punkty zebrane w tym trzymaniu. Trafiają do gracza dopiero po podaniu. */
  pot: number
  /** Wcześniej nie da się go oddać. */
  lock: number
  /** Podanie zlecone za wcześnie: poleci samo, gdy tylko się da. */
  queued: string | null
  /** Odbity: po dolocie od razu wraca. */
  back: boolean
  early: boolean
  rally: number
  refillAt: number
}

export interface Hand {
  id: string
  team: number
  points: number
  booms: number
  /** Utrudnienie lidera: w jego rękach shaker grzeje się szybciej. */
  handicap: number
}

export interface News {
  n: number
  kind: 'boom' | 'pass' | 'bounce' | 'early'
  id: string
  to: string | null
  points: number
}

export interface State {
  time: number
  difficulty: number
  seed: number
  count: number
  hands: Hand[]
  shakers: Shaker[]
  /** Ostatnie zdarzenia, żeby telefon wiedział, co zagrać i pokazać. */
  news: News[]
  overAt: number | null
}

export type Input = { pass: string } | { tap: true; at: number } | { handicap: number }

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** Najdłuższy możliwy lont. Prawdziwy jest losowy i nikt go nie widzi. */
export const longestFuse = (difficulty: number) => 9200 - difficulty * 390
export const fuseOf = (difficulty: number, seed: number, n: number) =>
  longestFuse(difficulty) * (0.4 + seededRandom(seed + n * 7919)() * 0.6)
/** Od 0 do 1: jak bardzo shaker jest rozgrzany. */
export const heatOf = (shaker: Shaker, difficulty: number) => Math.min(1, shaker.heat / longestFuse(difficulty))
/** Punkty na sekundę. Gorący płaci pięć razy lepiej niż zimny. */
export const payOf = (heat: number) => 14 + 62 * heat * heat

/** Każde odbicie leci szybciej, więc wymiana kiedyś musi się skończyć. */
export const flightMs = (difficulty: number, rally: number) => Math.max(110, (820 - difficulty * 24) * 0.84 ** rally)
/** Tyle przed dolotem można odbić. */
export const windowMs = (difficulty: number, flight: number) => Math.min(flight * 0.55, 340 - difficulty * 14)
/** Tyle trzeba potrzymać, zanim się poda. */
export const holdMs = (difficulty: number) => 450 + difficulty * 25

export const shakersFor = (players: number) => Math.max(1, Math.floor(players / 2))
export const isFree = ({ shakers }: State, id: string) => !shakers.some(({ to }) => to === id)
export const holds = (shaker: Shaker, id: string, time: number) => shaker.to === id && shaker.land <= time
export const teamPoints = (hands: Hand[], team: number) =>
  hands.reduce((sum, hand) => sum + (hand.team === team ? hand.points : 0), 0)

/** Robocza kopia, którą wolno zmieniać. */
const copy = (state: State): State => ({
  ...state,
  hands: state.hands.map((hand) => ({ ...hand })),
  shakers: state.shakers.map((shaker) => ({ ...shaker })),
  news: [...state.news],
})
function tell(state: State, news: Omit<News, 'n'>) {
  state.news = [...state.news.slice(-7), { ...news, n: ++state.count }]
}

/** Puszcza shaker w powietrze i wypłaca to, co się w nim uzbierało. */
function toss(state: State, shaker: Shaker, target: string, bounce: boolean) {
  const hand = state.hands.find(({ id }) => id === shaker.to)!
  const points = Math.round(shaker.pot) + (bounce ? BOUNCE_BONUS : 0)
  hand.points += points
  tell(state, { kind: bounce ? 'bounce' : 'pass', id: hand.id, to: target, points })
  shaker.rally = bounce ? shaker.rally + 1 : 0
  if (bounce) shaker.heat += BOUNCE_HEAT
  send(state, shaker, hand.id, target, flightMs(state.difficulty, shaker.rally))
}
function send(state: State, shaker: Shaker, from: string | null, to: string, flight: number) {
  Object.assign(shaker, { from, to, start: state.time, land: state.time + flight, pot: 0, queued: null, back: false, early: false })
  shaker.lock = shaker.land + holdMs(state.difficulty)
}

/** Do kogo wraca odbity: do rzucającego, a gdy ma zajęte ręce, do najbogatszego z wolnych. */
function returnTo(state: State, shaker: Shaker): string | null {
  if (shaker.from && isFree(state, shaker.from)) return shaker.from
  const free = state.hands.filter(({ id }) => id !== shaker.to && isFree(state, id))
  return free.sort((a, b) => b.points - a.points)[0]?.id ?? null
}

function explode(state: State, shaker: Shaker) {
  const hand = state.hands.find(({ id }) => id === shaker.to)!
  const lost = Math.min(BOOM_LOSS, hand.points)
  hand.points -= lost
  hand.booms++
  tell(state, { kind: 'boom', id: hand.id, to: null, points: 0 - lost })
  Object.assign(shaker, { to: null, from: null, pot: 0, heat: 0, queued: null, back: false, rally: 0, refillAt: state.time + REFILL_MS })
}

/** Nowy shaker dostaje ten, kto ma najmniej punktów: dla niego to szansa, a nie kara. */
function refill(state: State, shaker: Shaker) {
  const free = state.hands.filter(({ id }) => isFree(state, id))
  const poorest = free.sort((a, b) => a.points - b.points || a.booms - b.booms)[0]
  if (!poorest) return
  shaker.n = ++state.count
  send(state, shaker, null, poorest.id, 700)
}

export const server = {
  init(players: MinigamePlayer[], difficulty: number, seed: number): State {
    const count = shakersFor(players.length)
    const first = Math.floor(seededRandom(seed)() * players.length)
    const state: State = {
      time: 0,
      difficulty,
      seed,
      count: 0,
      hands: players.map(({ id, team }) => ({ id, team, points: 0, booms: 0, handicap: 0 })),
      shakers: Array.from({ length: count }, () => ({
        n: 0, to: null, from: null, start: 0, land: 0, heat: 0, pot: 0, lock: 0, queued: null, back: false, early: false, rally: 0, refillAt: 0,
      })),
      news: [],
      overAt: null,
    }
    // Pierwsze shakery trafiają w losowe miejsca, równo rozłożone przy stole.
    state.shakers.forEach((shaker, i) => {
      shaker.n = ++state.count
      send(state, shaker, null, players[(first + Math.floor((i * players.length) / count)) % players.length]!.id, 1000)
    })
    return state
  },

  input(raw: unknown, playerId: string, input: unknown): State {
    const old = raw as State
    if (old.overAt !== null || !input || typeof input !== 'object') return old
    const { pass, tap, at, handicap } = input as Record<string, unknown>
    const state = copy(old)
    const hand = state.hands.find(({ id }) => id === playerId)
    if (!hand) return old
    if (isNumber(handicap)) {
      hand.handicap = clamp(handicap, 0, 1)
      return state
    }
    const shaker = state.shakers.find(({ to }) => to === playerId)
    if (!shaker) return old

    if (tap === true && isNumber(at)) {
      const { time } = state
      if (!shaker.from || shaker.early || shaker.back || time > shaker.land + LATE_MS) return old
      const when = clamp(at, time - 500, time + 500)
      if (when > shaker.land + 60) return old
      if (when < shaker.land - windowMs(state.difficulty, shaker.land - shaker.start)) {
        shaker.early = true
        shaker.lock = shaker.land + STICKY_MS
        tell(state, { kind: 'early', id: playerId, to: null, points: 0 })
      } else shaker.back = true
      return state
    }

    if (typeof pass !== 'string' || pass === playerId || state.time < shaker.land || state.time >= PLAY_MS) return old
    if (!state.hands.some(({ id }) => id === pass) || !isFree(state, pass)) return old
    if (state.time < shaker.lock) shaker.queued = pass
    else toss(state, shaker, pass, false)
    return state
  },

  tick(raw: unknown, dtMs: number): State {
    const state = copy(raw as State)
    state.time += dtMs
    if (state.overAt !== null) return state
    const { time } = state
    for (const shaker of state.shakers) {
      if (shaker.to === null) {
        if (time >= shaker.refillAt && time < LAST_REFILL) refill(state, shaker)
        continue
      }
      if (time < shaker.land) continue
      if (shaker.back) {
        shaker.back = false
        const target = returnTo(state, shaker)
        if (target) {
          toss(state, shaker, target, true)
          continue
        }
      }
      const hand = state.hands.find(({ id }) => id === shaker.to)!
      const held = Math.min(dtMs, time - shaker.land)
      shaker.heat += held * (1 + hand.handicap * 0.5)
      shaker.pot += (payOf(heatOf(shaker, state.difficulty)) * held) / 1000
      if (time < shaker.land + LATE_MS) continue
      if (time >= PLAY_MS || shaker.heat >= fuseOf(state.difficulty, state.seed, shaker.n)) explode(state, shaker)
      else if (shaker.queued && time >= shaker.lock) {
        if (isFree(state, shaker.queued)) toss(state, shaker, shaker.queued, false)
        else shaker.queued = null
      }
    }
    const quiet = state.shakers.every(({ to }) => to === null)
    if (time >= PLAY_MS + OVERTIME_MS || (time >= PLAY_MS + 900 && quiet)) state.overAt = time
    return state
  },

  scores(raw: unknown): Record<string, number> | null {
    const { time, hands, overAt } = raw as State
    if (time < (overAt ?? PLAY_MS + OVERTIME_MS) + FINALE_MS) return null
    return Object.fromEntries(hands.map(({ id, team }) => [id, teamPoints(hands, team)]))
  },
} satisfies SharedLogic
