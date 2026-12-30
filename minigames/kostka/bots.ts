import { CRASH_MS, SPEED, paceOf, server, trackOf, type State } from './logic.ts'

/** Udawany gracz do dema. Gra go nie używa. Ginie losowo na przeszkodach, a te, które już zna, przechodzi częściej. */
export function dashBot(id: string, random: () => number, skill: number) {
  let x = 0
  let tries = 1
  let before = 0
  let deadAt = 0
  let hop = 9
  const passed = new Map<number, number>()
  return (state: State): State => {
    const track = trackOf(state)
    const gone = state.time - before
    before = state.time
    if (state.time <= 0) return state
    if (deadAt) {
      if (state.time - deadAt < CRASH_MS) return state
      deadAt = 0
      x = 0
      tries++
    }
    const old = Math.floor(x)
    x += (gone / 1000) * SPEED * paceOf(state.difficulty, Math.floor(x / track.length))
    hop += gone / 420
    for (let column = old + 1; column <= Math.floor(x); column++) {
      const hard = /[\^v_po]/.test(track.cells[(column + 1) % track.length]!)
      if (!hard) continue
      if (hop > 1) hop = 0
      const times = passed.get(column) ?? 0
      passed.set(column, times + 1)
      if (random() > skill + (1 - skill) * Math.min(0.85, times * 0.4)) {
        x = column
        deadAt = state.time
        break
      }
    }
    const y = hop < 1 && !deadAt ? 8.6 * hop * (1 - hop) : 0
    return server.input(state, id, { x, y, down: 1, go: !deadAt, tries, key: 1 })
  }
}
