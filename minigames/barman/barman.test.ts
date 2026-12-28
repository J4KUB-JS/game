import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { barmanBot, dodgerBot } from './bots.ts'
import {
  DURATION_MS,
  GRACE_MS,
  KINDS,
  SAFE_MS,
  aim,
  cooldown,
  covers,
  laneAt,
  menu,
  mostHit,
  server,
  startHearts,
  travel,
  type Item,
  type Kind,
  type State,
} from './logic.ts'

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
  let state = server.input(ready(), 'p0', { throw: 0, fast: false, slot: 0 })
  expect(state.items).toHaveLength(1)
  state = run(state, travel(1, 'kufel', false) + GRACE_MS + 50)
  expect(state.hearts).toBe(startHearts(2, 1) - 1)
  expect(state.hits).toEqual([{ n: 1, id: 'p1', lane: 0, heal: false }])
  expect(state.items).toEqual([])
})

test('liczy się miejsce w chwili, gdy kufel dojeżdża, nawet gdy unik dotarł później', () => {
  const thrown = server.input(ready(), 'p0', { throw: 0, fast: false, slot: 0 })
  const { to } = thrown.items[0]!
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

test('barman czeka między rzutami', () => {
  const state = server.input(ready(), 'p0', { throw: 3, fast: true, slot: 0 })
  expect(server.input(state, 'p0', { throw: 3, fast: true, slot: 0 })).toBe(state)
  const later = run(state, cooldown(1, 'kufel', true, 0) + 50)
  expect(server.input(later, 'p0', { throw: 3, fast: true, slot: 0 }).thrown).toBe(2)
})

test('barman wybiera jedną z dwóch rzeczy, a druga zostaje', () => {
  const start = ready()
  const state = server.input(start, 'p0', { throw: 1, fast: false, slot: 1 })
  expect(state.items[0]!.kind).toBe(menu(1, 1))
  expect(state.hand).toEqual([0, 2])
  const later = server.input(run(state, 1500), 'p0', { throw: 1, fast: false, slot: 0 })
  expect(later.items.at(-1)!.kind).toBe(menu(1, 0))
  expect(later.hand).toEqual([3, 2])
})

test('na koniec wiadomo, kto oberwał najczęściej', () => {
  const state = run({ ...ready(), items: [item('kufel', 700), item('kufel', 2000, 1)] }, 2500)
  expect(state.tally).toEqual({ p1: 2 })
  expect(mostHit(state.tally)).toEqual({ ids: ['p1'], count: 2 })
  expect(mostHit({ a: 1, b: 1 }).ids).toEqual(['a', 'b'])
  expect(mostHit({})).toEqual({ ids: [], count: 0 })
})

test('w każdej ósemce jest wszystko, u wszystkich to samo, a na start zwykły kufel', () => {
  for (let seed = 0; seed < 50; seed++) {
    const drawn = Array.from({ length: 16 }, (_, i) => menu(seed, i))
    expect(drawn[0]).toBe('kufel')
    expect(new Set(drawn.slice(8)).size).toBe(Object.keys(KINDS).length)
  }
})

test('tory: beczka zajmuje dwa, taca trzy, a precel skręca o jeden', () => {
  const lanes = (kind: Kind, lane: number, index = 0) => {
    const { start, lane: end } = aim(kind, lane, index)
    return [start, [0, 1, 2, 3].filter((l) => covers({ kind, lane: end }, l))]
  }
  expect(lanes('kufel', 3)).toEqual([3, [3]])
  expect(lanes('beczka', 3)).toEqual([2, [2, 3]])
  expect(lanes('taca', 0)).toEqual([0, [0, 1, 2]])
  expect(lanes('taca', 2)).toEqual([1, [1, 2, 3]])
  expect(lanes('precel', 1, 1)).toEqual([1, [2]])
  expect(lanes('precel', 1, 2)).toEqual([1, [0]])
  expect(lanes('precel', 3, 1)).toEqual([3, [2]])
  expect(lanes('precel', 0, 2)).toEqual([0, [1]])
})

const item = (kind: Kind, to: number, id = 0): Item => ({ id, kind, start: 0, lane: 0, fast: false, from: 0, to })

test('złapana pizza oddaje jedno serce, ale nie ponad pulę', () => {
  const state = { ...ready(), items: [item('pizza', 700)] }
  const hurt = run({ ...state, hearts: 2 }, 400)
  expect(hurt.hearts).toBe(3)
  expect(hurt.hits).toEqual([{ n: 1, id: 'p1', lane: 0, heal: true }])
  expect(run(state, 400).hearts).toBe(state.maxHearts)
})

test('po trafieniu gracz jest chwilę bezpieczny', () => {
  let state: State = { ...ready(), items: [item('kufel', 700), item('kufel', 700 + SAFE_MS / 2, 1)] }
  state = run(state, 2000)
  expect(state.hits).toHaveLength(1)
})

test('śmieci i obcy nic nie zmieniają', () => {
  const state = ready()
  for (const junk of [null, 3, 'x', {}, { throw: 9, slot: 0 }, { throw: 0.5, slot: 0 }, { throw: 1 }, { throw: 1, slot: 2 }, { lane: -1, at: 0 }, { lane: 1 }, { lane: 1, at: null }]) {
    expect(server.input(state, 'p0', junk)).toBe(state)
    expect(server.input(state, 'p1', junk)).toBe(state)
  }
  expect(server.input(state, 'obcy', { lane: 1, at: 600 })).toEqual(state)
})

test('barman wygrywa po zbiciu wszystkich serc, a bezczynny przegrywa', () => {
  let state: State = { ...ready(), hearts: 1 }
  state = run(server.input(state, 'p0', { throw: 0, fast: false, slot: 0 }), 4000)
  expect(server.scores(state)).toEqual({ p0: 1, p1: 0, p2: 0 })
  const idle = run(server.init(group(3), 5, 1), DURATION_MS)
  expect(server.scores(idle)).toEqual({ p0: 0, p1: startHearts(2, 5), p2: startHearts(2, 5) })
})

/** Jak często barman wygrywa z udawanymi graczami. */
function barmanWins(count: number, difficulty: number, missRate = 0.15, games = 60) {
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
  expect(barmanWins(4, 5, 0.05)).toBeLessThan(barmanWins(4, 5, 0.4))
})
