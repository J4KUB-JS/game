import { describe, expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { BOARDS, HEIGHT, WIDTH } from './boards.ts'
import { golfBot } from './bots.ts'
import {
  DURATION_MS,
  MAX_ROUNDS,
  MAX_SHOT,
  PLAY_MS,
  ROLL_MS,
  aimMs,
  distance,
  progress,
  rollAll,
  startTurn,
  roll,
  server,
  trayAt,
  type State,
} from './logic.ts'

const group = (count: number): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `Gracz ${i}`, bg: '#fff', ink: '#000', team: i }))
const run = (state: State, ms: number, step = 50) => {
  for (let time = 0; time < ms; time += step) state = server.tick(state, step)
  return state
}
/** Jedna tura: strzały podanych graczy, pozostali przegapiają. */
function turn(state: State, shots: Record<string, [vx: number, vy: number]>) {
  const { round } = state
  for (const [id, [vx, vy]] of Object.entries(shots)) state = server.input(state, id, { vx, vy, round })
  while (state.round === round && state.overAt === null) state = server.tick(state, 50)
  return state
}
/** Cała gra botów z podanym błędem ręki. */
function play(seed: number, difficulty: number, errors: number[]) {
  const random = seededRandom(seed)
  const bots = errors.map((error, i) => golfBot(`p${i}`, random, error))
  let state: State = server.init(group(errors.length), difficulty, seed)
  while (!server.scores(state) && state.time < DURATION_MS) {
    for (const bot of bots) state = bot(state)
    state = server.tick(state, 50)
  }
  return state
}

describe.each(BOARDS.map((board, index) => ({ name: board.name, index, board })))('plansza $name', ({ index, board }) => {
  test('z każdego startu jest droga do kufla', () => {
    expect(distance(index, ...board.tee)).toBeLessThan(500)
    expect(progress(index, { x: board.tee[0], y: board.tee[1] })).toBe(0)
  })

  test('da się ją przejść w czasie, na najłatwiejszej i najtrudniejszej', () => {
    for (const difficulty of [1, 10]) {
      const state = play(index, difficulty, [0, 0])
      expect(state.board).toBe(index)
      expect(state.pucks.some((puck) => puck.doneAt !== null), `trudność ${difficulty}`).toBe(true)
    }
  })

  test('najmocniejszy strzał w żadną stronę nie przenika przez bandy', () => {
    for (let i = 0; i < 90; i++) {
      const angle = (i / 90) * 2 * Math.PI
      let state: State = server.init(group(2), 10, index)
      for (let shot = 0; shot < 3 && state.overAt === null; shot++) {
        const turned = angle + shot * 2
        state = turn(state, { p0: [Math.cos(turned) * MAX_SHOT, Math.sin(turned) * MAX_SHOT], p1: [0, 1] })
        const { x, y } = state.pucks[0]!
        expect(x > 0 && x < WIDTH && y > 0 && y < HEIGHT).toBe(true)
        // Krążek poza torem albo w ścianie nie miałby drogi do kufla.
        expect(distance(index, x, y)).toBeLessThan(500)
      }
    }
  })
})

test('ruch nie zależy od tego, jak często liczy go telefon albo serwer', () => {
  for (let index = 0; index < BOARDS.length; index++) {
    const puck = { ...server.init(group(2), 5, index).pucks[0]!, vx: 90, vy: -150 }
    const once = roll({ ...puck }, index, 5, 3000)
    const often = { ...puck }
    for (let ms = 0; ms <= 3000; ms += 16.7) roll(often, index, 5, ms)
    roll(often, index, 5, 3000)
    expect(often).toEqual(once)
  }
})

test('tura rusza, gdy wszyscy wycelowali, i nikt nie rusza wcześniej', () => {
  const start = run(server.init(group(3), 5, 3), 500)
  let state = server.input(start, 'p0', { vx: 0, vy: -100, round: 1 })
  state = server.input(run(state, 500), 'p1', { vx: 50, vy: -100, round: 1 })
  expect(state.launchAt).toBeNull()
  expect(state.pucks.map(({ x, y }) => [x, y])).toEqual(start.pucks.map(({ x, y }) => [x, y]))
  // Do startu można zmienić zdanie.
  state = server.input(state, 'p0', { vx: 0, vy: -150, round: 1 })
  state = server.tick(server.input(state, 'p2', { vx: -50, vy: -100, round: 1 }), 50)
  expect(state.launchAt).not.toBeNull()
  expect(state.pucks.map((puck) => puck.vy)).toEqual([-150, -100, -100])
  expect(server.input(state, 'p0', { vx: 1, vy: 50, round: 1 })).toBe(state)
})

/** Krążki poza startem, w drugiej turze. */
function second(index: number, places: [x: number, y: number][], difficulty = 5): State {
  const state = server.init(group(places.length), difficulty, index)
  return { ...state, round: 2, pucks: state.pucks.map((puck, i) => ({ ...puck, x: places[i]![0], y: places[i]![1] })) }
}

test('można wybić rywala, a w pierwszej turze jeszcze nie', () => {
  // Pusty środek Zygzaka: jeden jedzie w prawo, drugi stoi mu na drodze.
  const start = second(0, [[25, 82], [50, 82], [20, 20]])
  const hit = turn(start, { p0: [100, 0] })
  expect(hit.pucks[1]!.x).toBeGreaterThan(55)
  expect(hit.pucks[1]).toMatchObject({ knocks: 1, knockedBy: 'p0', strokes: 1 })
  expect(hit.pucks[0]!.x).toBeLessThan(hit.pucks[1]!.x)
  const calm = turn({ ...start, round: 1 }, { p0: [100, 0] })
  expect(calm.pucks[1]).toMatchObject({ x: 50, y: 82, knocks: 0 })
})

test('zderzenia nie wypychają nikogo przez bandy i nie zależą od liczby klatek', () => {
  const random = seededRandom(5)
  for (let index = 0; index < BOARDS.length; index++) {
    const [x, y] = BOARDS[index]!.tee
    for (let game = 0; game < 6; game++) {
      const places = Array.from({ length: 8 }, () => [x + random() * 9 - 4.5, y - random() * 9] as [number, number])
      const state = second(index, places)
      const pucks = state.pucks.map((puck) => {
        const angle = random() * 2 * Math.PI
        return { ...puck, vx: Math.cos(angle) * MAX_SHOT, vy: Math.sin(angle) * MAX_SHOT }
      })
      const once = rollAll(startTurn({ ...state, pucks }), index, 5, 3000)
      const often = startTurn({ ...state, pucks })
      for (let ms = 0; ms < 3000; ms += 16.7) rollAll(often, index, 5, ms)
      expect(rollAll(often, index, 5, 3000).pucks).toEqual(once.pucks)
      for (const puck of once.pucks) expect(distance(index, puck.x, puck.y)).toBeLessThan(500)
    }
  }
})

test('tace stoją, gdy wszyscy celują', () => {
  const state = run(server.init(group(2), 5, 3), 2000)
  expect(state.clock).toBe(0)
  expect(turn(state, { p0: [0, -100] }).clock).toBeLessThanOrEqual(ROLL_MS)
})

test('przegapiona tura też jest uderzeniem', () => {
  const state = turn(server.init(group(3), 5, 2), { p0: [0, -90] })
  expect(state.round).toBe(2)
  expect(state.pucks.map((puck) => puck.strokes)).toEqual([1, 1, 1])
  expect(state.pucks[1]).toMatchObject({ x: BOARDS[2]!.tee[0], y: BOARDS[2]!.tee[1] })
})

test('śmieci, obcy i strzały z innej tury nic nie zmieniają', () => {
  const state = server.init(group(2), 5, 2)
  for (const junk of [null, 4, {}, { vx: 1, round: 1 }, { vx: 999, vy: 0, round: 1 }, { vx: NaN, vy: 1, round: 1 }, { vx: 0, vy: 0, round: 1 }, { vx: 50, vy: 0, round: 2 }, { vx: 50, vy: 0 }]) {
    expect(server.input(state, 'p1', junk)).toBe(state)
  }
  expect(server.input(state, 'obcy', { vx: 50, vy: 0, round: 1 })).toBe(state)
})

test('do kufla wpada wolny krążek, a rozpędzony przelatuje', () => {
  const [x, y] = BOARDS[0]!.cup
  const base = { ...server.init(group(1), 5, 0).pucks[0]!, x, y: y + 11, t: 0 }
  expect(roll({ ...base, vy: -60 }, 0, 5, 2000).doneAt).not.toBeNull()
  const fast = roll({ ...base, vy: -220 }, 0, 5, 80)
  expect(fast.doneAt).toBeNull()
})

test('wygrywa mniej uderzeń, potem kto szybciej wpadł w turze, a reszta ma punkty za drogę', () => {
  const [x, y] = BOARDS[4]!.cup
  const near = (state: State, ids: string[]) => ({
    ...state,
    pucks: state.pucks.map((puck) => (ids.includes(puck.id) ? { ...puck, x, y: y + 9 + 2 * ids.indexOf(puck.id) } : puck)),
  })
  let state = turn(near(server.init(group(4), 1, 4), ['p0', 'p1']), { p0: [0, -60], p1: [0, -45] })
  expect(state.overAt).toBeNull()
  state = turn(near(state, ['p2']), { p2: [0, -40] })
  // Został jeden, więc koniec.
  expect(state.overAt).not.toBeNull()
  const scores = server.scores(run(state, 2000))!
  expect(scores.p0).toBeGreaterThan(scores.p1!)
  expect(scores.p1).toBeGreaterThanOrEqual(100 * MAX_ROUNDS)
  expect(scores.p2).toBeLessThan(100 * MAX_ROUNDS)
  expect(scores.p2).toBeGreaterThanOrEqual(100)
  expect(scores.p3).toBe(0)
})

test('nawet najwolniejsze tury mieszczą się w czasie', () => {
  for (const difficulty of [1, 10]) {
    const state = run(server.init(group(8), difficulty, 3), DURATION_MS - 1000)
    expect(server.scores(state)).not.toBeNull()
    expect(state.round).toBeGreaterThanOrEqual(5)
  }
  expect(aimMs(10, 2)).toBeGreaterThan(2500)
})

test('gdy nikt nic nie robi, gra kończy się zerami', () => {
  for (let index = 0; index < BOARDS.length; index++) {
    const state = run(server.init(group(2), 10, index), PLAY_MS + 2000)
    expect(server.scores(state)).toEqual({ p0: 0, p1: 0 })
  }
})

test('taca zawsze zostawia miejsce i nie przeskakuje', () => {
  for (const tray of BOARDS[3]!.trays) {
    for (let ms = 0; ms < 9000; ms += 5) {
      const x = trayAt(tray, ms, 10)
      expect(x >= tray.from && x <= tray.to).toBe(true)
      expect(Math.abs(trayAt(tray, ms + 5, 10) - x)).toBeLessThan(1)
    }
  }
})

/** Średnia liczba uderzeń jednej osoby. Kto nie wpadł, liczy się jak po ostatniej turze. */
function averageStrokes(difficulty: number, error: number, games: number) {
  let sum = 0
  for (let seed = 0; seed < games; seed++) {
    const puck = play(seed, difficulty, [error]).pucks[0]!
    sum += puck.doneAt === null ? MAX_ROUNDS + 1 : puck.strokes
  }
  return sum / games
}

test('trudność i słabsza ręka dokładają uderzeń', () => {
  const easy = averageStrokes(1, 0.15, 12)
  expect(averageStrokes(10, 0.15, 12)).toBeGreaterThan(easy)
  expect(averageStrokes(1, 0.8, 12)).toBeGreaterThan(easy)
}, 30_000)
