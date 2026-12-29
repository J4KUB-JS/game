import { STEP_MS, advance, copy, courseOf, server, type Course, type Runner, type State } from './logic.ts'

const TARGETS = [10, 26, 42, 58, 74, 95]
const wants = (runner: Runner, target: number) => runner.y + runner.v * 9 > target

/** Leci na próbę na wysokość `target` i ocenia, jak to się skończy. */
function tryOut(course: Course, from: Runner, target: number): number {
  const runner = copy(from)
  for (let i = 0; i < 120; i += 4) {
    runner.up = wants(runner, target)
    advance(course, runner, runner.step + 4)
    if (runner.crashes > from.crashes) return i - 1000
  }
  return runner.grabs - from.grabs
}

/** Udawany gracz do testów balansu i dema. Gra go nie używa. `slip` od 0 do 1: jak często leci na ślepo. */
export function flyBot(id: string, random: () => number, slip: number) {
  let target = 50
  let think = 0
  return (state: State): State => {
    const known = state.runners.find((runner) => runner.id === id)!
    const course = courseOf(state.difficulty, state.seed)
    const now = Math.floor(state.time / STEP_MS)
    const runner = advance(course, copy(known), now)
    if (runner.waiting) return random() < 0.1 ? server.input(state, id, { at: now, up: true }) : state
    if (now >= think) {
      think = now + 20 + Math.floor(random() * 15)
      if (random() < slip) target = TARGETS[Math.floor(random() * TARGETS.length)]!
      else target = TARGETS.map((y) => ({ y, worth: tryOut(course, runner, y) - Math.abs(y - runner.y) / 100 })).sort((a, b) => b.worth - a.worth)[0]!.y
    }
    const up = wants(runner, target)
    return up === runner.up ? state : server.input(state, id, { at: now, up })
  }
}
