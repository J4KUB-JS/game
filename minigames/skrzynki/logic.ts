import type { MinigamePlayer, SharedLogic } from '../../src/shared/minigame.ts'

export const PLAY_MS = 32_000
const FINALE_MS = 2300
export const DURATION_MS = 35_000
/** W końcówce punkty liczą się podwójnie, a wieża buja się mocniej. */
export const RUSH_MS = 8000
/** Tyle leży zawalona wieża, zanim stanie nowa. */
export const FALL_MS = 2000
export const LOSS = 40

/** Świat ma 100 na 150 jednostek, y rośnie w dół, a wieża stoi na wysokości `GROUND`. */
export const WIDTH = 100
export const HEIGHT = 150
export const GROUND = 146
const START_ROWS = 7

/** Tak daleko trzeba odciągnąć skrzynkę, żeby wyszła z wieży. */
export const PULL = 20
/** Najwięcej, ile może nabujać jedna osoba. Sama wieży nie przewróci, ale na tej granicy skrzynka wyślizguje się z ręki. */
export const ONE_MAX = 0.65
/** Tyle bujania znika w sekundę. */
const CALM = 0.5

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
  /** Ile z obecnego bujania jest jego winą. Suma od 1 w górę przewraca wieżę. */
  shake: number
  hold: Hold | null
  /** Numer ostatniego złapania, na które serwer odpowiedział. */
  grabbed: number
}

export interface State {
  time: number
  difficulty: number
  cols: number
  /** Od dołu. 1 to skrzynka, 0 to dziura. */
  rows: number[][]
  hands: Hand[]
  /** Ile razy wieża runęła, kto to zrobił i do kiedy leży. */
  falls: number
  culprit: string | null
  fallUntil: number
  events: { n: number; id: string; points: number; x: number }[]
  overAt: number | null
}

export type Input =
  | { grab: [row: number, col: number]; n: number }
  | { x: number; y: number; pull: number; shake: number }
  | { place: true; shake: number }
  | { drop: true }

export const crateWidth = (cols: number) => (cols === 4 ? 17 : 14.4)
export const crateHeight = (cols: number) => crateWidth(cols) * 0.62
export const maxRows = (cols: number) => Math.floor((GROUND - 24) / crateHeight(cols))

const build = (cols: number) => Array.from({ length: START_ROWS }, () => Array.from({ length: cols }, () => 1))

/** Środek skrzynki w prosto stojącej wieży. */
export const crateX = (cols: number, col: number) => WIDTH / 2 + (col - (cols - 1) / 2) * crateWidth(cols)
export const crateY = (cols: number, row: number) => GROUND - (row + 0.5) * crateHeight(cols)

/** Im niżej, tym więcej punktów: 30, 20 albo 10. */
export const valueOf = (height: number, row: number) => (row < height / 3 ? 30 : row < (height * 2) / 3 ? 20 : 10)

type Tower = Pick<State, 'rows' | 'hands'>
export const isHeld = (hands: Hand[], row: number, col: number) =>
  hands.some(({ hold }) => hold && !hold.out && hold.row === row && hold.col === col)

/** Nie da się ruszyć szczytu ani ostatniej skrzynki w rzędzie. */
export function canGrab({ rows, hands }: Tower, row: number, col: number): boolean {
  const crates = rows[row]
  if (!crates?.[col] || row >= rows.length - 1 || isHeld(hands, row, col)) return false
  // Rząd pod niedokończonym szczytem też jest szczytem.
  if (row === rows.length - 2 && rows.at(-1)!.includes(0)) return false
  return crates.filter((crate, i) => crate && !isHeld(hands, row, i)).length > 1
}

/** Gdzie trafi następna odłożona skrzynka. */
export function topSlot(rows: number[][], cols: number): { row: number; col: number } {
  const hole = rows.at(-1)!.indexOf(0)
  return hole >= 0 ? { row: rows.length - 1, col: hole } : { row: Math.min(rows.length, maxRows(cols)), col: 0 }
}

/** Najszybszy bezpieczny ruch przy wysuwaniu, w jednostkach na sekundę. */
export const safeSpeed = (difficulty: number, value: number) => (25 - (difficulty - 1) * 1.4) * (1.15 - value / 100)
/** Ile buja wysuwanie z prędkością `speed` przez `seconds`. */
export const pullShake = (difficulty: number, value: number, speed: number, seconds: number) =>
  0.22 * Math.max(0, speed / safeSpeed(difficulty, value) - 1) ** 1.25 * seconds
/** Ile buja odłożenie. Powyżej tej prędkości skrzynka już wali w wieżę. */
export const GENTLE = 45
export const placeShake = (speed: number) => Math.min(0.35, Math.max(0, speed / GENTLE - 1) * 0.12)

export const shakeOf = (hands: Hand[]) => hands.reduce((sum, { shake }) => sum + shake, 0)

/** Wychylenie rzędu w bok w danej chwili. Szczyt rusza się najmocniej. */
export function leanOf(state: State, row: number, time: number): number {
  const share = (row + 1) / state.rows.length
  return Math.min(1, shakeOf(state.hands)) * 13 * share ** 1.6 * Math.sin(time / 170)
}

/** Dziury, wysokość, trudność i końcówka wzmacniają każde bujnięcie. Im więcej osób, tym mniej waży jedna. */
function weak({ rows, cols, difficulty, time, hands }: State): number {
  const holes = rows.slice(0, -1).flat().filter((crate) => !crate).length
  const tall = Math.max(0, rows.length - START_ROWS)
  const rush = time >= PLAY_MS - RUSH_MS ? 1.25 : 1
  return (0.8 + difficulty * 0.03 + (holes / cols) * 0.16 + tall * 0.08) * rush * (4 / (2 + hands.length * 0.5 + (hands.length > 4 ? 2 : 0)))
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

export const server = {
  init(players: MinigamePlayer[], difficulty: number): State {
    const cols = players.length > 4 ? 5 : 4
    return {
      time: 0,
      difficulty,
      cols,
      rows: build(cols),
      hands: players.map(({ id, team }) => ({ id, team, points: 0, shake: 0, hold: null, grabbed: 0 })),
      falls: 0,
      culprit: null,
      fallUntil: 0,
      events: [],
      overAt: null,
    }
  },

  input(raw: unknown, playerId: string, raw2: unknown): State {
    const state = raw as State
    const hand = state.hands.find(({ id }) => id === playerId)
    if (!hand || !raw2 || typeof raw2 !== 'object' || state.overAt !== null) return state
    const { grab, n, x, y, pull, shake, place, drop } = raw2 as Record<string, unknown>
    const change = (edit: Partial<Hand>, rest: Partial<State> = {}): State => ({
      ...state,
      ...rest,
      hands: state.hands.map((one) => (one === hand ? { ...one, ...edit } : one)),
    })
    const down = state.time < state.fallUntil
    const push = (isNumber(shake) ? clamp(shake, 0, 0.6) : 0) * weak(state)
    const shaken = (extra = 0) => Math.min(ONE_MAX, hand.shake + push + extra)
    const { hold } = hand

    const slips = (extra = 0) => push > 0 && hand.shake + push + extra >= ONE_MAX

    if (Array.isArray(grab) && isNumber(n)) {
      const [row, col] = grab as unknown[]
      // Odmowa też potwierdza numer, żeby telefon wiedział, że ktoś był szybszy.
      if (down || hold || !isNumber(row) || !isNumber(col) || !canGrab(state, row, col)) return change({ grabbed: n })
      const value = valueOf(state.rows.length, row)
      return change({ grabbed: n, hold: { row, col, value, out: false, x: crateX(state.cols, col), y: crateY(state.cols, row) } })
    }
    if (down || !hold) return state
    if (drop) return hold.out ? state : change({ hold: null })
    if (place) {
      if (!hold.out) return state
      if (slips()) return change({ hold: null, shake: ONE_MAX })
      const { row, col } = topSlot(state.rows, state.cols)
      let rows = state.rows
      // Najwyższa wieża już nie rośnie, ale punkty dalej są.
      if (row < maxRows(state.cols)) {
        rows = [...rows]
        rows[row] = Array.from({ length: state.cols }, (_, i) => (i === col ? 1 : (state.rows[row]?.[i] ?? 0)))
      }
      const points = hold.value * (state.time >= PLAY_MS - RUSH_MS ? 2 : 1)
      const last = state.events.at(-1)?.n ?? 0
      return change(
        { hold: null, points: hand.points + points, shake: shaken(0.03 * weak(state)) },
        { rows, events: [...state.events.slice(-7), { n: last + 1, id: playerId, points, x: crateX(state.cols, col) }] },
      )
    }
    if (!isNumber(x) || !isNumber(y) || !isNumber(pull)) return state
    const moved = { ...hold, x: clamp(x, 0, WIDTH), y: clamp(y, 0, HEIGHT) }
    if (hold.out) return change({ hold: moved })
    if (slips()) return change({ hold: null, shake: ONE_MAX })
    if (pull < 1) return change({ hold: moved, shake: shaken() })
    // Skrzynka wyszła: nawet ostrożne wyjęcie trochę buja, a dolne mocniej.
    return change(
      { hold: { ...moved, out: true }, shake: shaken((0.04 + hold.value / 500) * weak(state)) },
      { rows: state.rows.map((crates, i) => (i === hold.row ? crates.map((crate, j) => (j === hold.col ? 0 : crate)) : crates)) },
    )
  },

  tick(raw: unknown, dtMs: number): State {
    const state = raw as State
    const time = state.time + dtMs
    if (state.overAt !== null) return { ...state, time }
    if (time >= PLAY_MS) return { ...state, time, overAt: time }
    if (state.fallUntil) {
      return time < state.fallUntil ? { ...state, time } : { ...state, time, fallUntil: 0, culprit: null, rows: build(state.cols) }
    }
    if (shakeOf(state.hands) >= 1) {
      const guilty = state.hands.reduce((worst, hand) => (hand.shake > worst.shake ? hand : worst))
      return {
        ...state,
        time,
        falls: state.falls + 1,
        culprit: guilty.id,
        fallUntil: time + FALL_MS,
        hands: state.hands.map((hand) => ({ ...hand, hold: null, shake: 0, points: hand.points - (hand === guilty ? LOSS : 0) })),
      }
    }
    const calm = Math.exp((-CALM * dtMs) / 1000)
    return { ...state, time, hands: state.hands.map((hand) => ({ ...hand, shake: hand.shake < 0.002 ? 0 : hand.shake * calm })) }
  },

  scores(raw: unknown): Record<string, number> | null {
    const { time, overAt, hands } = raw as State
    if (overAt === null || time < overAt + FINALE_MS) return null
    return Object.fromEntries(hands.map(({ id, team }) => [id, teamPoints(hands, team)]))
  },
} satisfies SharedLogic

export const teamPoints = (hands: Hand[], team: number) =>
  hands.reduce((sum, hand) => sum + (hand.team === team ? hand.points : 0), 0)
