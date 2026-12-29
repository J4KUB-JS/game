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
const FIRST = 62
const CAP_REACH = 6

/** Trzymany palec pcha w górę tak samo mocno, jak puszczony ciągnie w dół. */
const LIFT = 0.032
const MAX_V = 0.85
const RUSH = 1.12
/** O tyle szybciej leci się pod koniec niż na starcie. */
const FASTER = 0.2
export const FRENZY_SPEED = 1.8

/** Kroki. */
const STUN = 75
const SAFE = 110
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
export interface Wall {
  from: number
  to: number
  free: [top: number, bottom: number][]
}
export interface Course {
  speed: number
  zaps: Zap[]
  /** Neony stojące razem: skąd dokąd sięgają i którędy da się przelecieć. */
  walls: Wall[]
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

/** Tyle kroków ma gracz na zauważenie neonu i nabranie prędkości, zanim zacznie się liczyć droga. */
const reaction = (difficulty: number) => 95 - difficulty * 3.8
/** Taki zapas od krawędzi przejścia zakładam, żeby nie trzeba było lecieć na styk. */
const MARGIN = 9

/** Ile najwyżej trzeba się przesunąć w pionie, żeby z dowolnego miejsca za jedną ścianą trafić w przejście następnej. */
function detour(before: Wall['free'], after: Wall['free']): number {
  // Wąska szpara się nie liczy jako przejście, ale ktoś mógł się nią przecisnąć i też musi zdążyć dalej.
  const wide = after.filter(([top, bottom]) => bottom - top >= 2 * MARGIN)
  const away = (y: number) => Math.min(...wide.map(([top, bottom]) => Math.max(0, top + MARGIN - y, y - bottom + MARGIN)))
  let worst = 0
  for (const [top, bottom] of before) for (let y = top + RADIUS; y <= bottom - RADIUS; y += 2) worst = Math.max(worst, away(y))
  return worst
}

/**
 * Układa neony tak, żeby każdy dało się ominąć z każdej wysokości, na jakiej można minąć poprzedni.
 * Liczy najszybszy lot bez szału i neony wydłużone tak jak u lidera.
 */
export function makeCourse(difficulty: number, seed: number): Course {
  const random = seededRandom(seed)
  const level = difficulty - 1
  const speed = (26 + level * 1.1) / 100
  const fastest = speed * (1 + FASTER) * RUSH
  const zaps: Zap[] = []
  const walls: Wall[] = []
  const caps: Cap[] = []
  const rockets: number[] = []
  const between = (low: number, high: number) => low + random() * (high - low)

  /** Kapsle układają się w linię, falę albo łuk. */
  function row(x: number, y: number, count: number, bent: boolean) {
    const shape = bent ? Math.floor(random() * 3) : 0
    const tilt = random() < 0.5 ? -1 : 1
    for (let i = 0; i < count; i++) {
      const part = i / (count - 1)
      const bend = shape === 0 ? 0 : shape === 1 ? (part - 0.5) * 26 : (4 * part * (1 - part) - 0.5) * 18
      caps.push({ x: x + i * 4.6, y: Math.max(8, Math.min(HEIGHT - 6, y + bend * tilt)) })
    }
  }

  let end = FIRST
  let free: Wall['free'] = [[0, HEIGHT]]
  let calm = 3 + Math.floor(random() * 2)
  /** Raz zasłonięta podłoga, raz sufit: nie da się przelecieć gry bez ruchu. */
  let low = true
  const length = speed * (1 + FASTER) * RUSH * FRENZY_SPEED * PLAY_STEPS
  while (end < length) {
    if (calm-- === 0) {
      // Korek dostaje pusty kawałek trasy, żeby dało się go zobaczyć i ominąć.
      rockets.push(end + 2)
      row(end + 14, between(25, 75), 9, true)
      end += fastest * (WARN + 65)
      free = [[0, HEIGHT]]
      calm = 3 + Math.floor(random() * (difficulty > 5 ? 2 : 3))
      continue
    }
    const kind = random()
    const half = 9 + level * 0.8
    const group: Zap[] = []
    if (kind < 0.45) {
      // Pionowy albo ukośny neon przy podłodze lub suficie.
      const lean = random() < 0.35 ? (random() < 0.5 ? -35 : 35) : 0
      const reach = half + 5
      const tall = lean ? reach * 0.82 : reach
      group.push({ x: 0, y: low ? HEIGHT - 4 - tall : 4 + tall, half: reach, angle: 90 + lean, spin: 0 })
      low = !low
    } else if (kind < 0.65) {
      group.push({ x: 0, y: between(32, 70), half, angle: random() < 0.5 ? 0 : random() < 0.5 ? 40 : -40, spin: 0 })
    } else if (kind < 0.82 && difficulty >= 3) {
      // Kręci się na środku, więc zostają przejścia górą i dołem.
      group.push({ x: 0, y: between(47, 53), half, angle: between(0, 180), spin: (random() < 0.5 ? -1 : 1) * (0.7 + level * 0.06) })
    } else {
      // Brama z dwóch neonów.
      const gap = 56 - level * 1.8
      const middle = between(gap / 2 + 14, HEIGHT - gap / 2 - 14)
      const top = middle - gap / 2
      const bottom = HEIGHT - middle - gap / 2
      group.push({ x: 0, y: top / 2, half: top / 2 - 2, angle: 90, spin: 0 }, { x: 0, y: HEIGHT - bottom / 2, half: bottom / 2 - 2, angle: 90, spin: 0 })
    }

    const wide = Math.max(...group.map((zap) => halfOf(zap, 1) * (zap.spin ? 1 : Math.abs(wave(zap.angle + 90))))) + THICK
    const next = gaps(group)
    const x = end + fastest * (reaction(difficulty) + detour(free, next) / (MAX_V * 0.9)) + wide
    for (const zap of group) zaps.push({ ...zap, x })
    walls.push({ from: x - wide, to: x + wide, free: next })
    // Kapsle pokazują bezpieczną drogę.
    const roomy = next.filter(([top, bottom]) => bottom - top >= 2 * MARGIN)
    const [top, bottom] = roomy[Math.floor(random() * roomy.length)]!
    if (random() < 0.8) row(x - 9, between(top + MARGIN, bottom - MARGIN), 5, false)
    end = x + wide
    free = next
  }
  return { speed, zaps, walls, caps: caps.sort((a, b) => a.x - b.x), rockets }
}

/** Wolne miejsca nad neonami, między nimi i pod nimi. */
function gaps(group: Zap[]): Wall['free'] {
  const free: Wall['free'] = []
  let top = 0
  for (const zap of [...group].sort((a, b) => a.y - b.y)) {
    const tall = halfOf(zap, 1) * (zap.spin ? 1 : Math.abs(wave(zap.angle))) + THICK
    if (zap.y - tall - top >= 2 * RADIUS) free.push([top, zap.y - tall])
    top = zap.y + tall
  }
  if (HEIGHT - top >= 2 * RADIUS) free.push([top, HEIGHT])
  return free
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
