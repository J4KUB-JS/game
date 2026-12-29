import { seededRandom } from '../../src/shared/random.ts'

/** Tyle trwa patrzenie. Potem gra chwilę pokazuje wynik i sama się kończy. */
export const GAME_MS = 30_000
export const END_MS = 1_500
/** Zapas na telefon, który gubi klatki. */
export const LIMIT_MS = GAME_MS + END_MS + 1_500
export const DURATION_MS = LIMIT_MS + 1_000
export const STEP_MS = 10

export const RISE_MS = 650
export const SHUT_MS = 1_300
/** Kto wypłynie, gdy oko już drży, dostaje o tyle więcej. */
export const BRAVE = 1.25
/** Tyle zanurzeń i tak nikt nie zrobi w 30 sekund. */
const DIVES = 60

export interface Dive {
  /** Mrugnięcie, licząc od zanurzenia. */
  blink: number
  /** Tyle przed mrugnięciem oko zaczyna drżeć. */
  lead: number
  /** Zmyłki: oko tylko zerka w bok. */
  fakes: number[]
}

export type Event =
  | { type: 'dive' }
  | { type: 'warn' }
  | { type: 'fake' }
  | { type: 'bank'; gain: number; brave: boolean }
  | { type: 'blink'; lost: number }
  | { type: 'end' }

export interface Game {
  ms: number
  /** top: nad kuflem, down: patrzy w głąb, rise: wypływa, shut: oko mrugnęło. */
  phase: 'top' | 'down' | 'rise' | 'shut'
  /** Początek tej fazy. */
  since: number
  /** Palec dotknął ekranu i jeszcze go nie puścił. Po mrugnięciu trzeba dotknąć od nowa. */
  wants: boolean
  /** Numer następnego zanurzenia. */
  next: number
  /** Metry ostatniego zanurzenia, do rysowania powrotu. */
  last: number
  lastMs: number
  sum: number
  best: number
  brave: number
  blinks: number
  overAt: number | null
  events: Event[]
}

/** Głębokość po tylu ms patrzenia. Rośnie coraz szybciej, dlatego kusi, żeby zostać. */
export const metres = (ms: number) => Math.round((26 * ms) / 1000 + 15 * (ms / 1000) ** 2)

const mix = (from: number, to: number, t: number) => from + (to - from) * t

export function rules(difficulty: number, handicap: number) {
  const hard = (Math.min(10, Math.max(1, difficulty)) - 1) / 9
  return {
    // Lider dostaje krótsze ostrzeżenie, ale oko mrugnie mu w tej samej chwili co reszcie.
    lead: [mix(620, 300, hard), mix(960, 500, hard)].map((ms) => ms * (1 - 0.3 * handicap)) as [number, number],
    life: [mix(1900, 1100, hard), mix(6800, 5200, hard)] as [number, number],
    fakes: mix(0.2, 1.2, hard),
  }
}

/** Oko z tego samego ziarna mruga na każdym telefonie tak samo: liczy się numer zanurzenia, a nie godzina. */
export function plan(seed: number, difficulty: number, handicap: number): Dive[] {
  const random = seededRandom(seed)
  const { lead, life, fakes } = rules(difficulty, handicap)
  return Array.from({ length: DIVES }, () => {
    const [when, warning, spare] = [random(), random(), random()]
    const spots = [random(), random()]
    const blink = Math.round(mix(...life, when ** 0.85))
    return {
      blink,
      // Im głębiej, tym mniej czasu na ucieczkę.
      lead: Math.round(mix(...lead, warning) * Math.max(0.5, 1 - blink / 13_000)),
      fakes: spots
        .slice(0, Math.floor(fakes + spare))
        .map((spot) => Math.round(mix(600, blink - 1000, spot)))
        // W krótkim zanurzeniu nie ma miejsca na zmyłkę.
        .filter((at) => at >= 600 && at <= blink - 1000)
        .sort((a, b) => a - b),
    }
  })
}

export const start = (): Game => ({
  ms: 0,
  phase: 'top',
  since: 0,
  wants: false,
  next: 0,
  last: 0,
  lastMs: 0,
  sum: 0,
  best: 0,
  brave: 0,
  blinks: 0,
  overAt: null,
  events: [],
})

/** Zanurzenie, które właśnie trwa albo skończyło się ostatnio. */
export const current = (game: Game, dives: Dive[]) => dives[Math.max(0, game.next - 1) % dives.length]!

const dive = (game: Game): Game => ({
  ...game,
  phase: 'down',
  since: game.ms,
  next: game.next + 1,
  events: [...game.events, { type: 'dive' }],
})

function surface(game: Game, dives: Dive[]): Game {
  const run = game.ms - game.since
  const { blink, lead } = current(game, dives)
  const last = metres(run)
  const brave = run >= blink - lead
  const gain = brave ? Math.round(last * BRAVE) : last
  return {
    ...game,
    phase: 'rise',
    since: game.ms,
    last,
    lastMs: run,
    sum: game.sum + gain,
    best: Math.max(game.best, last),
    brave: game.brave + +brave,
    events: [...game.events, { type: 'bank', gain, brave }],
  }
}

/** Palec na ekranie. W trakcie wypływania czeka i zanurza od razu, gdy się da. */
export function press(game: Game): Game {
  if (game.overAt !== null) return game
  const next = { ...game, wants: true }
  return next.phase === 'top' ? dive(next) : next
}

export function release(game: Game, dives: Dive[]): Game {
  const next = { ...game, wants: false }
  return next.phase === 'down' && next.overAt === null ? surface(next, dives) : next
}

export function step(old: Game, dives: Dive[]): Game {
  let game: Game = { ...old, ms: old.ms + STEP_MS }
  const run = game.ms - game.since
  const passed = (at: number) => run >= at && run - STEP_MS < at

  if (game.phase === 'down') {
    const { blink, lead, fakes } = current(game, dives)
    if (run >= blink) {
      const lost = metres(blink)
      game = { ...game, phase: 'shut', since: game.ms, wants: false, last: lost, lastMs: blink, blinks: game.blinks + 1, events: [...game.events, { type: 'blink', lost }] }
    } else if (passed(blink - lead)) game = { ...game, events: [...game.events, { type: 'warn' }] }
    else if (fakes.some(passed)) game = { ...game, events: [...game.events, { type: 'fake' }] }
  } else if ((game.phase === 'rise' && run >= RISE_MS) || (game.phase === 'shut' && run >= SHUT_MS)) {
    game = { ...game, phase: 'top', since: game.ms }
    if (game.wants && game.overAt === null) game = dive(game)
  }

  if (game.overAt === null && game.ms >= GAME_MS) {
    // Kto patrzy w ostatniej chwili, wypływa z tym, co ma.
    if (game.phase === 'down') game = surface(game, dives)
    game = { ...game, wants: false, overAt: game.ms, events: [...game.events, { type: 'end' }] }
  }
  return game
}
