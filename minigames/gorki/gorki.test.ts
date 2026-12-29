import { expect, test } from 'vitest'
import {
  CAR, CRASH_S, GRAVITY, RIDE_MS, STEP_MS, advance, distance, heightAt, makeTerrain, maxSlope, score, slopeAt, startRide, step, tilt,
  type Pedals, type Ride, type Terrain,
} from './logic.ts'

type Bot = (ride: Ride, terrain: Terrain) => Pedals
const NONE: Pedals = { gas: false, brake: false }
const GAS: Pedals = { gas: true, brake: false }
const BRAKE: Pedals = { gas: false, brake: true }
const SEEDS = Array.from({ length: 20 }, (_, i) => i * 7919 + 3)
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

const idle: Bot = () => NONE
const floorIt: Bot = () => GAS
/** Na ziemi gaz, dopóki przód nie ucieka w górę. W locie ustawia auto równo z miejscem lądowania. */
const sensible: Bot = (ride, terrain) => {
  if (ride.air === 0) return tilt(ride, terrain) + ride.spin * 0.15 > 0.45 ? BRAKE : GAS
  let { x, y, vy } = ride
  let t = 0
  while (t < 3 && y - 0.9 > heightAt(terrain, x)) {
    t += 0.03
    vy -= GRAVITY * 0.03
    x += ride.vx * 0.03
    y += vy * 0.03
  }
  const error = Math.atan(slopeAt(terrain, x)) - ride.angle - ride.spin * 0.35
  return error > 0.1 ? GAS : error < -0.1 ? BRAKE : NONE
}

/** Bot decyduje co 100 ms, jak człowiek. */
function play(bot: Bot, seed: number, difficulty: number, handicap = 0): Ride {
  const terrain = makeTerrain(seed, difficulty)
  let ride = startRide(terrain)
  for (let ms = 100; ms <= RIDE_MS + 100; ms += 100) ride = advance(ride, ms, bot(ride, terrain), terrain, handicap)
  return ride
}
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
const average = (bot: Bot, difficulty: number, handicap = 0) => mean(SEEDS.map((seed) => score(play(bot, seed, difficulty, handicap))))

test('ten sam ciąg pedałów daje ten sam wynik przy 30, 60 i 120 klatkach', () => {
  const terrain = makeTerrain(42, 6)
  const events: [ms: number, pedals: Pedals][] = [
    [312.4, GAS], [2951.7, NONE], [3120.2, BRAKE], [3377.9, GAS], [6012.3, { gas: true, brake: true }], [6400.1, GAS],
    [9120.6, BRAKE], [9333.3, GAS], [15001, NONE], [15500.5, GAS],
  ]
  const run = (hz: number, shift: number) => {
    let ride = startRide(terrain)
    let pedals = NONE
    let at = 0
    for (let frame = shift; frame < RIDE_MS + 100; frame += 1000 / hz) {
      while (at < events.length && events[at]![0] <= frame) {
        ride = advance(ride, events[at]![0], pedals, terrain, 0.3)
        pedals = events[at++]![1]
      }
      ride = advance(ride, frame, pedals, terrain, 0.3)
    }
    return ride
  }
  const wanted = run(60, 0)
  expect(distance(wanted)).toBeGreaterThan(30)
  for (const [hz, shift] of [[30, 0], [30, 11], [60, 5], [120, 3], [7, 0]] as const) expect(run(hz, shift)).toEqual(wanted)
})

test('teren zależy tylko od ziarna i trudności, a nachylenie ma granicę', () => {
  expect(makeTerrain(5, 4)).toEqual(makeTerrain(5, 4))
  expect(makeTerrain(5, 4).heights).not.toEqual(makeTerrain(6, 4).heights)
  for (const level of LEVELS)
    for (const seed of SEEDS) {
      const steepest = Math.max(...makeTerrain(seed, level).slopes.map(Math.abs))
      expect(steepest).toBeLessThan(maxSlope(level) + 0.02)
    }
})

test('trasa jest przejezdna na każdej trudności, także z pełnym handicapem', () => {
  for (const level of LEVELS)
    for (const seed of SEEDS) expect(distance(play(sensible, seed, level, 1)), `ziarno ${seed}, trudność ${level}`).toBeGreaterThan(90)
})

test('z postoju da się wjechać z każdego miejsca najtrudniejszej trasy', () => {
  for (const seed of SEEDS.slice(0, 6)) {
    const terrain = makeTerrain(seed, 10)
    for (let x = 10; x < 400; x += 5) {
      let ride = startRide(terrain, x)
      for (let ms = 100; ms <= 10_000; ms += 100) ride = advance(ride, ms, sensible(ride, terrain), terrain, 1)
      expect(ride.best, `ziarno ${seed}, miejsce ${x}`).toBeGreaterThan(x + 8)
    }
  }
})

test('rozsądna jazda wygrywa z ciągłym gazem, a ciągły gaz z bezczynnością', () => {
  for (const level of LEVELS) {
    const good = average(sensible, level)
    const flat = average(floorIt, level)
    expect(good, `trudność ${level}`).toBeGreaterThan(flat * 1.03)
    expect(flat).toBeGreaterThan(average(idle, level) + 50)
  }
})

test('trudność obniża wynik, a pełny handicap zabiera od 20 do 30% na każdej trudności', () => {
  expect(average(sensible, 1)).toBeGreaterThan(average(sensible, 5))
  expect(average(sensible, 5)).toBeGreaterThan(average(sensible, 10))
  for (const level of LEVELS) {
    const loss = 1 - average(sensible, level, 1) / average(sensible, level)
    expect(loss, `trudność ${level}`).toBeGreaterThan(0.2)
    expect(loss, `trudność ${level}`).toBeLessThan(0.3)
  }
})

test('wynik zależy głównie od dystansu', () => {
  for (const level of LEVELS)
    for (const seed of SEEDS) {
      const ride = play(sensible, seed, level)
      expect(score(ride) - distance(ride)).toBeLessThan(distance(ride) * 0.5)
    }
})

test('dachowanie kosztuje chwilę, a potem auto stoi na kołach w tym samym miejscu', () => {
  const terrain = makeTerrain(8, 5)
  let ride: Ride = { ...startRide(terrain, 60), angle: Math.PI }
  ride = { ...ride, y: ride.y + 1 }
  while (ride.crash === 0) ride = step(ride, NONE, terrain, 0)
  const { x } = ride
  expect(ride.crashes).toBe(1)
  for (let i = 0; i <= (CRASH_S * 1000) / STEP_MS + 1; i++) ride = step(ride, GAS, terrain, 0)
  expect(ride.crash).toBe(0)
  expect(ride.x).toBeCloseTo(x, 0)
  expect(Math.abs(tilt(ride, terrain))).toBeLessThan(0.2)
  for (let ms = 100; ms <= 6000; ms += 100) ride = advance(ride, ride.steps * STEP_MS + 101, sensible(ride, terrain), terrain, 0)
  expect(ride.x).toBeGreaterThan(x + 15)
})

test('hamulec cofa z miejsca, a w locie gaz unosi przód i hamulec go opuszcza', () => {
  const terrain = makeTerrain(1, 1)
  let ride = startRide(terrain)
  for (let i = 0; i < 100; i++) ride = step(ride, BRAKE, terrain, 0)
  expect(ride.vx).toBeLessThan(-1)
  const high = { ...startRide(terrain), y: 20 }
  const fly = (pedals: Pedals) => {
    let car: Ride = high
    for (let i = 0; i < 60; i++) car = step(car, pedals, terrain, 0)
    return car.angle
  }
  expect(fly(GAS)).toBeGreaterThan(0.4)
  expect(fly(BRAKE)).toBeLessThan(-0.4)
  expect(fly({ gas: true, brake: true })).toBeCloseTo(0)
})

test('wynik jest zawsze skończoną liczbą i pasuje do auta na trasie', () => {
  const chaos: Bot = (ride) => ({ gas: Math.sin(ride.steps * 12.9) > -0.3, brake: Math.sin(ride.steps * 7.3) > 0.4 })
  for (const level of LEVELS)
    for (const seed of [0, 1, 2 ** 32 - 1, ...SEEDS.slice(0, 5)])
      for (const bot of [idle, floorIt, chaos, () => BRAKE, () => ({ gas: true, brake: true })]) {
        const ride = play(bot, seed, level, 1)
        expect(Number.isFinite(score(ride))).toBe(true)
        expect(score(ride)).toBeGreaterThanOrEqual(0)
        expect(ride.y).toBeGreaterThan(heightAt(makeTerrain(seed, level), ride.x) - CAR.roof)
      }
})
