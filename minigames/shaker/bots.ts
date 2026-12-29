import { heatOf, holds, isFree, server, windowMs, type State } from './logic.ts'

/** Udawany gracz do testów balansu i dema. Gra go nie używa. `nerve` od 0 do 1: jak gorący shaker jeszcze trzyma. */
export function shakerBot(id: string, random: () => number, nerve: number, reflex = 0.6) {
  let seen = -1
  let limit = 1
  let tapAt = Infinity
  return (state: State): State => {
    const shaker = state.shakers.find(({ to }) => to === id)
    if (!shaker) return state
    const { time, difficulty } = state
    if (shaker.land !== seen) {
      seen = shaker.land
      const heat = heatOf(shaker, difficulty)
      // Trzyma jeszcze kawałek, a bardzo gorący oddaje prawie od razu.
      limit = Math.max(heat + 0.03 + random() * 0.12, nerve * (0.6 + random() * 0.6))
      const wants = shaker.from !== null && (heat > nerve || time > 27_000) && random() < 0.85
      const window = windowMs(difficulty, shaker.land - shaker.start)
      tapAt = wants ? shaker.land - (random() < reflex ? random() * window * 0.8 : window * 1.4) : Infinity
    }
    if (time < shaker.land) {
      if (time < tapAt) return state
      tapAt = Infinity
      return server.input(state, id, { tap: true, at: time })
    }
    if (!holds(shaker, id, time) || shaker.queued) return state
    if (heatOf(shaker, difficulty) < limit && time < 29_800 + random() * 900) return state
    const mine = state.hands.find((hand) => hand.id === id)!
    const targets = state.hands.filter((hand) => hand.id !== id && isFree(state, hand.id))
    const rivals = targets.filter(({ team }) => team !== mine.team)
    const pool = (rivals.length ? rivals : targets).sort((a, b) => b.points - a.points)
    const target = pool[random() < 0.6 ? 0 : Math.floor(random() * pool.length)]
    return target ? server.input(state, id, { pass: target.id }) : state
  }
}
