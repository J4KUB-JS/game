import {
  DIRECTIONS,
  FLOOD_RINGS,
  FOAM_MS,
  blast,
  canEnter,
  cellAt,
  floodAt,
  next,
  ringOf,
  server,
  stepMs,
  type State,
} from './logic.ts'

// Udawani gracze: do testów balansu i do prób w pojedynkę. Prawdziwa gra ich nie używa.

/** Pola, na których zaraz będzie piana albo piwo. */
function dangerOf(state: State, extra: number[] = []): Set<number> {
  const cells = new Set(extra)
  for (const { cell, range } of state.bottles) for (const hit of blast(state, cell, range)) cells.add(hit)
  for (const foam of state.foams) if (state.time < foam.at + FOAM_MS) for (const hit of foam.cells) cells.add(hit)
  if (state.rings < FLOOD_RINGS && state.time > floodAt(state.difficulty, state.rings) - 1800) {
    for (let cell = 0; cell < 99; cell++) if (ringOf(cell) <= state.rings) cells.add(cell)
  }
  return cells
}

/** Najkrótsza droga do pola, które spełnia `goal`. Zwraca pierwszy krok i długość albo null. */
function route(state: State, from: number, goal: (cell: number) => boolean, avoid?: Set<number>) {
  const seen = new Set([from])
  let edge = [{ cell: from, first: from, steps: 0 }]
  while (edge.length) {
    const wider: typeof edge = []
    for (const spot of edge) {
      if (goal(spot.cell)) return spot
      for (const direction of DIRECTIONS) {
        const cell = next(spot.cell, direction)
        if (seen.has(cell) || !canEnter(state, cell) || avoid?.has(cell)) continue
        seen.add(cell)
        wider.push({ cell, first: spot.steps ? spot.first : cell, steps: spot.steps + 1 })
      }
    }
    edge = wider
  }
  return null
}

/** `care` od 0 do 1: jak często bot zauważa niebezpieczeństwo, zanim jest za późno. */
export function bottleBot(id: string, random: () => number, care: number) {
  let busyUntil = 300 + random() * 500
  return (state: State): State => {
    const me = state.runners.find((runner) => runner.id === id)
    if (!me || state.overAt !== null || state.time < me.stunUntil || state.time < busyUntil) return state
    const here = me.moves.at(-1)!.to
    const ms = stepMs(me.boots)
    const go = (to: number) => {
      busyUntil = state.time + ms + random() * 60
      return to === here ? state : server.input(state, id, { to, ms, at: state.time, skip: 0 })
    }
    const danger = dangerOf(state)
    if (danger.has(here)) {
      if (random() > care) {
        busyUntil = state.time + 350
        return state
      }
      const out = route(state, here, (cell) => !danger.has(cell))
      return out ? go(out.first) : state
    }
    const rivals = state.runners.filter((runner) => runner.team !== me.team && state.time >= runner.stunUntil)
    const targets = new Set(rivals.map((runner) => cellAt(runner, state.time)))
    const useful = (cell: number) => blast(state, cell, me.range).some((hit) => state.crates.includes(hit) || targets.has(hit))
    const mine = state.bottles.filter(({ owner }) => owner === id).length
    if (mine < me.bottles && useful(here)) {
      const after = dangerOf(state, blast(state, here, me.range))
      const out = route(state, here, (cell) => !after.has(cell))
      if (out && out.steps <= 5) {
        busyUntil = state.time + 120
        return server.input(state, id, { drop: true, at: state.time })
      }
    }
    const power = route(state, here, (cell) => state.powers.some((one) => one.cell === cell), danger)
    const spot = power && power.steps <= 6 ? power : route(state, here, (cell) => cell !== here && useful(cell), danger)
    if (spot) return go(spot.first)
    const ways = DIRECTIONS.map((direction) => next(here, direction)).filter((cell) => canEnter(state, cell) && !danger.has(cell))
    return ways.length && random() < 0.3 ? go(ways[Math.floor(random() * ways.length)]!) : state
  }
}
