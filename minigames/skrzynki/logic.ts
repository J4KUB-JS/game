import type { MinigamePlayer, SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

/** Najpóźniej tu zaczyna się ostatnia tura, żeby gra zmieściła się w limicie szkieletu. */
export const LAST_TURN_MS = 29_500
export const DURATION_MS = 39_500
/** Zapowiedź, czyja kolej. Wtedy nikt nie ciągnie. */
export const INTRO_MS = 700
/** Tyle serwer czeka na ruch spóźniony przez sieć. */
const GRACE_MS = 300
/** Upadek wieży i podium. */
const FINALE_MS = 3200

/** Świat ma 100 na 150 jednostek, y rośnie w dół, a wieża stoi na wysokości `GROUND`. */
export const WIDTH = 100
export const HEIGHT = 150
export const GROUND = 146
export const COLS = 3
export const CRATE_W = 21
export const CRATE_H = 11
const START_ROWS = 7
export const MAX_ROWS = 11

/** Tak daleko trzeba odciągnąć skrzynkę, żeby wyszła z wieży. */
export const PULL = 22
/** Taka część bujania znika w sekundę. Reszta zostaje dla następnej osoby. */
const CALM = 0.22

export interface Hold {
  row: number
  col: number
  value: number
  /** Już poza wieżą, do odłożenia na górę. */
  out: boolean
  x: number
  y: number
}

export interface Hand {
  id: string
  team: number
  points: number
}

export interface State {
  time: number
  difficulty: number
  /** Od dołu. 1 to skrzynka, 0 to dziura. */
  rows: number[][]
  hands: Hand[]
  /** Kolejność ruchów. Ciągnie `order[turn % order.length]`. */
  order: string[]
  turn: number
  turnAt: number
  hold: Hold | null
  /** Bujanie po ostatnich ruchach. Razem z `leanOf` od 1 w górę przewraca wieżę. */
  shake: number
  culprit: string | null
  /** Co się stało na koniec ostatniej tury, do napisu i punktów. */
  last: { turn: number; id: string; points: number; x: number } | null
  overAt: number | null
}

export type Input =
  | { grab: [row: number, col: number] }
  | { x: number; y: number; pull: number; shake: number }
  | { place: true; shake: number }
  | { drop: true }

/** Ile trwa jedna tura. Przy większym stole krócej, żeby każdy zdążył zagrać. */
export const turnMs = (players: number) => (players > 4 ? 4500 : 5500)
export const activeId = ({ order, turn }: State) => order[turn % order.length]!

/** Środek skrzynki w prosto stojącej wieży. */
export const crateX = (col: number) => WIDTH / 2 + (col - (COLS - 1) / 2) * CRATE_W
export const crateY = (row: number) => GROUND - (row + 0.5) * CRATE_H

/** Im niżej, tym więcej punktów: 30, 20 albo 10. */
export const valueOf = (height: number, row: number) => (row < height / 3 ? 30 : row < (height * 2) / 3 ? 20 : 10)

/** Nie da się ruszyć szczytu ani ostatniej skrzynki w rzędzie. */
export function canGrab(rows: number[][], row: number, col: number): boolean {
  const crates = rows[row]
  if (!crates?.[col] || row >= rows.length - 1) return false
  // Rząd pod niedokończonym szczytem też jest szczytem.
  if (row === rows.length - 2 && rows.at(-1)!.includes(0)) return false
  return crates.filter(Boolean).length > 1
}

/** Gdzie trafi następna odłożona skrzynka. */
export function topSlot(rows: number[][]): { row: number; col: number } {
  const hole = rows.at(-1)!.indexOf(0)
  return hole >= 0 ? { row: rows.length - 1, col: hole } : { row: Math.min(rows.length, MAX_ROWS), col: 0 }
}

/** O ile wieża jest krucha na stałe: przez dziury, zwłaszcza na dole, i przez wysokość. */
export function weakness(rows: number[][]): number {
  const holes = rows.slice(0, -1).reduce((sum, crates, row) => {
    const missing = crates.filter((crate) => !crate).length
    return sum + missing * (0.075 - row * 0.005) + (missing === 2 ? 0.05 : 0)
  }, 0)
  return holes + Math.max(0, rows.length - START_ROWS) * 0.04
}
/** Pasek bujania, od 0 do 1. Pełny przewraca wieżę. */
export const swayOf = ({ rows, shake }: Pick<State, 'rows' | 'shake'>) => Math.min(1, weakness(rows) + shake)

/** Najszybszy bezpieczny ruch przy wysuwaniu, w jednostkach na sekundę. */
export const safeSpeed = (difficulty: number, value: number) => (30 - (difficulty - 1) * 1.5) * (1.15 - value / 100)
/** Ile buja wysuwanie z prędkością `speed` przez `seconds`. */
export const pullShake = (difficulty: number, value: number, speed: number, seconds: number) =>
  0.3 * Math.max(0, speed / safeSpeed(difficulty, value) - 1) ** 1.2 * seconds
/** Ile buja odłożenie. Powyżej tej prędkości skrzynka już wali w wieżę. */
export const GENTLE = 45
export const placeShake = (speed: number) => Math.min(0.35, Math.max(0, speed / GENTLE - 1) * 0.12)

/** Wychylenie rzędu w bok w danej chwili. Szczyt rusza się najmocniej. */
export function leanOf(state: State, row: number, time: number): number {
  return swayOf(state) * 12 * ((row + 1) / state.rows.length) ** 1.6 * Math.sin(time / 190)
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

/** Losowa kolejność, a w parach na zmianę: raz jedna drużyna, raz druga. */
function makeOrder(players: MinigamePlayer[], seed: number): string[] {
  const random = seededRandom(seed)
  const mixed = players.map(({ id, team }) => ({ id, team, at: random() })).sort((a, b) => a.at - b.at)
  const seen = new Map<number, number>()
  return mixed
    .map((player, i) => {
      const nth = seen.get(player.team) ?? 0
      seen.set(player.team, nth + 1)
      return { ...player, nth, i }
    })
    .sort((a, b) => a.nth - b.nth || a.i - b.i)
    .map(({ id }) => id)
}

const fall = (state: State): State => ({ ...state, culprit: activeId(state), hold: null, shake: 1, overAt: state.time })
/** Wieża pada od razu, gdy bujanie dojdzie do końca. */
const settle = (state: State): State => (swayOf(state) >= 1 ? fall(state) : state)
const nextTurn = (state: State): State =>
  state.time >= LAST_TURN_MS
    ? { ...state, hold: null, overAt: state.time }
    : { ...state, hold: null, turn: state.turn + 1, turnAt: state.time + INTRO_MS }

/** Odkłada trzymaną skrzynkę na szczyt i kończy turę. */
function put(state: State, shake: number, points: number): State {
  const { row, col } = topSlot(state.rows)
  let { rows } = state
  // Najwyższa wieża już nie rośnie, ale punkty dalej są.
  if (row < MAX_ROWS) {
    rows = [...rows]
    rows[row] = Array.from({ length: COLS }, (_, i) => (i === col ? 1 : (state.rows[row]?.[i] ?? 0)))
  }
  const id = activeId(state)
  const done = settle({ ...state, rows, shake: state.shake + shake })
  if (done.culprit) return done
  return nextTurn({
    ...done,
    hands: done.hands.map((hand) => (hand.id === id ? { ...hand, points: hand.points + points } : hand)),
    last: { turn: state.turn, id, points, x: crateX(col) },
  })
}

export const server = {
  init(players: MinigamePlayer[], difficulty: number, seed: number): State {
    return {
      time: 0,
      difficulty,
      rows: Array.from({ length: START_ROWS }, () => Array.from({ length: COLS }, () => 1)),
      hands: players.map(({ id, team }) => ({ id, team, points: 0 })),
      order: makeOrder(players, seed),
      turn: 0,
      turnAt: INTRO_MS,
      hold: null,
      shake: 0,
      culprit: null,
      last: null,
      overAt: null,
    }
  },

  input(raw: unknown, playerId: string, input: unknown): State {
    const state = raw as State
    if (!input || typeof input !== 'object' || state.overAt !== null || activeId(state) !== playerId) return state
    if (state.time < state.turnAt - GRACE_MS) return state
    const { grab, x, y, pull, shake, place, drop } = input as Record<string, unknown>
    const push = (isNumber(shake) ? clamp(shake, 0, 0.6) : 0) * (0.85 + state.difficulty * 0.03)
    const { hold } = state

    if (Array.isArray(grab)) {
      const [row, col] = grab as unknown[]
      if (hold || !isNumber(row) || !isNumber(col) || !canGrab(state.rows, row, col)) return state
      return { ...state, hold: { row, col, value: valueOf(state.rows.length, row), out: false, x: crateX(col), y: crateY(row) } }
    }
    if (!hold) return state
    if (drop) return hold.out ? state : { ...state, hold: null }
    if (place) return hold.out ? put(state, 0.02 + push, hold.value) : state
    if (!isNumber(x) || !isNumber(y) || !isNumber(pull)) return state
    const moved = { ...hold, x: clamp(x, 0, WIDTH), y: clamp(y, 0, HEIGHT) }
    if (hold.out) return { ...state, hold: moved }
    if (pull < 1) return settle({ ...state, hold: moved, shake: state.shake + push })
    return settle({
      ...state,
      hold: { ...moved, out: true },
      shake: state.shake + push + 0.03,
      rows: state.rows.map((crates, i) => (i === hold.row ? crates.map((crate, j) => (j === hold.col ? 0 : crate)) : crates)),
    })
  },

  tick(raw: unknown, dtMs: number): State {
    const old = raw as State
    const time = old.time + dtMs
    if (old.overAt !== null) return { ...old, time }
    const state = { ...old, time, shake: old.shake < 0.002 ? 0 : old.shake * Math.exp((-CALM * dtMs) / 1000) }
    if (time < state.turnAt + turnMs(state.order.length) + GRACE_MS) return state
    // Czas minął. Skrzynka w ręce spada na szczyt bez punktów, a kto nic nie wyjął, szturcha wieżę.
    if (state.hold?.out) return put(state, 0.2, 0)
    const done = settle({ ...state, shake: state.shake + 0.2 })
    return done.culprit ? done : nextTurn({ ...done, last: { turn: state.turn, id: activeId(state), points: 0, x: WIDTH / 2 } })
  },

  scores(raw: unknown): Record<string, number> | null {
    const state = raw as State
    if (state.overAt === null || state.time < state.overAt + FINALE_MS) return null
    return Object.fromEntries(state.hands.map(({ id, team }) => [id, teamScore(state, team)]))
  },
} satisfies SharedLogic

export const teamPoints = (hands: Hand[], team: number) =>
  hands.reduce((sum, hand) => sum + (hand.team === team ? hand.points : 0), 0)
/** Kto przewrócił wieżę, jest ostatni razem ze swoją parą. Resztę dzielą punkty. */
export const teamScore = ({ hands, culprit }: Pick<State, 'hands' | 'culprit'>, team: number) =>
  hands.some((hand) => hand.id === culprit && hand.team === team) ? -1 : teamPoints(hands, team)
