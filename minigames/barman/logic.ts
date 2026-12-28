import type { SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

export const LANES = 4
/** Zapas ponad PLAY_MS i finał, bo zegar serwera może się lekko spóźniać. */
export const DURATION_MS = 32_000
export const PLAY_MS = 28_000
export const FINALE_MS = 2300
/** Ostatnie zamówienia: barman rzuca wtedy częściej. */
export const RUSH_MS = 6000
/** Tyle serwer czeka z oceną trafienia na uniki, które idą przez sieć. */
export const GRACE_MS = 200
/** Tyle po trafieniu gracza nie da się trafić znowu. */
export const SAFE_MS = 1000

export type Kind = 'kufel' | 'beczka' | 'precel' | 'korek' | 'taca' | 'pizza'

/** width: ile torów zajmuje, slow: ile razy dłużej jedzie od kufla, wait: ile razy dłuższa przerwa po rzucie. */
export const KINDS: Record<Kind, { width: number; slow: number; wait: number }> = {
  kufel: { width: 1, slow: 1, wait: 1 },
  beczka: { width: 2, slow: 1.1, wait: 1.15 },
  /** W połowie drogi skręca na sąsiedni tor. */
  precel: { width: 1, slow: 1.05, wait: 1 },
  korek: { width: 1, slow: 0.6, wait: 1.1 },
  /** Zostawia tylko jeden wolny tor, z brzegu. */
  taca: { width: 3, slow: 1.3, wait: 1.35 },
  /** Kto ją złapie, oddaje drużynie serce. Dla barmana to przynęta. */
  pizza: { width: 1, slow: 1, wait: 0.5 },
}
const BAG: Kind[] = ['kufel', 'kufel', 'kufel', 'beczka', 'precel', 'korek', 'taca', 'pizza']

export interface Item {
  id: number
  kind: Kind
  /** Tor, z którego rusza, i pierwszy tor, na który dojedzie. */
  start: number
  lane: number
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
  seed: number
  time: number
  items: Item[]
  thrown: number
  /** Dwie rzeczy do wyboru, jako numery z `menu`. Rzuconą zastępuje następna. */
  hand: number[]
  /** Od kiedy barman może rzucić znowu. */
  readyAt: number
  /** Wspólne serca wszystkich unikających. */
  hearts: number
  maxHearts: number
  /** Ostatnie trafienia i złapane pizze, do efektów. */
  hits: { n: number; id: string; lane: number; heal: boolean }[]
  /** Ile razy kto oberwał. */
  tally: Record<string, number>
  overAt: number | null
}

export type Input = { throw: number; fast: boolean; slot: number } | { lane: number; at: number }

/** Ile ms rzecz jedzie przez bar. */
export function travel(difficulty: number, kind: Kind, fast: boolean): number {
  return (1500 - (difficulty - 1) * 85) * KINDS[kind].slow * (fast ? 0.75 : 1)
}

/** Przerwa po rzucie. Szybki rzut kosztuje dłuższą. */
export function cooldown(difficulty: number, kind: Kind, fast: boolean, time: number): number {
  const rush = time >= PLAY_MS - RUSH_MS ? 0.7 : 1
  return (620 - (difficulty - 1) * 24) * KINDS[kind].wait * (fast ? 1.35 : 1) * rush
}

/** Tyle przed uderzeniem tor świeci na czerwono. Im trudniej, tym później. */
export const warning = (difficulty: number) => 560 - (difficulty - 1) * 22

/** Co barman ma pod ręką jako rzut numer `index`. W każdej ósemce jest wszystko, a na start zwykły kufel. */
export function menu(seed: number, index: number): Kind {
  const random = seededRandom(seed + 7919 * Math.floor(index / BAG.length))
  const bag = [...BAG]
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j]!, bag[i]!]
  }
  return index === 0 ? 'kufel' : bag[index % BAG.length]!
}

/** Skąd ruszy i gdzie dojedzie rzecz rzucona na tor `lane`. */
export function aim(kind: Kind, lane: number, index: number): { start: number; lane: number } {
  if (kind === 'precel') {
    const side = index % 2 ? 1 : -1
    const end = lane + side
    return { start: lane, lane: end < 0 || end >= LANES ? lane - side : end }
  }
  const { width } = KINDS[kind]
  const first = Math.max(0, Math.min(LANES - width, width === 3 ? (lane < 2 ? 0 : 1) : lane))
  return { start: first, lane: first }
}

const HEARTS = 2
const MORE_HEARTS = 0.18

/** Wspólna pula serc. Przy szybszych kuflach jest większa, żeby obie strony miały podobne szanse. */
export function startHearts(dodgers: number, difficulty: number): number {
  return Math.round(dodgers * (HEARTS + (difficulty - 1) * MORE_HEARTS))
}

export const covers = ({ kind, lane: first }: Pick<Item, 'kind' | 'lane'>, lane: number) =>
  lane >= first && lane < first + KINDS[kind].width

export function laneAt({ moves }: Dodger, time: number): number {
  return (moves.findLast((move) => move.at <= time) ?? moves[0]!).lane
}

function settle(state: State, item: Item): State {
  let { hearts, hits, tally } = state
  const note = (id: string, lane: number, heal: boolean) => {
    hits = [...hits, { n: (hits.at(-1)?.n ?? 0) + 1, id, lane, heal }].slice(-8)
  }
  if (item.kind === 'pizza') {
    const lucky = state.dodgers.find((dodger) => covers(item, laneAt(dodger, item.to)))
    if (!lucky) return state
    note(lucky.id, item.lane, true)
    return { ...state, hearts: Math.min(state.maxHearts, hearts + 1), hits }
  }
  const dodgers = state.dodgers.map((dodger) => {
    const lane = laneAt(dodger, item.to)
    if (hearts === 0 || item.to < dodger.safeUntil || !covers(item, lane)) return dodger
    hearts--
    note(dodger.id, lane, false)
    tally = { ...tally, [dodger.id]: (tally[dodger.id] ?? 0) + 1 }
    return { ...dodger, safeUntil: item.to + SAFE_MS }
  })
  return { ...state, dodgers, hearts, hits, tally, overAt: hearts === 0 ? state.time : null }
}

/** Kto oberwał najczęściej. Pusto, gdy nikt, a kilka osób przy remisie. */
export function mostHit(tally: Record<string, number>): { ids: string[]; count: number } {
  const count = Math.max(0, ...Object.values(tally))
  return { ids: count ? Object.keys(tally).filter((id) => tally[id] === count) : [], count }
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
      seed,
      time: 0,
      items: [],
      thrown: 0,
      hand: [0, 1],
      readyAt: 600,
      hearts,
      maxHearts: hearts,
      hits: [],
      tally: {},
      overAt: null,
    }
  },

  input(raw, playerId, input): State {
    const state = raw as State
    if (state.overAt !== null || typeof input !== 'object' || input === null) return state
    const { time, difficulty, thrown } = state

    if (state.barmen.includes(playerId)) {
      const { throw: lane, fast, slot } = input as { throw?: unknown; fast?: unknown; slot?: unknown }
      if (!isLane(lane) || time < state.readyAt - 60 || time >= PLAY_MS || (slot !== 0 && slot !== 1)) return state
      const index = state.hand[slot]!
      const kind = menu(state.seed, index)
      const quick = fast === true
      const to = time + travel(difficulty, kind, quick)
      return {
        ...state,
        items: [...state.items, { id: thrown, kind, ...aim(kind, lane, index), fast: quick, from: time, to }],
        thrown: thrown + 1,
        hand: state.hand.map((held, i) => (i === slot ? thrown + 2 : held)),
        readyAt: time + cooldown(difficulty, kind, quick, time),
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
    const due = state.items.filter((item) => item.to + GRACE_MS <= state.time).sort((a, b) => a.to - b.to)
    for (const item of due) if (state.overAt === null) state = settle(state, item)
    if (due.length) state = { ...state, items: state.items.filter((item) => !due.includes(item)) }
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
