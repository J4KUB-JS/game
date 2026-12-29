import { GATE_WIDTH, HEIGHT, RADIUS, STEP_MS, advance, copy, courseOf, gateY, server, type State } from './logic.ts'

/** Udawany gracz do testów balansu i dema. Gra go nie używa. `slip` to jego błąd w jednostkach wysokości. */
export function flyBot(id: string, random: () => number, slip: number) {
  let aim = { gate: -1, off: 0 }
  let last = -100
  return (state: State): State => {
    const known = state.runners.find((runner) => runner.id === id)!
    const course = courseOf(state.difficulty, state.seed)
    const now = Math.floor(state.time / STEP_MS)
    const runner = advance(course, copy(known), now)
    if (runner.step < runner.stunUntil || now - last < 12) return state
    if (aim.gate !== runner.gate) {
      // Zwykle celuje blisko środka, czasem się myli mocniej.
      const miss = (random() + random() + random() - 1.5) / 1.5
      aim = { gate: runner.gate, off: miss * slip * (random() < 0.2 ? 2 : 1) }
    }
    const gate = course.gates[runner.gate]!
    const bubble = course.bubbles[runner.bubble]
    const middle = gateY(gate, now)
    const target = bubble && bubble.x < gate.x && bubble.x > runner.x && gate.x - runner.x > GATE_WIDTH ? (bubble.y * 2 + middle) / 3 : middle
    const soon = runner.y + runner.v * 6
    const flap = runner.waiting ? random() < 0.2 : soon > Math.min(target + 4 + aim.off, HEIGHT - RADIUS - 4)
    if (!flap) return state
    last = now
    return server.input(state, id, { flap: now + 1 })
  }
}
