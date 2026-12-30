import { Tasma, mix } from '../../src/shared/tasma.ts'
import { HEIGHT, KINDS, POWERS, STEP_MS, WIDTH, fire, flyShot, multiplierOf, turn, type Event, type Power, type World } from './logic.ts'

// Obraz sali dla widzów. Grę liczy telefon gracza, a przez serwer idą same liczby: kto gdzie stoi i co działa.
// Rodzaj szkodnika i jego drzwi widz zna z planu fal, a korki wypuszcza u siebie, więc obraz jest mały.

const GRID = 50
/** Więcej szkodników naraz prawie się nie zdarza, a wiadomość ma swój limit. */
const MAX_ENEMIES = 70
export const MAX_PICTURE = 1700
export const isPicture = (value: unknown): value is string => typeof value === 'string' && value.length <= MAX_PICTURE && /^[-\d,;]+$/.test(value)

interface Spot { x: number; y: number }
interface Picture extends Spot {
  /** Czas gry. */
  ms: number
  angle: number
  aim: number
  awake: boolean
  walking: boolean
  shield: boolean
  power: Power | null
  /** Ile ms jeszcze działa. */
  powerLeft: number
  iceLeft: number
  helperLeft: number
  safeLeft: number
  downLeft: number
  target: number
  score: number
  chain: number
  kingHp: number
  kingAge: number
  enemies: Map<number, Spot & { angle: number }>
  drops: (Spot & { power: Power; left: number })[]
}

export function packPicture(world: World): string {
  const { time } = world
  const grid = (value: number) => Math.round(value * GRID)
  const angle = (value: number) => grid(turn(0, value))
  const left = (until: number) => Math.max(0, Math.round(until - time))
  const king = world.enemies.find(({ kind }) => kind === 'krol')
  const flags = (world.awake ? 1 : 0) + (world.walking ? 2 : 0) + (world.shield ? 4 : 0)
  const head = [
    Math.round(time), grid(world.x), grid(world.y), angle(world.angle), angle(world.aim), flags, world.power ? POWERS.indexOf(world.power) : -1,
    left(world.powerUntil), left(world.iceUntil), left(world.helperUntil), left(world.safeUntil), left(world.downUntil),
    world.target ?? -1, world.score, world.chain, king?.hp ?? 0, king ? Math.round(time - king.born) : 0,
  ]
  const enemies = world.enemies.slice(-MAX_ENEMIES).flatMap((enemy) => [enemy.id, grid(enemy.x), grid(enemy.y), angle(enemy.angle)])
  const drops = world.drops.slice(0, 12).flatMap((drop) => [POWERS.indexOf(drop.power), grid(drop.x), grid(drop.y), left(drop.until)])
  return [head, enemies, drops].map((part) => part.join()).join(';')
}

/** null: obraz jest zepsuty, więc widz zostaje przy poprzednim. */
export function readPicture(text: string): Picture | null {
  const parts = text.split(';').map((part) => (part ? part.split(',').map(Number) : []))
  const [head, enemies, drops] = parts
  if (parts.length !== 3 || head!.length !== 17 || enemies!.length % 4 || drops!.length % 4 || !parts.flat().every(Number.isFinite)) return null
  const [ms, x, y, angle, aim, flags, power, powerLeft, iceLeft, helperLeft, safeLeft, downLeft, target, score, chain, kingHp, kingAge] = head as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number]
  const fours = (list: number[]) => Array.from({ length: list.length / 4 }, (_, i) => list.slice(i * 4, i * 4 + 4) as [number, number, number, number])
  return {
    ms, x: x / GRID, y: y / GRID, angle: angle / GRID, aim: aim / GRID, awake: (flags & 1) > 0, walking: (flags & 2) > 0, shield: (flags & 4) > 0,
    power: POWERS[power] ?? null, powerLeft, iceLeft, helperLeft, safeLeft, downLeft, target, score, chain, kingHp, kingAge,
    enemies: new Map(fours(enemies!).map(([id, ex, ey, way]) => [id, { x: ex / GRID, y: ey / GRID, angle: way / GRID }])),
    drops: fours(drops!).flatMap(([kind, dx, dy, left]) => (POWERS[kind] ? [{ power: POWERS[kind], x: dx / GRID, y: dy / GRID, left }] : [])),
  }
}

/** Odtwarza cudzą grę z obrazów w zwykłym świecie, więc ekran rysuje ją tak samo jak własną. */
export class Replay {
  private tape = new Tasma<Picture>()
  private text = ''
  private shown: Picture | null = null
  private rest = 0
  /** Kiedy przyszedł ostatni obraz. */
  cameAt = -Infinity

  push(text: string | undefined, now: number) {
    if (!text || text === this.text) return
    this.text = text
    const picture = readPicture(text)
    if (!picture) return
    this.tape.push(picture)
    this.cameAt = now
  }

  /** Ustawia świat na chwilę, którą widz ma teraz oglądać. false: nie ma jeszcze żadnego obrazu. */
  play(world: World, now: number, events: Event[]): boolean {
    const played = this.tape.play(now)
    if (!played) return false
    const { from, to, t } = played
    if (from !== this.shown) this.change(world, this.shown, from, events)
    this.shown = from

    const before = world.time
    const time = mix(from.ms, to.ms, t)
    const until = (left: number) => (left > 0 ? from.ms + left : 0)
    Object.assign(world, {
      time, x: mix(from.x, to.x, t), y: mix(from.y, to.y, t), angle: from.angle + turn(from.angle, to.angle) * t, aim: from.aim + turn(from.aim, to.aim) * t,
      awake: from.awake, walking: from.walking, shield: from.shield, power: from.power, powerUntil: until(from.powerLeft), iceUntil: until(from.iceLeft),
      helperUntil: until(from.helperLeft), safeUntil: until(from.safeLeft), downUntil: until(from.downLeft), target: from.target < 0 ? null : from.target,
      score: from.score, chain: from.chain, drops: from.drops.map(({ left, ...drop }) => ({ ...drop, until: from.ms + left })),
    } satisfies Partial<World>)
    while (world.next < world.plan.length && world.plan[world.next]!.at <= time) world.next++

    const old = new Map(world.enemies.map((enemy) => [enemy.id, enemy]))
    world.enemies = [...from.enemies].flatMap(([id, spot]) => {
      const spawn = world.plan[id]
      if (!spawn) return []
      const goal = to.enemies.get(id) ?? spot
      const { size, hp } = KINDS[spawn.kind]
      const king = spawn.kind === 'krol'
      const [x, y] = [mix(spot.x, goal.x, t), mix(spot.y, goal.y, t)]
      const last = old.get(id)
      const inside = last?.inside || (x > size && x < WIDTH - size && y > size && y < HEIGHT - size)
      if (last && inside && !last.inside) events.push({ type: 'enter', x, y, kind: spawn.kind, points: 0 })
      return [{
        id, kind: spawn.kind, x, y, angle: spot.angle + turn(spot.angle, goal.angle) * t, hp: king ? from.kingHp : hp, inside, door: spawn.door,
        born: king ? from.ms - from.kingAge : spawn.at, hurt: last?.hurt ?? -999, px: 0, py: 0, ...(spawn.power ? { power: spawn.power } : {}),
      }]
    })

    // Korki lecą u widza same. Trafienie tylko błyska, a o tym, kto padł, mówi następny obraz.
    this.rest = Math.min(200, this.rest + Math.max(0, time - before))
    while (this.rest >= STEP_MS) {
      this.rest -= STEP_MS
      if (time >= world.downUntil) fire(world, events)
      world.shots = world.shots.filter((shot) => {
        const hit = flyShot(world, shot, events)
        if (!hit || hit === 'gone') return !hit
        hit.hurt = time
        events.push({ type: 'hit', x: hit.x, y: hit.y, kind: hit.kind, points: 0 })
        shot.through?.push(hit.id)
        return shot.through !== undefined
      })
    }
    return true
  }

  /** Co się stało między dwoma obrazami. */
  private change(world: World, before: Picture | null, after: Picture, events: Event[]) {
    // Pierwszy obraz albo gra od nowa: nie ma czego porównać.
    if (!before || after.ms < before.ms) {
      Object.assign(world, { next: 0, shots: [], nextShot: 0, helperShot: 0, enemies: [] } satisfies Partial<World>)
      return
    }
    const bitten = after.downLeft > 0 && before.downLeft === 0
    if (bitten) events.push({ type: 'hurt', x: after.x, y: after.y })
    if (before.shield && !after.shield) events.push({ type: 'shield', x: after.x, y: after.y })
    let { chain } = before
    for (const [id, { x, y }] of before.enemies) {
      const kind = world.plan[id]?.kind
      if (!kind || after.enemies.has(id)) continue
      if (bitten) events.push({ type: 'flee', x, y, kind, points: 0 })
      else events.push({ type: 'kill', x, y, kind, points: KINDS[kind].points * multiplierOf(chain++) })
    }
    for (const id of after.enemies.keys()) if (!before.enemies.has(id) && world.plan[id]?.kind === 'krol') events.push({ type: 'boss', x: after.x, y: after.y })
    for (const { x, y, power, left } of before.drops) {
      if (left < after.ms - before.ms + 50 || after.drops.some((drop) => drop.x === x && drop.y === y)) continue
      events.push({ type: 'power', x, y, power })
      if (power === 'fala') events.push({ type: 'boom', x: after.x, y: after.y })
    }
  }
}

/** Gracz wrócił w środku gry: gra dalej tam, gdzie urwał się ostatni obraz, ale już w czasie wspólnej gry. */
export function resume(world: World, time: number, score: number) {
  const gap = time - world.time
  world.time = time
  for (const enemy of world.enemies) enemy.born += gap
  for (const drop of world.drops) drop.until += gap
  world.next = world.plan.findIndex(({ at }) => at > time)
  if (world.next < 0) world.next = world.plan.length
  world.score = Math.max(world.score, score)
  world.downUntil = 0
  world.safeUntil = time + 1500
  world.nextShot = world.helperShot = 0
}
