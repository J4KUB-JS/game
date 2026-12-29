import { describe, expect, test } from 'vitest'
import { fresh, pack, replay, type Notes } from './podglad.ts'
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
  buildingNear,
  carPose,
  connection,
  create,
  extend,
  field,
  firstRoute,
  generateCity,
  isLinked,
  isRoad,
  mateAt,
  neighbors,
  params,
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
    park: [],
    buildings: buildings.map(([kind, color, cell]) => ({ kind, color, cell, at: 0 })),
  }
  const game = create(1, 1, 0, city)
  build(game, roads)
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

/** Udawany gracz: co `every` sekund łączy jeden dom. Niechlujny ciągnie drogę naokoło, przez losowe pole. */
function play(seed: number, difficulty: number, handicap: number, every: number, detour = false): Game {
  const game = create(seed, difficulty, handicap)
  const random = seededRandom(seed ^ 0x55)
  while (game.steps < END_STEPS) {
    const house = openHouses(game)[0]
    if (house && game.steps % (every * 60) === every * 60 - 1) {
      const shop = shopOf(game, house.color)
      const free = Array.from({ length: CELLS }, (_, i) => i).filter((cell) => !game.blocked[cell])
      const via = free[Math.floor(random() * free.length)]!
      build(game, detour ? [...cheapest(game, house.cell, via, 1), via, ...cheapest(game, via, shop, 1)] : cheapest(game, house.cell, shop, 0.5))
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
      if (i % 40 === 0) build(busy, [(i / 40) % CELLS])
      step(idle)
      step(busy)
      expect(busy.buildings.map((b) => [b.cell, b.kind, b.color])).toEqual(idle.buildings.map((b) => [b.cell, b.kind, b.color]))
    }
    expect(idle.buildings.length).toBe(idle.city.buildings.length)
  })

  test.each(LEVELS)('trudność %i: do każdego budynku da się dojechać', (difficulty) => {
    for (const seed of Array.from({ length: 300 }, (_, i) => i * 104729)) {
      const city = generateCity(seed, difficulty)
      const p = params(difficulty, 1)
      expect(city.buildings.length).toBe(p.buildings)
      expect(new Set(city.buildings.map((b) => b.cell)).size).toBe(p.buildings)
      const game = create(seed, difficulty, 1, city)
      // Same wolne pola tworzą jedną całość, więc wszystko da się połączyć jedną siecią.
      build(game, Array.from({ length: CELLS }, (_, i) => i))
      game.buildings = [...city.buildings]
      game.fields.clear()
      const all = field(game, city.buildings[0]!.cell)
      for (let cell = 0; cell < CELLS; cell++) if (!game.blocked[cell]) expect(all[cell]).toBeGreaterThan(0)
      for (const house of city.buildings) {
        if (house.kind === 'shop') continue
        const shop = city.buildings.find((b) => b.kind === 'shop' && b.color === house.color)!
        expect(shop.at).toBeLessThanOrEqual(house.at)
        const distance = field(game, shop.cell)
        const length = Math.min(...neighbors(house.cell).map((c) => distance[c]!).filter((d) => d > 0))
        expect(length).toBeGreaterThanOrEqual(2)
        expect(length).toBeLessThanOrEqual(p.farthest - 1)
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
  test('lekkie wyjechanie za krawędź pola nie zaczyna następnego pola', () => {
    expect(trace(at(2, 2), { x: 2.5, y: 2.5 }, { x: 2.5, y: 3.06 })).toEqual([])
  })
  test('palec poza planszą zostaje na jej brzegu', () => {
    expect(trace(at(1, 0), { x: 1.5, y: 0.5 }, { x: -4, y: -3 })).toEqual([at(0, 0)])
  })
  const pair: Parameters<typeof town>[0] = [['shop', 0, at(0, 0)], ['house', 0, at(4, 0)], ['shop', 1, at(2, 0)]]
  const drag = (game: Game, ...cells: number[]) => cells.reduce((path, cell) => extend(game, path, cell), [at(4, 0)])
  const house = (game: Game) => game.buildings[1]!

  test('palec trafia w budynek także tuż obok niego', () => {
    const game = town(pair, [])
    expect(buildingNear(game, 4.5, 1.3)).toBe(house(game))
    expect(buildingNear(game, 4.5, 3.5)).toBeNull()
  })
  test('droga omija cudzy budynek i kończy się przy swoim sklepie', () => {
    const game = town(pair, [])
    const path = drag(game, at(3, 0), at(2, 0), at(1, 0), at(0, 0))
    expect(path).toEqual([at(4, 0), at(3, 0), at(3, 1), at(2, 1), at(1, 1), at(1, 0), at(0, 0)])
    build(game, connection(game, house(game), path)!)
    expect(isLinked(game, house(game))).toBe(true)
  })
  test('cofnięcie palca skraca rysunek', () => {
    const game = town(pair, [])
    expect(drag(game, at(4, 1), at(4, 2), at(4, 3), at(4, 1))).toEqual([at(4, 0), at(4, 1)])
    expect(drag(game, at(4, 1), at(4, 0))).toEqual([at(4, 0)])
  })
  test('rysunek donikąd nie zostaje, a niepotrzebny koniec odpada', () => {
    const game = town(pair, [])
    expect(connection(game, house(game), drag(game, at(4, 1), at(4, 2)))).toBeNull()
    expect(connection(game, house(game), drag(game, at(3, 0)))).toBeNull() // stoi przy sklepie w złym kolorze
    const long = drag(game, at(4, 1), at(3, 1), at(2, 1), at(1, 1), at(0, 1), at(0, 2), at(0, 3))
    expect(connection(game, house(game), long)!.at(-1)).toBe(at(0, 1))
  })
  test('wystarczy dociągnąć do drogi, która prowadzi do sklepu', () => {
    const game = town(pair, [at(0, 1), at(1, 1), at(2, 1)])
    const cells = connection(game, house(game), drag(game, at(4, 1), at(3, 1), at(2, 1)))!
    build(game, cells)
    expect(isLinked(game, house(game))).toBe(true)
  })
  test('każdy ruch palca daje ciągłą drogę po wolnych polach', () => {
    const random = seededRandom(5)
    for (const seed of SEEDS) {
      const game = create(seed, 10, 0)
      game.buildings = [...game.city.buildings]
      const start = game.buildings[1]!
      let path = [start.cell]
      for (let i = 0; i < 40; i++) {
        const cell = Math.floor(random() * CELLS)
        if (mateAt(game, start, cell)) continue // w grze rysowanie się tu kończy
        path = extend(game, path, cell)
        expect(new Set(path).size).toBe(path.length)
        for (const [n, cell] of path.entries()) if (n) expect(neighbors(path[n - 1]!)).toContain(cell)
        const cells = connection(game, start, path)
        if (cells) for (const cell of cells) expect(game.blocked[cell]).toBe(0)
      }
    }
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
        build(game, route)
        expect(isLinked(game, game.buildings[1]!)).toBe(true)
        run(game, 5)
        expect(game.deliveries).toBeGreaterThan(0)
      }
  })

  test('zły kolor albo dziura w drodze: nikt nie jedzie', () => {
    expect(run(town([['shop', 1, at(0, 0)], ['house', 0, at(4, 0)]], line), 10).deliveries).toBe(0)
    expect(run(town(pair, [at(1, 0), at(3, 0)]), 10).deliveries).toBe(0)
  })

  test('krótka droga daje więcej niż objazd', () => {
    const detour = [at(0, 1), at(0, 2), at(1, 2), at(2, 2), at(3, 2), at(4, 2), at(4, 1)]
    expect(run(town(pair, line), 30).deliveries).toBeGreaterThan(run(town(pair, detour), 30).deliveries * 1.3)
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
      build(game, Array.from({ length: CELLS }, (_, i) => i))
      let before = 0
      run(game, 20)
      while (game.steps < END_STEPS - 300) {
        before = game.deliveries
        run(game, 5)
        expect(game.deliveries).toBeGreaterThan(before)
      }
    }
  })

  test('przypadkowe budowanie niczego nie psuje', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const random = seededRandom(seed)
      const game = create(seed, 8, 0)
      while (game.steps < END_STEPS) {
        const cell = Math.floor(random() * CELLS)
        build(game, [cell])
        run(game, 0.1)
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
      build(game, cheapest(game, game.buildings[1]!.cell, game.buildings[0]!.cell, 0))
    for (let ms = 0; ms <= 30_000; ms += 1000 / 120) advance(smooth, ms)
    for (let ms = 0; ms <= 30_000; ms += 250) advance(choppy, ms)
    advance(smooth, 30_000)
    advance(choppy, 30_000)
    expect(smooth.steps).toBe(choppy.steps)
    expect(smooth.cars).toEqual(choppy.cars)
    expect(score(smooth)).toBe(score(choppy))
  })

  test('przy równych punktach wygrywa ten, kto dowoził wcześniej, a punkt zawsze jest ważniejszy', () => {
    const game = create(1, 1, 0)
    const fast = { ...game, deliveries: 5, early: 5 * 30 }
    const slow = { ...game, deliveries: 5, early: 5 * 29.9 }
    const more = { ...game, deliveries: 6, early: 0 }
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
  test('każdy poziom jest nie łatwiejszy od poprzedniego, a lider ma wolniejsze auta', () => {
    for (let d = 2; d <= 10; d++) {
      const [a, b] = [params(d - 1, 0), params(d, 0)]
      for (const key of ['colors', 'buildings', 'park', 'farthest'] as const) expect(b[key]).toBeGreaterThanOrEqual(a[key])
      expect(params(d, 1).speed).toBeLessThan(b.speed)
    }
  })

  test('kto łączy szybko i krótko, ten wygrywa, a lider ma trudniej', () => {
    const report = [1, 5, 10].map((difficulty) => {
      const games = (handicap: number, every: number, detour = false) => SEEDS.slice(0, 40).map((seed) => play(seed, difficulty, handicap, every, detour))
      const good = games(0, 1)
      const average = (list: Game[]) => mean(list.map((g) => g.deliveries))
      const wins = (list: Game[]) => good.filter((g, i) => score(g) > score(list[i]!)).length / good.length
      const [slow, long] = [games(0, 4), games(0, 1, true)]
      return { difficulty, good: average(good), slow: average(slow), long: average(long), leader: average(games(1, 1)), overSlow: wins(slow), overLong: wins(long) }
    })
    if (process.env.KORKI_REPORT) console.table(report)
    for (const row of report) {
      expect(row.overSlow).toBeGreaterThan(0.85)
      expect(row.overLong).toBeGreaterThan(0.85)
      expect(row.leader).toBeLessThan(row.good * 0.92)
    }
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
    const game = play(3, 10, 0, 1)
    const replay = create(3, 10, 0)
    drawGround(ctx, replay)
    const effects: Effects = { pops: [], built: new Map(), draft: null, failed: null, hint: firstRoute(replay) }
    for (let cell = 0; cell < CELLS; cell++) if (isRoad(game, cell)) replay.roads[cell] = 1
    while (replay.steps < END_STEPS) {
      const now = 1000 + replay.steps * STEP_MS
      for (const { cell } of replay.events.splice(0)) effects.pops.push({ cell, at: now })
      if (replay.steps === 600) {
        effects.hint = null
        effects.draft = { start: replay.buildings[1]!, path: [1, 2, 3], ok: false }
        effects.failed = { path: [1, 2, 3], at: now }
        effects.built.set(replay.roads.indexOf(1), now)
      }
      if (replay.steps % 6 === 0) draw(ctx, replay, effects, now, calm)
      step(replay)
    }
    expect(effects.failed).toBeNull()
    expect(effects.built.size).toBe(0)
  }
  expect(calls).toBeGreaterThan(1000)
})

describe('podgląd dla widza', () => {
  test('widz odtwarza całe miasto z małych obrazów, także gdy dołączy w środku', () => {
    const [seed, difficulty, handicap] = [7919, 10, 0.37]
    const game = create(seed, difficulty, handicap)
    const notes: Notes = fresh()
    const early = create(seed, difficulty, 0)
    let sent = ''
    while (game.steps < END_STEPS) {
      const house = openHouses(game)[0]
      if (house && game.steps % 120 === 119) {
        const cells = cheapest(game, house.cell, shopOf(game, house.color), 0.5)
        notes.log(game, cells)
        build(game, cells)
      }
      step(game)
      if (game.steps % 8) continue
      const image = pack(game.steps * STEP_MS, handicap, notes)
      sent = JSON.stringify(image)
      expect(JSON.parse(sent)).toEqual(image)
      expect(sent.length).toBeLessThan(1024)
      replay(early, JSON.parse(sent), game.steps * STEP_MS, { seed, difficulty })
      expect(early.steps).toBe(game.steps)
      expect(early.cars).toEqual(game.cars)
    }
    const late = create(seed, difficulty, 0)
    replay(late, JSON.parse(sent), DURATION_MS, { seed, difficulty })
    expect(game.deliveries).toBeGreaterThan(0)
    for (const seen of [early, late]) {
      expect(seen.deliveries).toBe(game.deliveries)
      expect(seen.roads).toEqual(game.roads)
      expect(seen.cars.map(carPose)).toEqual(game.cars.map(carPose))
    }
  })

  test('najgorszy przypadek też mieści się w 1 KB: każde pole osobno i długi rysunek pod palcem', () => {
    const notes = fresh()
    const game = create(1, 1, 0)
    game.steps = 2300
    for (let cell = 0; cell < CELLS; cell++) {
      notes.log(game, [cell])
      build(game, [cell])
    }
    const all = Array.from({ length: CELLS }, (_, cell) => cell)
    const image = pack(39_999, 0.123456789, { ...notes, touched: true, missed: true, draft: { path: all, ok: true }, failed: { path: all, ms: 39_999 } })
    expect(JSON.stringify(image).length).toBeLessThan(1024)
  })
})
