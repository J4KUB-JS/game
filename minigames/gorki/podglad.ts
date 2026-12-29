import { mix, round3 } from '../../src/shared/tasma.ts'
import { STEP_MS, type Pedals, type Ride } from './logic.ts'

/** Obraz dla widzów: sama jazda i wciśnięte pedały. Trasa wynika z `seed`. */
export interface Frame extends Pedals {
  ms: number
  ride: Ride
}

export function toFrame(ride: Ride, { gas, brake }: Pedals): Frame {
  const small = { ...ride }
  for (const key of ['x', 'y', 'vx', 'vy', 'angle', 'spin', 'roll', 'rear', 'front', 'air', 'crash', 'stuck', 'best'] as const) {
    small[key] = round3(ride[key])
  }
  return { ms: Math.round(ride.steps * STEP_MS), ride: small, gas, brake }
}

/** Jazda pomiędzy dwoma obrazami. Zdarzenia (kapsle, lądowania, dachowanie) przychodzą razem z drugim. */
export function between(a: Ride, b: Ride, t: number): Ride {
  const turn = Math.atan2(Math.sin(b.angle - a.angle), Math.cos(b.angle - a.angle))
  const ride = { ...a, angle: a.angle + turn * t }
  for (const key of ['x', 'y', 'vx', 'vy', 'roll', 'rear', 'front', 'best'] as const) ride[key] = mix(a[key], b[key], t)
  return ride
}
