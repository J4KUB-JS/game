import { MAX_SHOT, STEP_MS, distance, roll, server, type State } from './logic.ts'

// Udawani gracze: do testów plansz i do prób w pojedynkę. Prawdziwa gra ich nie używa.

/**
 * Próbuje w głowie kilkunastu strzałów i wybiera najlepszy. `error` to błąd ręki:
 * 0 trafia dokładnie, 0.1 gra jak uważny człowiek, 0.3 jak ktoś po kilku piwach.
 */
export function golfBot(id: string, random: () => number, error: number, tries = 16) {
  let readyAt = 300 + random() * 900
  return (state: State): State => {
    const puck = state.pucks.find((one) => one.id === id)
    if (!puck || puck.doneAt !== null || state.overAt !== null) return state
    if (puck.vx !== 0 || puck.vy !== 0 || puck.next) {
      readyAt = state.time + 250 + random() * 700
      return state
    }
    if (state.time < readyAt) return state
    let best = { cost: Infinity, angle: 0, power: 1 }
    const turn = random() * 2 * Math.PI
    for (let i = 0; i < tries; i++) {
      const angle = turn + (i / tries) * 2 * Math.PI
      for (const power of [1, 0.66, 0.4]) {
        const at = puck.t
        const next = { vx: Math.cos(angle) * MAX_SHOT * power, vy: Math.sin(angle) * MAX_SHOT * power, at }
        const end = roll({ ...puck, next }, state.board, state.difficulty, at + 3500)
        const cost = end.doneAt === null ? distance(state.board, end.x, end.y) + 5 : (end.doneAt - at) / 1000
        if (cost < best.cost) best = { cost, angle, power }
      }
    }
    const angle = best.angle + (random() + random() - 1) * error
    const power = Math.max(0.15, Math.min(1, best.power * (1 + (random() + random() - 1) * error)))
    readyAt = state.time + 600
    const at = Math.floor(state.time / STEP_MS) * STEP_MS
    return server.input(state, id, { vx: Math.cos(angle) * MAX_SHOT * power, vy: Math.sin(angle) * MAX_SHOT * power, at })
  }
}
