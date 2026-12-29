import { chartOf, rowAt, server, stunMs, type State } from './logic.ts'

/** Udawany gracz do testów balansu i dema. Gra go nie używa. `slip` to szansa pomyłki na kufel. */
export function tapBot(id: string, random: () => number, slip: number) {
  let next = 0
  let aim = random() - 0.5
  const holds: { i: number; row: number }[] = []
  return (state: State): State => {
    const chart = chartOf(state)
    const row = rowAt(chart, state.time)
    const hand = state.hands.find((one) => one.id === id)!
    for (const hold of holds.splice(0)) {
      if (row >= hold.row) state = server.input(state, id, { held: hold.i, at: state.time })
      else holds.push(hold)
    }
    for (let tile = chart.tiles[next]; tile && row >= tile.row + aim; tile = chart.tiles[++next]) {
      aim = (random() - 0.5) * 1.4
      if (tile.kind === 'empty' || state.time < hand.stun) continue
      if (random() < slip) {
        if (random() < 0.5) state = server.input(state, id, { miss: stunMs(state.difficulty, 0), at: state.time })
        continue
      }
      state = server.input(state, id, { hit: next, at: state.time })
      if (tile.len > 1) holds.push({ i: next, row: tile.row + tile.len - 1 })
    }
    return state
  }
}
