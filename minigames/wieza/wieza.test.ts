import { expect, test } from 'vitest'
import { seededRandom } from '../../src/shared/random.ts'
import { GOLD_EVERY, drop, land, mugs, newRun, points, position, speed } from './logic.ts'

test('kufle są te same dla wszystkich, a w każdej piątce jeden jest złoty', () => {
  const draw = (seed: number) => Array.from({ length: 30 }, (_, i) => mugs(seed)(i))
  expect(draw(7)).toEqual(draw(7))
  expect(draw(7)).not.toEqual(draw(8))
  for (let i = 0; i < 30; i += GOLD_EVERY) {
    expect(draw(3).slice(i, i + GOLD_EVERY).filter((mug) => mug.gold)).toHaveLength(1)
  }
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

test('równe trafienie nie zwęża kufla, a poza wieżą nic nie stoi', () => {
  const top = { x: 30, width: 40 }
  expect(land(top, 31)).toEqual({ mug: top, cut: null, perfect: true })
  expect(land(top, 71).mug).toBeNull()
  expect(land(top, 69).mug).toBeNull()
})

test('seria podbija punkty, a złoty kufel je podwaja', () => {
  expect([0, 1, 2, 5, 9].map((streak) => points(streak, false))).toEqual([10, 15, 20, 35, 35])
  expect(points(2, true)).toBe(40)
})

test('po trzecim idealnym z rzędu kufel odrasta, ale nie ponad beczkę', () => {
  let run = drop(newRun(0), 39, false)
  expect(run.tower[1]).toMatchObject({ x: 39, width: 32 })
  for (let i = 0; i < 2; i++) run = drop(run, 39, false)
  expect(run.tower.at(-1)!.width).toBe(32)
  run = drop(run, 39, false)
  expect(run.tower.at(-1)).toMatchObject({ x: 37.5, width: 35 })
  for (let i = 0; i < 9; i++) run = drop(run, run.tower.at(-1)!.x, false)
  expect(run.tower.at(-1)!.width).toBe(42)
  expect(run.streak).toBe(12)
})

test('pudło zeruje serię i zabiera dwa górne kufle z ich punktami, ale nie beczkę', () => {
  let run = newRun(0)
  for (const gold of [false, true, false]) run = drop(run, 29, gold)
  expect(run.score).toBe(15 + 40 + 25)
  run = drop(run, 90, true)
  expect(run).toMatchObject({ score: 15, streak: 0, drops: 4, last: { mug: null, gained: -65 } })
  expect(run.tower).toHaveLength(2)
  expect(run.last!.fallen).toHaveLength(2)
  run = drop(drop(run, 90, false), 90, false)
  expect(run).toMatchObject({ score: 0, last: { fallen: [], gained: 0 } })
  expect(run.tower).toHaveLength(1)
})

/** Średnia liczba kufli do pierwszego pudła gracza, który myli się w czasie średnio o kilkadziesiąt ms. */
function averageTower(difficulty: number, handicap: number): number {
  const random = seededRandom(1)
  const games = 400
  let total = 0
  for (let game = 0; game < games; game++) {
    let run = newRun(handicap)
    // W 30 s mieści się około 20 kufli.
    for (let placed = 0; placed < 20; placed++) {
      const errorMs = (random() + random() + random() - 1.5) * 120
      run = drop(run, run.tower.at(-1)!.x + (errorMs / 1000) * speed(difficulty, placed), false)
      if (!run.last!.mug) break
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
