import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { dashBot } from './bots.ts'
import { DURATION_MS, PLAY_MS, SPEED, STEPS, mapOf, newCube, paceOf, server, step, teamBest, trackOf, type Cube, type State } from './logic.ts'
import { MAPS, TALL, buildTrack, type Track } from './maps.ts'
import { solve } from './solver.ts'

const players = (count: number, team = (i: number) => i): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `G${i}`, bg: '#000', ink: '#fff', team: team(i) }))
/** Trasa z rysunku. Ostatni wiersz to podłoga. */
function track(...rows: string[]): Track {
  const width = rows[0]!.length
  const cells = Array.from({ length: width }, (_, x) => Array.from({ length: TALL }, (_, y) => rows[rows.length - 1 - y]?.[x] ?? '.').join(''))
  return { map: MAPS[0]!, length: width, cells, flipped: cells.map(() => false) }
}
/** Jedzie do `x` albo do wywrotki. Palec leży na ekranie w podanych przedziałach. */
function ride(road: Track, x: number, presses: [from: number, to: number][] = [], cube: Cube = newCube()) {
  let high = 0
  while (cube.x < x && !cube.dead) {
    const held = presses.some(([from, to]) => cube.x >= from && cube.x < to)
    if (held && !cube.held) cube.fresh = true
    if (!held) cube.fresh = false
    cube.held = held
    step(road, cube)
    high = Math.max(high, cube.y)
  }
  return { ...cube, high }
}

test('każdą mapę da się przejechać na każdym poziomie, także z kolcami lidera', () => {
  MAPS.forEach((map, index) => {
    for (const difficulty of [1, 5, 10]) {
      const road = buildTrack(index, difficulty)
      for (const handicap of [0, 1]) {
        for (const phase of [0, 4]) {
          // Palec zmienia się najwyżej co 9 kroków, więc każdy skok ma zapas, a nie jedną idealną chwilę.
          const { x } = solve(road, 9, phase, handicap, road.length + 5)
          expect(x, `${map.name}, trudność ${difficulty}, lider ${handicap}`).toBeGreaterThan(road.length)
        }
      }
    }
  })
})

test('bez skakania i ze stale trzymanym palcem daleko się nie zajedzie', () => {
  MAPS.forEach((_, index) => {
    const road = buildTrack(index, 1)
    expect(ride(road, road.length).x).toBeLessThan(15)
    expect(ride(road, road.length, [[0, 999]]).x).toBeLessThan(40)
  })
})

test('skok ma stałą długość i wysokość, a trzymany palec skacze dalej', () => {
  const flat = track('.'.repeat(40))
  const once = ride(flat, 30, [[5, 5.2]])
  expect(once.high).toBeGreaterThan(1.9)
  expect(once.high).toBeLessThan(2.4)
  expect(ride(flat, 8, [[5, 5.2]]).ground).toBe(false)
  expect(ride(flat, 9.8, [[5, 5.2]]).ground).toBe(true)
  expect(ride(flat, 11, [[5, 20]]).ground).toBe(false)
})

test('na jedną skrzynię wjeżdża się bez skoku, o dwie się ginie, a w dziurę wpada', () => {
  const low = track('........####........')
  expect(ride(low, 10)).toMatchObject({ dead: false, y: 1, ground: true })
  expect(ride(low, 15)).toMatchObject({ dead: false, y: 0, ground: true })
  expect(ride(track('.........###........', '........####........'), 15)).toMatchObject({ dead: false, y: 0 })
  const high = track('........####........', '........####........')
  expect(ride(high, 15)).toMatchObject({ dead: true })
  expect(ride(high, 11, [[5.9, 6.1]])).toMatchObject({ dead: false, y: 2, ground: true })
  expect(ride(track('......____..........'), 15).dead).toBe(true)
  // Tak samo na suficie, gdy grawitacja jest odwrócona.
  const roof = track('....................')
  roof.cells[3] = 'u'.repeat(TALL)
  for (const x of [12, 13]) roof.cells[x] = `${'.'.repeat(TALL - 1)}#`
  expect(ride(roof, 12.5)).toMatchObject({ dead: false, y: TALL - 2, ground: true })
})

test('sprężyna wybija wyżej, kula daje drugi skok tylko za nowe stuknięcie, portal odwraca', () => {
  expect(ride(track('......p.............'), 12).high).toBeGreaterThan(3.4)
  const orb = track('........o...........', '....................', '....................')
  expect(ride(orb, 16, [[5, 5.2], [7.6, 7.8]]).high).toBeGreaterThan(3.3)
  expect(ride(orb, 16, [[5, 8.5]]).high).toBeLessThan(2.4)
  const road = track('....................')
  road.cells[5] = 'u'.repeat(TALL)
  road.cells[14] = 'd'.repeat(TALL)
  expect(ride(road, 12)).toMatchObject({ y: TALL - 1, down: -1, ground: true })
  expect(ride(road, 19.5)).toMatchObject({ y: 0, down: 1, ground: true })
})

test('trudniej znaczy szybciej i więcej kolców, a każde okrążenie przyspiesza', () => {
  const spikes = (difficulty: number) => MAPS.map((_, i) => buildTrack(i, difficulty).cells.join('').match(/[\^v]/g)!.length)
  spikes(10).forEach((count, i) => expect(count).toBeGreaterThanOrEqual(spikes(1)[i]!))
  expect(paceOf(10, 0)).toBeGreaterThan(paceOf(1, 0))
  expect(paceOf(5, 1)).toBeGreaterThan(paceOf(5, 0))
  expect(new Set(Array.from({ length: 20 }, (_, seed) => mapOf(seed))).size).toBe(MAPS.length)
  // Całe okrążenie mieści się w grze i zostaje czas na wywrotki.
  for (const map of MAPS.keys()) expect((buildTrack(map, 1).length / SPEED / paceOf(1, 0)) * 1000).toBeLessThan(PLAY_MS * 0.65)
})

const at = (x: number, tries = 1) => ({ x, y: 0, down: 1, go: true, tries, key: 7 })
test('wywrotka zeruje przejazd, ale nie rekord, a przy remisie wygrywa pierwszy', () => {
  let state: State = { ...server.init(players(2), 5, 1), time: 20_000 }
  state = server.input(state, 'p0', at(80))
  state = server.input(server.tick(state, 500), 'p0', at(3, 2))
  expect(state.runs[0]).toMatchObject({ x: 3, best: 80, tries: 2 })
  state = server.input(server.tick(state, 500), 'p1', at(80))
  const scores = server.scores({ ...state, time: DURATION_MS })!
  expect(scores.p0!).toBeGreaterThan(scores.p1!)
  expect(Math.floor(scores.p0!)).toBe(80)
  const further = server.scores({ ...server.input(state, 'p1', at(80.4)), time: DURATION_MS })!
  expect(further.p1!).toBeGreaterThan(further.p0!)
  expect(teamBest(state.runs, 1)).toBe(80)
})

test('nie da się zgłosić dalej, niż pozwala czas, a śmieci niczego nie zmieniają', () => {
  const start: State = { ...server.init(players(2), 5, 1), time: 1000 }
  expect(server.input(start, 'p0', at(5000)).runs[0]!.best).toBeLessThan(40)
  for (const bad of [null, 4, {}, { x: 5 }, { ...at(5), x: 'a' }, { ...at(5), x: -1 }, { ...at(5), y: NaN }, { ...at(5), key: null }]) {
    expect(server.input(start, 'p0', bad)).toBe(start)
  }
})

test('cała gra kończy się na czas, lepszy bot zajeżdża dalej, a bezczynny ma zero', () => {
  let [strong, weak] = [0, 0]
  for (let seed = 0; seed < 10; seed++) {
    const random = seededRandom(seed)
    let state = server.init(players(3), 5, seed)
    const bots = [dashBot('p0', random, 0.97), dashBot('p1', random, 0.75)]
    while (!server.scores(state)) {
      for (const bot of bots) state = bot(state)
      state = server.tick(state, 50)
    }
    expect(state.time).toBeLessThan(DURATION_MS)
    const scores = server.scores(state)!
    strong += scores.p0!
    weak += scores.p1!
    expect(scores.p2).toBe(0)
  }
  expect(strong).toBeGreaterThan(weak)
  expect(trackOf({ difficulty: 5, seed: 0 }).length).toBeGreaterThan(STEPS)
})
