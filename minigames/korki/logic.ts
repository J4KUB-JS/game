import { seededRandom } from '../../src/shared/random.ts'

export const COLS = 7
export const ROWS = 9
export const CELLS = COLS * ROWS
export const DURATION_MS = 40_000
/** Symulacja idzie stałym krokiem, więc wynik nie zależy od liczby klatek. */
export const STEP_MS = 1000 / 60
/** Koniec jazdy. Reszta czasu szkieletu to chwila na zobaczenie wyniku. */
export const END_STEPS = 38_400 / STEP_MS

const CARS_PER_HOUSE = 2
const LOAD_S = 0.35
const REST_S = 0.35
/** Auto wraca do domu po zabraniu drogi spod kół. */
const LOST_S = 1.2
/** Po tylu sekundach stania auto się przeciska, więc żaden korek nie trwa wiecznie. */
const SQUEEZE_S = 1.5
const CROSSING_SPEED = 0.75

export interface Building {
  kind: 'house' | 'shop'
  color: number
  cell: number
  /** Kiedy się pojawia, w ms od startu. */
  at: number
}
export interface City {
  water: number[]
  /** Pola na rzece, przez które można przejechać. */
  bridges: number[]
  park: number[]
  buildings: Building[]
}
export interface Placed extends Building {
  /** Tylko sklep: od 1 jest zły i daje mniej punktów. */
  anger: number
}
export interface Car {
  id: number
  house: number
  shop: number
  phase: 'home' | 'toShop' | 'load' | 'toHome'
  /** Jedzie z `from` do `cell`, część drogi to `p`. */
  from: number
  cell: number
  p: number
  /** Poprzedni kierunek, do płynnego skrętu. */
  turn: number
  timer: number
  /** Ile sekund stoi w korku. */
  wait: number
  worth: number
}
export type GameEvent = { type: 'delivery'; cell: number; worth: number } | { type: 'lost'; cell: number } | { type: 'refill'; count: number }

export interface Game {
  city: City
  params: Params
  steps: number
  pieces: number
  /** Droga na polu, 0 albo 1. */
  roads: Uint8Array
  /** Woda, park i działki. Znane od początku, więc budynek nigdy nie staje na drodze. */
  blocked: Uint8Array
  buildings: Placed[]
  cars: Car[]
  /** Odległości do budynku, liczone po zmianie dróg od nowa. */
  fields: Map<number, Int16Array>
  /** Skrzyżowania, null po każdej zmianie dróg lub budynków. */
  crossings: Uint8Array | null
  points: number
  deliveries: number
  /** Suma sekund, które zostały do końca przy każdej dostawie. Rozstrzyga remisy. */
  early: number
  events: GameEvent[]
}

export type Params = ReturnType<typeof params>

/** Trudność zmienia miasto i klocki, a utrudnienie dla lidera tylko klocki i prędkość: miasto ma być to samo. */
export function params(difficulty: number, handicap: number) {
  const k = (Math.min(10, Math.max(1, difficulty)) - 1) / 9
  const h = Math.min(1, Math.max(0, handicap))
  return {
    colors: 2 + Math.round(k * 3),
    buildings: 8 + Math.round(k * 7),
    obstacles: Math.round(k * 8),
    farthest: 5 + Math.round(k * 3),
    start: Math.round(8 - k * 2 - h * 2),
    refill: 2,
    refillMs: (5000 + k * 1200) * (1 + h * 0.6),
    /** Po tylu sekundach bez auta sklep jest zły. */
    patience: 9 - k * 4,
    /** Pola na sekundę. */
    speed: 3.4 * (1 - h * 0.2),
  }
}

const NEIGHBORS = Array.from({ length: CELLS }, (_, cell) => {
  const x = cell % COLS
  const y = Math.floor(cell / COLS)
  return [y > 0 ? cell - COLS : -1, x < COLS - 1 ? cell + 1 : -1, y < ROWS - 1 ? cell + COLS : -1, x > 0 ? cell - 1 : -1].filter(
    (n) => n >= 0,
  )
})
export const neighbors = (cell: number): readonly number[] => NEIGHBORS[cell]!
/** 0 góra, 1 prawo, 2 dół, 3 lewo. */
const heading = (from: number, to: number) => (to === from - COLS ? 0 : to === from + 1 ? 1 : to === from + COLS ? 2 : 3)

// ---------- Miasto ----------

export function generateCity(seed: number, difficulty: number): City {
  const random = seededRandom(seed)
  const p = params(difficulty, 0)
  for (;;) {
    const city = tryCity(random, p)
    if (city) return city
  }
}

/** Odległości po polach, na których `open` jest prawdą. 0 znaczy: nie da się dojechać. */
function distances(target: number, open: (cell: number) => boolean): Int16Array {
  const result = new Int16Array(CELLS)
  const queue = [target]
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]!
    for (const next of NEIGHBORS[cell]!) {
      if (next === target || result[next] || !open(next)) continue
      result[next] = result[cell]! + 1
      queue.push(next)
    }
  }
  return result
}

function tryCity(random: () => number, p: Params): City | null {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!
  const water: number[] = []
  const bridges: number[] = []
  const park: number[] = []

  // Od pięciu przeszkód płynie rzeka z dwoma mostami, reszta to park.
  if (p.obstacles >= 5) {
    const row = 3 + Math.floor(random() * 3)
    const gap = 1 + Math.floor(random() * 2)
    for (let x = 0; x < COLS; x++) (x === gap || x === gap + 3 ? bridges : water).push(row * COLS + x)
  }
  const land = (cell: number) => !water.includes(cell) && !bridges.includes(cell) && !park.includes(cell)
  while (water.length + park.length < p.obstacles) {
    const all = Array.from({ length: CELLS }, (_, i) => i).filter(land)
    const near = all.filter((cell) => NEIGHBORS[cell]!.some((n) => park.includes(n)))
    park.push(pick(near.length ? near : all))
  }

  const plots: number[] = []
  const free = (cell: number) => land(cell) && !plots.includes(cell)
  const open = (cell: number) => !water.includes(cell) && !park.includes(cell) && !plots.includes(cell)
  const spots = (ok: (cell: number) => boolean) =>
    Array.from({ length: CELLS }, (_, i) => i).filter(
      (cell) => free(cell) && !NEIGHBORS[cell]!.some((n) => plots.includes(n) || bridges.includes(n)) && ok(cell),
    )
  const buildings: Building[] = []
  const shops: number[] = []

  const add = (kind: Building['kind'], color: number, at: number): boolean => {
    let choice: number[]
    if (kind === 'shop') {
      // Pierwszy sklep stoi blisko środka, żeby zacząć od krótkiej drogi.
      choice = spots((cell) => shops.length > 0 || (cell % COLS > 0 && cell % COLS < COLS - 1 && cell >= COLS * 2 && cell < COLS * (ROWS - 2)))
    } else {
      const distance = distances(shops[color]!, open)
      const [min, max] = buildings.length === 1 ? [3, 4] : [3, p.farthest]
      choice = spots((cell) => distance[cell]! >= min && distance[cell]! <= max)
    }
    if (!choice.length) return false
    const cell = pick(choice)
    if (kind === 'shop') shops[color] = cell
    plots.push(cell)
    buildings.push({ kind, color, cell, at })
    return true
  }

  // Na zmianę: kolejny dom znanego koloru i nowa para sklep z domem.
  const groups: ('house' | 'pair')[] = ['pair']
  let extras = p.buildings - p.colors * 2
  let pairs = p.colors - 1
  while (extras + pairs > 0) {
    if (extras > 0) extras-- && groups.push('house')
    if (pairs > 0) pairs-- && groups.push('pair')
  }
  const houses: number[] = []
  for (const [i, group] of groups.entries()) {
    const at = i === 0 ? 0 : Math.round(4000 + 22_000 * ((i - 1) / Math.max(1, groups.length - 2)) ** 0.7)
    let color = shops.length
    if (group === 'pair') {
      if (!add('shop', color, at)) return null
    } else {
      const fewest = Math.min(...houses)
      color = pick(houses.flatMap((count, c) => (count === fewest ? [c] : [])))
    }
    if (!add('house', color, group === 'pair' && i > 0 ? at + 500 : at)) return null
    houses[color] = (houses[color] ?? 0) + 1
  }

  // Wolne pola muszą tworzyć jedną całość. Odległości sprawdzamy jeszcze raz, bo późniejsze działki mogły zasłonić skrót.
  const reach = distances(plots[0]!, open)
  for (let cell = 0; cell < CELLS; cell++) if (open(cell) && !reach[cell]) return null
  for (const { kind, color, cell } of buildings) {
    if (kind === 'shop') continue
    const distance = distances(shops[color]!, (c) => open(c) || c === cell)
    if (!distance[cell] || distance[cell]! > (cell === plots[1] ? 4 : p.farthest)) return null
  }
  return { water, bridges, park, buildings }
}

// ---------- Budowanie ----------

export function create(seed: number, difficulty: number, handicap: number, city = generateCity(seed, difficulty)): Game {
  const blocked = new Uint8Array(CELLS)
  for (const cell of [...city.water, ...city.park, ...city.buildings.map((b) => b.cell)]) blocked[cell] = 1
  const p = params(difficulty, handicap)
  const game: Game = {
    city,
    params: p,
    steps: 0,
    pieces: p.start,
    roads: new Uint8Array(CELLS),
    blocked,
    buildings: [],
    cars: [],
    fields: new Map(),
    crossings: null,
    points: 0,
    deliveries: 0,
    early: 0,
    events: [],
  }
  spawn(game)
  return game
}

export const isRoad = (game: Game, cell: number) => game.roads[cell] === 1

export function build(game: Game, cell: number): 'built' | 'road' | 'blocked' | 'empty' {
  if (cell < 0 || cell >= CELLS || game.blocked[cell]) return 'blocked'
  if (game.roads[cell]) return 'road'
  if (game.pieces <= 0) return 'empty'
  game.pieces--
  game.roads[cell] = 1
  game.fields.clear()
  game.crossings = null
  return 'built'
}

/** Zabiera drogę i oddaje klocek. Auta z tego pola wracają do domu z niczym. */
export function remove(game: Game, cell: number): boolean {
  if (!game.roads[cell]) return false
  game.pieces++
  game.roads[cell] = 0
  game.fields.clear()
  game.crossings = null
  for (const car of game.cars) if (car.cell === cell && isDriving(car)) sendHome(game, car)
  return true
}

/**
 * Pola, przez które palec przeszedł od ostatniego zdarzenia. Każde styka się z poprzednim, także przy szybkim
 * i skośnym ruchu. Do następnego pola trzeba wjechać trochę głębiej niż na samą krawędź.
 */
export function trace(from: number, a: { x: number; y: number }, b: { x: number; y: number }): number[] {
  const EDGE = 0.5 + 0.1
  let x = from % COLS
  let y = Math.floor(from / COLS)
  const cells: number[] = []
  const parts = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 12))
  for (let i = 1; i <= parts; i++) {
    const px = Math.min(COLS - 0.5, Math.max(0.5, a.x + ((b.x - a.x) * i) / parts)) - 0.5
    const py = Math.min(ROWS - 0.5, Math.max(0.5, a.y + ((b.y - a.y) * i) / parts)) - 0.5
    while (Math.abs(px - x) > EDGE || Math.abs(py - y) > EDGE) {
      if (Math.abs(px - x) >= Math.abs(py - y)) x += Math.sign(px - x)
      else y += Math.sign(py - y)
      cells.push(y * COLS + x)
    }
  }
  return cells
}

/** Czy z domu da się dojechać drogą do sklepu tego koloru. */
export function isLinked(game: Game, house: Building): boolean {
  const shop = game.buildings.find((b) => b.kind === 'shop' && b.color === house.color)
  if (!shop) return false
  const distance = field(game, shop.cell)
  return NEIGHBORS[house.cell]!.some((cell) => distance[cell]! > 0)
}

/** Podpowiedź na start: najkrótsza trasa z pierwszego domu do pierwszego sklepu, razem z budynkami. */
export function firstRoute(game: Game): number[] {
  const [shop, house] = game.city.buildings
  const distance = distances(shop!.cell, (cell) => !game.blocked[cell] || cell === house!.cell)
  const route = [house!.cell]
  while (distance[route.at(-1)!]! > 1) {
    const left = distance[route.at(-1)!]! - 1
    route.push(NEIGHBORS[route.at(-1)!]!.find((cell) => cell !== shop!.cell && distance[cell] === left)!)
  }
  return [...route, shop!.cell]
}

// ---------- Ruch ----------

const isDriving = (car: Car) => car.phase === 'toShop' || car.phase === 'toHome'

/** Odległość po drogach do budynku na polu `target`. 0: brak dojazdu. */
export function field(game: Game, target: number): Int16Array {
  let result = game.fields.get(target)
  if (!result) {
    result = distances(target, (cell) => game.roads[cell] === 1)
    game.fields.set(target, result)
  }
  return result
}

function sendHome(game: Game, car: Car) {
  game.events.push({ type: 'lost', cell: car.cell })
  car.phase = 'home'
  car.timer = LOST_S
  car.wait = 0
  car.worth = 0
}

function spawn(game: Game) {
  const { buildings } = game.city
  while (game.buildings.length < buildings.length && buildings[game.buildings.length]!.at <= game.steps * STEP_MS) {
    const next = buildings[game.buildings.length]!
    game.buildings.push({ ...next, anger: 0 })
    game.crossings = null
    if (next.kind === 'house')
      for (let i = 0; i < CARS_PER_HOUSE; i++)
        game.cars.push({
          id: game.cars.length,
          house: game.buildings.length - 1,
          shop: -1,
          phase: 'home',
          from: next.cell,
          cell: next.cell,
          p: 0,
          turn: 0,
          timer: 0.2 + i * 0.5,
          wait: 0,
          worth: 0,
        })
  }
}

/** Skrzyżowanie: wjazdów co najmniej trzy, licząc sąsiednie budynki. Nie wpuszcza auta w poprzek drugiemu. */
function isCrossing(game: Game, cell: number): boolean {
  let exits = 0
  for (const n of NEIGHBORS[cell]!) if (game.roads[n] || game.buildings.some((b) => b.cell === n)) exits++
  return exits >= 3
}

/** Jeden krok, zawsze STEP_MS. Zmienia stan w miejscu, bo idzie 60 razy na sekundę. */
export function step(game: Game) {
  if (game.steps >= END_STEPS) return
  const dt = STEP_MS / 1000
  const p = game.params
  const before = Math.floor((game.steps * STEP_MS) / p.refillMs)
  game.steps++
  if (Math.floor((game.steps * STEP_MS) / p.refillMs) > before) {
    game.pieces += p.refill
    game.events.push({ type: 'refill', count: p.refill })
  }
  spawn(game)

  // Kto zajmuje pas (pole i kierunek), całe pole i okienko w sklepie.
  const lanes = new Uint8Array(CELLS * 4)
  const total = new Uint8Array(CELLS)
  const loading = new Set<number>()
  for (const car of game.cars) {
    if (isDriving(car)) {
      lanes[car.cell * 4 + heading(car.from, car.cell)]!++
      total[car.cell]!++
      if (car.phase === 'toShop' && car.cell === game.buildings[car.shop]!.cell) loading.add(car.shop)
    } else if (car.phase === 'load' && car.timer > 0) loading.add(car.shop)
  }
  const crossings = (game.crossings ??= Uint8Array.from({ length: CELLS }, (_, cell) => (game.roads[cell] && isCrossing(game, cell) ? 1 : 0)))

  for (const [i, building] of game.buildings.entries()) {
    if (building.kind !== 'shop' || loading.has(i)) continue
    if (game.buildings.some((b) => b.kind === 'house' && b.color === building.color)) building.anger = Math.min(1.7, building.anger + dt / p.patience)
  }

  /** Pas musi być wolny, a na skrzyżowaniu nie może też jechać nikt w poprzek. */
  const fits = (from: number, to: number) => {
    const lane = heading(from, to)
    if (lanes[to * 4 + lane]) return false
    return !crossings[to] || total[to] === lanes[to * 4 + ((lane + 2) % 4)]
  }

  /** Rusza z `car.cell` na następne pole w stronę budynku `target`. */
  const go = (car: Car, target: number, shop: boolean): boolean => {
    const goal = game.buildings[target]!.cell
    const distance = field(game, goal)
    const here = car.cell
    const left = game.roads[here] ? distance[here]! : Infinity
    let best = -1
    if (left === 1) {
      if (shop && loading.has(target)) return false
      if (shop) loading.add(target)
      best = goal
    } else {
      let bestLeft = left
      let bestFits = false
      for (const next of NEIGHBORS[here]!) {
        const d = distance[next]!
        if (!d || d > bestLeft || (left !== Infinity && d >= left)) continue
        let ok = fits(here, next)
        // Na skrzyżowanie wjeżdża tylko ten, kto może z niego od razu zjechać.
        if (ok && crossings[next]) {
          ok =
            d === 1
              ? !(shop && loading.has(target))
              : NEIGHBORS[next]!.some((after) => distance[after] === d - 1 && fits(next, after))
        }
        if (d < bestLeft || (ok && !bestFits) || best < 0) {
          best = next
          bestLeft = d
          bestFits = ok
        }
      }
      if (best < 0 || (!bestFits && !(isDriving(car) && car.wait > SQUEEZE_S))) return false
    }
    if (isDriving(car)) {
      const old = heading(car.from, here)
      lanes[here * 4 + old]!--
      total[here]!--
      car.turn = old
    } else car.turn = heading(here, best)
    lanes[best * 4 + heading(here, best)]!++
    total[best]!++
    car.from = here
    car.cell = best
    car.wait = 0
    return true
  }

  // Kto stoi najdłużej, ten rusza pierwszy.
  const order = [...game.cars].sort((a, b) => b.wait - a.wait || a.id - b.id)
  for (const car of order) {
    const home = game.buildings[car.house]!

    if (car.phase === 'home' || car.phase === 'load') {
      car.timer -= dt
      if (car.timer > 0) continue
      if (car.phase === 'load') {
        if (go(car, car.house, false)) {
          car.phase = 'toHome'
          car.p = 0
        } else car.wait += dt
        continue
      }
      car.cell = home.cell
      const shop = game.buildings.findIndex((b) => b.kind === 'shop' && b.color === home.color)
      if (shop >= 0 && NEIGHBORS[home.cell]!.some((n) => field(game, game.buildings[shop]!.cell)[n]! > 0)) {
        if (go(car, shop, true)) {
          car.phase = 'toShop'
          car.shop = shop
          car.p = 0
        } else car.wait += dt
      } else car.wait = 0
      continue
    }

    if (car.p < 1) car.p += p.speed * dt * (crossings[car.cell] ? CROSSING_SPEED : 1)
    if (car.p < 1) continue

    const over = car.p - 1
    car.p = 1
    if (car.cell === home.cell) {
      if (car.worth > 0) {
        game.points += car.worth
        game.deliveries++
        game.early += (END_STEPS - game.steps) * dt
        game.events.push({ type: 'delivery', cell: home.cell, worth: car.worth })
      }
      car.phase = 'home'
      car.timer = REST_S
      car.wait = 0
      car.worth = 0
      continue
    }
    if (car.phase === 'toShop' && car.cell === game.buildings[car.shop]!.cell) {
      const shop = game.buildings[car.shop]!
      car.phase = 'load'
      car.timer = LOAD_S
      car.wait = 0
      car.worth = shop.anger >= 1 ? 1 : 2
      shop.anger = Math.max(0, shop.anger - 0.6)
      continue
    }

    // Droga do sklepu zniknęła: auto zawraca. Gdy do domu też się nie da, chwilę czeka i wraca samo.
    if (car.phase === 'toShop' && !field(game, game.buildings[car.shop]!.cell)[car.cell]) car.phase = 'toHome'
    if (car.phase === 'toHome' && !field(game, home.cell)[car.cell]) {
      car.wait += dt
      if (car.wait > SQUEEZE_S) sendHome(game, car)
      continue
    }
    if (go(car, car.phase === 'toShop' ? car.shop : car.house, car.phase === 'toShop')) car.p = over
    else car.wait += dt
  }
}

/** Dogania zegar: `elapsedMs` to czas od startu gry. */
export function advance(game: Game, elapsedMs: number) {
  const goal = Math.min(END_STEPS, Math.floor(elapsedMs / STEP_MS + 1e-6))
  while (game.steps < goal) step(game)
}

/** Punkty, a po przecinku średnia wczesność dostaw: przy remisie wygrywa ten, kto dowoził wcześniej. */
export function score(game: Pick<Game, 'points' | 'deliveries' | 'early'>): number {
  if (!game.deliveries) return 0
  return game.points + (0.999 * game.early) / (game.deliveries * END_STEPS * (STEP_MS / 1000))
}

const STEP_X = [0, 1, 0, -1]
const STEP_Y = [-1, 0, 1, 0]
const LANE = 0.15

/** Miejsce auta w polach planszy i kąt w radianach. Jedzie prawym pasem, a po skręcie płynnie go zmienia. */
export function carPose(car: Car): { x: number; y: number; angle: number } {
  const dir = car.from === car.cell ? car.turn : heading(car.from, car.cell)
  const blend = Math.min(1, car.p / 0.45)
  const part = blend * blend * (3 - 2 * blend)
  // Skręt najkrótszą stroną: od -1 do 2 ćwierćobrotów.
  const quarters = ((dir - car.turn + 5) % 4) - 1
  const angle = ((car.turn + quarters * part) * Math.PI) / 2
  return {
    x: (car.from % COLS) + 0.5 + STEP_X[dir]! * car.p + Math.cos(angle) * LANE,
    y: Math.floor(car.from / COLS) + 0.5 + STEP_Y[dir]! * car.p + Math.sin(angle) * LANE,
    angle,
  }
}
