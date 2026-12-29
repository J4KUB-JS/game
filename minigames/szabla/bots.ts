import { SHAKE_AT, SHAKE_MS, flying, server, throwsOf, type State } from './logic.ts'

/** Udawany gracz do testów balansu i dema. Gra go nie używa. `skill` od 0 do 1: jak często trafia w szyjkę. */
export function sabreBot(id: string, random: () => number, skill: number) {
  const plan = new Map<number, number>()
  let busy = 0
  return (state: State): State => {
    const { time } = state
    if (time > SHAKE_AT + 300 && time < SHAKE_AT + SHAKE_MS) return random() < 0.15 + skill * 0.25 ? server.input(state, id, { shake: true, at: time }) : state
    const throws = throwsOf(state)
    throws.forEach((one, i) => {
      if (plan.has(i) || time < one.start) return
      const wanted = one.kind === 'mleko' ? !one.extra && random() < (1 - skill) * 0.25 : random() < skill
      plan.set(i, wanted ? one.start + one.life * (0.3 + random() * 0.4) : Infinity)
    })
    if (time < busy) return state
    const ready = [...plan].filter(([i, at]) => at <= time && flying(throws[i]!, time))
    if (!ready.length) return state
    busy = time + 220
    for (const [i] of ready) {
      state = server.input(state, id, { cut: i, neck: random() < 0.6 + skill * 0.38, clean: random() < skill * 0.6, at: time })
      plan.set(i, Infinity)
    }
    return state
  }
}
