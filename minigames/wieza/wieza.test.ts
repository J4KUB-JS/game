import { expect, test } from 'vitest'
import { seededRandom } from '../../src/shared/random.ts'
import { base, land, points, position, sides, speed } from './logic.ts'

test('strony startu są te same dla wszystkich', () => {
  const draw = (seed: number) => Array.from({ length: 30 }, (_, i) => sides(seed)(i))
  expect(draw(7)).toEqual(draw(7))
  expect(draw(7)).not.toEqual(draw(8))
})

test('kufel jeździ od ściany do ściany i nie wychodzi poza pole', () => {
  expect(position(0, 40, 60, false)).toBe(0)
  expect(position(0, 40, 60, true)).toBe(60)
  expect(position(1000, 40, 60, false)).toBe(60)
  expect(position(1500, 40, 60, false)).toBe(30)
  for (let ms = 0; ms < 9000; ms += 37) {
    const x = position(ms, 40, 150, true)
    expect(x >= 0 && x <= 60).toBe(true)
  }
})

test('to, co wystaje, odpada z właściwej strony', () => {
  const top = { x: 30, width: 40 }
  expect(land(top, 40)).toEqual({ mug: { x: 40, width: 30 }, cut: { x: 70, width: 10 }, perfect: false })
  expect(land(top, 20)).toEqual({ mug: { x: 30, width: 30 }, cut: { x: 20, width: 10 }, perfect: false })
})

test('równe trafienie nie zwęża kufla, a pudło kończy grę', () => {
  const top = { x: 30, width: 40 }
  expect(land(top, 31)).toEqual({ mug: top, cut: null, perfect: true })
  expect(land(top, 71).mug).toBeNull()
  expect(land(top, 69).mug).toBeNull()
})

test('kufel jest zawsze wart więcej niż bonus', () => {
  expect(points(0, 0)).toBe(0)
  expect(points(5, 2)).toBe(6)
  expect(points(1, 0)).toBeGreaterThan(points(1, 1) - points(1, 0))
})

/** Średnia wysokość wieży gracza, który myli się w czasie średnio o kilkadziesiąt ms. */
function averageTower(difficulty: number, handicap: number): number {
  const random = seededRandom(1)
  const games = 400
  let total = 0
  for (let game = 0; game < games; game++) {
    let top = base(handicap)
    // W 30 s mieści się około 20 kufli.
    for (let placed = 0; placed < 20; placed++) {
      const errorMs = (random() + random() + random() - 1.5) * 120
      const { mug } = land(top, top.x + (errorMs / 1000) * speed(difficulty, placed))
      if (!mug) break
      top = mug
      total++
    }
  }
  return total / games
}

test('trudność 1 jest łatwa, 10 ledwo wykonalna, a lider ma trudniej', () => {
  const [easy, middle, hard, leader] = [averageTower(1, 0), averageTower(5, 0), averageTower(10, 0), averageTower(10, 1)]
  expect(easy).toBeGreaterThan(15)
  expect(middle).toBeLessThan(easy)
  expect(hard).toBeLessThan(middle)
  expect(leader).toBeLessThan(hard)
  expect(leader).toBeGreaterThan(1)
})
