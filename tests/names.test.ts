import { expect, test } from 'vitest'
import { cleanName, uniqueName } from '../src/shared/names.ts'

test('imię jest przycięte i bez śmieci', () => {
  expect(cleanName('  Ola \n\t K ')).toBe('Ola K')
  expect(cleanName('Żółć🍺'.repeat(5))).toBe('Żółć🍺Żółć🍺Żó')
  expect(cleanName('\u200b\u0000 ')).toBe('')
  expect(cleanName(42)).toBe('')
})

test('powtórzone imię dostaje numer i mieści się w limicie', () => {
  expect(uniqueName('Ola', ['Anna'])).toBe('Ola')
  expect(uniqueName('ola', ['Ola', 'Ola 2'])).toBe('ola 3')
  expect(uniqueName('Konstantynop', ['Konstantynop'])).toBe('Konstantyn 2')
})
