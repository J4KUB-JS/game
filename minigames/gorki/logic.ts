import { seededRandom } from '../../src/shared/random.ts'

// Jednostki: metry, sekundy, radiany. Oś y rośnie w górę, a dodatni kąt unosi przód auta.

export const DURATION_MS = 40_000
/** Tyle trwa jazda. Zapas do końca czasu jest na oddanie wyniku. */
export const RIDE_MS = 39_500
/** Stały krok fizyki. Liczba klatek telefonu nie ma wpływu na jazdę. */
export const STEP_MS = 1000 / 120
const DT = STEP_MS / 1000

/** Kapsel i czyste lądowanie są warte tyle metrów. */
export const CAP_POINTS = 3
export const LANDING_POINTS = 5
/** Tyle sekund auto leży na dachu, zanim wróci na koła. */
export const CRASH_S = 1.6

const START_X = 6
const LENGTH = 1200
const GRID = 0.25
export const GRAVITY = 10.5

/** Wymiary auta względem środka masy. Rysunek korzysta z tych samych liczb. */
export const CAR = { axle: 1.1, wheelY: -0.5, wheel: 0.45, half: 1.6, roof: 1.1 }
/** Te miejsca nadwozia nie mogą dotknąć ziemi: maska, dach i beczka. */
const TOP = [[0.95, 0.7], [0.1, CAR.roof], [-1.2, 0.8]] as const
const BUMPERS = [[CAR.half, -0.2], [-CAR.half, -0.2]] as const

const SPRING = 60
const DAMPING = 5.5
const TRAVEL = 0.35
const GRIP = 1.2
const INERTIA = 1
const AIR_TORQUE = 7.5

export interface Terrain {
  heights: Float64Array
  slopes: Float64Array
  /** O ile pełny handicap obniża prędkość. Na stromej trasie więcej, bo auto i tak jedzie tam wolniej. */
  burden: number
  caps: { x: number; y: number }[]
}

export interface Pedals {
  gas: boolean
  brake: boolean
}

export interface Ride {
  /** Ile kroków fizyki już policzono. */
  steps: number
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  /** Obrót kół, tylko do rysunku. */
  roll: number
  /** Ugięcie zawieszenia w metrach, tył i przód. Zero to koło w powietrzu. */
  rear: number
  front: number
  /** Od ilu sekund auto leci. */
  air: number
  /** Ile sekund zostało do powrotu na koła. Zero to jazda. */
  crash: number
  /** Od ilu sekund auto leży na boku albo stoi dęba. */
  stuck: number
  crashes: number
  landings: number
  /** Najdalszy punkt trasy. */
  best: number
  /** Numery zebranych kapsli i pierwszego, który jest jeszcze przed autem. */
  caps: number[]
  nextCap: number
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

/** Największe nachylenie trasy (tangens kąta). */
export const maxSlope = (difficulty: number) => mix(0.42, 0.9, (clamp(difficulty, 1, 10) - 1) / 9)

export function makeTerrain(seed: number, difficulty: number): Terrain {
  const random = seededRandom(seed)
  const hard = (clamp(difficulty, 1, 10) - 1) / 9
  const count = LENGTH / GRID + 1
  const heights = new Float64Array(count)
  const caps: Terrain['caps'] = []
  let x = START_X + 8
  let y = 0
  let up = true
  while (x < LENGTH) {
    const width = mix(12.5, 10, hard) * (0.75 + random() * 0.5)
    const steep = maxSlope(difficulty) * (0.55 + random() * 0.45) * clamp(0.5 + x / 120, 0, 1)
    // Skocznia rośnie coraz stromiej i urywa się na szczycie, zwykły pagórek jest łagodny z obu stron.
    const ramp = up && random() < 0.4
    const rise = (steep * width) / (ramp ? 2 : Math.PI / 2) * (up ? 1 : -1)
    const from = Math.ceil(x / GRID)
    const to = Math.min(count - 1, Math.floor((x + width) / GRID))
    for (let i = from; i <= to; i++) {
      const t = (i * GRID - x) / width
      heights[i] = y + rise * (ramp ? t * t : (1 - Math.cos(Math.PI * t)) / 2)
    }
    x += width
    y += rise
    // Co drugi kapsel wisi wyżej i sięga go tylko auto w locie.
    if (up && random() < 0.7) caps.push({ x, y: y + (random() < 0.5 ? 1.3 : 2.6) })
    up = random() < 0.12 ? up : !up
  }
  const slopes = new Float64Array(count)
  for (let i = 1; i < count - 1; i++) slopes[i] = (heights[i + 1]! - heights[i - 1]!) / (2 * GRID)
  return { heights, slopes, caps, burden: mix(0.3, 0.48, hard * hard) }
}

function sample(values: Float64Array, x: number): number {
  const at = clamp(x / GRID, 0, values.length - 1.001)
  const i = Math.floor(at)
  return mix(values[i]!, values[i + 1]!, at - i)
}
export const heightAt = (terrain: Terrain, x: number) => sample(terrain.heights, x)
export const slopeAt = (terrain: Terrain, x: number) => sample(terrain.slopes, x)

/** Auto stojące na kołach w danym miejscu trasy. */
function upright(terrain: Terrain, x: number) {
  const angle = Math.atan(slopeAt(terrain, x))
  const lift = CAR.wheel - CAR.wheelY - 0.05
  return { x, y: heightAt(terrain, x) + lift / Math.cos(angle), angle, vx: 0, vy: 0, spin: 0, air: 0, stuck: 0, rear: 0, front: 0 }
}

export const startRide = (terrain: Terrain, x = START_X): Ride => ({
  ...upright(terrain, x), steps: 0, roll: 0, crash: 0, crashes: 0, landings: 0, best: START_X, caps: [], nextCap: 0,
})

export const distance = (ride: Ride) => Math.max(0, ride.best - START_X)
export const score = (ride: Ride) =>
  Math.round((distance(ride) + ride.caps.length * CAP_POINTS + ride.landings * LANDING_POINTS) * 100) / 100

/** Jeden krok fizyki. Handicap to cięższa beczka: słabszy silnik i niższa prędkość. */
export function step(ride: Ride, pedals: Pedals, terrain: Terrain, handicap: number): Ride {
  const next: Ride = { ...ride, steps: ride.steps + 1 }
  if (ride.crash > 0) {
    next.crash = ride.crash - DT
    const stand = upright(terrain, ride.x)
    if (next.crash <= 0) return { ...next, ...stand, crash: 0 }
    // Najpierw przewraca się na dach, a pod koniec obraca z powrotem na koła. Miejsce na trasie się nie zmienia.
    const rising = next.crash < 0.45
    const side = Math.sin(ride.angle - stand.angle) < 0 ? -1 : 1
    const angle = stand.angle + (rising ? 0 : side * Math.PI * 0.94)
    const gap = Math.atan2(Math.sin(angle - ride.angle), Math.cos(angle - ride.angle))
    const pace = 1 - Math.exp(-(rising ? 10 : 7) * DT)
    next.angle = ride.angle + gap * pace
    next.y = ride.y + (stand.y - ride.y + (rising ? 0 : 0.05)) * pace
    next.rear = next.front = 0
    return next
  }

  const load = clamp(handicap, 0, 1)
  const cos = Math.cos(ride.angle)
  const sin = Math.sin(ride.angle)
  let fx = -0.02 * ride.vx * Math.abs(ride.vx)
  let fy = -GRAVITY
  let torque = 0

  /** Sprężysty dotyk ziemi w punkcie nadwozia. Zwraca ugięcie. */
  const contact = (bx: number, by: number, radius: number, share: number): number => {
    const rx = bx * cos - by * sin
    const ry = bx * sin + by * cos
    const slope = slopeAt(terrain, ride.x + rx)
    const tx = 1 / Math.sqrt(1 + slope * slope)
    const ty = slope * tx
    const depth = (heightAt(terrain, ride.x + rx) - ride.y - ry) * tx + radius
    if (depth <= 0) return 0
    // Punkt styku: od środka koła prosto w ziemię.
    const cx = rx + ty * radius
    const cy = ry - tx * radius
    const vx = ride.vx - ride.spin * cy
    const vy = ride.vy + ride.spin * cx
    const along = vx * tx + vy * ty
    const push = Math.max(0, SPRING * depth + 400 * Math.max(0, depth - TRAVEL) - DAMPING * (vy * tx - vx * ty))
    let pull = -0.12 * along
    if (share > 0) {
      const top = 16 * (1 - terrain.burden * load)
      if (pedals.gas && !pedals.brake) pull += share * 13.5 * (1 - 0.3 * load) * clamp(1.25 * (1 - along / top), 0, 1)
      // Hamulec najpierw zatrzymuje, a potem powoli cofa.
      if (pedals.brake) pull += along > 0.3 ? -8 : -5 * clamp(1 + along / 4, 0, 1)
      if (pedals.brake && pedals.gas && along <= 0.3) pull = -5 * along
      pull = clamp(pull, -GRIP * push, GRIP * push)
    } else pull = clamp(-along * 4, -0.3 * push, 0.3 * push)
    const px = tx * pull - ty * push
    const py = ty * pull + tx * push
    fx += px
    fy += py
    torque += cx * py - cy * px
    return depth
  }

  next.front = contact(CAR.axle, CAR.wheelY, CAR.wheel, 0.3)
  next.rear = contact(-CAR.axle, CAR.wheelY, CAR.wheel, 0.8)
  for (const [bx, by] of BUMPERS) contact(bx, by, 0, 0)

  const flying = next.rear === 0 && next.front === 0
  if (flying) torque += ((pedals.gas ? 1 : 0) - (pedals.brake ? 1 : 0)) * AIR_TORQUE * (1 - 0.35 * load) - ride.spin * 0.9

  next.vx = ride.vx + fx * DT
  next.vy = ride.vy + fy * DT
  next.spin = clamp(ride.spin + (torque / INERTIA) * DT, -7, 7)
  next.x = ride.x + next.vx * DT
  next.y = ride.y + next.vy * DT
  next.angle = ride.angle + next.spin * DT
  next.roll = ride.roll - ((flying && pedals.gas ? 14 : next.vx) / CAR.wheel) * DT
  if (next.x < 3) {
    next.x = 3
    next.vx = Math.max(0, next.vx)
  }
  if (next.x > LENGTH - 5) next.x = LENGTH - 5

  // Czyste lądowanie: po prawdziwym skoku auto siada równo ze zboczem.
  const lean = tilt(next, terrain)
  if (flying) next.air = ride.air + DT
  else {
    if (ride.air > 0.55 && Math.abs(lean) < 0.22) next.landings++
    next.air = 0
  }

  next.best = Math.max(ride.best, next.x)
  while (next.nextCap < terrain.caps.length && terrain.caps[next.nextCap]!.x < next.x - 1.5) next.nextCap++
  const cap = terrain.caps[next.nextCap]
  if (cap && Math.hypot(cap.x - next.x, cap.y - next.y) < 1.4) {
    next.caps = [...ride.caps, next.nextCap]
    next.nextCap++
  }

  next.stuck = Math.abs(lean) > 1.2 && Math.hypot(next.vx, next.vy) < 1.5 ? ride.stuck + DT : 0
  const nc = Math.cos(next.angle)
  const ns = Math.sin(next.angle)
  const hit = TOP.some(([bx, by]) => next.y + bx * ns + by * nc < heightAt(terrain, next.x + bx * nc - by * ns))
  if (hit || next.stuck > 0.8) {
    next.crash = CRASH_S
    next.crashes++
    next.vx = next.vy = next.spin = next.air = 0
  }
  return next
}

/** O ile auto jest przechylone względem zbocza pod sobą, od -π do π. */
export function tilt(ride: Ride, terrain: Terrain): number {
  const lean = ride.angle - Math.atan(slopeAt(terrain, ride.x))
  return Math.atan2(Math.sin(lean), Math.cos(lean))
}

/**
 * Dolicza jazdę do chwili `ms` od startu. Wywołaj ją też tuż przed zmianą pedałów: wtedy każdy krok
 * dostaje pedały z własnej chwili i wynik nie zależy od liczby klatek.
 */
export function advance(ride: Ride, ms: number, pedals: Pedals, terrain: Terrain, handicap: number): Ride {
  const until = Math.floor(Math.min(ms, RIDE_MS) / STEP_MS)
  while (ride.steps < until) ride = step(ride, pedals, terrain, handicap)
  return ride
}
