import { expect, test } from 'vitest'
import { GLASSES, OVERFLOW, level, miss, targets } from './logic.ts'

test('kreski są te same dla wszystkich i mieszczą się w kuflu', () => {
  expect(targets(7)).toEqual(targets(7))
  expect(targets(7)).not.toEqual(targets(8))
  for (let seed = 0; seed < 500; seed++) {
    expect(targets(seed)).toHaveLength(GLASSES)
    for (const line of targets(seed)) expect(line >= 50 && line <= 90).toBe(true)
  }
})

test('trudność i utrudnienie lidera przyspieszają lanie', () => {
  expect(level(0, 5, 0)).toBe(0)
  expect(level(1000, 10, 0)).toBeGreaterThan(level(1000, 1, 0) * 2)
  expect(level(1000, 5, 1)).toBeGreaterThan(level(1000, 5, 0))
})

test('na trudności 1 kufel leje się ponad 2 s, na 10 z utrudnieniem ponad 0,5 s', () => {
  expect(level(2000, 1, 0)).toBeLessThan(100)
  expect(level(500, 10, 1)).toBeLessThan(100)
})

test('przelanie jest gorsze od każdego pudła', () => {
  expect(miss(70.3, 70)).toBe(0)
  expect(miss(62, 70)).toBe(8)
  expect(miss(100.1, 90)).toBe(OVERFLOW)
  expect(miss(100, 50)).toBeLessThan(OVERFLOW)
})
