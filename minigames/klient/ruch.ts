import { DEAD_MS, INTRO_MS, OPEN_MS, ROLL_MS, place, type Fight } from './logic.ts'

// Ułożenie bossa i gracza w danej chwili. Same liczby z czasu walki, bez pamięci,
// więc zwolnienie czasu zwalnia też każdy ruch.

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, part: number) => a + (b - a) * part
const out = (x: number) => 1 - (1 - clamp(x)) ** 3
/** Dojście z lekkim przestrzeleniem, jak na sprężynie. */
const spring = (x: number) => (x >= 1 ? 1 : 1 - Math.cos(x * 7.5) * (1 - x) ** 2.2)
/** 1 w chwili zdarzenia, potem gaśnie do zera w `ms`. */
export const fade = (now: number, at: number, ms: number) => (now < at ? 0 : clamp(1 - (now - at) / ms))

const REST = 30
/** Ostatnia chwila zamachu, w której młot naprawdę leci. */
const FALL_MS = 95
const JUMP_MS = 470

export interface BossPose {
  /** Kąt młota: 0 w górę, dodatni w prawo. */
  hammer: number
  x: number
  /** Młot rośnie, gdy zbliża się do gracza. */
  reach: number
  y: number
  lean: number
  /** Spłaszczenie: dodatnie w dół, ujemne rozciąga. */
  squash: number
  head: number
  /** Skąd leci młot, gdy zostawia za sobą smugę. */
  smear: number | null
}

export function bossPose(fight: Fight): BossPose {
  const { ms, attack } = fight
  const angry = fight.rageAt !== null
  const breath = Math.sin(ms / (angry ? 190 : 430))
  const pose: BossPose = { hammer: REST + breath * 3, x: 0, reach: 1, y: 0, lean: breath * 1.2, squash: breath * 0.012, head: -breath * 2, smear: null }

  if (fight.won) {
    // Chwieje się, a potem pada jak kłoda i odbija się od podłogi.
    const time = ms - fight.hitAt
    const fall = clamp((time - 420) / 480) ** 2.4
    const bounce = time > 900 ? Math.abs(Math.sin((time - 900) / 95)) * Math.exp(-(time - 900) / 130) * 7 : 0
    return { ...pose, hammer: mix(REST, 120, fall), x: fall * -122, lean: Math.sin(time / 60) * 5 * (1 - fall) + (fall * 84 - bounce) * 2, y: fall * 22 - Math.sin(Math.PI * fall) * 26, head: fall * 14 }
  }

  const land = INTRO_MS * 0.4
  if (ms < land) return { ...pose, y: -520 * (1 - (ms / land) ** 2), squash: -0.12, hammer: 0 }
  pose.squash += fade(ms, land, 420) ** 2 * 0.3 * Math.cos((ms - land) / 45)

  if (fight.rageAt !== null && ms - fight.rageAt < 1100) {
    // Ryk: zbiera się w sobie, a potem prostuje i trzęsie.
    const time = ms - fight.rageAt
    const up = spring(clamp((time - 260) / 420))
    const end = clamp((time - 850) / 250)
    const roar = up * (1 - end)
    return { ...pose, squash: mix(0.16, -0.1, up) * (1 - end), hammer: mix(REST, 0, roar), lean: Math.sin(ms / 16) * 2.4 * roar, head: Math.sin(ms / 21) * 9 * roar, y: -8 * roar }
  }

  if (attack) {
    const { side } = attack
    const left = attack.hit - ms
    const length = attack.hit - attack.at
    const high = side * 38
    const low = side === 0 ? 0 : side * 148
    if (!attack.landed && side === 0) {
      const crouch = out((ms - attack.at) / Math.max(120, length - JUMP_MS))
      if (left > JUMP_MS) return { ...pose, squash: crouch * 0.24, hammer: mix(REST, 0, crouch), y: Math.sin(ms / 17) * crouch, head: crouch * -4 }
      const air = 1 - left / JUMP_MS
      return { ...pose, y: -Math.sin(Math.PI * air ** 0.8) * 330, squash: air < 0.75 ? -0.14 : -0.05, hammer: Math.sin(ms / 40) * 6, head: 0 }
    }
    if (!attack.landed) {
      if (left < FALL_MS) {
        const fall = (1 - left / FALL_MS) ** 2
        const hammer = mix(high, low, fall)
        return { ...pose, hammer, reach: mix(1.12, 1.34, fall), lean: mix(high * -0.3, side * 14, fall), squash: mix(-0.1, 0.08, fall), y: -10 * (1 - fall), head: side * 8 * fall, smear: high }
      }
      const up = attack.second ? out((ms - attack.at) / (length * 0.5)) : spring(clamp((ms - attack.at) / (length * 0.62)))
      const tense = clamp((ms - attack.at) / length) ** 2
      return {
        ...pose,
        hammer: mix(attack.second ? -side * 148 : REST, high, up) + Math.sin(ms / 14) * 2.6 * tense,
        reach: 1 + 0.12 * up,
        lean: -side * 11 * up,
        squash: -0.09 * up,
        y: -10 * up,
        head: side * 7 * up,
      }
    }
    const since = ms - attack.hit
    const hit = fade(ms, attack.hit, 320) ** 2
    if (side === 0) return { ...pose, hammer: mix(0, REST, out((since - 500) / 400)), squash: hit * 0.34 * Math.cos(since / 50) + 0.03, head: Math.sin(since / 90) * 5 * (1 - clamp(since / 900)) }
    // Młot utknął w podłodze: boss szarpie nim, zanim go wyciągnie.
    const free = spring(clamp((since - OPEN_MS * 0.68) / (OPEN_MS * 0.32)))
    const tug = since > 260 && since < OPEN_MS * 0.68 ? Math.max(0, Math.sin(since / 52)) * 3.2 : 0
    return {
      ...pose,
      hammer: mix(low - side * tug, REST, free),
      reach: mix(1.34, 1, free),
      lean: mix(side * (14 - tug), 0, free),
      squash: hit * 0.16 * Math.cos(since / 40) + 0.05 * (1 - free),
      y: 10 * (1 - free),
      head: side * mix(10, 0, free),
      smear: since < 45 ? high : null,
    }
  }
  return pose
}

export interface HeroPose {
  x: number
  y: number
  turn: number
  sx: number
  sy: number
  sword: number
  /** Jak mocno peleryna zostaje w tyle, w bok i w górę. */
  drag: number
  lift: number
  /** Rozmach ciosu od 1 do 0. */
  swing: number
  shadow: number
}

/** Trzy różne ciosy po kolei: z prawej, z lewej i z wyskoku. */
export const blow = (fight: Fight) => (fight.combo - 1) % 3

export function heroPose(fight: Fight): HeroPose {
  const { ms, roll } = fight
  const x = place(fight) * 106
  const breath = Math.sin(ms / 260)
  const weak = fight.stamina < 30
  const pose: HeroPose = { x, y: 0, turn: 0, sx: 1, sy: 1 + breath * (weak ? 0.035 : 0.015), sword: 20, drag: 0, lift: 0, swing: 0, shadow: 1 }

  if (fight.diedAt !== null) {
    const time = ms - fight.diedAt
    const flat = out(time / 110)
    return { ...pose, y: 2, sx: 1 + 0.35 * flat, sy: mix(1, 0.3, flat) + Math.sin(time / 40) * 0.06 * fade(time, 0, 400), sword: 95, shadow: 1 - clamp((time - 500) / 500) }
  }
  if (roll) {
    const part = clamp((ms - roll.at) / ROLL_MS)
    const curl = Math.sin(Math.PI * clamp(part / 0.78))
    return {
      ...pose,
      y: -Math.sin(Math.PI * clamp(part / 0.5)) * 20,
      turn: roll.side * 360 * out(part / 0.78),
      sx: 1 - curl * 0.18,
      sy: 1 - curl * 0.3 + fade(part, 0.78, 0.22) * 0.12 * (part > 0.78 ? 1 : 0),
      drag: -roll.side * (1 - part) * 16,
      sword: 20 + curl * 50,
    }
  }
  const swing = fade(ms, fight.hitAt, 240)
  if (swing > 0) {
    const kind = blow(fight)
    const go = swing > 0.55 ? 1 : swing / 0.55
    const side = kind === 1 ? -1 : 1
    return {
      ...pose,
      x: kind === 2 ? 0 : -side * 16 * go,
      y: -(kind === 2 ? 92 : 56) * go,
      turn: kind === 2 ? 0 : -side * 14 * go,
      sx: 1 - 0.06 * go,
      sy: 1 + 0.1 * go,
      sword: kind === 2 ? mix(20, -8, go) : mix(20, side * -78, go),
      drag: side * 9 * go,
      lift: 14 * go,
      swing,
      shadow: 1 - 0.35 * go,
    }
  }
  return pose
}

/** Czy gracz właśnie wstaje przy ognisku, od 1 do 0. */
export const rising = (fight: Fight) => (fight.deaths === 0 || fight.diedAt !== null ? 0 : fade(fight.ms, fight.nextAt - 1000, 500))
/** Ile ciała już się rozsypało po śmierci. */
export const gone = (fight: Fight) => (fight.diedAt === null ? 0 : clamp((fight.ms - fight.diedAt - 500) / (DEAD_MS * 0.4)))
