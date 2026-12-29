import { GRACE_MS, KINDS, LANES, covers, laneAt, menu, server, type State } from './logic.ts'

// Udawani gracze: do testów balansu i do prób w pojedynkę. Prawdziwa gra ich nie używa.

/** Barman, który celuje w ludzi, a potem lubi zamknąć im drogę ucieczki na sąsiednim torze. */
export function barmanBot(random: () => number) {
  let wait = 0
  let before = -1
  return (state: State): State => {
    if (state.time < state.readyAt + wait) return state
    wait = random() * 140
    const lanes = state.dodgers.map((dodger) => laneAt(dodger, state.time))
    let lane = lanes[Math.floor(random() * lanes.length)]!
    if (before >= 0 && random() < 0.35) lane = before + (random() < 0.5 ? -1 : 1)
    const kinds = state.hand.map((index) => menu(state.seed, index))
    // Pizzy pozbywa się, gdy jest wolny tor. Inaczej bierze to, co zajmuje więcej torów, ale nie zawsze.
    const free = [0, 1, 2, 3].find((lane) => !lanes.includes(lane))
    const pizza = kinds.indexOf('pizza')
    let slot = KINDS[kinds[1]!].width > KINDS[kinds[0]!].width ? 1 : 0
    if (random() < 0.3) slot = 1 - slot
    if (pizza >= 0) slot = free !== undefined ? pizza : 1 - pizza
    if (kinds[slot] === 'pizza') lane = free ?? lane
    lane = Math.max(0, Math.min(LANES - 1, lane))
    before = lane
    return server.input(state, state.barmen[0]!, { throw: lane, fast: random() < 0.3, slot })
  }
}

/** Unikający: patrzy tylko tuż przed siebie, z ludzkim opóźnieniem, i czasem się zagapi. */
export function dodgerBot(id: string, random: () => number, missRate: number) {
  const plans = new Map<number, number>()
  let busyUntil = 0
  return (state: State): State => {
    if (state.time < busyUntil) return state
    const lane = laneAt(state.dodgers.find((dodger) => dodger.id === id)!, state.time)
    const coming = state.items.filter((item) => item.to > state.time)
    const threats = coming.filter((item) => item.kind !== 'pizza')
    for (const item of threats) {
      // Raz na rzecz: o ile wcześniej skoczy. Zagapiony skacze za późno. Przed szeroką ucieka wcześniej.
      if (plans.has(item.id)) continue
      plans.set(item.id, random() < missRate ? -GRACE_MS : (120 + random() * 430) * KINDS[item.kind].width ** 0.7)
    }
    const threat = threats.find((item) => covers(item, lane) && item.to - state.time < plans.get(item.id)!)
    const danger = (to: number) => threats.filter((item) => covers(item, to) && item.to - state.time < 650).length
    const go = (to: number) => {
      busyUntil = state.time + 150
      return server.input(state, id, { lane: to, at: state.time })
    }
    if (!threat) {
      const pizza = coming.find((item) => item.kind === 'pizza' && Math.abs(item.lane - lane) === 1)
      return pizza && random() < 0.05 && danger(pizza.lane) === 0 ? go(pizza.lane) : state
    }
    if (threat.kind === 'taca') return go(threat.lane === 0 ? lane + 1 : lane - 1)
    const ways = [lane - 1, lane + 1].filter((to) => to >= 0 && to < LANES)
    if (random() < 0.5) ways.reverse()
    return go(ways.sort((a, b) => danger(a) - danger(b))[0]!)
  }
}
