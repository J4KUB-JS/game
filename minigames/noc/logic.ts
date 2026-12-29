import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { TAKES } from './mysli.ts'

/** Dwie myśli, druga za podwójne punkty. Trzy nie zmieszczą się w 40 sekundach. */
export const ROUNDS = 2
/** Bębny, twarze na linii, werdykt i chwila, żeby się pokłócić. */
export const SHOW_MS = 6_200
export const DURATION_MS = 40_000

/** own: co ja myślę, guess: gdzie wypadła reszta, show: odkrycie. */
export type Phase = 'own' | 'guess' | 'show'

/** Od 0 (bzdura) do 1 (prawda). */
type Marks = Record<string, number>

export interface State {
  players: string[]
  difficulty: number
  /** Numery myśli z `mysli.ts`. */
  takes: number[]
  round: number
  phase: Phase
  /** Czas tej fazy. */
  ms: number
  own: Marks
  guess: Marks
  /** Kto w tej fazie kliknął „Pewne”. */
  sure: string[]
  /** Punkty z tej myśli i suma. Zmieniają się na początku odkrycia. */
  got: Marks
  sum: Marks
  over: boolean
}

export interface Move {
  round: number
  phase: Phase
  x: number
  sure: boolean
}

export function times(difficulty: number): Record<Phase, number> {
  const hard = (Math.min(10, Math.max(1, difficulty)) - 1) / 9
  return { own: 7_600 - 2_200 * hard, guess: 6_000 - 2_500 * hard, show: SHOW_MS }
}

export function init(players: MinigamePlayer[], difficulty: number, seed: number): State {
  const random = seededRandom(seed)
  const takes: number[] = []
  while (takes.length < ROUNDS) {
    const take = Math.floor(random() * TAKES.length)
    if (!takes.includes(take)) takes.push(take)
  }
  return {
    players: players.map(({ id }) => id),
    difficulty,
    takes,
    round: 0,
    phase: 'own',
    ms: 0,
    own: {},
    guess: {},
    sure: [],
    got: {},
    sum: Object.fromEntries(players.map(({ id }) => [id, 0])),
    over: false,
  }
}

export function input(state: State, playerId: string, raw: unknown): State {
  const { round, phase, x, sure } = (raw ?? {}) as Partial<Move>
  const { phase: now } = state
  // Spóźniony ruch z poprzedniej fazy nie może trafić do następnej.
  if (state.over || now === 'show' || round !== state.round || phase !== now) return state
  if (!state.players.includes(playerId) || state.sure.includes(playerId)) return state
  if (typeof x !== 'number' || !Number.isFinite(x)) return state
  const marks = { ...state[now], [playerId]: Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000 }
  return { ...state, [now]: marks, sure: sure === true ? [...state.sure, playerId] : state.sure }
}

const mean = (list: number[]) => list.reduce((sum, x) => sum + x, 0) / list.length

/** Średnia odpowiedzi pozostałych. null: nikt inny nie odpowiedział. */
export function restOf(state: State, id: string): number | null {
  const rest = state.players.filter((other) => other !== id && state.own[other] !== undefined).map((other) => state.own[other]!)
  return rest.length > 0 ? mean(rest) : null
}

/** Trafienie z dokładnością do tylu części linii to „czytanie w myślach”. */
export const BULL = 0.06

/** Trudność zwęża pas, w którym pomyłka jeszcze coś daje. */
export function worth(error: number, difficulty: number): number {
  const hard = (Math.min(10, Math.max(1, difficulty)) - 1) / 9
  const reach = 0.6 - 0.25 * hard
  return Math.round(100 * Math.max(0, 1 - error / reach) ** 1.3) + (error <= BULL ? 50 : 0)
}

/** Kto zgadywał, choć nikt inny się nie odezwał, nie traci przez cudze milczenie. */
const LONELY = 50

function gain(state: State, id: string): number {
  const guess = state.guess[id]
  // Kto nie powiedział, co sam myśli, nie zarabia na zgadywaniu innych.
  if (guess === undefined || state.own[id] === undefined) return 0
  const rest = restOf(state, id)
  const points = rest === null ? LONELY : worth(Math.abs(guess - rest), state.difficulty)
  return points * (state.round === ROUNDS - 1 ? 2 : 1)
}

export function tick(state: State, dtMs: number): State {
  if (state.over) return state
  const { phase, players } = state
  const next = { ...state, ms: state.ms + dtMs }
  const ready = phase !== 'show' && players.length > 0 && players.every((id) => state.sure.includes(id))
  if (!ready && next.ms < times(state.difficulty)[phase]) return next

  if (phase === 'own') return { ...next, phase: 'guess', ms: 0, sure: [] }
  if (phase === 'guess') {
    const got = Object.fromEntries(players.map((id) => [id, gain(state, id)]))
    const sum = Object.fromEntries(players.map((id) => [id, state.sum[id]! + got[id]!]))
    return { ...next, phase: 'show', ms: 0, sure: [], got, sum }
  }
  if (state.round === ROUNDS - 1) return { ...next, over: true }
  return { ...next, round: state.round + 1, phase: 'own', ms: 0, own: {}, guess: {}, sure: [], got: {} }
}

export const scores = (state: State): Record<string, number> | null => (state.over ? state.sum : null)

export type Verdict = 'split' | 'same' | 'true' | 'false' | 'depends' | 'silent'

/** Co wyszło całemu stołowi. */
export function verdict(state: State): Verdict {
  const all = Object.values(state.own)
  if (all.length < 2) return 'silent'
  const spread = Math.max(...all) - Math.min(...all)
  if (spread > 0.62) return 'split'
  if (spread < 0.22) return 'same'
  return mean(all) > 0.62 ? 'true' : mean(all) < 0.38 ? 'false' : 'depends'
}

/** Kto myśli najbardziej inaczej niż reszta. Od trzech osób i tylko, gdy różnica jest wyraźna. */
export function loner(state: State): string | null {
  const far = Object.keys(state.own)
    .map((id) => ({ id, far: Math.abs(state.own[id]! - (restOf(state, id) ?? state.own[id]!)) }))
    .sort((a, b) => b.far - a.far)
  return far.length > 2 && far[0]!.far > 0.3 && far[0]!.far - far[1]!.far > 0.05 ? far[0]!.id : null
}
