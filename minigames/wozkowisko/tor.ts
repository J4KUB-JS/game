import { seededRandom } from '../../src/shared/random.ts'
import type { Tor } from './typy.ts'

/** Długość odcinka toru w jednostkach świata. */
export const SEG = 200
/** Zwykła prędkość w odcinkach na sekundę. */
export const VM = 60
/** Boki, na których w każdym rzędzie leżą torby. */
export const BOKI = [-0.66, -0.22, 0.22, 0.66]

const LAPS = 2
const BOX = [86, 332, 590, 816]
const PAD: [number, number][] = [
  [186, 0.45],
  [408, -0.5],
  [572, 0.5],
  [766, -0.45],
]

const ease = (a: number, b: number, t: number) => a + (b - a) * (0.5 - Math.cos(t * Math.PI) / 2)

function zbuduj(side: 1 | -1): Tor {
  const T: Tor['T'] = []
  const JUMP: number[] = []
  let y = 0
  /** Wejście w zakręt, środek i wyjście (w odcinkach), siła zakrętu i zmiana wysokości. */
  const add = (enter: number, hold: number, leave: number, curve: number, rise = 0) => {
    const n = enter + hold + leave
    const from = y
    for (let i = 0; i < n; i++) {
      const c = i < enter ? ease(0, curve, i / enter) : i < enter + hold ? curve : ease(curve, 0, (i - enter - hold) / leave)
      T.push({ c: c * side + 0, y: ease(from, from + rise, i / n) })
    }
    y += rise
  }
  add(25, 10, 25, 0) // start
  add(24, 62, 24, 2.4) // długi łuk
  add(8, 12, 8, 0, 350)
  add(24, 84, 24, -3, 200) // podjazd i ciasny zakręt
  add(8, 16, 8, 0, 350)
  JUMP.push(T.length)
  add(12, 28, 10, 0, -900) // garb: skok
  add(18, 46, 18, 2.7)
  add(18, 46, 18, -2.7) // esy
  add(14, 20, 14, 0, 420)
  add(24, 116, 24, 3.6, -420) // nawrót
  add(12, 26, 12, 0)
  add(24, 54, 24, -2.1)
  add(16, 44, 16, 0)

  const N = T.length
  const wrap = (d: number) => ((d % N) + N) % N
  return {
    T,
    N,
    LAPS,
    BOX,
    PAD: PAD.map(([d, x]) => [d, x * side]),
    JUMP,
    wrap,
    at: (d) => T[wrap(Math.floor(d))]!,
    gap(a, b) {
      const g = wrap(a - b)
      return g > N / 2 ? g - N : g
    },
  }
}

// Są tylko dwa tory: zwykły i jego lustrzane odbicie.
const tory: { lewy?: Tor; prawy?: Tor } = {}

export function torOf(seed: number): Tor {
  return seededRandom(seed)() < 0.5 ? (tory.lewy ??= zbuduj(-1)) : (tory.prawy ??= zbuduj(1))
}
