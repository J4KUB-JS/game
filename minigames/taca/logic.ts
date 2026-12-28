import { seededRandom } from '../../src/shared/random.ts'

/** Tyle trzeba wytrzymać. Zapas do `durationMs` jest na pokazanie wyniku. */
export const GAME_MS = 20_000
/** Stały krok fizyki, żeby szybki i wolny telefon liczyły to samo. */
export const STEP_MS = 5

export interface Tray {
  ms: number
  /** Miejsce szkła: 0 to środek, -1 i 1 to brzegi pełnej tacy. */
  x: number
  v: number
  tilt: number
  /** Suma odległości od środka, do rozstrzygania remisów. */
  drift: number
  fallen: boolean
}

export const START: Tray = { ms: 0, x: 0, v: 0, tilt: 0, drift: 0, fallen: false }

/** Strefa na środku tacy. Szkło trzymane w niej buduje serię. */
export const CENTER = 0.2

/** Połowa szerokości tacy. Lider dostaje mniejszą. */
export function edge(handicap: number): number {
  return 1 - handicap * 0.4
}

/** Chwianie ręki kelnera, od -1 do 1. To samo na każdym telefonie. */
export function wobble(seed: number): (ms: number) => number {
  const random = seededRandom(seed)
  const waves = [0.23, 0.41, 0.67].map((hz) => ({
    speed: (hz * (0.85 + random() * 0.3) * 2 * Math.PI) / 1000,
    phase: random() * 2 * Math.PI,
  }))
  return (ms) => waves.reduce((sum, { speed, phase }) => sum + Math.sin(ms * speed + phase), 0) / waves.length
}

/** Jeden krok fizyki. `push` to palec: -1 to lewy brzeg ekranu, 1 to prawy. */
export function step(tray: Tray, push: number, shake: number, difficulty: number, handicap: number): Tray {
  const dt = STEP_MS / 1000
  const hard = (difficulty - 1) / 9
  // Chwianie rośnie przez całą grę, a szkło samo przeważa tacę na swoją stronę.
  const strength = (0.3 + hard * 0.75) * (0.6 + (0.6 * tray.ms) / GAME_MS)
  const target = push + shake * strength + tray.x * (0.25 + hard * 0.3)
  const tilt = tray.tilt + (target - tray.tilt) * Math.min(1, dt * 14)
  const v = tray.v + (tilt * (2 + hard * 3.5) - tray.v * 0.9) * dt
  const x = tray.x + v * dt
  return {
    ms: tray.ms + STEP_MS,
    x,
    v,
    tilt,
    drift: tray.drift + Math.abs(x) * STEP_MS,
    fallen: Math.abs(x) > edge(handicap),
  }
}

/**
 * Setne sekundy utrzymania. Kto wytrzyma całość, dostaje do 1000 premii za trzymanie szkła
 * przy środku, żeby dobrzy gracze nie remisowali.
 */
export function points(tray: Tray): number {
  const time = Math.floor(Math.min(tray.ms, GAME_MS) / 10)
  if (tray.fallen) return time
  return time + Math.round(1000 * Math.max(0, 1 - tray.drift / GAME_MS))
}
