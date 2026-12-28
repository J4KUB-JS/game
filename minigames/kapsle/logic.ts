import type { MinigamePlayer } from '../../src/shared/minigame.ts'
import { seededRandom } from '../../src/shared/random.ts'

// Stół ma środek w (0, 0) i na początku promień 100. Prędkości są w jednostkach na sekundę.
export const TABLE = 100
export const CAP = 10
/** Szkielet zamyka grę po DURATION_MS. Kończymy chwilę wcześniej, bo zegar serwera może się spóźniać. */
export const DURATION_MS = 40_000
export const END_MS = 38_000

const START_RING = 34
const MIN_TABLE = 16
const MAX_SPEED = 110
/** Poniżej tej prędkości wolno strzelić znowu. */
const SLOW = 20
const COOLDOWN_MS = 1_200
const BOUNCE = 0.9
const STEP_MS = 10
/** Słabsze pociągnięcie to przypadkowe dotknięcie, nie strzał. */
export const MIN_POWER = 0.08

export interface Cap {
  id: string
  x: number
  y: number
  vx: number
  vy: number
  /** Ile ms do następnego strzału. */
  wait: number
  /** Czas gry, w którym kapsel spadł. 0: wciąż na stole. */
  out: number
}

export interface State {
  /** Czas gry w ms. */
  t: number
  difficulty: number
  /** Promień stołu. */
  r: number
  caps: Cap[]
}

/** Strzał: kierunek lotu, a długość wektora to siła od 0 do 1. */
export interface Shot {
  x: number
  y: number
}

const tenth = (n: number) => Math.round(n * 10) / 10 || 0
const whole = (n: number) => Math.round(n) || 0

/** Hamowanie kapsla. Im trudniej, tym bardziej ślisko. */
const friction = (difficulty: number) => 175 - (difficulty - 1) * 5

/** Stół maleje równo: na trudności 1 przez 36 s, na 10 przez około 30 s. */
export function tableRadius(t: number, difficulty: number): number {
  const shrinkMs = 36_000 - (difficulty - 1) * 700
  return Math.max(MIN_TABLE, TABLE - ((TABLE - MIN_TABLE) * t) / shrinkMs)
}

export function init(players: MinigamePlayer[], difficulty: number, seed: number): State {
  const random = seededRandom(seed)
  const seats = players.map((_, i) => i)
  for (let i = seats.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[seats[i], seats[j]] = [seats[j]!, seats[i]!]
  }
  const turn = random() * Math.PI * 2
  return {
    t: 0,
    difficulty,
    r: TABLE,
    caps: players.map(({ id }, i) => {
      const angle = turn + (seats[i]! / players.length) * Math.PI * 2
      return { id, x: tenth(Math.cos(angle) * START_RING), y: tenth(Math.sin(angle) * START_RING), vx: 0, vy: 0, wait: 0, out: 0 }
    }),
  }
}

export const isReady = (cap: Cap) => !cap.out && cap.wait === 0 && Math.hypot(cap.vx, cap.vy) < SLOW

const isOver = (state: State) => state.t >= END_MS || state.caps.filter((cap) => !cap.out).length <= 1

/** Wejście przychodzi z sieci, więc może być czymkolwiek. Zły strzał niczego nie zmienia. */
export function input(state: State, playerId: string, shot: unknown): State {
  if (typeof shot !== 'object' || shot === null) return state
  const { x, y } = shot as Partial<Record<keyof Shot, unknown>>
  if (typeof x !== 'number' || typeof y !== 'number') return state
  const power = Math.hypot(x, y)
  if (!Number.isFinite(power) || power < MIN_POWER) return state
  const cap = state.caps.find(({ id }) => id === playerId)
  if (!cap || !isReady(cap) || isOver(state)) return state
  const speed = MAX_SPEED / Math.max(1, power)
  const fired = { ...cap, vx: whole(x * speed), vy: whole(y * speed), wait: COOLDOWN_MS }
  return { ...state, caps: state.caps.map((other) => (other === cap ? fired : other)) }
}

export function tick(state: State, dtMs: number): State {
  if (!(dtMs > 0) || isOver(state)) return state
  const t = state.t + dtMs
  const r = tableRadius(t, state.difficulty)
  const caps = state.caps.map((cap) => ({ ...cap }))
  const live = caps.filter((cap) => !cap.out)

  // Krótkie podkroki: najszybszy kapsel przesuwa się o ułamek swojej średnicy, więc nie przeskoczy innego.
  const steps = Math.ceil(dtMs / STEP_MS)
  const dt = dtMs / steps / 1000
  for (let i = 0; i < steps; i++) {
    for (const cap of live) {
      if (cap.out) continue
      const speed = Math.hypot(cap.vx, cap.vy)
      const keep = speed > 0 ? Math.max(0, 1 - (friction(state.difficulty) * dt) / speed) : 0
      cap.vx *= keep
      cap.vy *= keep
      cap.x += cap.vx * dt
      cap.y += cap.vy * dt
    }
    collide(live)
    for (const cap of live) if (!cap.out && Math.hypot(cap.x, cap.y) > r) cap.out = t
  }

  for (const cap of live) {
    if (cap.out) {
      // Spadający kapsel leci jeszcze kawałek za krawędź, żeby było widać, dokąd wypadł.
      cap.x += cap.vx * 0.12
      cap.y += cap.vy * 0.12
      cap.vx = cap.vy = cap.wait = 0
    }
    cap.x = tenth(cap.x)
    cap.y = tenth(cap.y)
    cap.vx = whole(cap.vx)
    cap.vy = whole(cap.vy)
    cap.wait = Math.max(0, whole(cap.wait - dtMs))
  }
  return { ...state, t, r: tenth(r), caps }
}

/** Zderzenia równych mas: wymiana prędkości wzdłuż linii środków. Zmienia podane kapsle. */
function collide(caps: Cap[]) {
  for (let i = 0; i < caps.length; i++) {
    for (let j = i + 1; j < caps.length; j++) {
      const a = caps[i]!
      const b = caps[j]!
      if (a.out || b.out) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const distance = Math.hypot(dx, dy)
      if (distance >= CAP * 2) continue
      const nx = distance > 0 ? dx / distance : 1
      const ny = distance > 0 ? dy / distance : 0
      const push = (CAP * 2 - distance) / 2
      a.x -= nx * push
      a.y -= ny * push
      b.x += nx * push
      b.y += ny * push
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
      if (closing <= 0) continue
      const impulse = (closing * (1 + BOUNCE)) / 2
      a.vx -= impulse * nx
      a.vy -= impulse * ny
      b.vx += impulse * nx
      b.vy += impulse * ny
    }
  }
}

/** Kto spadł, ma tyle punktów, ile ms wytrzymał. Kto został, ma zawsze więcej, a najwięcej ten najbliżej środka. */
export function scores(state: State): Record<string, number> | null {
  if (!isOver(state)) return null
  return Object.fromEntries(
    state.caps.map((cap) => [cap.id, cap.out || 100_000 - Math.round(Math.hypot(cap.x, cap.y) * 10)]),
  )
}
