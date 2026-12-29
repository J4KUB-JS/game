import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { DURATION_MS, GRACE_MS, WIN, judge, makeBeats, pull, server, tolerance, type State } from './logic.ts'

const players: MinigamePlayer[] = [0, 1, 2, 3].map((i) => ({
  id: `p${i}`,
  name: `Gracz ${i}`,
  bg: '#fff',
  ink: '#000',
  team: i % 2,
}))
const tap = (beat: number, off = 0, quality = 1) => ({ beat, off, quality })

/** Cała gra, w której gracze z `skill` mylą się o tyle ms, a pozostali nic nie robią. */
function play(difficulty: number, skill: Record<string, { errorMs: number; handicap?: number }>, seed = 1) {
  const random = seededRandom(seed)
  const beats = makeBeats(difficulty, seed)
  const inputs = Object.entries(skill)
    .flatMap(([id, { errorMs, handicap = 0 }]) =>
      beats.map((beat) => {
        const ms = beat.at + (random() + random() + random() - 1.5) * errorMs
        return { id, ms, tap: judge(beats, ms, tolerance(difficulty, handicap)) }
      }),
    )
    .sort((a, b) => a.ms - b.ms)
  let state: State = server.init(players, difficulty, seed)
  for (let time = 0; time < DURATION_MS && !server.scores(state); time += 50) {
    state = server.tick(state, 50)
    while (inputs[0] && inputs[0].ms <= state.time) {
      const { id, tap } = inputs.shift()!
      state = server.input(state, id, tap)
    }
  }
  return { state, scores: server.scores(state)! }
}

test('rytm jest ten sam dla wszystkich i przyspiesza', () => {
  expect(makeBeats(5, 7)).toEqual(makeBeats(5, 7))
  const beats = makeBeats(5, 7)
  expect(beats[1]!.at - beats[0]!.at).toBeGreaterThan(beats.at(-1)!.at - beats.at(-2)!.at)
  expect(makeBeats(10, 7).length).toBeGreaterThan(makeBeats(1, 7).length * 1.5)
})

test('ocena stuknięcia: idealnie, dobrze, obok', () => {
  const beats = [{ at: 1000, gold: false }, { at: 1800, gold: false }]
  expect(judge(beats, 1020, 100)).toEqual(tap(0, 20, 1))
  expect(judge(beats, 1720, 100)).toEqual(tap(1, -80, 0.6))
  expect(judge(beats, 1200, 100)!.quality).toBe(0)
  expect(judge(beats, 100, 100)).toBeNull()
})

test('para razem ciągnie mocniej niż osobno, a sam prawie nic', () => {
  const together = pull([tap(0, 0), tap(0, 30)], 0)
  const apart = pull([tap(0, -50), tap(0, 50)], 0)
  const alone = pull([tap(0, 0), undefined], 0)
  expect([together.together, apart.together, alone.together]).toEqual([true, false, false])
  expect(together.force).toBeGreaterThan(apart.force)
  expect(apart.force).toBeGreaterThan(alone.force * 2)
  expect(pull([tap(0), tap(0)], 5).force).toBeGreaterThan(together.force)
})

test('liczy się tylko pierwsze stuknięcie, a śmieci i obcy nic nie zmieniają', () => {
  let state = server.tick(server.init(players, 5, 1), 1500)
  state = server.input(state, 'p0', tap(0, 200, 0))
  expect(server.input(state, 'p0', tap(0))).toBe(state)
  for (const junk of [null, 5, 'x', {}, tap(0.5), tap(-1), tap(9999), tap(20), { beat: 0, off: null, quality: 1 }]) {
    expect(server.input(state, 'p1', junk)).toBe(state)
  }
  expect(server.input(state, 'obcy', tap(0))).toBe(state)
})

test('stuknięcie spóźnione przez sieć jeszcze się liczy', () => {
  let state = server.tick(server.init(players, 5, 1), 1500 + GRACE_MS - 50)
  for (const id of ['p0', 'p2']) state = server.input(state, id, tap(0))
  state = server.tick(state, 100)
  expect(state.rope).toBeLessThan(0)
  expect(state.last).toMatchObject({ beat: 0, pulls: [{ together: true }, { force: 0 }] })
})

test('para sprawna wygrywa z bezczynną przed czasem', () => {
  const { state, scores } = play(3, { p1: { errorMs: 100 }, p3: { errorMs: 100 } })
  expect(state.rope).toBe(WIN)
  expect(scores).toEqual({ p0: -WIN, p1: WIN, p2: -WIN, p3: WIN })
  expect(state.time).toBeLessThan(25_000)
})

test('para, która przegrywa, ciągnie mocniej', () => {
  const start = server.tick(server.init(players, 5, 1), 1500)
  const heave = (rope: number) => {
    let state: State = { ...start, rope }
    for (const id of ['p0', 'p2']) state = server.input(state, id, tap(0))
    return rope - server.tick(state, GRACE_MS).rope
  }
  expect(heave(60)).toBeGreaterThan(heave(0) * 1.3)
  expect(heave(-60)).toBeCloseTo(heave(0))
})

test('gdy nikt nic nie robi, po czasie jest remis', () => {
  expect(play(5, {}).scores).toEqual({ p0: 0, p1: 0, p2: 0, p3: 0 })
})

test('stan przechodzi przez JSON bez zmian', () => {
  const { state } = play(5, { p0: { errorMs: 100 }, p1: { errorMs: 120 } })
  expect(JSON.parse(JSON.stringify(state))).toEqual(state)
})

/** Jaką część uderzeń trafia gracz, który myli się średnio o kilkadziesiąt ms. */
function hitRate(difficulty: number, handicap: number) {
  const random = seededRandom(3)
  const beats = makeBeats(difficulty, 3)
  const window = tolerance(difficulty, handicap)
  let hits = 0
  for (let i = 0; i < 2000; i++) {
    const beat = beats[i % beats.length]!
    if (judge(beats, beat.at + (random() + random() + random() - 1.5) * 160, window)!.quality > 0) hits++
  }
  return hits / 2000
}

test('trudność i utrudnienie lidera zmniejszają szansę trafienia', () => {
  const rates = [hitRate(1, 0), hitRate(5, 0), hitRate(10, 0), hitRate(10, 1)]
  expect(rates[0]).toBeGreaterThan(0.95)
  for (let i = 1; i < rates.length; i++) expect(rates[i]!).toBeLessThan(rates[i - 1]!)
  expect(rates[3]).toBeGreaterThan(0.3)
})

test('lepsza para zwykle wygrywa, a równe pary wygrywają na zmianę', () => {
  let better = 0
  let even = 0
  for (let seed = 0; seed < 60; seed++) {
    const good = { errorMs: 110 }
    const bad = { errorMs: 220 }
    if (play(5, { p0: good, p2: good, p1: bad, p3: bad }, seed).state.rope < 0) better++
    if (play(5, { p0: good, p2: good, p1: good, p3: good }, seed).state.rope < 0) even++
  }
  expect(better).toBeGreaterThan(50)
  expect(even).toBeGreaterThan(15)
  expect(even).toBeLessThan(45)
})
