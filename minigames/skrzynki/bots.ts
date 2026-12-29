import { PULL, canGrab, crateX, crateY, placeShake, pullShake, safeSpeed, server, shakeOf, topSlot, valueOf, type State } from './logic.ts'

/** Udawany gracz do testów balansu i dema. Gra go nie używa. `haste` to jego zwykła prędkość: 1 jest na granicy bezpiecznej. */
export function crateBot(id: string, random: () => number, haste: number) {
  let n = 0
  let job: { way: number; speed: number; pull: number; from: [number, number]; at: number; fly: number } | null = null
  let rest = 0
  let falls = 0
  return (state: State): State => {
    const { time } = state
    const hand = state.hands.find((one) => one.id === id)!
    if (state.falls !== falls) {
      falls = state.falls
      job = null
      rest = time + 2100 + random() * 500
    }
    if (time < rest) return state
    if (!hand.hold) {
      job = null
      // Przy mocnym bujaniu rozsądni czekają.
      if (shakeOf(state.hands) > 0.6 + random() * 0.4) {
        rest = time + 250
        return state
      }
      const free = state.rows.flatMap((crates, row) => crates.map((_, col) => [row, col] as const)).filter(([row, col]) => canGrab(state, row, col))
      if (!free.length) return state
      const [a, b] = [free[Math.floor(random() * free.length)]!, free[Math.floor(random() * free.length)]!]
      const [row, col] = a[0] < b[0] ? a : b
      const value = valueOf(state.rows.length, row)
      const speed = safeSpeed(state.difficulty, value) * haste * (0.8 + random() * 0.5)
      job = { way: col < state.cols / 2 ? -1 : 1, speed, pull: 0, from: [crateX(state.cols, col), crateY(state.cols, row)], at: time, fly: 0 }
      return server.input(state, id, { grab: [row, col], n: ++n })
    }
    if (!job) return state
    const seconds = (time - job.at) / 1000
    job.at = time
    if (!hand.hold.out) {
      job.pull += (job.speed * seconds) / PULL
      const x = job.from[0] + job.way * job.pull * PULL
      return server.input(state, id, { x, y: job.from[1], pull: job.pull, shake: pullShake(state.difficulty, hand.hold.value, job.speed, seconds) })
    }
    job.fly += seconds / 0.75
    const goal = topSlot(state.rows, state.cols)
    const [x, y] = [crateX(state.cols, goal.col), crateY(state.cols, goal.row) - 3]
    if (job.fly >= 1) {
      rest = time + 150 + random() * 450
      return server.input(state, id, { place: true, shake: placeShake(random() * 80 * haste) })
    }
    const { hold } = hand
    const near = 1 - (1 - job.fly) ** 2
    return server.input(state, id, { x: hold.x + (x - hold.x) * near * 0.4, y: hold.y + (y - hold.y) * near * 0.4, pull: 1, shake: 0 })
  }
}
