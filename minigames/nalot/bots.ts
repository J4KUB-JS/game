import { DOORS, HEIGHT, KINDS, PLAY_MS, WIDTH, mostAt, server, turn, type State, type Stick, type World } from './logic.ts'

/**
 * Autopilot do testów i pomiarów trudności. Celuje w najbliższego, ucieka, gdy coś podejdzie, i zbiera wzmocnienia.
 * Myśli co `lag` ms i celuje z błędem, tak jak człowiek kciukiem.
 */
export function pilot(random: () => number, lag = 220, error = 0.12) {
  let thinkAt = 0
  let stick: Stick = { angle: null, walk: false }
  return (world: World): Stick => {
    if (world.time < thinkAt) return stick
    thinkAt = world.time + lag * (0.7 + random() * 0.6)
    const off = (random() - 0.5) * 2 * error
    const far = (spot: { x: number; y: number }) => Math.hypot(spot.x - world.x, spot.y - world.y)
    const way = (spot: { x: number; y: number }) => Math.atan2(spot.y - world.y, spot.x - world.x)
    const near = world.enemies.reduce<(typeof world.enemies)[number] | null>((best, one) => (!best || far(one) - KINDS[one.kind].size < far(best) - KINDS[best.kind].size ? one : best), null)
    const gap = near ? far(near) - KINDS[near.kind].size : 99
    const facing = near ? Math.abs(turn(world.angle, way(near))) < 0.3 : false
    if (near && gap < (facing && near.hp < 2 ? 0.7 : 1.5)) {
      // Najluźniejszy z szesnastu kierunków.
      let best = -99
      let angle = 0
      for (let i = 0; i < 16; i++) {
        const one = (i / 16) * 2 * Math.PI
        const spot = { x: world.x + Math.cos(one) * 1.6, y: world.y + Math.sin(one) * 1.6 }
        if (spot.x < 0.4 || spot.y < 0.4 || spot.x > WIDTH - 0.4 || spot.y > HEIGHT - 0.4) continue
        const room = Math.min(3, ...world.enemies.map((enemy) => Math.hypot(enemy.x - spot.x, enemy.y - spot.y)), ...world.tables.map((table) => Math.hypot(table.x - spot.x, table.y - spot.y) + 0.4))
        const value = room - Math.hypot(spot.x - WIDTH / 2, spot.y - HEIGHT / 2) * 0.12
        if (value > best) [best, angle] = [value, one]
      }
      return (stick = { angle, walk: true })
    }
    const drop = world.drops.find((one) => far(one) < gap + 1)
    if (drop) return (stick = { angle: way(drop), walk: true })
    if (near) return (stick = { angle: way(near) + off, walk: false })
    const door = DOORS[world.plan[world.next]?.door ?? 0]!
    return (stick = { angle: way(door), walk: Math.hypot(world.x - WIDTH / 2, world.y - HEIGHT / 2) > 2 })
  }
}

/** Udawany rywal do dema: nie gra naprawdę, tylko zbiera punkty w tempie fal. */
export function raidBot(id: string, random: () => number, skill: number) {
  let score = 0
  let seen = 0
  let chain = 0
  let downUntil = 0
  return (state: State): State => {
    if (state.time <= 0 || state.time > PLAY_MS) return state
    const most = mostAt(state) / 5
    if (most > seen && state.time > downUntil) {
      const fresh = most - seen
      seen = most
      if (random() < skill) {
        score += fresh * Math.min(5, 1 + Math.floor(chain / 8))
        chain += 1
      } else if (random() < 0.4) {
        chain = 0
        downUntil = state.time + 1100
      }
    }
    return server.input(state, id, { score, chain, down: state.time < downUntil, key: 1 })
  }
}
