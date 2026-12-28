import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { barmanBot, dodgerBot } from './bots.ts'
import { BARREL_EVERY, DURATION_MS, GRACE_MS, SAFE_MS, cooldown, laneAt, server, startHearts, travel, type State } from './logic.ts'

const group = (count: number): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `Gracz ${i}`, bg: '#fff', ink: '#000', team: Math.min(i, 1) }))

const run = (state: State, ms: number) => {
  for (let i = 0; i < ms; i += 50) state = server.tick(state, 50)
  return state
}
/** Dwoje unikających na torach 0 i 3, a barman gotowy do rzutu. */
function ready(difficulty = 1): State {
  let state = run(server.init(group(3), difficulty, 1), 600)
  state = server.input(state, 'p1', { lane: 0, at: 600 })
  return server.input(state, 'p2', { lane: 3, at: 600 })
}

test('kufel trafia tego, kto stoi na jego torze', () => {
  let state = server.input(ready(), 'p0', { throw: 0, fast: false })
  expect(state.mugs).toHaveLength(1)
  state = run(state, travel(1, false) + GRACE_MS + 50)
  expect(state.hearts).toBe(startHearts(2, 1) - 1)
  expect(state.hits).toEqual([{ n: 1, id: 'p1', lane: 0 }])
  expect(state.mugs).toEqual([])
})

test('liczy się miejsce w chwili, gdy kufel dojeżdża, nawet gdy unik dotarł później', () => {
  const thrown = server.input(ready(), 'p0', { throw: 0, fast: false })
  const { to } = thrown.mugs[0]!
  const late = run(thrown, to - thrown.time + 100)
  const dodged = run(server.input(late, 'p1', { lane: 1, at: to - 40 }), 300)
  const tooLate = run(server.input(late, 'p1', { lane: 1, at: to + 40 }), 300)
  expect(dodged.hits).toHaveLength(0)
  expect(tooLate.hits).toHaveLength(1)
})

test('nie da się cofnąć skoku dalej niż o czas podróży przez sieć', () => {
  const state = server.input(run(ready(), 1000), 'p1', { lane: 2, at: 0 })
  expect(laneAt(state.dodgers[0]!, state.time - GRACE_MS - 1)).toBe(0)
  expect(laneAt(state.dodgers[0]!, state.time)).toBe(2)
})

test('barman czeka między rzutami, a co piąty rzut to beczka na dwa tory', () => {
  let state = ready()
  state = server.input(state, 'p0', { throw: 3, fast: true })
  expect(server.input(state, 'p0', { throw: 3, fast: true })).toBe(state)
  for (let i = 1; i < BARREL_EVERY; i++) {
    state = run(state, cooldown(1, true, 0) + 50)
    state = server.input(state, 'p0', { throw: 3, fast: true })
  }
  expect(state.thrown).toBe(BARREL_EVERY)
  expect(state.mugs.at(-1)).toMatchObject({ barrel: true, lane: 2 })
})

test('po trafieniu gracz jest chwilę bezpieczny', () => {
  const mug = { lane: 0, barrel: false, fast: false, from: 0 }
  let state: State = { ...ready(), mugs: [{ ...mug, id: 0, to: 700 }, { ...mug, id: 1, to: 700 + SAFE_MS / 2 }] }
  state = run(state, 2000)
  expect(state.hits).toHaveLength(1)
})

test('śmieci i obcy nic nie zmieniają', () => {
  const state = ready()
  for (const junk of [null, 3, 'x', {}, { throw: 9 }, { throw: 0.5 }, { lane: -1, at: 0 }, { lane: 1 }, { lane: 1, at: null }]) {
    expect(server.input(state, 'p0', junk)).toBe(state)
    expect(server.input(state, 'p1', junk)).toBe(state)
  }
  expect(server.input(state, 'obcy', { lane: 1, at: 600 })).toEqual(state)
})

test('barman wygrywa po zbiciu wszystkich serc, a bezczynny przegrywa', () => {
  let state: State = { ...ready(), hearts: 1 }
  state = run(server.input(state, 'p0', { throw: 0, fast: false }), 4000)
  expect(server.scores(state)).toEqual({ p0: 1, p1: 0, p2: 0 })
  const idle = run(server.init(group(3), 5, 1), DURATION_MS)
  expect(server.scores(idle)).toEqual({ p0: 0, p1: startHearts(2, 5), p2: startHearts(2, 5) })
})

/** Jak często barman wygrywa z udawanymi graczami. */
function barmanWins(count: number, difficulty: number, missRate = 0.25, games = 60) {
  let wins = 0
  for (let seed = 0; seed < games; seed++) {
    const random = seededRandom(seed * 77 + count)
    const bots = [barmanBot(random), ...group(count).slice(1).map(({ id }) => dodgerBot(id, random, missRate))]
    let state: State = server.init(group(count), difficulty, seed)
    while (!server.scores(state) && state.time < DURATION_MS) {
      for (const bot of bots) state = bot(state)
      state = server.tick(state, 50)
    }
    if (server.scores(state)!.p0 === 1) wins++
  }
  return wins / games
}

test('szanse barmana i reszty są podobne przy każdej liczbie osób i trudności', () => {
  for (const count of [3, 5, 8]) {
    for (const difficulty of [1, 5, 10]) {
      const wins = barmanWins(count, difficulty)
      expect(wins, `${count} osób, trudność ${difficulty}`).toBeGreaterThan(0.15)
      expect(wins, `${count} osób, trudność ${difficulty}`).toBeLessThan(0.9)
    }
  }
})

test('im uważniejsi gracze, tym trudniej barmanowi', () => {
  expect(barmanWins(4, 5, 0.1)).toBeLessThan(barmanWins(4, 5, 0.5))
})
