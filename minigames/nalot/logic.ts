import type { MinigamePlayer, SharedLogic } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { isPicture } from './obraz.ts'

export const DURATION_MS = 49_000
export const PLAY_MS = 45_000
const FINALE_MS = 2800
/** Kiedy wchodzi szef. */
export const BOSS_AT = 29_000

/** Sala w kratkach. Zero to lewy górny róg. */
export const WIDTH = 10.5
export const HEIGHT = 14
export const STEP_MS = 1000 / 60
const DT = 1 / 60

const WALK = 5.4
export const HERO = 0.3
const SHOT_SPEED = 15
/** Jak szeroko, w radianach w każdą stronę, strzał sam szuka celu przed postacią. */
const HELP = 0.5
const SHOT = 0.15
/** Tyle leży po ugryzieniu, a potem jeszcze chwilę nic go nie ruszy. */
export const DOWN_MS = 1100
const SAFE_MS = 2300
export const POWER_MS = 6000
const DROP_MS = 8000
/** Co tyle trafień bez ugryzienia rośnie mnożnik. */
export const CHAIN = 8
export const TOP = 5
export const multiplierOf = (chain: number) => Math.min(TOP, 1 + Math.floor(chain / CHAIN))

export type Kind = 'karaluch' | 'mucha' | 'szczur' | 'krol'
export const KINDS: Record<Kind, { size: number; speed: number; hp: number; points: number }> = {
  karaluch: { size: 0.34, speed: 1.35, hp: 1, points: 1 },
  mucha: { size: 0.3, speed: 2.1, hp: 1, points: 2 },
  szczur: { size: 0.48, speed: 1.05, hp: 4, points: 4 },
  krol: { size: 0.95, speed: 0.85, hp: 26, points: 25 },
}
/** Cztery pierwsze zmieniają strzał i nawzajem się zastępują, reszta działa obok nich. */
export type Power = 'trojka' | 'wiatrak' | 'seria' | 'przebicie' | 'fala' | 'tarcza' | 'lod' | 'pomocnik'
export const POWERS: Power[] = ['trojka', 'wiatrak', 'seria', 'przebicie', 'fala', 'tarcza', 'lod', 'pomocnik']
export const ICE_MS = 3500
export const HELPER_MS = 9000

/** Król idzie, dygocze, szarżuje, a potem przez chwilę stoi oszołomiony i obrywa podwójnie. */
export function kingMood(age: number): 'idzie' | 'dygocze' | 'szarza' | 'oszolomiony' {
  const phase = age % 4600
  return phase < 2100 ? 'idzie' : phase < 2700 ? 'dygocze' : phase < 3300 ? 'szarza' : 'oszolomiony'
}

/** Cztery wejścia: góra, prawo, dół, lewo. `x` i `y` to miejsce tuż za progiem. */
export const DOORS = [
  { x: WIDTH / 2, y: -0.9, dx: 0, dy: 1 },
  { x: WIDTH + 0.9, y: HEIGHT / 2, dx: -1, dy: 0 },
  { x: WIDTH / 2, y: HEIGHT + 0.9, dx: 0, dy: -1 },
  { x: -0.9, y: HEIGHT / 2, dx: 1, dy: 0 },
]

/** Okrągłe stoły i beczki: zasłaniają i przed strzałem, i przed szkodnikiem. */
export interface Table { x: number; y: number; r: number }
const ROOMS: Table[][] = [
  [{ x: 2.4, y: 3.4, r: 0.7 }, { x: 8.1, y: 10.6, r: 0.7 }],
  [{ x: 2.3, y: 10.6, r: 0.6 }, { x: 8.2, y: 10.6, r: 0.6 }, { x: 5.25, y: 3.4, r: 0.7 }],
  [{ x: 8.1, y: 3.4, r: 0.7 }, { x: 2.4, y: 10.6, r: 0.7 }],
]
export const roomOf = (seed: number) => ROOMS[Math.abs(Math.floor(seed)) % ROOMS.length]!

export interface Spawn { at: number; door: number; kind: Kind; shift: number; power?: Power }
/** Kto, kiedy i którymi drzwiami. Zależy tylko od ziarna i trudności, więc każdy broni się przed tym samym. */
export function planOf(difficulty: number, seed: number): Spawn[] {
  const random = seededRandom(seed)
  const plan: Spawn[] = []
  const hard = (difficulty - 1) / 9
  let count = 0
  let last = -1
  // Wzmocnienia idą z potasowanej talii, więc w jednej grze trafiają się różne.
  let deck: Power[] = []
  const deal = () => {
    if (!deck.length) deck = [...POWERS]
    return deck.splice(Math.floor(random() * deck.length), 1)[0]!
  }
  for (let at = 900; at < PLAY_MS - 2500; ) {
    const part = at / PLAY_MS
    let door = Math.floor(random() * 4)
    if (door === last) door = (door + 1 + Math.floor(random() * 3)) % 4
    last = door
    const dice = random()
    const kind: Kind = part > 0.3 && dice < 0.16 + hard * 0.14 ? 'szczur' : part > 0.12 && dice < 0.42 + hard * 0.1 ? 'mucha' : 'karaluch'
    const many = kind === 'szczur' ? 1 : 1 + Math.floor(random() * (1.8 + hard * 2 + part * 1.8))
    for (let i = 0; i < many; i++) {
      count++
      // Co dziesiąty niesie wzmocnienie, a pierwsze jest szybko.
      const power = count % 10 === 4 ? deal() : undefined
      plan.push({ at: at + i * 260, door, kind, shift: (random() - 0.5) * 0.9, ...(power ? { power } : {}) })
    }
    at += (1280 - hard * 420) * (1 - part * 0.42) * (0.8 + random() * 0.4)
  }
  // Tuż za królem idzie ktoś ze wzmocnieniem na niego.
  plan.push({ at: BOSS_AT, door: 1, kind: 'krol', shift: 0 }, { at: BOSS_AT + 1200, door: 3, kind: 'karaluch', shift: 0, power: random() < 0.5 ? 'seria' : 'przebicie' })
  return plan.sort((a, b) => a.at - b.at)
}

export interface Enemy {
  id: number
  kind: Kind
  x: number
  y: number
  angle: number
  hp: number
  /** Czy przeszedł już przez próg. */
  inside: boolean
  door: number
  power?: Power
  /** Od kiedy żyje i kiedy ostatnio dostał, w ms. */
  born: number
  hurt: number
  /** Odrzut. */
  px: number
  py: number
}
export interface World {
  time: number
  x: number
  y: number
  angle: number
  /** Dokąd naprawdę leci korek i w kogo, gdy ktoś jest przed postacią. */
  aim: number
  target: number | null
  /** Strzela dopiero od pierwszego dotknięcia, żeby bezczynny niczego nie ugrał. */
  awake: boolean
  walking: boolean
  downUntil: number
  safeUntil: number
  nextShot: number
  power: Power | null
  powerUntil: number
  /** Zatrzymuje jedno ugryzienie. */
  shield: boolean
  iceUntil: number
  /** Mały kufel krąży wokół i sam strzela do najbliższego. */
  helperUntil: number
  helperShot: number
  enemies: Enemy[]
  shots: { x: number; y: number; vx: number; vy: number; through?: number[] }[]
  drops: { x: number; y: number; power: Power; until: number }[]
  score: number
  chain: number
  plan: Spawn[]
  next: number
  tables: Table[]
  /** O ile szybsze są szkodniki. */
  pace: number
}
/** Dokąd patrzy kciuk (null: nic nie zmienia) i czy ma iść. */
export interface Stick { angle: number | null; walk: boolean }
export type Event =
  | { type: 'shot' | 'boom' | 'shield' | 'boss' | 'hurt' | 'block'; x: number; y: number }
  | { type: 'hit' | 'kill' | 'flee' | 'enter'; x: number; y: number; kind: Kind; points: number }
  | { type: 'power'; x: number; y: number; power: Power }

export const newWorld = (difficulty: number, handicap: number, seed: number): World => ({
  time: 0, x: WIDTH / 2, y: HEIGHT / 2, angle: -Math.PI / 2, aim: -Math.PI / 2, target: null, awake: false, walking: false, downUntil: 0, safeUntil: 0, nextShot: 0, power: null, powerUntil: 0, shield: false, iceUntil: 0, helperUntil: 0, helperShot: 0,
  enemies: [], shots: [], drops: [], score: 0, chain: 0, plan: planOf(difficulty, seed), next: 0, tables: roomOf(seed),
  pace: (1.15 + difficulty * 0.15) * (1 + handicap * 0.18),
})

/** Różnica kątów od -π do π. */
export const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

function pushOut(spot: { x: number; y: number }, size: number, tables: Table[]) {
  for (const table of tables) {
    const [dx, dy] = [spot.x - table.x, spot.y - table.y]
    const far = Math.hypot(dx, dy) || 0.001
    const need = table.r + size
    if (far < need) {
      spot.x = table.x + (dx / far) * need
      spot.y = table.y + (dy / far) * need
    }
  }
}

export const helperAt = ({ x, y, time }: Pick<World, 'x' | 'y' | 'time'>) => ({ x: x + Math.cos(time / 420) * 0.95, y: y + Math.sin(time / 420) * 0.95 })

/** Korki gracza i pomocnika, gdy już na nie pora. */
export function fire(world: World, events: Event[]) {
  const { time } = world
  if (world.awake && time >= world.nextShot) {
    world.nextShot = time + (world.power === 'seria' ? 85 : 180)
    const angle = world.aim
    const spread = world.power === 'trojka' ? [-0.26, 0, 0.26] : world.power === 'wiatrak' ? Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4) : [0]
    for (const extra of spread) {
      const [cos, sin] = [Math.cos(angle + extra), Math.sin(angle + extra)]
      world.shots.push({ x: world.x + cos * 0.5, y: world.y + sin * 0.5, vx: cos * SHOT_SPEED, vy: sin * SHOT_SPEED, ...(world.power === 'przebicie' ? { through: [] } : {}) })
    }
    events.push({ type: 'shot', x: world.x, y: world.y })
  }
  if (time < world.helperUntil && time >= world.helperShot) {
    const spot = helperAt(world)
    const near = world.enemies.reduce<Enemy | null>((one, enemy) => (enemy.inside && (!one || Math.hypot(enemy.x - spot.x, enemy.y - spot.y) < Math.hypot(one.x - spot.x, one.y - spot.y)) ? enemy : one), null)
    if (near) {
      const angle = Math.atan2(near.y - spot.y, near.x - spot.x)
      world.helperShot = time + 420
      world.shots.push({ ...spot, vx: Math.cos(angle) * SHOT_SPEED, vy: Math.sin(angle) * SHOT_SPEED })
      events.push({ type: 'shot', x: spot.x, y: spot.y })
    }
  }
}

/** Jeden krok korka: w kogo trafił, `gone`, gdy już go nie ma, albo null, gdy leci dalej. */
export function flyShot(world: World, shot: World['shots'][number], events: Event[]): Enemy | 'gone' | null {
  shot.x += shot.vx * DT
  shot.y += shot.vy * DT
  if (shot.x < -0.6 || shot.x > WIDTH + 0.6 || shot.y < -0.6 || shot.y > HEIGHT + 0.6) return 'gone'
  if (world.tables.some((table) => Math.hypot(shot.x - table.x, shot.y - table.y) < table.r)) {
    events.push({ type: 'block', x: shot.x, y: shot.y })
    return 'gone'
  }
  return world.enemies.find((one) => one.hp > 0 && !shot.through?.includes(one.id) && Math.hypot(shot.x - one.x, shot.y - one.y) < KINDS[one.kind].size + SHOT) ?? null
}

/** Jeden krok, 60 na sekundę. Zmienia świat w miejscu i oddaje to, co widać i słychać. */
export function step(world: World, stick: Stick): Event[] {
  const events: Event[] = []
  world.time += STEP_MS
  const { time, tables } = world
  const down = time < world.downUntil

  // Gracz
  world.walking = false
  if (stick.angle !== null) world.awake = true
  if (!down && stick.angle !== null) {
    world.angle = stick.angle
    if (stick.walk) {
      world.walking = true
      world.x += Math.cos(stick.angle) * WALK * DT
      world.y += Math.sin(stick.angle) * WALK * DT
      pushOut(world, HERO, tables)
      world.x = clamp(world.x, HERO, WIDTH - HERO)
      world.y = clamp(world.y, HERO, HEIGHT - HERO)
    }
  }
  if (world.power && time > world.powerUntil) world.power = null

  // Kciuk nie jest myszką: wystarczy patrzeć mniej więcej w stronę szkodnika. Bliższy i bardziej na wprost ma pierwszeństwo.
  world.aim = world.angle
  world.target = null
  let best = Infinity
  for (const enemy of world.enemies) {
    const [dx, dy] = [enemy.x - world.x, enemy.y - world.y]
    const far = Math.hypot(dx, dy)
    const angle = Math.atan2(dy, dx)
    const off = Math.abs(turn(world.angle, angle))
    const value = off * 4 + far * 0.5
    // Tuż obok pomaga szerzej, bo tam jeden krok zmienia cały kąt.
    if (off > (far < 2 ? HELP * 1.6 : HELP) || far > 9 || value >= best) continue
    best = value
    world.aim = angle
    world.target = enemy.id
  }
  if (!down) fire(world, events)

  // Wejścia
  while (world.next < world.plan.length && world.plan[world.next]!.at <= time) {
    const { door, kind, shift, power } = world.plan[world.next]!
    const { x, y, dx, dy } = DOORS[door]!
    world.enemies.push({
      id: world.next++, kind, x: x + (dy ? shift : 0), y: y + (dx ? shift : 0), angle: Math.atan2(dy, dx), hp: KINDS[kind].hp,
      inside: false, door, born: time, hurt: -999, px: 0, py: 0, ...(power ? { power } : {}),
    })
    if (kind === 'krol') events.push({ type: 'boss', x, y })
  }

  // Szkodniki
  const frozen = time < world.iceUntil
  for (const enemy of world.enemies) {
    // Zamrożony stoi, a zegar króla czeka razem z nim.
    if (frozen && enemy.inside) {
      enemy.born += STEP_MS
      continue
    }
    const { size, speed } = KINDS[enemy.kind]
    const age = time - enemy.born
    let want = Math.atan2(world.y - enemy.y, world.x - enemy.x)
    let pace = speed * world.pace
    if (!enemy.inside) {
      const { dx, dy } = DOORS[enemy.door]!
      want = Math.atan2(dy, dx)
      pace = Math.max(pace, 1.6)
      enemy.inside = enemy.x > size && enemy.x < WIDTH - size && enemy.y > size && enemy.y < HEIGHT - size
      if (enemy.inside) events.push({ type: 'enter', x: enemy.x, y: enemy.y, kind: enemy.kind, points: 0 })
    } else if (down) pace *= -0.5
    else if (enemy.kind === 'mucha') want += Math.sin(age / 210 + enemy.id) * 1.05
    else if (enemy.kind === 'krol') {
      // Szarżuje prosto tam, gdzie gracz był.
      const mood = kingMood(age)
      if (mood === 'dygocze' || mood === 'oszolomiony') pace = 0
      if (mood === 'szarza') {
        want = enemy.angle
        pace = 6
      }
      if (mood === 'oszolomiony') want = enemy.angle
    }
    enemy.angle += clamp(turn(enemy.angle, want), -0.16, 0.16)
    enemy.x += (Math.cos(want) * pace + enemy.px) * DT
    enemy.y += (Math.sin(want) * pace + enemy.py) * DT
    enemy.px *= 0.88
    enemy.py *= 0.88
    if (!enemy.inside) continue
    if (enemy.kind !== 'mucha') {
      // Idący prosto na stół obchodzi go bokiem.
      for (const table of tables) {
        const [dx, dy] = [enemy.x - table.x, enemy.y - table.y]
        const far = Math.hypot(dx, dy)
        if (far < table.r + size + 0.05) {
          const side = Math.sin(want - Math.atan2(-dy, -dx)) >= 0 ? 1 : -1
          enemy.x += ((dy / far) * side * Math.abs(pace) * DT) * 0.9
          enemy.y += ((-dx / far) * side * Math.abs(pace) * DT) * 0.9
        }
      }
      pushOut(enemy, size, tables)
    }
    enemy.x = clamp(enemy.x, size, WIDTH - size)
    enemy.y = clamp(enemy.y, size, HEIGHT - size)
  }
  for (let i = 0; i < world.enemies.length; i++) {
    for (let j = i + 1; j < world.enemies.length; j++) {
      const [a, b] = [world.enemies[i]!, world.enemies[j]!]
      const [dx, dy] = [b.x - a.x, b.y - a.y]
      const far = Math.hypot(dx, dy) || 0.001
      const lap = (KINDS[a.kind].size + KINDS[b.kind].size) * 0.9 - far
      if (lap <= 0) continue
      // Szefa nikt nie przepchnie.
      const mine = a.kind === 'krol' ? 0 : b.kind === 'krol' ? 1 : 0.5
      a.x -= (dx / far) * lap * mine * 0.4
      a.y -= (dy / far) * lap * mine * 0.4
      b.x += (dx / far) * lap * (1 - mine) * 0.4
      b.y += (dy / far) * lap * (1 - mine) * 0.4
    }
  }

  const strike = (enemy: Enemy, damage: number, angle: number) => {
    const dizzy = enemy.kind === 'krol' && enemy.inside && kingMood(time - enemy.born) === 'oszolomiony'
    enemy.hp -= dizzy ? damage * 2 : damage
    enemy.hurt = time
    const kick = enemy.kind === 'krol' ? 0.6 : enemy.kind === 'szczur' ? 3 : 5
    enemy.px += Math.cos(angle) * kick
    enemy.py += Math.sin(angle) * kick
    const { kind, x, y } = enemy
    if (enemy.hp > 0) return events.push({ type: 'hit', x, y, kind, points: 0 })
    const points = KINDS[kind].points * multiplierOf(world.chain)
    world.score += points
    world.chain++
    if (enemy.power) world.drops.push({ x: clamp(x, 0.5, WIDTH - 0.5), y: clamp(y, 0.5, HEIGHT - 0.5), power: enemy.power, until: time + DROP_MS })
    return events.push({ type: 'kill', x, y, kind, points })
  }

  // Korki
  world.shots = world.shots.filter((shot) => {
    const enemy = flyShot(world, shot, events)
    if (!enemy || enemy === 'gone') return !enemy
    // Korek, który przebija, leci dalej i bije podwójnie.
    strike(enemy, shot.through ? 2 : 1, Math.atan2(shot.vy, shot.vx))
    shot.through?.push(enemy.id)
    return shot.through !== undefined
  })

  // Wzmocnienia
  world.drops = world.drops.filter((drop) => {
    if (time > drop.until) return false
    if (down || Math.hypot(drop.x - world.x, drop.y - world.y) > HERO + 0.45) return true
    events.push({ type: 'power', x: drop.x, y: drop.y, power: drop.power })
    if (drop.power === 'fala') {
      events.push({ type: 'boom', x: world.x, y: world.y })
      for (const enemy of world.enemies) if (enemy.inside && enemy.hp > 0) strike(enemy, 10, Math.atan2(enemy.y - world.y, enemy.x - world.x))
    } else if (drop.power === 'tarcza') world.shield = true
    else if (drop.power === 'lod') world.iceUntil = time + ICE_MS
    else if (drop.power === 'pomocnik') world.helperUntil = time + HELPER_MS
    else {
      world.power = drop.power
      world.powerUntil = time + POWER_MS
    }
    return false
  })
  world.enemies = world.enemies.filter(({ hp }) => hp > 0)

  // Ugryzienie
  if (time > world.safeUntil) {
    const biter = world.enemies.find((enemy) => Math.hypot(enemy.x - world.x, enemy.y - world.y) < KINDS[enemy.kind].size * 0.6 + HERO * 0.6)
    if (biter && world.shield) {
      world.shield = false
      world.safeUntil = time + 1000
      events.push({ type: 'shield', x: world.x, y: world.y })
      for (const enemy of world.enemies) {
        if (enemy.kind === 'krol' || Math.hypot(enemy.x - world.x, enemy.y - world.y) > 3) continue
        const angle = Math.atan2(enemy.y - world.y, enemy.x - world.x)
        enemy.px += Math.cos(angle) * 14
        enemy.py += Math.sin(angle) * 14
      }
    } else if (biter) {
      world.downUntil = time + DOWN_MS
      world.safeUntil = time + SAFE_MS
      world.chain = 0
      world.power = null
      events.push({ type: 'hurt', x: world.x, y: world.y })
      // Sala się czyści, tylko bez punktów. Inaczej kto raz się pogubi, ten już się nie odkopie.
      world.enemies = world.enemies.filter((enemy) => {
        if (enemy.kind === 'krol') return true
        events.push({ type: 'flee', x: enemy.x, y: enemy.y, kind: enemy.kind, points: 0 })
        return false
      })
    }
  }
  return events
}

export interface Run {
  id: string
  team: number
  score: number
  /** Kiedy zdobył ostatni punkt: przy remisie wygrywa ten, kto był szybszy. */
  at: number
  chain: number
  down: boolean
  /** Znak telefonu, który tym steruje. */
  key: number
  /** Obraz sali dla widzów. Stan idzie do wszystkich, więc każdy obraz jedzie w nim tylko raz. */
  picture?: string
  fresh?: boolean
}
export interface State {
  time: number
  difficulty: number
  seed: number
  runs: Run[]
  over: boolean
}
export type Input = Pick<Run, 'score' | 'chain' | 'down' | 'key' | 'picture'>

export const teamScore = (runs: Run[], team: number) => runs.reduce((sum, run) => sum + (run.team === team ? run.score : 0), 0)
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0

let cached: { key: string; plan: Spawn[] } | null = null
/** Najwięcej, ile dało się dotąd ustrzelić, z najwyższym mnożnikiem. */
export function mostAt({ difficulty, seed, time }: Pick<State, 'difficulty' | 'seed' | 'time'>) {
  const key = `${difficulty}/${seed}`
  if (cached?.key !== key) cached = { key, plan: planOf(difficulty, seed) }
  return cached.plan.reduce((sum, { at, kind }) => sum + (at <= time + 700 ? KINDS[kind].points * TOP : 0), 0)
}

export const server = {
  init(players: MinigamePlayer[], difficulty: number, seed: number): State {
    return { time: 0, difficulty, seed, runs: players.map(({ id, team }) => ({ id, team, score: 0, at: 0, chain: 0, down: false, key: 0 })), over: false }
  },

  input(raw: unknown, playerId: string, input: unknown): State {
    const state = raw as State
    if (state.over || !input || typeof input !== 'object') return state
    const { score, chain, down, key, picture } = input as Record<string, unknown>
    if (!isCount(score) || !isCount(chain) || !isCount(key)) return state
    const fair = Math.floor(Math.min(score, mostAt(state)))
    return {
      ...state,
      runs: state.runs.map((run) =>
        run.id !== playerId ? run : { ...run, chain: Math.floor(chain), down: down === true, key, ...(isPicture(picture) ? { picture, fresh: true } : {}), ...(fair > run.score ? { score: fair, at: state.time } : {}) },
      ),
    }
  },

  tick(raw: unknown, dtMs: number): State {
    const state = raw as State
    const time = state.time + dtMs
    const runs = state.runs.map(({ picture, fresh, ...run }) => (picture && fresh ? { ...run, picture } : run))
    return { ...state, time, runs, over: time >= PLAY_MS }
  },

  scores(raw: unknown): Record<string, number> | null {
    const { time, runs } = raw as State
    if (time < PLAY_MS + FINALE_MS) return null
    const late = (team: number) => Math.max(...runs.filter((run) => run.team === team).map(({ at }) => at)) / (PLAY_MS * 2)
    return Object.fromEntries(runs.map(({ id, team }) => [id, teamScore(runs, team) + (teamScore(runs, team) ? 0.5 * (1 - late(team)) : 0)]))
  },
} satisfies SharedLogic
