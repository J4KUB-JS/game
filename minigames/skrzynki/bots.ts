import { COLS, PULL, activeId, canGrab, crateX, crateY, placeShake, pullShake, safeSpeed, server, swayOf, topSlot, valueOf, type State } from './logic.ts'

/** Udawany gracz do testów balansu i dema. Gra go nie używa. `haste` to jego zwykła prędkość: 1 jest na granicy bezpiecznej. */
export function crateBot(id: string, random: () => number, haste: number) {
  let job: { way: number; speed: number; pull: number; from: [number, number]; at: number; fly: number } | null = null
  let turn = -1
  let start = 0
  return (state: State): State => {
    const { time, hold } = state
    if (state.overAt !== null || activeId(state) !== id || time < state.turnAt) return state
    if (turn !== state.turn) {
      turn = state.turn
      start = time + 250 + random() * 450
      job = null
    }
    if (time < start) return state
    if (!hold) {
      const free = state.rows.flatMap((crates, row) => crates.map((_, col) => [row, col] as const)).filter(([row, col]) => canGrab(state.rows, row, col))
      if (!free.length) return state
      // Przy chwiejnej wieży bierze bezpieczną skrzynkę z góry.
      const picks = [free[Math.floor(random() * free.length)]!, free[Math.floor(random() * free.length)]!].sort((a, b) => a[0] - b[0])
      const [row, col] = picks[swayOf(state) > 0.6 ? 1 : 0]!
      const value = valueOf(state.rows.length, row)
      const speed = safeSpeed(state.difficulty, value) * haste * (0.8 + random() * 0.5)
      job = { way: col < COLS / 2 - 0.5 || (col === 1 && random() < 0.5) ? -1 : 1, speed, pull: 0, from: [crateX(col), crateY(row)], at: time, fly: 0 }
      return server.input(state, id, { grab: [row, col] })
    }
    if (!job) return state
    const seconds = (time - job.at) / 1000
    job.at = time
    if (!hold.out) {
      job.pull += (job.speed * seconds) / PULL
      return server.input(state, id, {
        x: job.from[0] + job.way * job.pull * PULL,
        y: job.from[1],
        pull: job.pull,
        shake: pullShake(state.difficulty, hold.value, job.speed, seconds),
      })
    }
    job.fly += seconds / 0.9
    const goal = topSlot(state.rows)
    if (job.fly >= 1) return server.input(state, id, { place: true, shake: placeShake(random() * 75 * haste) })
    const near = job.fly * 0.35
    return server.input(state, id, { x: hold.x + (crateX(goal.col) - hold.x) * near, y: hold.y + (crateY(goal.row) - 3 - hold.y) * near, pull: 1, shake: 0 })
  }
}
