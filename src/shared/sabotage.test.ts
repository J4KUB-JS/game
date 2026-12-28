import { expect, test } from 'vitest'
import { activeSabotages, toggleSabotage } from './sabotage.ts'

test('działają najwyżej dwa pierwsze sabotaże, a powtórka nie zajmuje miejsca', () => {
  expect(activeSabotages()).toEqual([])
  expect(activeSabotages(['kciuk', 'lustro', 'trzesawka'])).toEqual(['kciuk', 'lustro'])
  expect(activeSabotages(['kciuk', 'kciuk', 'trzesawka'])).toEqual(['kciuk', 'trzesawka'])
})

test('przełącznik włącza, wyłącza i nie dokłada trzeciego', () => {
  expect(toggleSabotage([], 'lustro')).toEqual(['lustro'])
  expect(toggleSabotage(['lustro', 'kciuk'], 'lustro')).toEqual(['kciuk'])
  expect(toggleSabotage(['lustro', 'kciuk'], 'trzesawka')).toEqual(['lustro', 'kciuk'])
})
