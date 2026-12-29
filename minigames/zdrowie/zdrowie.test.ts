import { expect, test } from 'vitest'
import { DURATION_MS, TOASTS, TRICK_AT, grade, isHit, isOpen, missed, plan, points, streakOf, turned, way, windowMs } from './logic.ts'
import { pack, unpack, type Result } from './podglad.ts'

const seeds = Array.from({ length: 200 }, (_, i) => i)

test('plan jest ten sam dla wszystkich i mieści się w czasie minigry', () => {
  expect(plan(7, 5)).toEqual(plan(7, 5))
  expect(plan(7, 5)).not.toEqual(plan(8, 5))
  for (const seed of seeds) {
    for (const difficulty of [1, 5, 10]) {
      const toasts = plan(seed, difficulty)
      expect(toasts.filter((t) => !t.trick)).toHaveLength(TOASTS)
      expect(toasts.at(-1)!.end).toBeLessThan(DURATION_MS - 1000)
      toasts.slice(1).forEach((toast, i) => expect(toast.start).toBeGreaterThanOrEqual(toasts[i]!.end))
    }
  }
})

test('na niby nie jest pierwszy ani ostatni toast, ani dwa z rzędu', () => {
  for (const seed of seeds) {
    const tricks = plan(seed, 10).map((t) => t.trick)
    expect(tricks.filter(Boolean)).toHaveLength(3)
    expect(tricks[0] || tricks.at(-1)).toBe(false)
    expect(tricks.some((trick, i) => trick && tricks[i + 1])).toBe(false)
  }
  expect(plan(1, 1).some((t) => t.trick)).toBe(false)
})

test('kufel dojeżdża dokładnie w chwili zetknięcia, a oszust zawraca', () => {
  const [real] = plan(3, 5)
  expect(way(real!, real!.start)).toBe(0)
  expect(way(real!, real!.meet)).toBe(1)
  const trick = { ...real!, trick: true }
  for (let ms = trick.start; ms < trick.end; ms += 10) expect(way(trick, ms)).toBeLessThanOrEqual(TRICK_AT)
  expect(way(trick, trick.meet)).toBe(0)
})

test('trudność przyspiesza kufle i zmniejsza margines, a lider ma go jeszcze mniejszy', () => {
  const travel = (difficulty: number) => {
    const toasts = plan(3, difficulty).slice(1)
    return toasts.reduce((sum, t) => sum + t.meet - t.start, 0) / toasts.length
  }
  expect(travel(10)).toBeLessThan(travel(1) * 0.6)
  expect(windowMs(10, 0)).toBeLessThan(windowMs(1, 0) / 1.8)
  expect(windowMs(5, 1)).toBeLessThan(windowMs(5, 0))
  expect(windowMs(10, 1)).toBeGreaterThan(50)
})

test('ocena zależy od chwili stuknięcia', () => {
  const [real] = plan(3, 1)
  expect(grade(real!, 10, 200)).toBe('perfect')
  expect(grade(real!, -150, 200)).toBe('good')
  expect(grade(real!, -201, 200)).toBe('early')
  expect(grade(real!, 201, 200)).toBe('late')
  expect(grade({ ...real!, trick: true }, 0, 200)).toBe('fooled')
})

test('dokładność, seria i ostatni toast dają więcej, a stukanie na oślep nic', () => {
  expect(points('perfect', 0, 200, 0, false)).toBe(100)
  expect(points('perfect', 0, 200, 0, false)).toBeGreaterThan(points('good', 150, 200, 0, false))
  expect(points('good', 150, 200, 3, false)).toBeGreaterThan(points('good', 150, 200, 0, false))
  expect(points('good', 150, 200, 3, true)).toBe(points('good', 150, 200, 3, false) * 2)
  expect(points('early', -400, 200, 3, false)).toBe(0)
  expect(points('fooled', 0, 200, 3, false)).toBeLessThan(0)
})

test('zielone kółko i ocena zgadzają się co do milisekundy', () => {
  for (const [difficulty, handicap] of [[1, 0], [1, 1], [10, 0], [10, 1]] as const) {
    const window = windowMs(difficulty, handicap)
    for (const toast of plan(3, difficulty)) {
      for (let ms = toast.start; ms < toast.end; ms++) {
        expect(isOpen(toast, ms, window)).toBe(isHit(grade(toast, ms - toast.meet, window)))
      }
    }
  }
})

test('bez stuknięcia toast jest spóźniony, a oszust przejrzany', () => {
  const [real] = plan(3, 5)
  expect(missed(real!, real!.meet + 100, 100)).toBe(null)
  expect(missed(real!, real!.meet + 101, 100)).toBe('late')
  const trick = { ...real!, trick: true }
  expect(missed(trick, trick.meet, 100)).toBe(null)
  expect(missed(trick, trick.meet + 1, 100)).toBe('dodged')
  // Oszust pokazuje się dopiero, gdy zawraca, a zwykły gość nigdy.
  expect(turned(trick, trick.start)).toBe(false)
  expect(turned(trick, trick.meet)).toBe(true)
  expect(turned(real!, real!.meet)).toBe(false)
})

test('serię przerywa pudło, a przejrzany oszust nie', () => {
  expect(streakOf([])).toBe(0)
  expect(streakOf(['good', 'perfect'])).toBe(2)
  expect(streakOf(['good', 'dodged', 'perfect', 'dodged'])).toBe(2)
  expect(streakOf(['good', 'fooled', 'perfect'])).toBe(1)
  expect(streakOf(['good', 'late'])).toBe(0)
  expect(streakOf(['good', 'early', 'dodged'])).toBe(0)
})

test('widz odtwarza z małego obrazu te same wyniki, punkty i miejsce kufla', () => {
  const [difficulty, handicap] = [10, 0.37]
  const toasts = plan(7, difficulty)
  const margin = windowMs(difficulty, handicap)
  const results: Result[] = []
  toasts.forEach((toast, i) => {
    const error = i % 4 === 3 ? margin + 3.217 : (i * 37.123) % margin
    const result = toast.trick ? 'dodged' : grade(toast, error, margin)
    results.push({ grade: result, error, gain: points(result, error, margin, streakOf(results.map((r) => r.grade)), i === toasts.length - 1), part: way(toast, toast.meet + error) })
  })
  const end = toasts.at(-1)!.end - 1
  const image = pack(end, handicap, results)
  const sent = JSON.stringify(image)
  expect(JSON.parse(sent)).toEqual(image)
  expect(sent.length).toBeLessThan(1024)
  const seen = unpack(JSON.parse(sent), toasts, end)
  expect(seen.index).toBe(toasts.length - 1)
  expect(seen.results.map((r) => [r.grade, r.gain])).toEqual(results.map((r) => [r.grade, r.gain]))
  seen.results.forEach((r, i) => expect(r.part).toBeCloseTo(results[i]!.part, 2))
  // Chwilę wcześniej widz nie zna jeszcze wyniku, choć obraz już go niesie.
  expect(unpack(image, toasts, toasts[1]!.meet - 50)).toMatchObject({ index: 1, results: [{ grade: results[0]!.grade }] })
})
