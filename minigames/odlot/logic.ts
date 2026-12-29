import type { MinigamePlayer, SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

/**
 * Lot liczy się w równych krokach po 10 ms, więc telefon i serwer dostają z tych samych dotknięć ten sam wynik.
 * Wysokość świata to 100 jednostek, y rośnie w dół.
 */
export const STEP_MS = 10
export const PLAY_MS = 30_000
/** Tyle serwer czeka na dotknięcia spóźnione przez sieć. */
export const GRACE_MS = 250
const FINALE_MS = 2300
export const DURATION_MS = 33_000
/** W końcówce wszyscy lecą szybciej. */
export const RUSH_MS = 8000

export const HEIGHT = 100
export const RADIUS = 3
/** Połowa grubości neonu. */
export const THICK = 1.5
const SLOT = 42
const FIRST_SLOT = 70
const CAP_REACH = 6

/** Trzymany palec pcha w górę tak samo mocno, jak puszczony ciągnie w dół. */
const LIFT = 0.032
const MAX_V = 0.85
const RUSH = 1.2
/** O tyle szybciej leci się pod koniec niż na starcie. */
const FASTER = 0.25
export const FRENZY_SPEED = 1.8

/** Kroki. */
const STUN = 75
const SAFE = 90
export const FRENZY = 180
/** Korek: tyle ostrzega, a w tej chwili ostrzeżenia przestaje celować. */
export const WARN = 100
const LOCK = 68
/** Korek wylatuje w tej odległości przede mną i zbliża się o tyle na krok. */
const ROCKET_FROM = 52
const ROCKET_SPEED = 0.85

/** Tyle kapsli trzeba na szał. */
export const FULL = 20

/** Świecąca rura neonu. Środek, połowa długości i kąt w stopniach. */
export interface Zap {
  x: number
  y: number
  half: number
  angle: number
  /** Stopnie na krok. Zero to neon nieruchomy. */
  spin: number
}
export interface Cap {
  x: number
  y: number
}
export interface Course {
  speed: number
  zaps: Zap[]
  caps: Cap[]
  /** Miejsca trasy, w których ktoś odpala we mnie korek. */
  rockets: number[]
}

export interface Runner {
  id: string
  team: number
  /** Do tego kroku lot jest policzony. */
  step: number
  x: number
  y: number
  v: number
  /** Trzyma palec. */
  up: boolean
  /** Jeszcze nie ruszył: czeka na pierwsze dotknięcie. */
  waiting: boolean
  stunUntil: number
  safeUntil: number
  frenzyUntil: number
  meter: number
  /** Następny neon, kapsel i korek. */
  zap: number
  cap: number
  rocket: number
  /** Złapane kapsle, które mogą być jeszcze na ekranie. */
  got: number[]
  grabs: number
  crashes: number
  /** Ostatni neon rozbity w szale. */
  smashed: number
  /** Korek lecący we mnie: od kroku `at`, na wysokości `y`. */
  shot: { at: number; y: number } | null
  /** Ile korków minęło mnie bez trafienia. */
  dodged: number
  /** Utrudnienie lidera, od 0 do 1: dłuższe neony. */
  narrow: number
  /** Dotknięcia jeszcze niepoliczone: krok i czy palec jest na ekranie. */
  keys: [step: number, up: boolean][]
  /** Ile dotknięć doszło od początku gry. */
  heard: number
}

export interface State {
  time: number
  difficulty: number
  seed: number
  runners: Runner[]
  overAt: number | null
}

export type Input = { at: number; up: boolean } | { narrow: number }

const PLAY_STEPS = PLAY_MS / STEP_MS

export function makeCourse(difficulty: number, seed: number): Course {
  const random = seededRandom(seed)
  const level = difficulty - 1
  const zaps: Zap[] = []
  const caps: Cap[] = []
  const rockets: number[] = []
  const between = (low: number, high: number) => low + random() * (high - low)

  /** Kapsle układają się w linię, falę albo łuk. */
  function row(x: number, y: number, count: number) {
    const shape = Math.floor(random() * 3)
    const tilt = random() < 0.5 ? -1 : 1
    for (let i = 0; i < count; i++) {
      const part = i / (count - 1)
      const bend = shape === 0 ? 0 : shape === 1 ? (part - 0.5) * 26 : (4 * part * (1 - part) - 0.5) * 18
      caps.push({ x: x + i * 4.6, y: Math.max(8, Math.min(HEIGHT - 6, y + bend * tilt)) })
    }
  }

  let slot = 0
  let calm = 3 + Math.floor(random() * 2)
  /** Raz zasłonięta podłoga, raz sufit: nie da się przelecieć gry bez ruchu. */
  let low = true
  while (slot < 72) {
    const x = FIRST_SLOT + slot * SLOT
    if (calm-- === 0) {
      // Korek dostaje pusty kawałek trasy, żeby dało się go zobaczyć i ominąć.
      rockets.push(x - 34)
      row(x, between(25, 75), 9)
      slot += 2
      calm = 3 + Math.floor(random() * (difficulty > 5 ? 2 : 3))
      continue
    }
    const kind = random()
    const half = 13 + level * 0.75
    if (kind < 0.45) {
      // Pionowy albo ukośny neon przy podłodze lub suficie.
      const lean = random() < 0.35 ? (random() < 0.5 ? -35 : 35) : 0
      const reach = half + 5
      const tall = lean ? reach * 0.82 : reach
      zaps.push({ x, y: low ? HEIGHT - 5 - tall : 5 + tall, half: reach, angle: 90 + lean, spin: 0 })
      row(x - 8, low ? between(14, 40) : between(60, 86), 5)
      low = !low
    } else if (kind < 0.65) {
      zaps.push({ x, y: between(28, 74), half, angle: random() < 0.5 ? 0 : random() < 0.5 ? 40 : -40, spin: 0 })
      if (random() < 0.6) row(x + SLOT / 2 - 9, between(15, 88), 5)
    } else if (kind < 0.82 && difficulty >= 3) {
      // Kręci się na środku, więc zostają przejścia górą i dołem.
      zaps.push({ x, y: between(42, 58), half: half + 1, angle: between(0, 180), spin: (random() < 0.5 ? -1 : 1) * (0.7 + level * 0.06) })
    } else {
      // Brama z dwóch neonów.
      const gap = 50 - level * 1.7
      const middle = between(gap / 2 + 14, HEIGHT - gap / 2 - 14)
      const top = middle - gap / 2
      const bottom = HEIGHT - middle - gap / 2
      zaps.push({ x, y: top / 2, half: top / 2 - 2, angle: 90, spin: 0 }, { x, y: HEIGHT - bottom / 2, half: bottom / 2 - 2, angle: 90, spin: 0 })
      row(x - 9, middle, 5)
    }
    slot++
  }
  return { speed: (27 + level * 1.2) / 100, zaps, caps: caps.sort((a, b) => a.x - b.x), rockets }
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

/** Zaokrąglony, bo ostatnie cyfry sinusa mogą się różnić między telefonami. */
const wave = (degrees: number) => Math.round(Math.sin((degrees * Math.PI) / 180) * 1e6) / 1e6
export const angleOf = (zap: Zap, step: number) => zap.angle + zap.spin * step
export const halfOf = (zap: Zap, narrow: number) => zap.half * (1 + (zap.angle === 90 && !zap.spin ? 0.12 : 0.3) * narrow)

export const stunned = (runner: Runner) => runner.step < runner.stunUntil
export const frenzied = (runner: Runner) => runner.step < runner.frenzyUntil
/** Jak daleko przede mną jest korek. Null, dopóki tylko ostrzega. */
export const shotAhead = ({ shot, step }: Pick<Runner, 'shot' | 'step'>) =>
  shot && step >= shot.at + WARN ? ROCKET_FROM - (step - shot.at - WARN) * ROCKET_SPEED : null

/** Czy koło gracza dotyka neonu. */
function touches(zap: Zap, { x, y, step, narrow }: Runner): boolean {
  const half = halfOf(zap, narrow)
  if (Math.abs(zap.x - x) > half + RADIUS + THICK) return false
  const angle = angleOf(zap, step)
  const [cos, sin] = [wave(angle + 90), wave(angle)]
  const along = Math.max(-half, Math.min(half, (x - zap.x) * cos + (y - zap.y) * sin))
  const dx = x - zap.x - along * cos
  const dy = y - zap.y - along * sin
  const reach = RADIUS + THICK
  return dx * dx + dy * dy < reach * reach
}

/** Policz lot do kroku `until`. Zmienia podanego gracza, więc podawaj kopię. */
export function advance(course: Course, runner: Runner, until: number): Runner {
  const end = Math.min(until, PLAY_STEPS)
  while (runner.step < end) {
    const step = runner.step++
    while (runner.keys[0] && runner.keys[0][0] <= step) {
      runner.up = runner.keys.shift()![1]
      if (runner.up) runner.waiting = false
    }
    if (runner.waiting) continue
    if (step < runner.stunUntil) {
      // Porażony koziołkuje na podłogę.
      runner.v = Math.min(MAX_V, runner.v + LIFT)
      runner.y = Math.min(HEIGHT - RADIUS, runner.y + runner.v)
      if (runner.step === runner.stunUntil) runner.safeUntil = runner.step + SAFE
      continue
    }

    const frenzy = step < runner.frenzyUntil
    runner.v = Math.max(-MAX_V, Math.min(MAX_V, runner.v + (runner.up ? -LIFT : LIFT)))
    runner.y += runner.v
    if (runner.y < RADIUS || runner.y > HEIGHT - RADIUS) {
      runner.y = Math.max(RADIUS, Math.min(HEIGHT - RADIUS, runner.y))
      runner.v = 0
    }
    runner.x +=
      course.speed *
      (1 + (FASTER * step) / PLAY_STEPS) *
      (frenzy ? FRENZY_SPEED : 1) *
      (step >= PLAY_STEPS - RUSH_MS / STEP_MS ? RUSH : 1)

    const safe = frenzy || step < runner.safeUntil
    let crash = false
    for (let i = runner.zap; course.zaps[i] && course.zaps[i]!.x < runner.x + 40; i++) {
      if (i <= runner.smashed || !touches(course.zaps[i]!, runner)) continue
      if (frenzy) runner.smashed = i
      else if (!safe) crash = true
    }
    while (course.zaps[runner.zap] && course.zaps[runner.zap]!.x < runner.x - 40) runner.zap++

    const { shot } = runner
    if (!shot && course.rockets[runner.rocket]! < runner.x) {
      runner.rocket++
      runner.shot = { at: runner.step, y: runner.y }
    } else if (shot) {
      // Najpierw śledzi wysokość gracza, potem leci już prosto.
      if (step < shot.at + LOCK) runner.shot = { at: shot.at, y: shot.y + (runner.y - shot.y) * 0.12 }
      const ahead = shotAhead(runner)
      if (ahead !== null) {
        if (Math.abs(ahead) < RADIUS + 3 && Math.abs(shot.y - runner.y) < RADIUS + 2) {
          if (!safe) crash = true
          runner.shot = null
        } else if (ahead < -24) {
          runner.shot = null
          runner.dodged++
        }
      }
    }
    if (crash) {
      runner.crashes++
      runner.stunUntil = runner.step + STUN
      runner.meter = Math.floor(runner.meter / 2)
      runner.shot = null
      runner.v = -0.5
      continue
    }

    for (let i = runner.cap; course.caps[i] && course.caps[i]!.x < runner.x + CAP_REACH; i++) {
      const cap = course.caps[i]!
      if (runner.got.includes(i) || Math.abs(cap.y - runner.y) > CAP_REACH) continue
      runner.got.push(i)
      runner.grabs++
      if (!frenzy) runner.meter++
    }
    while (course.caps[runner.cap] && course.caps[runner.cap]!.x < runner.x - CAP_REACH) runner.cap++
    if (runner.got[0]! < runner.cap - 12) runner.got = runner.got.filter((i) => i >= runner.cap - 12)
    if (runner.meter >= FULL) {
      runner.meter = 0
      runner.frenzyUntil = runner.step + FRENZY
      // Po szale zostaje chwila na złapanie wysokości.
      runner.safeUntil = runner.frenzyUntil + 60
    }
  }
  return runner
}

export const copy = (runner: Runner): Runner => ({ ...runner, got: [...runner.got], keys: [...runner.keys] })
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
        y: HEIGHT - RADIUS,
        v: 0,
        up: false,
        waiting: true,
        stunUntil: 0,
        safeUntil: 0,
        frenzyUntil: 0,
        meter: 0,
        zap: 0,
        cap: 0,
        rocket: 0,
        got: [],
        grabs: 0,
        crashes: 0,
        smashed: -1,
        shot: null,
        dodged: 0,
        narrow: 0,
        keys: [],
        heard: 0,
      })),
    }
  },

  input(raw: unknown, playerId: string, input: unknown): State {
    const state = raw as State
    if (!input || typeof input !== 'object' || state.overAt !== null) return state
    const { at, up, narrow } = input as { at?: unknown; up?: unknown; narrow?: unknown }
    const change = (edit: (runner: Runner) => Runner) => ({
      ...state,
      runners: state.runners.map((runner) => (runner.id === playerId ? edit(runner) : runner)),
    })
    if (Number.isFinite(narrow)) {
      return change((runner) => ({ ...runner, narrow: Math.max(0, Math.min(1, narrow as number)) }))
    }
    if (!Number.isInteger(at) || typeof up !== 'boolean') return state
    return change((runner) => {
      if (runner.keys.length >= 60) return runner
      // Spóźnione dotknięcie działa od razu, a nie wstecz, i nigdy przed wcześniejszym.
      const step = Math.max(runner.step, runner.keys.at(-1)?.[0] ?? 0, Math.min(at as number, Math.floor(state.time / STEP_MS) + 40))
      return { ...runner, heard: runner.heard + 1, keys: [...runner.keys, [step, up]] }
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
