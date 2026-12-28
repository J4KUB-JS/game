import { MAX_SHOT, distance, roll, server, type State } from './logic.ts'

// Udawani gracze: do testów plansz i do prób w pojedynkę. Prawdziwa gra ich nie używa.

/**
 * Próbuje w głowie kilkunastu strzałów i wybiera najlepszy. `error` to błąd ręki:
 * 0 trafia dokładnie, 0.1 gra jak uważny człowiek, 0.3 jak ktoś po kilku piwach.
 */
export function golfBot(id: string, random: () => number, error: number, tries = 16) {
  let round = 0
  let readyAt = 0
  return (state: State): State => {
    const puck = state.pucks.find((one) => one.id === id)
    if (!puck || puck.doneAt !== null || puck.aim || state.overAt !== null || state.launchAt !== null) return state
    if (round !== state.round) {
      round = state.round
      readyAt = state.time + 700 + random() * 1300
    }
    if (state.time < readyAt) return state
    let best = { cost: Infinity, angle: 0, power: 1 }
    const turn = random() * 2 * Math.PI
    for (let i = 0; i < tries; i++) {
      const angle = turn + (i / tries) * 2 * Math.PI
      for (const power of [1, 0.66, 0.4]) {
        const at = state.clock
        const shot = { vx: Math.cos(angle) * MAX_SHOT * power, vy: Math.sin(angle) * MAX_SHOT * power }
        const end = roll({ ...puck, ...shot, t: at }, state.board, state.difficulty, at + 3500)
        const cost = end.doneAt === null ? distance(state.board, end.x, end.y) + 5 : (end.doneAt - at) / 1000
        if (cost < best.cost) best = { cost, angle, power }
      }
    }
    const angle = best.angle + (random() + random() - 1) * error
    const power = Math.max(0.15, Math.min(1, best.power * (1 + (random() + random() - 1) * error)))
    return server.input(state, id, {
      vx: Math.cos(angle) * MAX_SHOT * power,
      vy: Math.sin(angle) * MAX_SHOT * power,
      round,
    })
  }
}
