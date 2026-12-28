import { describe, expect, test } from 'vitest'
import { seededRandom } from '../../src/shared/random.ts'
import { draw, drawGround, type Effects } from './draw.ts'
import {
  CELLS,
  COLS,
  DURATION_MS,
  END_STEPS,
  STEP_MS,
  advance,
  build,
  carPose,
  create,
  field,
  firstRoute,
  generateCity,
  isLinked,
  isRoad,
  neighbors,
  params,
  remove,
  score,
  step,
  trace,
  type City,
  type Game,
} from './logic.ts'

const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 1)
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const at = (x: number, y: number) => y * COLS + x

/** Puste miasto z podanymi budynkami, do sprawdzania samego ruchu. */
function town(buildings: [kind: 'house' | 'shop', color: number, cell: number][], roads: number[]): Game {
  const city: City = {
    water: [],
    bridges: [],
    park: [],
    buildings: buildings.map(([kind, color, cell]) => ({ kind, color, cell, at: 0 })),
  }
  const game = create(1, 1, 0, city)
  game.pieces = 99
  for (const cell of roads) expect(build(game, cell)).toBe('built')
  return game
}
const run = (game: Game, seconds: number) => {
  for (let i = 0; i < seconds * (1000 / STEP_MS); i++) step(game)
  return game
}

/** Najtańsza trasa między budynkami: istniejąca droga kosztuje `reuse`, nowy klocek 1. */
function cheapest(game: Game, a: number, b: number, reuse: number): number[] {
  const cost = new Array<number>(CELLS).fill(Infinity)
  const back = new Array<number>(CELLS).fill(-1)
  const done = new Set<number>()
  cost[a] = 0
  for (;;) {
    let cell = -1
    for (let i = 0; i < CELLS; i++) if (!done.has(i) && cost[i]! < (cell < 0 ? Infinity : cost[cell]!)) cell = i
    if (cell < 0) return []
    if (cell === b) break
    done.add(cell)
    for (const next of neighbors(cell)) {
      if (next !== b && game.blocked[next]) continue
      const price = cost[cell]! + (next === b ? 0 : isRoad(game, next) ? reuse : 1)
      if (price < cost[next]!) {
        cost[next] = price
        back[next] = cell
      }
    }
  }
  const path: number[] = []
  for (let cell = back[b]!; cell !== a; cell = back[cell]!) path.unshift(cell)
  return path
}

/**
 * Udawany gracz: co sekundę łączy jeden niepołączony dom, jeśli starcza mu klocków.
 * greedy dokłada najmniej klocków, a wasteful ciągnie każdy dom osobno i naokoło.
 */
function play(seed: number, difficulty: number, handicap: number, style: 'greedy' | 'wasteful'): Game {
  const game = create(seed, difficulty, handicap)
  const random = seededRandom(seed ^ 0x55)
  while (game.steps < END_STEPS) {
    if (game.steps % 60 === 59) {
      const plans = openHouses(game)
        .map((house) => {
          const shop = shopOf(game, house.color)
          if (style === 'greedy') return cheapest(game, house.cell, shop, 0.01)
          const free = Array.from({ length: CELLS }, (_, i) => i).filter((cell) => !game.blocked[cell])
          const via = free[Math.floor(random() * free.length)]!
          return [...new Set([...cheapest(game, house.cell, via, 1), via, ...cheapest(game, via, shop, 1)])]
        })
        .map((path) => path.filter((cell) => !isRoad(game, cell)))
        .sort((a, b) => a.length - b.length)
      const plan = plans[0]
      if (plan && plan.length <= game.pieces) for (const cell of plan) build(game, cell)
    }
    step(game)
  }
  return game
}
const openHouses = (game: Game) => game.buildings.filter((b) => b.kind === 'house' && !isLinked(game, b))
const shopOf = (game: Game, color: number) => game.buildings.find((b) => b.kind === 'shop' && b.color === color)!.cell
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

describe('miasto', () => {
  test('zależy tylko od ziarna i trudności, nie od gracza ani utrudnienia dla lidera', () => {
    expect(generateCity(7, 5)).toEqual(generateCity(7, 5))
    expect(generateCity(7, 5)).not.toEqual(generateCity(8, 5))
    const idle = create(7, 5, 0)
    const busy = create(7, 5, 1)
    for (let i = 0; i < END_STEPS; i++) {
      if (i % 40 === 0) build(busy, (i / 40) % CELLS)
      if (i % 90 === 0) remove(busy, (i / 90) % CELLS)
      step(idle)
      step(busy)
      expect(busy.buildings.map((b) => [b.cell, b.kind, b.color])).toEqual(idle.buildings.map((b) => [b.cell, b.kind, b.color]))
    }
    expect(idle.buildings.length).toBe(idle.city.buildings.length)
  })

  test.each(LEVELS)('trudność %i: do każdego budynku da się dojechać i starczy na to klocków', (difficulty) => {
    for (const seed of Array.from({ length: 300 }, (_, i) => i * 104729)) {
      const city = generateCity(seed, difficulty)
      const p = params(difficulty, 1)
      expect(city.buildings.length).toBe(p.buildings)
      expect(new Set(city.buildings.map((b) => b.cell)).size).toBe(p.buildings)
      const game = create(seed, difficulty, 1, city)
      // Same wolne pola tworzą jedną całość, więc wszystko da się połączyć jedną siecią.
      game.pieces = 99
      for (let cell = 0; cell < CELLS; cell++) build(game, cell)
      game.buildings = city.buildings.map((b) => ({ ...b, anger: 0 }))
      game.fields.clear()
      const all = field(game, city.buildings[0]!.cell)
      for (let cell = 0; cell < CELLS; cell++) if (!game.blocked[cell]) expect(all[cell]).toBeGreaterThan(0)
      for (const house of city.buildings) {
        if (house.kind === 'shop') continue
        const shop = city.buildings.find((b) => b.kind === 'shop' && b.color === house.color)!
        expect(shop.at).toBeLessThanOrEqual(house.at)
        const distance = field(game, shop.cell)
        const length = Math.min(...neighbors(house.cell).map((c) => distance[c]!).filter((d) => d > 0))
        const granted = p.start + Math.floor(house.at / p.refillMs) * p.refill
        expect(length).toBeGreaterThanOrEqual(2)
        // Drogi można zabrać, więc wystarczy, że klocków dotąd starcza na tę jedną trasę.
        expect(length).toBeLessThanOrEqual(granted + p.refill * 2)
      }
      const [shop, house] = city.buildings
      expect([shop!.kind, house!.kind, shop!.at, house!.at]).toEqual(['shop', 'house', 0, 0])
      expect(city.buildings.at(-1)!.at).toBeLessThanOrEqual(30_000)
    }
  })

  test('budynki pojawiają się coraz szybciej', () => {
    const times = [...new Set(generateCity(3, 6).buildings.filter((b) => b.kind === 'house').map((b) => b.at))]
    const gaps = times.slice(1).map((t, i) => t - times[i]!)
    expect(gaps.at(-1)).toBeLessThan(gaps[0]!)
  })
})

describe('rysowanie', () => {
  test('szybki ruch palca nie pomija pól, a kolejne pola zawsze się stykają', () => {
    const cells = trace(at(0, 0), { x: 0.5, y: 0.5 }, { x: 5.5, y: 7.5 })
    expect(cells.at(-1)).toBe(at(5, 7))
    let last = at(0, 0)
    for (const cell of cells) {
      expect(neighbors(last)).toContain(cell)
      last = cell
    }
  })
  test('lekkie wyjechanie za krawędź pola nie zużywa klocka', () => {
    expect(trace(at(2, 2), { x: 2.5, y: 2.5 }, { x: 2.5, y: 3.06 })).toEqual([])
  })
  test('palec poza planszą zostaje na jej brzegu', () => {
    expect(trace(at(1, 0), { x: 1.5, y: 0.5 }, { x: -4, y: -3 })).toEqual([at(0, 0)])
  })
  test('klocek ubywa, na budynku i drugi raz w tym samym miejscu nie, a zabrany wraca', () => {
    const game = town([['shop', 0, at(0, 0)], ['house', 0, at(4, 0)]], [])
    game.pieces = 2
    expect(build(game, at(0, 0))).toBe('blocked')
    expect(build(game, at(1, 0))).toBe('built')
    expect(build(game, at(1, 0))).toBe('road')
    expect(build(game, at(2, 0))).toBe('built')
    expect(build(game, at(3, 0))).toBe('empty')
    expect(game.pieces).toBe(0)
    expect(remove(game, at(2, 0))).toBe(true)
    expect(remove(game, at(2, 0))).toBe(false)
    expect(game.pieces).toBe(1)
  })
  test('klocki przychodzą porcjami', () => {
    const game = create(1, 1, 0)
    const p = params(1, 0)
    run(game, p.refillMs / 1000 + 0.1)
    expect(game.pieces).toBe(p.start + p.refill)
  })
})

describe('ruch', () => {
  const line = [1, 2, 3].map((x) => at(x, 0))
  const pair: Parameters<typeof town>[0] = [['shop', 0, at(0, 0)], ['house', 0, at(4, 0)]]

  test('połączony dom sam dowozi, a pierwszy punkt jest przed 8. sekundą', () => {
    for (const difficulty of LEVELS)
      for (const seed of SEEDS) {
        const game = create(seed, difficulty, 1)
        run(game, 3)
        const route = firstRoute(game).slice(1, -1)
        expect(route.length).toBeLessThanOrEqual(3)
        for (const cell of route) expect(build(game, cell)).toBe('built')
        expect(isLinked(game, game.buildings[1]!)).toBe(true)
        run(game, 5)
        expect(game.deliveries).toBeGreaterThan(0)
      }
  })

  test('zły kolor albo dziura w drodze: nikt nie jedzie', () => {
    expect(run(town([['shop', 1, at(0, 0)], ['house', 0, at(4, 0)]], line), 10).points).toBe(0)
    expect(run(town(pair, [at(1, 0), at(3, 0)]), 10).points).toBe(0)
  })

  test('krótka droga daje więcej niż objazd', () => {
    const detour = [at(0, 1), at(0, 2), at(1, 2), at(2, 2), at(3, 2), at(4, 2), at(4, 1)]
    expect(run(town(pair, line), 30).points).toBeGreaterThan(run(town(pair, detour), 30).points * 1.3)
  })

  test('auta na jednym pasie nie wjeżdżają w siebie', () => {
    const game = town([...pair, ['house', 0, at(4, 1)], ['house', 0, at(3, 1)]], [...line, at(5, 0), at(5, 1)])
    let jammed = false
    for (let i = 0; i < 1500; i++) {
      step(game)
      const driving = game.cars.filter((car) => car.phase === 'toShop' || car.phase === 'toHome')
      jammed ||= driving.some((car) => car.wait > 0.2)
      for (const a of driving)
        for (const b of driving) {
          if (a.id >= b.id || !isRoad(game, a.cell) || !isRoad(game, b.cell)) continue
          expect(a.cell === b.cell && a.from === b.from).toBe(false)
          const [p, q] = [carPose(a), carPose(b)]
          expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.2)
        }
    }
    expect(jammed).toBe(true)
  })

  test('zatłoczona pętla nie staje na zawsze', () => {
    // Cały środek zalany drogą: same skrzyżowania i wiele pętli.
    for (const seed of SEEDS.slice(0, 20)) {
      const game = create(seed, 10, 0)
      game.pieces = 99
      for (let cell = 0; cell < CELLS; cell++) build(game, cell)
      let before = 0
      run(game, 20)
      while (game.steps < END_STEPS - 300) {
        before = game.deliveries
        run(game, 5)
        expect(game.deliveries).toBeGreaterThan(before)
      }
    }
  })

  test('zabranie drogi spod auta odsyła je do domu, a reszta jedzie dalej po naprawie', () => {
    const game = town(pair, line)
    while (!game.cars.some((car) => car.cell === at(2, 0))) step(game)
    remove(game, at(2, 0))
    expect(game.cars.some((car) => car.cell === at(2, 0) && car.phase !== 'home')).toBe(false)
    run(game, 6)
    const stopped = game.points
    run(game, 5)
    expect(game.points).toBe(stopped)
    build(game, at(2, 0))
    run(game, 8)
    expect(game.points).toBeGreaterThan(stopped)
  })

  test('przypadkowe budowanie i burzenie niczego nie psuje', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const random = seededRandom(seed)
      const game = create(seed, 8, 0)
      while (game.steps < END_STEPS) {
        const cell = Math.floor(random() * CELLS)
        if (random() < 0.3) remove(game, cell)
        else build(game, cell)
        run(game, 0.1)
        expect(game.pieces).toBeGreaterThanOrEqual(0)
        for (const car of game.cars) {
          const pose = carPose(car)
          expect(Number.isFinite(pose.x + pose.y + pose.angle)).toBe(true)
          if (car.phase === 'toShop' || car.phase === 'toHome')
            expect(isRoad(game, car.cell) || game.buildings.some((b) => b.cell === car.cell)).toBe(true)
        }
      }
    }
  })
})

describe('wynik', () => {
  test('symulacja nie zależy od liczby klatek', () => {
    const smooth = create(5, 5, 0)
    const choppy = create(5, 5, 0)
    for (const game of [smooth, choppy])
      for (const cell of cheapest(game, game.buildings[1]!.cell, game.buildings[0]!.cell, 0)) build(game, cell)
    for (let ms = 0; ms <= 30_000; ms += 1000 / 120) advance(smooth, ms)
    for (let ms = 0; ms <= 30_000; ms += 250) advance(choppy, ms)
    advance(smooth, 30_000)
    advance(choppy, 30_000)
    expect(smooth.steps).toBe(choppy.steps)
    expect(smooth.cars).toEqual(choppy.cars)
    expect(score(smooth)).toBe(score(choppy))
  })

  test('zaniedbany sklep się złości i daje mniej punktów', () => {
    const early = town([['shop', 0, at(0, 0)], ['house', 0, at(2, 0)]], [at(1, 0)])
    const late = town([['shop', 0, at(0, 0)], ['house', 0, at(2, 0)]], [])
    run(late, 20)
    expect(late.buildings[0]!.anger).toBeGreaterThanOrEqual(1)
    build(late, at(1, 0))
    const firstPoints = (game: Game) => {
      while (game.deliveries === 0) step(game)
      return game.points
    }
    expect(firstPoints(early)).toBe(2)
    expect(firstPoints(late)).toBe(1)
  })

  test('przy równych punktach wygrywa ten, kto dowoził wcześniej, a punkt zawsze jest ważniejszy', () => {
    const game = create(1, 1, 0)
    const fast = { ...game, points: 10, deliveries: 5, early: 5 * 30 }
    const slow = { ...game, points: 10, deliveries: 5, early: 5 * 29.9 }
    const more = { ...game, points: 11, deliveries: 6, early: 0 }
    expect(score(fast)).toBeGreaterThan(score(slow))
    expect(score(more)).toBeGreaterThan(score(fast))
  })

  test('bezczynny gracz kończy z zerem, przed końcem czasu szkieletu', () => {
    for (const difficulty of [1, 5, 10]) {
      const game = create(9, difficulty, 0)
      advance(game, 1e9)
      expect(game.steps).toBe(END_STEPS)
      expect(score(game)).toBe(0)
    }
    expect(END_STEPS * STEP_MS).toBeLessThan(DURATION_MS - 500)
    expect(DURATION_MS).toBeLessThanOrEqual(40_000)
  })
})

describe('trudność', () => {
  test('każdy poziom i każde utrudnienie jest nie łatwiejsze od poprzedniego', () => {
    for (let d = 2; d <= 10; d++) {
      const [a, b] = [params(d - 1, 0), params(d, 0)]
      expect(b.colors).toBeGreaterThanOrEqual(a.colors)
      expect(b.buildings).toBeGreaterThanOrEqual(a.buildings)
      expect(b.obstacles).toBeGreaterThanOrEqual(a.obstacles)
      expect(b.start).toBeLessThanOrEqual(a.start)
      expect(b.refill / b.refillMs).toBeLessThanOrEqual(a.refill / a.refillMs)
      expect(b.patience).toBeLessThan(a.patience)
    }
    for (const d of LEVELS)
      for (let h = 0.25; h <= 1; h += 0.25) {
        const [a, b] = [params(d, h - 0.25), params(d, h)]
        expect(b.start).toBeLessThanOrEqual(a.start)
        expect(b.refillMs).toBeGreaterThan(a.refillMs)
        expect(b.speed).toBeLessThan(a.speed)
      }
  })

  test('oszczędny gracz wyraźnie wygrywa z rozrzutnym, a lider ma trudniej', () => {
    const report: Record<string, unknown>[] = []
    for (const difficulty of [1, 5, 10]) {
      const games = (handicap: number, style: 'greedy' | 'wasteful') => SEEDS.slice(0, 40).map((seed) => play(seed, difficulty, handicap, style))
      const greedy = games(0, 'greedy')
      const wasteful = games(0, 'wasteful')
      const leader = games(1, 'greedy')
      const points = (list: Game[]) => list.map((g) => g.points)
      const open = (list: Game[]) =>
        mean(list.map((g) => openHouses(g).length))
      const wins = greedy.filter((g, i) => score(g) > score(wasteful[i]!)).length / greedy.length
      report.push({
        difficulty,
        greedy: mean(points(greedy)).toFixed(1),
        range: `${Math.min(...points(greedy))}-${Math.max(...points(greedy))}`,
        perHouse: (mean(points(greedy)) / (params(difficulty, 0).buildings - params(difficulty, 0).colors)).toFixed(1),
        openLeader: open(leader).toFixed(1),
        openHouses: open(greedy).toFixed(1),
        wasteful: mean(points(wasteful)).toFixed(1),
        wastefulRange: `${Math.min(...points(wasteful))}-${Math.max(...points(wasteful))}`,
        wins,
        leader: mean(points(leader)).toFixed(1),
        openW: open(wasteful).toFixed(1),
        left: mean(greedy.map((g) => g.pieces)).toFixed(1),
        leftW: mean(wasteful.map((g) => g.pieces)).toFixed(1),
        jamW: mean(wasteful.map((g) => g.cars.filter((c) => c.wait > 0.3).length)).toFixed(1),
        jam: mean(greedy.map((g) => g.cars.filter((c) => c.wait > 0.3).length)).toFixed(1),
        ties: greedy.filter((g, i) => score(g) === score(leader[i]!)).length,
      })
    }
    if (process.env.KORKI_REPORT) console.table(report)
    for (const row of report) {
      expect(Number(row.greedy)).toBeGreaterThan(Number(row.wasteful) * 1.25)
      expect(row.wins).toBeGreaterThan(0.85)
      expect(Number(row.leader)).toBeLessThan(Number(row.greedy) * 0.85)
    }
    // Na wyższej trudności domów jest więcej, więc porównujemy punkty na dom i domy bez drogi.
    for (const i of [1, 2]) {
      expect(Number(report[i]!.perHouse)).toBeLessThan(Number(report[i - 1]!.perHouse))
      expect(Number(report[i]!.openHouses)).toBeGreaterThanOrEqual(Number(report[i - 1]!.openHouses))
    }
    expect(Number(report[2]!.openHouses)).toBeGreaterThan(1.5)
  }, 60_000)
})

test('rysunek przechodzi całą grę bez błędu i bez złych liczb', () => {
  let calls = 0
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (own, name) =>
      name in own
        ? own[name]
        : (...args: unknown[]) => {
            calls++
            for (const arg of args.flat()) if (typeof arg === 'number' && !Number.isFinite(arg)) throw new Error(`${String(name)}: ${args}`)
          },
  }) as unknown as CanvasRenderingContext2D
  for (const calm of [false, true]) {
    const game = play(3, 10, 0, 'greedy')
    const replay = create(3, 10, 0)
    drawGround(ctx, replay)
    const effects: Effects = { pops: [], built: new Map(), marked: null, hint: firstRoute(replay) }
    for (let cell = 0; cell < CELLS; cell++) if (isRoad(game, cell)) replay.roads[cell] = 1
    while (replay.steps < END_STEPS) {
      const now = 1000 + replay.steps * STEP_MS
      for (const event of replay.events.splice(0))
        if (event.type === 'delivery') effects.pops.push({ cell: event.cell, text: `+${event.worth}`, at: now })
      if (replay.steps === 600) {
        effects.hint = null
        effects.marked = { cell: replay.roads.indexOf(1), until: now + 500 }
        effects.built.set(replay.roads.indexOf(1), now)
      }
      if (replay.steps % 6 === 0) draw(ctx, replay, effects, now, calm)
      step(replay)
    }
    expect(effects.marked).toBeNull()
    expect(effects.built.size).toBe(0)
  }
  expect(calls).toBeGreaterThan(1000)
})
