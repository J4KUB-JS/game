import { seededRandom } from '../../src/shared/random.ts'

// Taca jest okrągła, a jednostka to jej promień. Środek to 0, 0.
export const GAME_MS = 20_000
/** Stały krok fizyki, żeby szybki i wolny telefon liczyły to samo. */
export const STEP_MS = 5
/** Tyle nie ma szkła po upadku. To cała kara, oprócz przerwanej serii. */
export const DOWN_MS = 1100
/** Z tej odległości szkło zgarnia napiwek. Lider musi podjechać bliżej. */
export const reach = (handicap: number) => 0.27 - handicap * 0.09
/** Co piąty napiwek to banknot, wart trzy razy więcej. */
export const BILL_EVERY = 5

export interface Vector {
  x: number
  y: number
}

export interface Tray {
  ms: number
  at: Vector
  v: Vector
  tilt: Vector
  /** Ile ms zostało do nowego szkła, 0 gdy szkło stoi na tacy. */
  down: number
  /** Numer napiwku, który leży teraz na tacy, i jak długo leży. */
  tip: number
  age: number
  streak: number
  score: number
  falls: number
}

const ZERO: Vector = { x: 0, y: 0 }
export const START: Tray = { ms: 0, at: ZERO, v: ZERO, tilt: ZERO, down: 0, tip: 0, age: 0, streak: 0, score: 0, falls: 0 }

/** Promień tacy. Lider dostaje mniejszą. */
export const edge = (handicap: number) => 1 - handicap * 0.3

export const isBill = (tip: number) => tip % BILL_EVERY === BILL_EVERY - 1

/** Miejsca kolejnych napiwków, te same dla wszystkich. Każdy leży wyraźnie dalej od poprzedniego. */
export function tips(seed: number, count = 60): Vector[] {
  const random = seededRandom(seed)
  const list: Vector[] = []
  let last = ZERO
  while (list.length < count) {
    const angle = random() * 2 * Math.PI
    const far = 0.2 + random() * 0.46
    const next = { x: Math.cos(angle) * far, y: Math.sin(angle) * far }
    if (Math.hypot(next.x - last.x, next.y - last.y) < 0.55) continue
    list.push(next)
    last = next
  }
  return list
}

/** Kołysanie idącego kelnera: kierunek i siła do 1. To samo na każdym telefonie. */
export function sway(seed: number): (ms: number) => Vector {
  const random = seededRandom(seed ^ 0x5eed)
  const wave = (hz: number) => {
    const speed = (hz * (0.85 + random() * 0.3) * 2 * Math.PI) / 1000
    const phase = random() * 2 * Math.PI
    return (ms: number) => Math.sin(ms * speed + phase)
  }
  const [a, b, c, d] = [wave(0.31), wave(0.73), wave(0.37), wave(0.61)]
  return (ms) => ({ x: (a!(ms) + b!(ms)) / 2, y: (c!(ms) + d!(ms)) / 2 })
}

/** Ile wart jest napiwek: szybkość i seria bez upadku podbijają stawkę. */
export function worth(tip: number, age: number, streak: number): number {
  const base = 20 + Math.round(20 * Math.max(0, 1 - age / 2500)) + 5 * Math.min(streak, 8)
  return base * (isBill(tip) ? 3 : 1)
}

/** Jeden krok gry. `push` to wychylenie palca, długość do 1. */
export function step(tray: Tray, push: Vector, shake: Vector, list: Vector[], difficulty: number, handicap: number): Tray {
  const dt = STEP_MS / 1000
  const hard = (difficulty - 1) / 9
  const strength = 0.06 + hard * 0.44
  const ease = Math.min(1, dt * 16)
  const tilt = {
    x: tray.tilt.x + (push.x + shake.x * strength - tray.tilt.x) * ease,
    y: tray.tilt.y + (push.y + shake.y * strength - tray.tilt.y) * ease,
  }
  const next = { ...tray, ms: tray.ms + STEP_MS, age: tray.age + STEP_MS, tilt }

  if (tray.down > 0) return { ...next, down: Math.max(0, tray.down - STEP_MS) }

  // Im trudniej, tym taca jest bardziej śliska.
  const pull = 5 + hard * 5
  const grip = 2.4 - hard * 1.7
  const v = { x: tray.v.x + (tilt.x * pull - tray.v.x * grip) * dt, y: tray.v.y + (tilt.y * pull - tray.v.y * grip) * dt }
  const at = { x: tray.at.x + v.x * dt, y: tray.at.y + v.y * dt }
  const size = edge(handicap)
  if (Math.hypot(at.x, at.y) > size) {
    return { ...next, at: ZERO, v: ZERO, down: DOWN_MS, streak: 0, falls: tray.falls + 1 }
  }
  const tip = list[tray.tip % list.length]!
  if (Math.hypot(at.x - tip.x, at.y - tip.y) < reach(handicap)) {
    const gain = worth(tray.tip, tray.age, tray.streak)
    return { ...next, at, v, tip: tray.tip + 1, age: 0, streak: tray.streak + 1, score: tray.score + gain }
  }
  return { ...next, at, v }
}
