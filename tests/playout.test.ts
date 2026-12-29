import { describe, expect, it } from 'vitest'
import { Playout } from '../src/client/playout.ts'
import { TASKS, taskSeconds } from '../src/shared/tasks.ts'

/** Pokazuje stany klatka po klatce (60 na sekundę) i oddaje chwile, w których obraz się zmienił. */
function play(arrivals: number[]) {
  const playout = new Playout()
  const shown: { at: number; json: string }[] = []
  let i = 0
  for (let now = 0; now < arrivals.at(-1)! + 1000; now += 1000 / 60) {
    while (i < arrivals.length && arrivals[i]! <= now) playout.push(String(i++), now)
    const json = playout.next(now)
    if (json !== undefined) shown.push({ at: now, json })
  }
  return shown
}
const gaps = (times: number[]) => times.slice(1).map((time, i) => time - times[i]!)

describe('bufor stanów wspólnej gry', () => {
  // Hotspot: co czwarty stan spóźnia się o 90 ms i przychodzi razem z następnymi.
  const jumpy = Array.from({ length: 200 }, (_, i) => i * 50).map((time, i, all) => (i % 4 === 1 ? time + 90 : i % 4 === 2 ? all[i - 1]! + 90 : time))

  it('pokazuje stany po kolei, a po pierwszej chwili żadnego nie gubi', () => {
    const shown = play(jumpy).map(({ json }) => Number(json))
    expect(shown.slice(5)).toEqual(Array.from({ length: shown.length - 5 }, (_, i) => shown[5]! + i))
    expect(shown.at(-1)).toBe(jumpy.length - 1)
  })

  it('wyrównuje rytm, gdy sieć szarpie', () => {
    const settled = play(jumpy).map(({ at }) => at).slice(40)
    expect(Math.max(...gaps(jumpy))).toBeGreaterThan(130)
    expect(Math.max(...gaps(settled))).toBeLessThan(90)
  })

  it('na równej sieci prawie nie opóźnia', () => {
    const steady = Array.from({ length: 200 }, (_, i) => i * 50)
    const late = play(steady).map(({ at }, i) => at - steady[i]!)
    expect(Math.max(...late)).toBeLessThan(110)
  })

  it('po długiej przerwie dogania grę', () => {
    const stall = Array.from({ length: 200 }, (_, i) => (i >= 60 && i < 80 ? 80 * 50 : i * 50))
    const shown = play(stall)
    expect(shown.at(-1)!.at - stall.at(-1)!).toBeLessThan(200)
  })
})

describe('zadania na czas', () => {
  it('czas odczytuje z treści zadania', () => {
    expect(taskSeconds('Zatańcz na siedząco przez 10 sekund.')).toBe(10)
    expect(taskSeconds('Mów szeptem do końca następnej rundy.')).toBeNull()
    expect(TASKS.filter((task) => /sekund/.test(task)).every((task) => taskSeconds(task))).toBe(true)
  })
})
