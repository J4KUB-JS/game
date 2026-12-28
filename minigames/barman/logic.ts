import type { SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

export const LANES = 4
/** Zapas ponad PLAY_MS i finał, bo zegar serwera może się lekko spóźniać. */
export const DURATION_MS = 32_000
export const PLAY_MS = 28_000
export const FINALE_MS = 1300
/** Ostatnie zamówienia: barman rzuca wtedy częściej. */
export const RUSH_MS = 6000
/** Tyle serwer czeka z oceną kufla na uniki, które idą przez sieć. */
export const GRACE_MS = 200
/** Tyle po trafieniu gracza nie da się trafić znowu. */
export const SAFE_MS = 1000
/** Co który rzut to beczka na dwa tory. */
export const BARREL_EVERY = 5

export interface Mug {
  id: number
  /** Beczka zajmuje też następny tor. */
  lane: number
  barrel: boolean
  fast: boolean
  /** Kiedy ruszył i kiedy dojedzie do graczy. */
  from: number
  to: number
}

export interface Dodger {
  id: string
  /** Ostatnie skoki, żeby dało się sprawdzić, gdzie gracz stał chwilę temu. */
  moves: { at: number; lane: number }[]
  safeUntil: number
}

export interface State {
  /** Zwykle jeden. Lista, żeby każdy z drużyny 0 zawsze dostał wynik. */
  barmen: string[]
  dodgers: Dodger[]
  difficulty: number
  time: number
  mugs: Mug[]
  thrown: number
  /** Od kiedy barman może rzucić znowu. */
  readyAt: number
  /** Wspólne serca wszystkich unikających. */
  hearts: number
  maxHearts: number
  /** Ostatnie trafienia, do efektów. */
  hits: { n: number; id: string; lane: number }[]
  overAt: number | null
}

export type Input = { throw: number; fast: boolean } | { lane: number; at: number }

/** Ile ms kufel jedzie przez bar. */
export function travel(difficulty: number, fast: boolean): number {
  return (1700 - (difficulty - 1) * 90) * (fast ? 0.7 : 1)
}

/** Przerwa po rzucie. Szybki rzut kosztuje dłuższą. */
export function cooldown(difficulty: number, fast: boolean, time: number): number {
  const rush = time >= PLAY_MS - RUSH_MS ? 0.7 : 1
  return (720 - (difficulty - 1) * 30) * (fast ? 1.4 : 1) * rush
}

/** Wspólna pula serc. Przy szybszych kuflach jest większa, żeby obie strony miały podobne szanse. */
export function startHearts(dodgers: number, difficulty: number): number {
  return Math.round(dodgers * (3.2 + (difficulty - 1) * 0.15))
}

export const isBarrel = (thrown: number) => thrown % BARREL_EVERY === BARREL_EVERY - 1
export const covers = (mug: Mug, lane: number) => lane === mug.lane || (mug.barrel && lane === mug.lane + 1)

export function laneAt({ moves }: Dodger, time: number): number {
  return (moves.findLast((move) => move.at <= time) ?? moves[0]!).lane
}

function settle(state: State, mug: Mug): State {
  let { hearts, hits } = state
  const dodgers = state.dodgers.map((dodger) => {
    const lane = laneAt(dodger, mug.to)
    if (hearts === 0 || mug.to < dodger.safeUntil || !covers(mug, lane)) return dodger
    hearts--
    hits = [...hits, { n: (hits.at(-1)?.n ?? 0) + 1, id: dodger.id, lane }].slice(-8)
    return { ...dodger, safeUntil: mug.to + SAFE_MS }
  })
  return { ...state, dodgers, hearts, hits, overAt: hearts === 0 ? state.time : null }
}

const isLane = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) < LANES

export const server = {
  init(players, difficulty, seed): State {
    const random = seededRandom(seed)
    const rest = players.filter((player) => player.team !== 0)
    const hearts = startHearts(rest.length, difficulty)
    return {
      barmen: players.filter((player) => player.team === 0).map(({ id }) => id),
      dodgers: rest.map(({ id }) => ({ id, moves: [{ at: 0, lane: Math.floor(random() * LANES) }], safeUntil: 0 })),
      difficulty,
      time: 0,
      mugs: [],
      thrown: 0,
      readyAt: 600,
      hearts,
      maxHearts: hearts,
      hits: [],
      overAt: null,
    }
  },

  input(raw, playerId, input): State {
    const state = raw as State
    if (state.overAt !== null || typeof input !== 'object' || input === null) return state
    const { time, difficulty, thrown } = state

    if (state.barmen.includes(playerId)) {
      const { throw: lane, fast } = input as { throw?: unknown; fast?: unknown }
      if (!isLane(lane) || time < state.readyAt - 60 || time >= PLAY_MS) return state
      const barrel = isBarrel(thrown)
      const mug: Mug = {
        id: thrown,
        lane: barrel ? Math.min(lane, LANES - 2) : lane,
        barrel,
        fast: fast === true,
        from: time,
        to: time + travel(difficulty, fast === true),
      }
      return {
        ...state,
        mugs: [...state.mugs, mug],
        thrown: thrown + 1,
        readyAt: time + cooldown(difficulty, mug.fast, time),
      }
    }

    const { lane, at } = input as { lane?: unknown; at?: unknown }
    if (!isLane(lane) || !Number.isFinite(at)) return state
    return {
      ...state,
      dodgers: state.dodgers.map((dodger) => {
        if (dodger.id !== playerId) return dodger
        // Liczy się chwila skoku na telefonie gracza, ale cofnąć się można tylko o czas podróży przez sieć.
        const last = dodger.moves.at(-1)!
        const when = Math.max(last.at, time - GRACE_MS, Math.min(time, at as number))
        // Zostają skoki z ostatniej sekundy i jeden wcześniejszy, od którego gracz tam stoi.
        const old = dodger.moves.findLastIndex((move) => move.at <= time - 1000)
        return { ...dodger, moves: [...dodger.moves.slice(Math.max(0, old)), { at: when, lane }] }
      }),
    }
  },

  tick(raw, dtMs): State {
    let state = raw as State
    state = { ...state, time: state.time + dtMs }
    if (state.overAt !== null) return state
    const due = state.mugs.filter((mug) => mug.to + GRACE_MS <= state.time).sort((a, b) => a.to - b.to)
    for (const mug of due) if (state.overAt === null) state = settle(state, mug)
    if (due.length) state = { ...state, mugs: state.mugs.filter((mug) => !due.includes(mug)) }
    return state.overAt === null && state.time >= PLAY_MS ? { ...state, overAt: state.time } : state
  },

  /** Barman wygrywa tylko wtedy, gdy zbije wszystkie serca. Reszta dostaje tyle, ile serc zostało. */
  scores(raw) {
    const { overAt, time, barmen, dodgers, hearts } = raw as State
    if (overAt === null || time < overAt + FINALE_MS) return null
    return Object.fromEntries([
      ...barmen.map((id) => [id, hearts === 0 ? 1 : 0]),
      ...dodgers.map(({ id }) => [id, hearts]),
    ])
  },
} satisfies SharedLogic
