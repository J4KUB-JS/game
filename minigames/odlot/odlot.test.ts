import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { flyBot } from './bots.ts'
import {
  DURATION_MS,
  FULL,
  GRACE_MS,
  HEIGHT,
  PLAY_MS,
  RADIUS,
  STEP_MS,
  WARN,
  advance,
  copy,
  courseOf,
  frenzied,
  makeCourse,
  metres,
  server,
  teamMetres,
  type Course,
  type Runner,
  type State,
} from './logic.ts'

const players = (count: number, team = (i: number) => i): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `G${i}`, bg: '#000', ink: '#fff', team: team(i) }))
const EMPTY = { speed: 0.3, zaps: [], walls: [], caps: [], rockets: [] }
const fresh = (more: Partial<Runner> = {}): Runner => ({ ...server.init(players(1), 3, 1).runners[0]!, waiting: false, ...more })

const run = (state: State, ms: number, dt = 50) => {
  for (let passed = 0; passed < ms; passed += dt) state = server.tick(state, dt)
  return state
}
const play = (count: number, difficulty: number, seed: number, slip: number, team?: (i: number) => number) => {
  const random = seededRandom(seed)
  let state = server.init(players(count, team), difficulty, seed)
  const bots = state.runners.map(({ id }) => flyBot(id, random, slip))
  while (!server.scores(state)) {
    for (const bot of bots) state = bot(state)
    state = server.tick(state, 50)
  }
  return state
}
const KEYS: [number, boolean][] = [[0, true], [40, false], [75, true], [130, false], [160, true], [175, false], [260, true], [330, false]]

test('trasa jest ta sama z tego samego ziarna, a kapsle są w zasięgu', () => {
  expect(makeCourse(5, 7)).toEqual(makeCourse(5, 7))
  expect(makeCourse(5, 7)).not.toEqual(makeCourse(5, 8))
  for (let difficulty = 1; difficulty <= 10; difficulty++) {
    for (const { y } of makeCourse(difficulty, 3).caps) expect(y > RADIUS && y < HEIGHT).toBe(true)
  }
})

/** Czy z tego miejsca da się dolecieć za `to`, zmieniając palec najwyżej co 120 ms. */
function canPass(course: Course, start: Runner, to: number): boolean {
  let level = [start]
  for (let i = 0; i < 60 && level.length; i++) {
    const seen = new Map<string, Runner>()
    for (const from of level) {
      for (const up of [true, false]) {
        const next = advance(course, { ...copy(from), up }, from.step + 12)
        if (next.crashes) continue
        if (next.x > to) return true
        seen.set(`${Math.round(next.y / 2)}/${Math.round(next.v * 5)}`, next)
      }
    }
    level = [...seen.values()]
  }
  return false
}

test('każdy neon da się ominąć z każdej wysokości, także w końcówce i u lidera', () => {
  for (const difficulty of [1, 5, 10]) {
    for (const seed of [1, 2]) {
      const course = { ...makeCourse(difficulty, seed), rockets: [], caps: [] }
      for (let i = 0; i < 20; i++) {
        const [wall, next] = [course.walls[i]!, course.walls[i + 1]!]
        const near = { ...course, zaps: course.zaps.filter(({ x }) => x > wall.to && x < next.to) }
        for (const [top, bottom] of wall.free) {
          for (let y = top + RADIUS; y <= bottom - RADIUS; y += 12) {
            const start = fresh({ x: wall.to + RADIUS, y, step: 2250 + i, narrow: 1 })
            expect(canPass(near, start, next.to + RADIUS), `trudność ${difficulty}, ziarno ${seed}, neon ${i + 1}, wysokość ${y}`).toBe(true)
          }
        }
      }
    }
  }
})

test('trzymanie unosi, puszczenie opuszcza, a kto nie dotknie, nie rusza', () => {
  let state = run(server.init(players(2), 3, 1), 1000)
  state = run(server.input(state, 'p0', { at: 100, up: true }), 500)
  const high = state.runners[0]!
  expect(high.y).toBeLessThan(HEIGHT - RADIUS - 3)
  state = run(server.input(state, 'p0', { at: 150, up: false }), 1500)
  expect(state.runners[0]!.y).toBeGreaterThan(high.y)
  expect(state.runners[1]!.x).toBe(0)
})

test('sufit i podłoga nie bolą', () => {
  const top = advance(EMPTY, fresh({ up: true }), 400)
  expect(top).toMatchObject({ y: RADIUS, crashes: 0 })
  expect(advance(EMPTY, { ...copy(top), up: false }, 800)).toMatchObject({ y: HEIGHT - RADIUS, crashes: 0 })
})

test('neon poraża: gracz traci czas i pół paska, a potem sam biegnie dalej', () => {
  const course = { ...EMPTY, zaps: [{ x: 10, y: 90, half: 9, angle: 90, spin: 0 }] }
  const hit = advance(course, fresh({ meter: 9 }), 60)
  expect(hit).toMatchObject({ crashes: 1, meter: 4 })
  const later = advance(course, copy(hit), 260)
  expect(later.crashes).toBe(1)
  expect(later.x).toBeGreaterThan(hit.x + 20)
  // Górą da się przelecieć.
  expect(advance(course, fresh({ y: 40, up: true }), 60).crashes).toBe(0)
})

test('korek ostrzega, celuje w gracza i da się go ominąć', () => {
  const course = { ...EMPTY, rockets: [1] }
  const warned = advance(course, fresh({ y: 97 }), WARN)
  expect(warned).toMatchObject({ crashes: 0 })
  expect(warned.shot!.y).toBeCloseTo(97)
  expect(advance(course, copy(warned), 300).crashes).toBe(1)
  expect(advance(course, { ...copy(warned), up: true }, 300)).toMatchObject({ crashes: 0, dodged: 1, shot: null })
})

test('kapsle ładują szał, w którym neony nie zatrzymują', () => {
  const caps = Array.from({ length: FULL }, (_, i) => ({ x: 5 + i, y: HEIGHT - RADIUS }))
  const course = { ...EMPTY, caps, zaps: [{ x: 60, y: 90, half: 9, angle: 90, spin: 0 }] }
  const wild = advance(course, fresh(), 90)
  expect(wild).toMatchObject({ grabs: FULL, meter: 0 })
  expect(frenzied(wild)).toBe(true)
  expect(advance(course, copy(wild), 220)).toMatchObject({ crashes: 0, smashed: 0 })
})

test('ten sam lot wychodzi na telefonie i na serwerze, także przy opóźnieniu sieci', () => {
  const fly = (delay: number, dt: number) => {
    let state = server.init(players(1), 5, 4)
    for (let time = 0; time < 9000; time += dt) {
      for (const [at, up] of KEYS) {
        const arrives = at * STEP_MS + delay
        if (arrives >= time && arrives < time + dt) state = server.input(state, 'p0', { at, up })
      }
      state = server.tick(state, dt)
    }
    return advance(courseOf(5, 4), copy(state.runners[0]!), 900)
  }
  const phone = advance(courseOf(5, 4), { ...copy(server.init(players(1), 5, 4).runners[0]!), keys: [...KEYS], heard: KEYS.length }, 900)
  expect(fly(0, 50)).toEqual(phone)
  expect(fly(200, 50)).toEqual(phone)
  expect(fly(0, 16)).toEqual(phone)
})

test('spóźnione dotknięcie nie działa wstecz ani przed wcześniejszym, a śmieci serwer odrzuca', () => {
  let state = run(server.init(players(1), 3, 1), 2000)
  state = server.input(server.input(state, 'p0', { at: 190, up: true }), 'p0', { at: 10, up: false })
  expect(state.runners[0]!.keys).toEqual([[190, true], [190, false]])
  expect(server.input(state, 'p0', { at: 9999, up: true }).runners[0]!.keys.at(-1)![0]).toBe(240)
  expect((2000 - GRACE_MS) / STEP_MS).toBeLessThanOrEqual(190)
  for (const bad of [{ at: 1.5, up: true }, { at: '1', up: true }, { at: 5 }, null, 7, {}]) expect(server.input(state, 'p0', bad)).toBe(state)
})

test('w parach liczy się suma, a wynik jest gotowy przed końcem czasu', () => {
  const state = play(4, 4, 11, 0.2, (i) => i % 2)
  const scores = server.scores(state)!
  expect(scores.p0).toBe(scores.p2)
  expect(scores.p0).toBe(metres(state.runners[0]!.x) + metres(state.runners[2]!.x))
  expect(scores.p0).toBe(teamMetres(state.runners, 0))
  expect(state.time).toBeLessThan(DURATION_MS)
  expect(state.time).toBeGreaterThan(PLAY_MS)
})

test('trudniejszy poziom częściej poraża, a trasy starcza do końca', () => {
  const crashes = (difficulty: number) =>
    [1, 2, 3, 4, 5, 6].flatMap((seed) => play(4, difficulty, seed, 0.35).runners).reduce((sum, runner) => sum + runner.crashes, 0)
  expect(crashes(10)).toBeGreaterThan(crashes(1) * 1.3)
  const course = courseOf(10, 5)
  const wild = advance(course, fresh({ frenzyUntil: 9999, up: true }), 3000)
  expect(wild.x).toBeLessThan(course.zaps.at(-1)!.x)
})
