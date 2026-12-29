import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { bottleBot } from './bots.ts'
import {
  DIRECTIONS,
  DURATION_MS,
  FINALE_MS,
  GRACE_MS,
  HIT_POINTS,
  LOSS,
  PLAY_MS,
  blast,
  canEnter,
  cellAt,
  cellOf,
  floodAt,
  fuse,
  isStool,
  next,
  ringOf,
  server,
  stepTowards,
  type State,
} from './logic.ts'

const group = (count: number, teams = count): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `Gracz ${i}`, bg: '#fff', ink: '#000', team: i % teams }))
const run = (state: State, ms: number) => {
  for (let i = 0; i < ms; i += 50) state = server.tick(state, 50)
  return state
}
/** Pusta plansza z graczami na podanych polach. */
function empty(places: [x: number, y: number][], teams?: number): State {
  const state = server.init(group(places.length, teams), 1, 1)
  const runners = state.runners.map((runner, i) => {
    const cell = cellOf(...places[i]!)
    return { ...runner, moves: [{ at: 0, ms: 0, from: cell, to: cell, skip: 0 }] }
  })
  return { ...state, runners, crates: [], loot: {} }
}
const drop = (state: State, id: string) => server.input(state, id, { drop: true, at: state.time })
const points = (state: State) => state.runners.map((runner) => runner.points)
const BOOM = fuse(1) + GRACE_MS + 100

test('plansza jest ta sama dla wszystkich, a z każdego startu da się uciec przed własną butelką', () => {
  expect(server.init(group(8), 5, 7)).toEqual(server.init(group(8), 5, 7))
  for (let seed = 0; seed < 40; seed++) {
    const state = server.init(group(8), 5, seed)
    expect(state.crates.length).toBeGreaterThan(5)
    expect(state.crates.some(isStool)).toBe(false)
    for (const runner of state.runners) {
      const start = cellAt(runner, 0)
      const wet = blast(state, start, runner.range)
      const reach = new Set([start])
      for (let i = 0; i < 4; i++) {
        for (const cell of [...reach]) for (const way of DIRECTIONS) if (canEnter(state, next(cell, way))) reach.add(next(cell, way))
      }
      expect([...reach].some((cell) => !wet.includes(cell))).toBe(true)
    }
  }
})

test('piana leci na krzyż, staje na stołku i na pierwszej skrzynce', () => {
  const center = cellOf(4, 4)
  expect(blast({ crates: [], rings: 0 }, center, 2)).toHaveLength(9)
  const cells = blast({ crates: [cellOf(5, 4)], rings: 0 }, center, 3)
  expect(cells).toContain(cellOf(5, 4))
  expect(cells).not.toContain(cellOf(6, 4))
  expect(blast({ crates: [], rings: 0 }, cellOf(1, 0), 2)).not.toContain(cellOf(1, 1))
})

test('oblanie rywala daje mu minus, a mi plus, i na chwilę go ogłusza', () => {
  let state = run(drop(empty([[0, 0], [2, 0]]), 'p0'), 300)
  for (const [i, to] of [cellOf(0, 1), cellOf(0, 2), cellOf(0, 3)].entries()) {
    state = server.input(run(state, i ? 250 : 0), 'p0', { to, ms: 200, at: state.time + (i ? 250 : 0) })
  }
  state = run(state, BOOM)
  expect(points(state)).toEqual([HIT_POINTS, -LOSS])
  expect(state.events).toMatchObject([{ id: 'p1', by: 'p0', flood: false }])
  const stuck = state.runners[1]!
  expect(server.input({ ...state, time: stuck.stunUntil - 300 }, 'p1', { to: cellOf(3, 0), ms: 200, at: 0 }).runners[1]).toBe(stuck)
})

test('własna piana też oblewa, ale nikt na tym nie zyskuje', () => {
  const state = run(drop(empty([[0, 0], [8, 10]]), 'p0'), BOOM + 200)
  expect(points(state)).toEqual([-LOSS, 0])
})

test('piana partnera nic nie robi, a wynik pary jest wspólny', () => {
  let state = run(drop(empty([[0, 0], [8, 10], [2, 0], [0, 2]], 2), 'p2'), BOOM + 200)
  // p2 oblał siebie i rywala p3 nie sięgnął, a partner p0 jest suchy.
  expect(points(state)).toEqual([0, 0, -LOSS, 0])
  state = { ...state, overAt: 0, time: FINALE_MS }
  expect(server.scores(state)).toEqual({ p0: -LOSS, p1: 0, p2: -LOSS, p3: 0 })
})

test('liczy się miejsce w chwili wybuchu, nawet gdy ruch dotarł później', () => {
  // p1 stoi dokładnie na końcu zasięgu i jednym krokiem z niego wychodzi.
  const start = run(drop(empty([[0, 0], [2, 0]]), 'p0'), fuse(1) + 100)
  const move = (at: number) => run(server.input(start, 'p1', { to: cellOf(3, 0), ms: 200, at }), 600)
  expect(points(move(fuse(1) - 100))[1]).toBe(0)
  expect(points(move(fuse(1) + 50))[1]).toBe(-LOSS)
})

test('butelka odpala butelkę, skrzynka daje punkt i nagrodę, a limit butelek działa', () => {
  let state = empty([[0, 0], [2, 0]])
  const crate = cellOf(4, 0)
  state = { ...state, crates: [crate], loot: { [crate]: 'buty' } }
  state = run(drop(state, 'p0'), 1000)
  expect(drop(state, 'p0')).toBe(state)
  state = run(drop(state, 'p1'), fuse(1) - 1000 + 50)
  expect(state.bottles).toEqual([])
  expect(state.crates).toEqual([])
  expect(state.powers).toEqual([{ cell: crate, kind: 'buty' }])
  expect(state.runners[1]!.points).toBe(1)
})

test('droga do stukniętego pola omija przeszkody, a do skrzynki prowadzi najbliżej, jak się da', () => {
  const walk = (field: Pick<State, 'crates' | 'bottles' | 'rings'>, from: number, goal: number) => {
    const cells = [from]
    for (let step = stepTowards(field, from, goal); step >= 0 && cells.length < 50; step = stepTowards(field, step, goal)) cells.push(step)
    return cells
  }
  const field = { crates: [cellOf(1, 0)], bottles: [], rings: 0 }
  expect(walk(field, cellOf(0, 0), cellOf(2, 0))).toEqual([[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0]].map(([x, y]) => cellOf(x!, y!)))
  expect(walk({ ...field, crates: [cellOf(4, 0)] }, cellOf(0, 0), cellOf(4, 0)).at(-1)).toBe(cellOf(3, 0))
  expect(stepTowards(field, 5, 5)).toBe(-1)
})

test('można zawrócić w pół kroku, ale nie da się przeskoczyć na dalsze pole', () => {
  const start = run(empty([[0, 0], [8, 10]]), 300)
  const step = (state: State, to: number, at: number, skip: number) => server.input(state, 'p0', { to, ms: 200, at, skip })
  // Po 60 ms z 200 zawraca: do startu brakuje mu tylko tych 60 ms.
  let state = run(step(start, cellOf(1, 0), 300, 0), 50)
  state = step(state, cellOf(0, 0), 350, 0.75)
  const { moves } = state.runners[0]!
  for (const at of [300, 340, 350, 390]) expect(cellAt({ moves }, at)).toBe(cellOf(0, 0))
  // Bez zawracania droga zawsze liczy się od początku.
  expect(step(start, cellOf(1, 0), 300, 1).runners[0]!.moves.at(-1)!.skip).toBe(0)
})

test('zły ruch cofa telefon na miejsce z serwera, a śmieci nic nie zmieniają', () => {
  const state = run(empty([[0, 0], [8, 10]]), 100)
  for (const to of [cellOf(1, 1), cellOf(5, 0)]) {
    const after = server.input(state, 'p0', { to, ms: 200, at: 100 })
    expect(after.runners[0]).toMatchObject({ warp: 1, moves: state.runners[0]!.moves })
  }
  for (const junk of [null, 3, 'x', {}, { to: 1 }, { to: -1, ms: 200, at: 0 }, { to: 1.5, ms: 200, at: 0 }, { to: 1, ms: null, at: 0 }, { drop: true }, { drop: 1, at: 0 }]) {
    expect(server.input(state, 'p0', junk)).toBe(state)
  }
  expect(server.input(state, 'obcy', { drop: true, at: 0 })).toBe(state)
})

test('piwo zalewa brzegi i znosi graczy na suche pole', () => {
  let state = server.init(group(8), 10, 3)
  state = run(state, floodAt(10, 1) + 100)
  expect(state.rings).toBe(2)
  for (const runner of state.runners) {
    const cell = cellAt(runner, state.time)
    expect(ringOf(cell)).toBeGreaterThanOrEqual(2)
    expect(canEnter({ ...state, bottles: [] }, cell)).toBe(true)
  }
  expect(state.crates.every((cell) => ringOf(cell) >= 2)).toBe(true)
})

function play(count: number, difficulty: number, seed: number, cares: number[], teams = count) {
  const random = seededRandom(seed * 31 + count)
  const bots = cares.map((care, i) => bottleBot(`p${i}`, random, care))
  let state: State = server.init(group(count, teams), difficulty, seed)
  while (!server.scores(state) && state.time < DURATION_MS) {
    for (const bot of bots) state = bot(state)
    state = server.tick(state, 50)
    for (const runner of state.runners) expect(isStool(cellAt(runner, state.time))).toBe(false)
  }
  return state
}

test('gra zawsze kończy się wynikiem i przechodzi przez JSON', () => {
  for (const count of [2, 4, 8]) {
    const state = play(count, 10, 2, Array(count).fill(0.8))
    expect(Object.keys(server.scores(state)!)).toHaveLength(count)
    expect(state.overAt).toBeGreaterThanOrEqual(PLAY_MS)
    expect(JSON.parse(JSON.stringify(state))).toEqual(state)
  }
})

test('uważny gracz zwykle wygrywa z nieuważnym i z bezczynnym', () => {
  let careful = 0
  let active = 0
  for (let seed = 0; seed < 20; seed++) {
    const [a, b] = points(play(2, 5, seed, [0.95, 0.3]))
    if (a! > b!) careful++
    const [c, d] = points(play(2, 5, seed, [0.95]))
    if (c! > d!) active++
  }
  expect(careful).toBeGreaterThan(12)
  expect(active).toBeGreaterThan(16)
})
