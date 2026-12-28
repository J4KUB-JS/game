import { GRACE_MS, LANES, covers, laneAt, server, type State } from './logic.ts'

// Udawani gracze: do testów balansu i do prób w pojedynkę. Prawdziwa gra ich nie używa.

/** Barman, który celuje w ludzi, a czasem strzela na ślepo. */
export function barmanBot(random: () => number) {
  let wait = 0
  return (state: State): State => {
    if (state.time < state.readyAt + wait) return state
    wait = random() * 180
    const target = state.dodgers[Math.floor(random() * state.dodgers.length)]!
    const lane = random() < 0.7 ? laneAt(target, state.time) : Math.floor(random() * LANES)
    return server.input(state, state.barmen[0]!, { throw: lane, fast: random() < 0.3 })
  }
}

/** Unikający: patrzy tylko tuż przed siebie, z ludzkim opóźnieniem, i czasem się zagapi. */
export function dodgerBot(id: string, random: () => number, missRate: number) {
  const plans = new Map<number, number>()
  let busyUntil = 0
  return (state: State): State => {
    if (state.time < busyUntil) return state
    const lane = laneAt(state.dodgers.find((dodger) => dodger.id === id)!, state.time)
    const coming = state.mugs.filter((mug) => mug.to > state.time)
    for (const mug of coming) {
      // Raz na kufel: o ile wcześniej skoczy. Zagapiony skacze za późno.
      if (!plans.has(mug.id)) plans.set(mug.id, random() < missRate ? -GRACE_MS : 120 + random() * 450)
    }
    const threat = coming.find((mug) => covers(mug, lane) && mug.to - state.time < plans.get(mug.id)!)
    if (!threat) return state
    const danger = (to: number) => coming.filter((mug) => covers(mug, to) && mug.to - state.time < 700).length
    const ways = [lane - 1, lane + 1].filter((to) => to >= 0 && to < LANES)
    if (random() < 0.5) ways.reverse()
    const to = ways.sort((a, b) => danger(a) - danger(b))[0]!
    busyUntil = state.time + 160
    return server.input(state, id, { lane: to, at: state.time })
  }
}
