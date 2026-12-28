import { expect, test } from 'vitest'
import { SPOTS, thumbPath } from './thumb.ts'

test('kciuk odwiedza każde miejsce raz, w kolejności zależnej od losowania', () => {
  expect(thumbPath(7)).toEqual(thumbPath(7))
  expect(new Set(thumbPath(7))).toEqual(new Set(SPOTS))
  expect(new Set([1, 2, 3, 4, 5].map((seed) => JSON.stringify(thumbPath(seed)))).size).toBeGreaterThan(1)
})

test.each([
  [360, 632],
  [430, 924],
])('na ekranie %i×%i ucięta nasada kciuka jest poza polem gry', (width, height) => {
  // Wymiary z sabotage.module.css: szerokość min(46vw, 220px), długość 4,5 szerokości.
  const size = Math.min(width * 0.46, 220)
  for (const { x, y, angle } of SPOTS) {
    const a = (angle * Math.PI) / 180
    for (const side of [-size / 2, size / 2]) {
      const down = size * 4
      const cornerX = (x / 100) * width + side * Math.cos(a) - down * Math.sin(a)
      const cornerY = (y / 100) * height + side * Math.sin(a) + down * Math.cos(a)
      expect(cornerX < 0 || cornerX > width || cornerY > height).toBe(true)
    }
  }
})
