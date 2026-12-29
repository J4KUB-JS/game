import { MELON_AT, MELON_MS, flying, server, throwsOf, type State } from './logic.ts'

/** Udawany gracz do testów balansu i dema. Gra go nie używa. `skill` od 0 do 1: jaką część owoców tnie. */
export function cutBot(id: string, random: () => number, skill: number) {
  const plan = new Map<number, number>()
  let swipe = 0
  let busy = 0
  return (state: State): State => {
    const { time } = state
    if (time > MELON_AT + 300 && time < MELON_AT + MELON_MS) return random() < 0.15 + skill * 0.25 ? server.input(state, id, { melon: true, at: time }) : state
    throwsOf(state).forEach((one, i) => {
      if (!plan.has(i) && time >= one.start) {
        const wanted = one.kind === 'bomba' ? !one.extra && random() < (1 - skill) * 0.25 : random() < skill
        plan.set(i, wanted ? one.start + one.life * (0.3 + random() * 0.4) : Infinity)
      }
    })
    if (time < busy) return state
    const ready = [...plan].filter(([i, at]) => at <= time && flying(throwsOf(state)[i]!, time))
    if (!ready.length) return state
    // Jednym ruchem zgarnia wszystko, na co właśnie przyszła pora, i czasem coś obok.
    swipe++
    busy = time + 260
    const near = [...plan].filter(([i, at]) => at > time && at < time + 500 * skill && flying(throwsOf(state)[i]!, time) && throwsOf(state)[i]!.kind !== 'bomba')
    for (const [i] of [...ready, ...near]) {
      state = server.input(state, id, { cut: i, swipe, at: time })
      plan.set(i, Infinity)
    }
    return state
  }
}
