import { mix, round3 } from '../../src/shared/tasma.ts'
import type { Tray, Vector } from './logic.ts'

/** Obraz dla widzów. Napiwki wynikają z `seed`, a napisy, konfetti i upadki z różnicy między tacami. */
export interface Frame {
  ms: number
  tray: Tray
  /** Gracz dotknął już ekranu, więc podpowiedź znika. */
  touched: boolean
  /** Drążek: środek jako część szerokości i wysokości pola, bo telefon widza ma inny ekran. */
  stick: { from: Vector; push: Vector } | null
}

const round = ({ x, y }: Vector): Vector => ({ x: round3(x), y: round3(y) })

export const toFrame = (tray: Tray, touched: boolean, stick: Frame['stick']): Frame => ({
  ms: tray.ms,
  tray: { ...tray, at: round(tray.at), v: round(tray.v), tilt: round(tray.tilt) },
  touched,
  stick: stick && { from: round(stick.from), push: round(stick.push) },
})

const blend = (a: Vector, b: Vector, t: number): Vector => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) })

/** Taca pomiędzy dwoma obrazami. Zdarzenia przychodzą razem z drugim, a spadający kufel nie wraca na środek. */
export const between = (a: Tray, b: Tray, t: number): Tray => ({
  ...a,
  ms: mix(a.ms, b.ms, t),
  tilt: blend(a.tilt, b.tilt, t),
  ...(a.falls === b.falls && { at: blend(a.at, b.at, t), v: blend(a.v, b.v, t) }),
})
