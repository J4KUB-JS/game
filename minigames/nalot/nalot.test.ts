import { expect, test } from 'vitest'
import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'
import { pilot, raidBot } from './bots.ts'
import { MAX_PICTURE, Replay, isPicture, packPicture, readPicture, resume } from './obraz.ts'
import { DURATION_MS, HEIGHT, KINDS, PLAY_MS, STEP_MS, TOP, WIDTH, kingMood, multiplierOf, newWorld, planOf, server, step, type Event, type Kind, type Power, type State, type Stick, type World } from './logic.ts'

const players = (count: number, team = (i: number) => i): MinigamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `G${i}`, bg: '#000', ink: '#fff', team: team(i) }))
const still: Stick = { angle: null, walk: false }
/** Pusta sala bez stołów i fal. */
const empty = (): World => ({ ...newWorld(5, 0, 1), plan: [], tables: [] })
const enemy = (kind: Kind, x: number, y: number) => ({ id: 1, kind, x, y, angle: 0, hp: KINDS[kind].hp, inside: true, door: 0, born: 0, hurt: -999, px: 0, py: 0 })
function run(world: World, ms: number, stick: Stick | ((world: World) => Stick) = still) {
  const events: Event[] = []
  for (let left = ms; left > 0; left -= STEP_MS) events.push(...step(world, typeof stick === 'function' ? stick(world) : stick))
  return events
}

test('idzie i strzela tam, gdzie patrzy, a lekki kciuk tylko obraca', () => {
  const world = empty()
  expect(run(world, 500).some(({ type }) => type === 'shot')).toBe(false)
  const { x, y } = world
  run(world, 300, { angle: 0, walk: false })
  expect(world).toMatchObject({ x, y, angle: 0 })
  expect(world.shots.every(({ vx }) => vx > 0)).toBe(true)
  run(world, 300, { angle: Math.PI, walk: true })
  expect(world.x).toBeLessThan(x - 0.5)
  // Po puszczeniu kciuka stoi i strzela dalej.
  const before = world.x
  expect(run(world, 500).filter(({ type }) => type === 'shot').length).toBeGreaterThan(1)
  expect(world.x).toBe(before)
})

test('strzał sam znajduje szkodnika mniej więcej na wprost, ale nie za plecami', () => {
  const world = empty()
  world.enemies.push(enemy('krol', world.x + 4, world.y + 1.6))
  run(world, 100, { angle: 0, walk: false })
  expect(world.target).toBe(1)
  expect(world.aim).toBeGreaterThan(0.3)
  run(world, 50, { angle: Math.PI, walk: false })
  expect(world).toMatchObject({ target: null, aim: Math.PI })
})

test('trafienia dają punkty i mnożnik, a ugryzienie zeruje serię', () => {
  const world = empty()
  for (let i = 0; i < 9; i++) {
    world.enemies.push(enemy('karaluch', world.x + 3, world.y))
    run(world, 700, { angle: 0, walk: false })
  }
  expect(world.chain).toBe(9)
  expect(world.score).toBe(8 + 2)
  world.enemies.push(enemy('szczur', world.x - 0.4, world.y))
  expect(run(world, 100).some(({ type }) => type === 'hurt')).toBe(true)
  expect(world.chain).toBe(0)
  expect(world.enemies).toHaveLength(0)
  expect(world.score).toBe(10)
  expect(multiplierOf(999)).toBe(TOP)
})

test('wzmocnienia: tarcza, mróz, pomocnik i korek na wylot', () => {
  const pick = (world: World, power: Power) => {
    world.drops.push({ x: world.x, y: world.y, power, until: world.time + 5000 })
    run(world, 20)
  }
  const shield = empty()
  pick(shield, 'tarcza')
  shield.chain = 9
  shield.enemies.push(enemy('karaluch', shield.x + 0.2, shield.y))
  expect(run(shield, 50).map(({ type }) => type)).toContain('shield')
  expect(shield).toMatchObject({ chain: 9, shield: false, downUntil: 0 })

  const ice = empty()
  ice.enemies.push(enemy('karaluch', 1, 1))
  pick(ice, 'lod')
  const spot = ice.enemies[0]!.x
  run(ice, 1000)
  expect(ice.enemies[0]!.x).toBe(spot)
  run(ice, 3500)
  expect(ice.enemies[0]!.x).toBeGreaterThan(spot)

  // Pomocnik strzela nawet wtedy, gdy gracz jeszcze nie ruszył.
  const helper = empty()
  helper.enemies.push(enemy('karaluch', 1.5, 1.5))
  pick(helper, 'pomocnik')
  run(helper, 2500)
  expect(helper.score).toBe(1)

  const pierce = empty()
  pick(pierce, 'przebicie')
  for (const x of [2, 2.8, 3.6]) pierce.enemies.push({ ...enemy('karaluch', pierce.x + x, pierce.y), id: x * 10 })
  run(pierce, 400, { angle: 0, walk: false })
  expect(pierce.score).toBe(3)
})

test('oszołomiony król obrywa podwójnie', () => {
  const hit = (age: number) => {
    const world = empty()
    world.time = 10_000
    world.enemies.push({ ...enemy('krol', world.x + 3, world.y), born: 10_000 - age })
    const hits = run(world, 400, { angle: 0, walk: false }).filter(({ type }) => type === 'hit').length
    expect(hits).toBeGreaterThan(0)
    return (KINDS.krol.hp - world.enemies[0]!.hp) / hits
  }
  expect(kingMood(3600)).toBe('oszolomiony')
  expect(hit(100)).toBe(1)
  expect(hit(3500)).toBe(2)
})

test('fale zależą tylko od ziarna i trudności, a szef wchodzi raz', () => {
  expect(planOf(5, 7)).toEqual(planOf(5, 7))
  expect(planOf(5, 7)).not.toEqual(planOf(5, 8))
  for (const difficulty of [1, 5, 10]) {
    for (let seed = 0; seed < 10; seed++) {
      const plan = planOf(difficulty, seed)
      expect(plan.filter(({ kind }) => kind === 'krol')).toHaveLength(1)
      expect(plan.filter(({ power }) => power).length).toBeGreaterThan(2)
      expect(plan.every(({ at }) => at > 500 && at < PLAY_MS)).toBe(true)
    }
  }
  expect(planOf(10, 1).length).toBeGreaterThan(planOf(1, 1).length * 1.4)
  expect(newWorld(5, 1, 1).pace).toBeGreaterThan(newWorld(5, 0, 1).pace)
})

test('kto gra, ma dużo więcej niż ten, kto tylko stuknie, a nikt nie wychodzi poza salę', () => {
  let [played, idle] = [0, 0]
  for (let seed = 0; seed < 6; seed++) {
    const world = newWorld(5, 0, seed)
    const think = pilot(seededRandom(seed), 260, 0.18)
    run(world, PLAY_MS, (now) => {
      expect(Number.isFinite(now.x + now.y) && now.x > 0 && now.x < WIDTH && now.y > 0 && now.y < HEIGHT).toBe(true)
      return think(now)
    })
    played += world.score
    const lazy = newWorld(5, 0, seed)
    run(lazy, PLAY_MS, (now) => (now.time < 200 ? { angle: 0, walk: false } : still))
    idle += lazy.score
  }
  expect(played).toBeGreaterThan(idle * 4)
})

test('serwer nie przyjmuje śmieci ani wyniku ponad to, co weszło do sali', () => {
  const start: State = { ...server.init(players(2), 5, 1), time: 3000 }
  expect(server.input(start, 'p0', { score: 99999, chain: 0, down: false, key: 1 }).runs[0]!.score).toBeLessThan(100)
  for (const bad of [null, 4, {}, { score: 5 }, { score: -1, chain: 0, key: 1 }, { score: NaN, chain: 0, key: 1 }]) expect(server.input(start, 'p0', bad)).toBe(start)
})

test('para sumuje punkty, przy remisie wygrywa szybszy, a gra kończy się na czas', () => {
  let pair: State = { ...server.init(players(4, (i) => i % 2), 5, 1), time: 20_000 }
  pair = server.input(pair, 'p0', { score: 10, chain: 1, down: false, key: 1 })
  pair = server.input(server.tick(pair, 1000), 'p1', { score: 10, chain: 1, down: false, key: 2 })
  const scores = server.scores({ ...pair, time: DURATION_MS })!
  expect(scores.p0).toBe(scores.p2)
  expect(scores.p0!).toBeGreaterThan(scores.p1!)
  let state = server.init(players(2), 5, 3)
  const bot = raidBot('p0', seededRandom(1), 0.8)
  while (!server.scores(state)) state = server.tick(bot(state), 50)
  expect(state.time).toBeLessThan(DURATION_MS)
  expect(server.scores(state)!.p0!).toBeGreaterThan(20)
  expect(server.scores(state)!.p1).toBe(0)
  expect(JSON.parse(JSON.stringify(state))).toEqual(state)
})

test('widz widzi z obrazów to samo co gracz, a zepsuty obraz nic nie psuje', () => {
  for (const difficulty of [5, 10]) {
    let state: State = server.init(players(2), difficulty, 3)
    const world = newWorld(difficulty, 0, 3)
    const copy = newWorld(difficulty, 0, 3)
    const think = pilot(seededRandom(4), 260, 0.18)
    const replay = new Replay()
    const seen: Event[] = []
    const real: Event[] = []
    let [far, biggest, sent] = [0, 0, 0]
    const trail: { time: number; x: number; y: number }[] = []
    while (world.time < PLAY_MS - 500) {
      real.push(...run(world, 49.9, think))
      trail.push({ time: world.time, x: world.x, y: world.y })
      if (world.time - sent > 120) {
        sent = world.time
        const picture = packPicture(world)
        biggest = Math.max(biggest, picture.length)
        state = server.input(state, 'p0', { score: world.score, chain: world.chain, down: false, key: 1, picture })
      }
      state = server.tick(state, 50)
      replay.push(state.runs[0]!.picture, world.time)
      if (!replay.play(copy, world.time, seen)) continue
      const then = trail.reduce((best, spot) => (Math.abs(spot.time - copy.time) < Math.abs(best.time - copy.time) ? spot : best))
      far = Math.max(far, Math.hypot(then.x - copy.x, then.y - copy.y))
      expect(world.time - copy.time).toBeLessThan(700)
    }
    const count = (list: Event[], type: Event['type']) => list.filter((event) => event.type === type).length
    expect(far).toBeLessThan(0.8)
    expect(biggest).toBeLessThan(MAX_PICTURE)
    expect(count(real, 'kill')).toBeGreaterThan(30)
    // Kto padł w tym samym obrazie co ugryzienie albo jeszcze przed pierwszym, może się różnić.
    expect(Math.abs(count(seen, 'kill') - count(real, 'kill'))).toBeLessThan(10)
    expect(Math.abs(count(seen, 'hurt') - count(real, 'hurt'))).toBeLessThan(2)
    expect(count(seen, 'boss')).toBe(1)
    expect(count(seen, 'shot')).toBeGreaterThan(100)
  }
  for (const bad of ['', '1,2', ';;', 'x', '1;2;3', '-;-;-', '9'.repeat(5000)]) expect(isPicture(bad) && readPicture(bad)).toBeFalsy()
  const start = server.init(players(2), 5, 1)
  expect(server.input(start, 'p0', { score: 0, chain: 0, down: false, key: 1, picture: { a: 1 } }).runs[0]!.picture).toBeUndefined()
})

test('obraz jedzie w stanie raz, a po powrocie gra idzie dalej', () => {
  const world = newWorld(5, 0, 1)
  run(world, 5000, pilot(seededRandom(1)))
  const start = server.input(server.init(players(2), 5, 1), 'p0', { score: 0, chain: 0, down: false, key: 1, picture: packPicture(world) })
  const sent = server.tick(start, 50)
  expect(sent.runs[0]!.picture).toBe(packPicture(world))
  expect(server.tick(sent, 50).runs[0]!.picture).toBeUndefined()

  const back = newWorld(5, 0, 1)
  const replay = new Replay()
  replay.push(packPicture(world), 0)
  replay.play(back, 0, [])
  resume(back, 9000, 12)
  expect(back).toMatchObject({ time: 9000, score: Math.max(12, world.score) })
  expect(back.enemies).toHaveLength(world.enemies.length)
  expect(back.plan[back.next]!.at).toBeGreaterThan(9000)
  run(back, 3000, pilot(seededRandom(1)))
  expect(back.next).toBeGreaterThan(planOf(5, 1).findIndex(({ at }) => at > 9000))
})
