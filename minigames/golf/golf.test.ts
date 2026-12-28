import { describe, expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { BOARDS, HEIGHT, WIDTH } from './boards.ts'
import { golfBot } from './bots.ts'
import {
  CHASE_MS,
  DURATION_MS,
  GRACE_MS,
  MAX_SHOT,
  PLAY_MS,
  distance,
  progress,
  roll,
  server,
  trayAt,
  type Puck,
  type State,
} from './logic.ts'

const group = (count: number): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `Gracz ${i}`, bg: '#fff', ink: '#000', team: i }))
const run = (state: State, ms: number, step = 50) => {
  for (let time = 0; time < ms; time += step) state = server.tick(state, step)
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
      for (let shot = 0; shot < 3; shot++) {
        const turned = angle + shot * 2
        state = server.input(state, 'p0', { vx: Math.cos(turned) * MAX_SHOT, vy: Math.sin(turned) * MAX_SHOT, at: state.time })
        state = run(state, 2500)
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
    const shot = server.input(server.init(group(2), 5, index), 'p0', { vx: 90, vy: -150, at: 0 })
    const often = run(shot, 3000, 10).pucks[0]
    expect(run(shot, 3000, 50).pucks[0]).toEqual(often)
    expect(run(shot, 3000, 250).pucks[0]).toEqual(often)
  }
})

test('strzał spóźniony przez sieć daje ten sam tor co na telefonie', () => {
  const start = run(server.init(group(2), 5, 3), 1000)
  const shot = { vx: 20, vy: -140, at: 1000 }
  const phone: Puck = roll({ ...start.pucks[0]!, next: shot }, 3, 5, 3000)
  const late = run(server.input(run(start, 150), 'p0', shot), 1850)
  expect(late.pucks[0]).toEqual(phone)
  // Dalej niż o czas podróży przez sieć cofnąć się nie da.
  const cheat = server.input(run(start, 1000), 'p0', { ...shot, at: 0 })
  expect(cheat.pucks[0]!.next!.at).toBe(2000 - GRACE_MS)
})

test('strzał w ruchu czeka, aż krążek stanie, a śmieci nic nie zmieniają', () => {
  let state = run(server.input(server.init(group(2), 5, 2), 'p0', { vx: 0, vy: -90, at: 0 }), 300)
  state = server.input(state, 'p0', { vx: 60, vy: 0, at: 300 })
  expect(state.pucks[0]!.next).not.toBeNull()
  expect(server.input(state, 'p0', { vx: 1, vy: 50, at: 300 })).toBe(state)
  state = run(state, 4000)
  expect(state.pucks[0]!.shots).toBe(2)
  for (const junk of [null, 4, {}, { vx: 1 }, { vx: 999, vy: 0, at: 0 }, { vx: NaN, vy: 1, at: 0 }, { vx: 0, vy: 0, at: 0 }]) {
    expect(server.input(state, 'p1', junk)).toBe(state)
  }
  expect(server.input(state, 'obcy', { vx: 50, vy: 0, at: 0 })).toBe(state)
})

test('do kufla wpada wolny krążek, a rozpędzony przelatuje', () => {
  const [x, y] = BOARDS[0]!.cup
  const base = { ...server.init(group(1), 5, 0).pucks[0]!, x, y: y + 11, t: 0 }
  expect(roll({ ...base, vy: -60 }, 0, 5, 2000).doneAt).not.toBeNull()
  const fast = roll({ ...base, vy: -220 }, 0, 5, 80)
  expect(fast.doneAt).toBeNull()
})

test('po pierwszym w kuflu reszta ma mniej czasu, a wynik nagradza kolejność i drogę', () => {
  let state = run(server.init(group(3), 1, 4), 1000)
  const [x, y] = BOARDS[4]!.cup
  state = {
    ...state,
    pucks: state.pucks.map((puck, i) => (i === 0 ? { ...puck, x, y: y + 7, vy: -40 } : i === 1 ? { ...puck, x: 22, y: 60 } : puck)),
  }
  state = run(state, 1000)
  expect(state.deadline).toBe(state.pucks[0]!.doneAt! + CHASE_MS)
  const scores = server.scores(run(state, CHASE_MS + 2000))!
  expect(scores.p0).toBeGreaterThan(1000)
  expect(scores.p1).toBeGreaterThan(20)
  expect(scores.p1).toBeLessThan(100)
  expect(scores.p2).toBe(0)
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

/** Średni czas do kufla w sekundach. Kto nie wpadł, liczy się jak cała gra. */
function averageTime(difficulty: number, error: number, boards = BOARDS.map((_, i) => i)) {
  const times = boards.flatMap((board) => play(board, difficulty, [error, error]).pucks.map((puck) => (puck.doneAt ?? PLAY_MS) / 1000))
  return times.reduce((sum, time) => sum + time, 0) / times.length
}

test('trudność i słabsza ręka wydłużają drogę do kufla', () => {
  if (process.env.GOLF) {
    const table = BOARDS.map(({ name }, i) => [name, ...[1, 5, 10].map((d) => averageTime(d, 0.2, [i, i + 6, i + 12]).toFixed(1))])
    process.stdout.write(JSON.stringify(table) + '\n')
  }
  const easy = averageTime(1, 0.2)
  expect(averageTime(10, 0.2)).toBeGreaterThan(easy)
  expect(averageTime(1, 0.8)).toBeGreaterThan(easy)
}, 20_000)
