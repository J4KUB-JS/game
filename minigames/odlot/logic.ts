import type { MinigamePlayer, SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

/**
 * Lot liczy się w równych krokach po 10 ms, więc telefon i serwer dostają z tych samych stuknięć ten sam wynik.
 * Wysokość świata to 100 jednostek, y rośnie w dół.
 */
export const STEP_MS = 10
export const PLAY_MS = 30_000
/** Tyle serwer czeka na stuknięcia spóźnione przez sieć. */
export const GRACE_MS = 250
const FINALE_MS = 2300
export const DURATION_MS = 33_000
/** W końcówce wszyscy lecą szybciej. */
export const RUSH_MS = 8000

export const HEIGHT = 100
export const RADIUS = 3
export const GATE_WIDTH = 12
const FIRST_GATE = 62
const SPACING = 45
const BUBBLE_REACH = 6

const GRAVITY = 0.021
const FLAP = -0.62
const RUSH = 1.2
export const FRENZY_SPEED = 1.8

/** Kroki. */
const STUN = 90
const SAFE = 80
export const FRENZY = 170

/** Tyle trzeba uzbierać na szał: przelot to 1, idealny (samym środkiem) i bąbelek to 2. */
export const FULL = 12
const PERFECT = 3.2

export interface Gate {
  x: number
  y: number
  gap: number
  /** O ile brama jeździ w górę i w dół. */
  sway: number
}
export interface Bubble {
  x: number
  y: number
}
export interface Course {
  speed: number
  gates: Gate[]
  bubbles: Bubble[]
}

export interface Runner {
  id: string
  team: number
  /** Do tego kroku lot jest policzony. */
  step: number
  x: number
  y: number
  v: number
  /** Wisi w miejscu i czeka na stuknięcie: na starcie i po rozbiciu. */
  waiting: boolean
  stunUntil: number
  safeUntil: number
  frenzyUntil: number
  meter: number
  /** Następna brama i następny bąbelek. */
  gate: number
  bubble: number
  crashes: number
  grabs: number
  perfects: number
  /** Ostatnia brama rozbita w szale. */
  smashed: number
  /** Utrudnienie lidera, od 0 do 1: węższe bramy. */
  narrow: number
  /** Kroki, w których gracz stuknął, jeszcze niepoliczone. */
  flaps: number[]
}

export interface State {
  time: number
  difficulty: number
  seed: number
  runners: Runner[]
  overAt: number | null
}

export type Input = { flap: number } | { narrow: number }

const PLAY_STEPS = PLAY_MS / STEP_MS

export function makeCourse(difficulty: number, seed: number): Course {
  const random = seededRandom(seed)
  const level = difficulty - 1
  const gap = 37 - level * 1.3
  const turn = 16 + level * 2.2
  const gates: Gate[] = []
  const bubbles: Bubble[] = []
  let y = 50
  for (let i = 0; i < 60; i++) {
    const x = FIRST_GATE + i * SPACING
    const sway = difficulty >= 4 && i % 3 === 2 ? 3 + level * 0.4 : 0
    const edge = gap / 2 + 9 + sway
    // Kolejne przejście jest zawsze w zasięgu, ale rzadko na tej samej wysokości.
    const move = (0.35 + 0.65 * random()) * turn * (random() < 0.5 ? -1 : 1)
    const wanted = y + move
    const last = y
    y = wanted < edge || wanted > HEIGHT - edge ? y - move : wanted
    y = Math.max(edge, Math.min(HEIGHT - edge, y))
    gates.push({ x, y, gap, sway })
    // Bąbelek wisi między bramami, trochę obok prostej drogi.
    if (i > 0 && i % 2) {
      const off = (random() < 0.5 ? -1 : 1) * (9 + random() * 11)
      bubbles.push({ x: x - SPACING / 2 + GATE_WIDTH / 2, y: Math.max(12, Math.min(HEIGHT - 12, (last + y) / 2 + off)) })
    }
  }
  return { speed: (26 + level * 1.25) / 100, gates, bubbles }
}

const courses = new Map<string, Course>()
/** Trasa wynika z ziarna, więc nie trzeba jej wysyłać. */
export function courseOf(difficulty: number, seed: number): Course {
  const key = `${difficulty}/${seed}`
  let course = courses.get(key)
  if (!course) {
    if (courses.size > 8) courses.clear()
    courses.set(key, (course = makeCourse(difficulty, seed)))
  }
  return course
}

/** Środek przejścia w danym kroku. Fala trójkątna, bo `Math.sin` może się różnić między telefonami. */
export function gateY(gate: Gate, step: number): number {
  if (!gate.sway) return gate.y
  const phase = ((step + gate.x) % 260) / 260
  return gate.y + gate.sway * (phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase)
}
export const gapOf = (gate: Gate, narrow: number) => gate.gap * (1 - 0.22 * narrow)

export const stunned = (runner: Runner) => runner.step < runner.stunUntil
export const frenzied = (runner: Runner) => runner.step < runner.frenzyUntil

/** Czy koło gracza dotyka górnej albo dolnej przeszkody. */
function touches(gate: Gate, { x, y, step, narrow }: Runner): boolean {
  const dx = Math.max(gate.x - x, 0, x - gate.x - GATE_WIDTH)
  if (dx >= RADIUS) return false
  const middle = gateY(gate, step)
  const half = gapOf(gate, narrow) / 2
  const reach = Math.sqrt(RADIUS * RADIUS - dx * dx)
  return y - reach < middle - half || y + reach > middle + half
}

/** Policz lot do kroku `until`. Zmienia podanego gracza, więc podawaj kopię. */
export function advance(course: Course, runner: Runner, until: number): Runner {
  const end = Math.min(until, PLAY_STEPS)
  while (runner.step < end) {
    const step = runner.step
    const flap = runner.flaps.includes(step)
    runner.step++
    if (step < runner.stunUntil) {
      if (runner.step === runner.stunUntil) {
        // Wracam tuż przed bramę, na wysokość przejścia, i czekam na stuknięcie.
        const gate = course.gates[runner.gate]!
        runner.x = Math.min(runner.x, gate.x - RADIUS - 4)
        runner.y = gate.y
        runner.v = 0
        runner.waiting = true
      }
      continue
    }
    if (flap) {
      if (runner.waiting && runner.crashes) runner.safeUntil = step + SAFE
      runner.waiting = false
      runner.v = FLAP
    }
    if (runner.waiting) continue

    const frenzy = step < runner.frenzyUntil
    runner.v += GRAVITY
    runner.y += runner.v
    runner.x += course.speed * (frenzy ? FRENZY_SPEED : 1) * (step >= PLAY_STEPS - RUSH_MS / STEP_MS ? RUSH : 1)
    if (runner.y < RADIUS) {
      runner.y = RADIUS
      runner.v = 0
    }

    const safe = frenzy || step < runner.safeUntil
    const gate = course.gates[runner.gate]!
    const hit = touches(gate, runner)
    let crash = hit && !safe
    if (hit && frenzy) runner.smashed = runner.gate
    if (runner.y > HEIGHT - RADIUS) {
      if (safe) {
        runner.y = HEIGHT - RADIUS
        runner.v = FLAP
      } else crash = true
    }
    if (crash) {
      runner.crashes++
      runner.stunUntil = runner.step + STUN
      runner.meter = Math.floor(runner.meter / 2)
      continue
    }

    let gained = 0
    const bubble = course.bubbles[runner.bubble]
    if (bubble && runner.x > bubble.x - BUBBLE_REACH) {
      if (Math.abs(bubble.y - runner.y) < BUBBLE_REACH) {
        runner.bubble++
        runner.grabs++
        gained += 2
      } else if (runner.x > bubble.x + BUBBLE_REACH) runner.bubble++
    }
    if (runner.x > gate.x + GATE_WIDTH + RADIUS) {
      runner.gate++
      gained++
      if (!frenzy && Math.abs(runner.y - gateY(gate, step)) < PERFECT) {
        runner.perfects++
        gained++
      }
    }
    if (gained && !frenzy) {
      runner.meter = Math.min(FULL, runner.meter + gained)
      if (runner.meter === FULL) {
        runner.meter = 0
        runner.frenzyUntil = runner.step + FRENZY
        // Po szale zostaje chwila na złapanie wysokości.
        runner.safeUntil = runner.frenzyUntil + 60
      }
    }
  }
  if (runner.flaps.length) runner.flaps = runner.flaps.filter((step) => step >= runner.step)
  return runner
}

export const copy = (runner: Runner): Runner => ({ ...runner, flaps: [...runner.flaps] })
export const metres = (x: number) => Math.round(x)
export const teamMetres = (runners: Runner[], team: number) =>
  runners.reduce((sum, runner) => sum + (runner.team === team ? metres(runner.x) : 0), 0)

export const server = {
  init(players: MinigamePlayer[], difficulty: number, seed: number): State {
    return {
      time: 0,
      difficulty,
      seed,
      overAt: null,
      runners: players.map(({ id, team }) => ({
        id,
        team,
        step: 0,
        x: 0,
        y: 45,
        v: 0,
        waiting: true,
        stunUntil: 0,
        safeUntil: 0,
        frenzyUntil: 0,
        meter: 0,
        gate: 0,
        bubble: 0,
        crashes: 0,
        grabs: 0,
        perfects: 0,
        smashed: -1,
        narrow: 0,
        flaps: [],
      })),
    }
  },

  input(raw: unknown, playerId: string, input: unknown): State {
    const state = raw as State
    if (!input || typeof input !== 'object' || state.overAt !== null) return state
    const { flap, narrow } = input as { flap?: unknown; narrow?: unknown }
    const change = (edit: (runner: Runner) => Runner) => ({
      ...state,
      runners: state.runners.map((runner) => (runner.id === playerId ? edit(runner) : runner)),
    })
    if (Number.isFinite(narrow)) {
      return change((runner) => ({ ...runner, narrow: Math.max(0, Math.min(1, narrow as number)) }))
    }
    if (!Number.isInteger(flap) || (flap as number) > state.time / STEP_MS + 40) return state
    return change((runner) => {
      // Spóźnione stuknięcie działa od razu, a nie wstecz.
      const step = Math.max(runner.step, flap as number)
      return runner.flaps.length >= 30 || runner.flaps.includes(step) ? runner : { ...runner, flaps: [...runner.flaps, step] }
    })
  },

  tick(raw: unknown, dtMs: number): State {
    const state = raw as State
    const time = state.time + dtMs
    if (state.overAt !== null) return { ...state, time }
    const course = courseOf(state.difficulty, state.seed)
    const step = Math.floor((time - GRACE_MS) / STEP_MS)
    return {
      ...state,
      time,
      runners: state.runners.map((runner) => advance(course, copy(runner), step)),
      overAt: step >= PLAY_STEPS ? time : null,
    }
  },

  scores(raw: unknown): Record<string, number> | null {
    const { time, overAt, runners } = raw as State
    if (overAt === null || time < overAt + FINALE_MS) return null
    return Object.fromEntries(runners.map(({ id, team }) => [id, teamMetres(runners, team)]))
  },
} satisfies SharedLogic
