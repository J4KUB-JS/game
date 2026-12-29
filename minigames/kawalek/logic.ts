import type { MinigamePlayer, SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

export const DURATION_MS = 38_500
/** Ostatni rząd dojeżdża do kreski najpóźniej w tej chwili. */
const PLAY_MS = 33_000
const OVER_MS = 34_500
const FINALE_MS = 3000
/** Pierwszy rząd dojeżdża do kreski po takim czasie. */
const FIRST_MS = 2200

export const LANES = 4
/** Ile rzędów widać i jak daleko od góry jest kreska, w rzędach. */
export const VIEW = 4.4
export const LINE = 3.2
/** Stuknięcie tak blisko kreski, w rzędach, jest idealne. */
const PERFECT = 0.42
/** Co tyle trafień z rzędu rośnie mnożnik. */
export const STEP = 20
export const MAX_MULT = 5
/** Tyle spóźnienia przez sieć serwer jeszcze uznaje. */
const LATE_MS = 700

/** full: pełny kufel, gold: premia, empty: pusty, którego nie wolno stuknąć. */
export type Kind = 'full' | 'gold' | 'empty'
export interface Tile {
  row: number
  lane: number
  /** Ile rzędów zajmuje. Powyżej 1 trzeba przytrzymać. */
  len: number
  kind: Kind
}
export interface Chart {
  tiles: Tile[]
  /** Kiedy który rząd jest na kresce. */
  times: number[]
}

export interface Hand {
  id: string
  team: number
  points: number
  streak: number
  /** Trafione kufle. Przytrzymany do końca ma też wpis `-numer - 1`. */
  done: number[]
  /** Pierwszy kufel, który jeszcze nie zjechał z ekranu. */
  passed: number
  /** Do tej chwili ekran jest zacięty po pomyłce. */
  stun: number
}

export interface State {
  time: number
  difficulty: number
  seed: number
  hands: Hand[]
  over: boolean
}

/** `at` to czas gry na telefonie w chwili dotyku. Dzięki niemu serwer liczy to samo co telefon. */
export type Input = { hit: number; at: number } | { held: number; at: number } | { miss: number; at: number }

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** Odstęp między rzędami w ms: na starcie gry i na końcu. */
export const tempo = (difficulty: number): [slow: number, fast: number] => [670 - difficulty * 30, 450 - difficulty * 26]

export function makeChart(difficulty: number, seed: number): Chart {
  const random = seededRandom(seed)
  const [slow, fast] = tempo(difficulty)
  const times: number[] = []
  for (let at = FIRST_MS; at <= PLAY_MS; ) {
    times.push(at)
    at += slow + (fast - slow) * ((at - FIRST_MS) / (PLAY_MS - FIRST_MS))
  }
  const tiles: Tile[] = []
  let last = -1
  /** Od którego rzędu może być coś innego niż zwykły kufel. */
  let special = 7
  for (let row = 0; row < times.length; row++) {
    const lane = last < 0 ? Math.floor(random() * LANES) : (last + 1 + Math.floor(random() * (LANES - 1))) % LANES
    last = lane
    const other = (lane + 1 + Math.floor(random() * (LANES - 1))) % LANES
    const roll = random()
    if (row >= special && row < times.length - 3) {
      special = row + 5 + Math.floor(random() * 3)
      if (roll < 0.35) {
        const len = random() < 0.5 ? 2 : 3
        tiles.push({ row, lane, len, kind: 'full' })
        row += len - 1
      } else if (roll < 0.65) {
        tiles.push({ row, lane, len: 1, kind: 'gold' })
      } else {
        tiles.push({ row, lane, len: 1, kind: 'full' }, { row, lane: other, len: 1, kind: 'full' })
      }
      continue
    }
    tiles.push({ row, lane, len: 1, kind: 'full' })
    if (row > 3 && roll < 0.08 + difficulty * 0.025) tiles.push({ row, lane: other, len: 1, kind: 'empty' })
  }
  return { tiles, times }
}

let cached: { key: string; chart: Chart } | null = null
/** Plansza nie jest w stanie gry, bo każdy wyliczy ją sobie z ziarna. */
export function chartOf({ difficulty, seed }: Pick<State, 'difficulty' | 'seed'>): Chart {
  const key = `${difficulty}/${seed}`
  if (cached?.key !== key) cached = { key, chart: makeChart(difficulty, seed) }
  return cached.chart
}

/** Który rząd, razem z ułamkiem, jest w tej chwili na kresce. */
export function rowAt({ times }: Chart, time: number): number {
  const last = times.length - 1
  if (time <= times[0]!) return (time - times[0]!) / (times[1]! - times[0]!)
  if (time >= times[last]!) return last + (time - times[last]!) / (times[last]! - times[last - 1]!)
  let [low, high] = [0, last]
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (times[middle]! <= time) low = middle
    else high = middle
  }
  return low + (time - times[low]!) / (times[high]! - times[low]!)
}

export const multOf = (streak: number) => Math.min(MAX_MULT, 1 + Math.floor(streak / STEP))
export const stunMs = (difficulty: number, handicap: number) => (700 + difficulty * 30) * (1 + handicap * 0.5)
export const isPerfect = (chart: Chart, tile: Tile, at: number) => Math.abs(rowAt(chart, at) - tile.row) <= PERFECT

/** Kufle, które zjechały nietrafione, zrywają serię. */
export function pass(hand: Hand, chart: Chart, at: number): Hand {
  const gone = rowAt(chart, at) - (VIEW - LINE) - 0.5
  let { passed, streak } = hand
  for (let tile = chart.tiles[passed]; tile && tile.row + tile.len - 1 < gone; tile = chart.tiles[++passed]) {
    if (tile.kind !== 'empty' && !hand.done.includes(passed)) streak = 0
  }
  if (passed === hand.passed) return hand
  return { ...hand, passed, streak, done: hand.done.filter((i) => (i < 0 ? -i - 1 : i) >= passed) }
}

/** Jeden ruch gracza. Telefon i serwer liczą go tak samo. */
export function act(old: Hand, chart: Chart, input: Input): Hand {
  const { at } = input
  const hand = pass(old, chart, at)
  if (at < hand.stun) return hand
  if ('miss' in input) return { ...hand, streak: 0, stun: at + clamp(input.miss, 300, 2000) }
  const i = 'hit' in input ? input.hit : input.held
  const tile = chart.tiles[i]
  if (!tile || i < hand.passed || tile.kind === 'empty') return hand
  if ('held' in input) {
    if (tile.len === 1 || !hand.done.includes(i) || hand.done.includes(-i - 1)) return hand
    return { ...hand, points: hand.points + 10 * tile.len * multOf(hand.streak), done: [...hand.done, -i - 1] }
  }
  // Nie da się trafić kufla, którego jeszcze nie widać.
  if (hand.done.includes(i) || tile.row - rowAt(chart, at) > LINE + 0.6) return hand
  const streak = hand.streak + 1
  const worth = (tile.kind === 'gold' ? 50 : 10) + (isPerfect(chart, tile, at) ? 5 : 0)
  return { ...hand, streak, points: hand.points + worth * multOf(streak), done: [...hand.done, i] }
}

export const newHand = (id: string, team: number): Hand => ({ id, team, points: 0, streak: 0, done: [], passed: 0, stun: 0 })
export const teamPoints = (hands: Hand[], team: number) =>
  hands.reduce((sum, hand) => sum + (hand.team === team ? hand.points : 0), 0)

export const server = {
  init(players: MinigamePlayer[], difficulty: number, seed: number): State {
    return { time: 0, difficulty, seed, hands: players.map(({ id, team }) => newHand(id, team)), over: false }
  },

  input(raw: unknown, playerId: string, input: unknown): State {
    const state = raw as State
    if (state.over || !input || typeof input !== 'object') return state
    const { at, hit, held, miss } = input as Record<string, unknown>
    if (!isNumber(at)) return state
    const time = clamp(at, state.time - LATE_MS, state.time + LATE_MS)
    const move: Input | null = isNumber(hit) ? { hit, at: time } : isNumber(held) ? { held, at: time } : isNumber(miss) ? { miss, at: time } : null
    if (!move) return state
    return { ...state, hands: state.hands.map((hand) => (hand.id === playerId ? act(hand, chartOf(state), move) : hand)) }
  },

  tick(raw: unknown, dtMs: number): State {
    const state = raw as State
    const time = state.time + dtMs
    const chart = chartOf(state)
    return { ...state, time, over: time >= OVER_MS, hands: state.hands.map((hand) => pass(hand, chart, time - LATE_MS)) }
  },

  scores(raw: unknown): Record<string, number> | null {
    const { time, hands } = raw as State
    if (time < OVER_MS + FINALE_MS) return null
    return Object.fromEntries(hands.map(({ id, team }) => [id, teamPoints(hands, team)]))
  },
} satisfies SharedLogic
