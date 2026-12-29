import { expect, test } from 'vitest'
import { BRAVE, DURATION_MS, END_MS, GAME_MS, LIMIT_MS, SHUT_MS, STEP_MS, current, metres, plan, press, release, start, step, type Dive, type Game } from './logic.ts'
import { changes, pack, watch, type Obraz } from './podglad.ts'

/** Gracz w grze widzi czas zanurzenia i drżenie oka, a decyduje tylko, kiedy puścić. */
function play(seed: number, difficulty: number, handicap: number, leave: (dive: Dive) => number) {
  const dives = plan(seed, difficulty, handicap)
  let game = start()
  while (game.overAt === null) {
    if (game.phase === 'top') game = press(game)
    if (game.phase === 'down' && game.ms - game.since >= leave(current(game, dives))) game = release(game, dives)
    game = step(game, dives)
  }
  return game
}
const REACTION_MS = 360
const react = (dive: Dive) => dive.blink - dive.lead + REACTION_MS
const seeds = Array.from({ length: 60 }, (_, i) => i * 7919 + 1)
const average = (difficulty: number, handicap: number, leave: (dive: Dive) => number) =>
  seeds.reduce((sum, seed) => sum + play(seed, difficulty, handicap, leave).sum, 0) / seeds.length

const run = (game: Game, dives: Dive[], ms: number) => {
  for (let i = 0; i < ms / STEP_MS; i++) game = step(game, dives)
  return game
}
const calm: Dive[] = [{ blink: 4000, lead: 500, fakes: [1500] }]

test('gra mieści się w czasie szkieletu', () => {
  expect(LIMIT_MS).toBeGreaterThan(GAME_MS + END_MS)
  expect(LIMIT_MS).toBeLessThan(DURATION_MS)
})

test('to samo ziarno daje wszystkim te same mrugnięcia, a liderowi tylko krótsze ostrzeżenie', () => {
  expect(plan(5, 4, 0)).toEqual(plan(5, 4, 0))
  expect(plan(5, 4, 0)).not.toEqual(plan(6, 4, 0))
  const leader = plan(5, 4, 1)
  plan(5, 4, 0).forEach((dive, i) => {
    expect(leader[i]!.blink).toBe(dive.blink)
    expect(leader[i]!.lead).toBeLessThan(dive.lead)
  })
})

test('ostrzeżenie zawsze jest przed mrugnięciem, a zmyłki kończą się przed ostrzeżeniem', () => {
  for (const difficulty of [1, 5, 10]) {
    for (const { blink, lead, fakes } of seeds.flatMap((seed) => plan(seed, difficulty, 0))) {
      expect(lead).toBeGreaterThan(120)
      expect(lead).toBeLessThan(blink)
      for (const at of fakes) expect(at).toBeLessThanOrEqual(blink - 1000)
    }
  }
})

test('puszczenie palca zapisuje metry, a mrugnięcie zabiera tylko to zanurzenie', () => {
  let game = release(run(press(start()), calm, 2000), calm)
  expect(game.sum).toBe(metres(2000))
  expect(game.events.at(-1)).toEqual({ type: 'bank', gain: metres(2000), brave: false })
  game = run(press(game), calm, 650 + 4100)
  expect(game).toMatchObject({ phase: 'shut', sum: metres(2000), blinks: 1 })
})

test('wypłynięcie w czasie drżenia daje premię', () => {
  const game = release(run(press(start()), calm, 3700), calm)
  expect(game).toMatchObject({ brave: 1, sum: Math.round(metres(3700) * BRAVE) })
})

test('palec położony w trakcie wypływania zanurza od razu, a trzymany po mrugnięciu nie', () => {
  const rising = release(run(press(start()), calm, 1000), calm)
  expect(run(press(rising), calm, 700).phase).toBe('down')
  expect(run(rising, calm, 700).phase).toBe('top')
  expect(run(press(start()), calm, 4000 + SHUT_MS + 100).phase).toBe('top')
})

test('koniec czasu zapisuje trwające zanurzenie i dalej nic się nie zmienia', () => {
  const late = press({ ...start(), ms: GAME_MS - 1000 })
  const game = run(late, calm, 1500)
  expect(game.overAt).toBe(GAME_MS)
  expect(game.sum).toBe(metres(1000))
  expect(run(press(game), calm, 1000).sum).toBe(game.sum)
})

test('kto tylko trzyma, prawie nic nie ma, a kto reaguje, wygrywa z ostrożnym na łatwym', () => {
  const holds = average(1, 0, () => Infinity)
  const careful = average(1, 0, () => 1000)
  const reacts = average(1, 0, react)
  expect(holds).toBeLessThan(careful * 0.6)
  expect(reacts).toBeGreaterThan(careful * 1.8)
})

test('z trudnością samo reagowanie przestaje wystarczać, ale mądra ostrożność dalej działa', () => {
  const easy = average(1, 0, react)
  const hard = average(10, 0, react)
  const wise = average(10, 0, (dive) => Math.min(2500, react(dive)))
  expect(hard).toBeLessThan(easy * 0.5)
  expect(wise).toBeGreaterThan(hard)
})

test('lider ma trudniej na każdej trudności', () => {
  for (const difficulty of [1, 5, 10]) expect(average(difficulty, 1, react)).toBeLessThan(average(difficulty, 0, react))
})

test('widz odtwarza całą grę z małych obrazów co 125 ms', () => {
  const [difficulty, handicap] = [6, 0.37]
  const dives = plan(3, difficulty, handicap)
  let game = start()
  const images: Obraz[] = []
  const states: Game[] = []
  while (game.ms < GAME_MS + END_MS) {
    // Co trzecie zanurzenie gracz trzyma aż do mrugnięcia.
    if (game.phase === 'top') game = press(game)
    if (game.phase === 'down' && game.next % 3 && game.ms - game.since >= react(current(game, dives)) - 250) game = release(game, dives)
    game = { ...step(game, dives), events: [] }
    states.push(game)
    if (game.ms % 120 === 0) images.push(pack(game, handicap))
  }
  const sent = images.map((image) => JSON.stringify(image))
  expect(Math.max(...sent.map((text) => text.length))).toBeLessThan(1024)
  const read = sent.map((text) => JSON.parse(text) as Obraz)
  expect(read).toEqual(images)
  let old = watch([], 0)
  let gained = 0
  for (const real of states.filter(({ ms }) => ms <= read.at(-1)!.ms)) {
    const seen = watch(read, real.ms)
    const { phase, since, next, sum, overAt } = real
    // Ruch gracza wypada między krokami, więc na samej granicy faz widz może być o jeden krok dalej.
    if (seen.since < real.ms) expect(seen).toMatchObject({ phase, since, next, sum, overAt })
    if (phase === 'rise' || phase === 'shut') expect(seen).toMatchObject({ last: real.last, lastMs: real.lastMs })
    for (const event of changes(old, seen, dives)) if (event.type === 'bank') gained += event.gain
    old = seen
  }
  expect(gained).toBeGreaterThan(0)
  expect(gained).toBe(game.sum)
})
