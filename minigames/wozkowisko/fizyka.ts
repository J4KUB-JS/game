import { VM } from './tor.ts'
import type { Aktor, Tor, Wozek } from './typy.ts'

/** Strojenie jazdy, dobrane na prototypie dla średniej trudności. */
export const TUNE = {
  steer: 1.75,
  push: 1.2,
  weight: 11,
  driftIn: 0.66,
  driftHold: 0.08,
  /** Ile prędkości zostaje poza jezdnią. */
  offV: 0.6,
  wall: 1.45,
  /** Sekundy podskoku na wejściu w drift. */
  hop: 0.26,
  /** Sekundy lotu nad garbem i bączka po trafieniu. */
  air: 0.6,
  spin: 1,
  /** Tyle sekund po trafieniu nic mnie nie rusza. */
  safe: 3.5,
}
/** Sekundy driftu na kolejne poziomy. */
export const LEVEL: [number, number, number] = [0.5, 1.05, 1.7]
/** Zryw za poziom driftu: sekundy i prędkość. */
const ZRYW = { 1: [0.6, 72], 2: [1, 76], 3: [1.6, 80] } as const

export type EvTyp = 'drift' | 'level' | 'zoom' | 'pad' | 'jump' | 'land' | 'trick' | 'wall' | 'slip' | 'rocket' | 'lap' | 'finish'

type Zdarz = (typ: EvTyp, n?: number) => void

/** Wózek prowadzony na tym telefonie, z pamięcią, której nikt inny nie potrzebuje. */
export interface Kierowca extends Aktor {
  /** Od ilu sekund kciuk prosi o drift. Ujemne: chwila przerwy po poprzednim. */
  hold: number
  /** Od ilu sekund kciuk puścił drift i od ilu drift jedzie bez zakrętu. */
  ease: number
  out: number
  /** Sekundy poza jezdnią. */
  offT: number
  /** Skręt w chwili wybicia. */
  kick: number
  /** Sekundy do następnego uderzenia w bandę i w wózek. */
  wallT: number
  bumpT: number
}

const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x))

export function poziom(charge: number): 0 | 1 | 2 | 3 {
  return charge > LEVEL[2] ? 3 : charge > LEVEL[1] ? 2 : charge > LEVEL[0] ? 1 : 0
}

export function nowyKierowca(w: Wozek, name: string, me: boolean): Kierowca {
  return {
    ...w,
    name,
    me,
    lean: 0,
    hop: 0,
    off: false,
    place: 1,
    trick: 0,
    hold: 0,
    ease: 0,
    out: 0,
    offT: 0,
    kick: 0,
    wallT: 0,
    bumpT: 0,
  }
}

/** Zryw na `s` sekund. Słabszy nie skraca mocniejszego. */
export function zryw(k: Wozek, s: number, top: number) {
  k.top = k.boost > 0 ? Math.max(k.top, top) : top
  k.boost = Math.max(k.boost, s)
}

/** Start rakietowy, `q` od 0 do 1: jak dobrze trafiony kciuk. */
export function rakieta(k: Kierowca, q: number) {
  if (k.done) return
  k.v = Math.max(k.v, VM * 0.35 * q)
  zryw(k, 0.35 + 0.55 * q, 76)
}

/** Trafienie: bączek. false, gdy nic go teraz nie rusza. */
export function traf(k: Kierowca): boolean {
  if (k.safe > 0 || k.done) return false
  k.spin = 1
  k.safe = TUNE.safe
  k.drift = 0
  k.charge = 0
  k.boost = 0
  return true
}

/** Odpycha tylko `k`, bo drugi wózek liczy ktoś inny. true: zderzenie, które warto poczuć. */
export function odepchnij(k: Kierowca, inny: Aktor, dt: number): boolean {
  const dx = inny.x - k.x
  const near = Math.abs(dx)
  if (Math.abs(inny.d - k.d) >= 1.7 || near >= 0.4) return false
  const side = dx < 0 ? -1 : 1
  k.x = clamp(k.x - (0.4 - near) * side * Math.min(1, dt * 9), -TUNE.wall, TUNE.wall)
  const rush = Math.abs(inny.vx - k.vx) > 0.35 || Math.abs(inny.v - k.v) > 6
  if (k.d < inny.d && k.v > inny.v && near < 0.25) k.v += (inny.v - k.v) * Math.min(1, dt * 3)
  if (!rush || near >= 0.36 || k.bumpT > 0) return false
  k.bumpT = 1.1
  k.vx -= side * 0.4
  return true
}

function puscDrift(k: Kierowca, level: 0 | 1 | 2 | 3, zdarz: Zdarz) {
  k.drift = 0
  k.hold = -0.12
  k.charge = 0
  k.ease = 0
  k.out = 0
  if (!level) return
  const [s, top] = ZRYW[level]
  zryw(k, s, top)
  zdarz('zoom', level)
}

/** Kciuk na drift i boczną prędkość. Zwraca ją razem z tym, ile hamuje ostry skręt bez driftu. */
function kieruj(k: Kierowca, dt: number, steer: number, c: number, ahead: number, push: number, load: number, zdarz: Zdarz) {
  k.steer += (steer - k.steer) * Math.min(1, dt * 18)
  const s = k.steer
  const a = Math.abs(s)
  const dir = Math.sign(s)
  if (k.air > 0) {
    if (Math.abs(s - k.kick) > 0.45) k.trick = 1
    return { side: s * 0.5, slow: 1 }
  }

  // Zakręt tuż przed wózkiem liczy się tak samo jak ten pod nim, żeby drift można było zacząć na wejściu.
  const curve = Math.abs(ahead) > Math.abs(c) ? ahead : c
  if (!k.drift) {
    const ask = a > TUNE.driftIn && Math.abs(curve) > 0.9 && dir === Math.sign(curve) && k.v > VM * 0.5 && k.offT < 0.2
    k.hold = k.hold < 0 ? Math.min(0, k.hold + dt) : ask ? k.hold + dt : 0
    if (k.hold > TUNE.driftHold) {
      k.drift = dir
      k.charge = 0
      k.ease = 0
      k.out = 0
      k.hop = TUNE.hop
      zdarz('drift')
    }
  } else {
    const into = s * k.drift
    const was = poziom(k.charge)
    const bend = Math.max(c * k.drift, curve * k.drift)
    if (bend > 0.6) k.charge += dt * load * (0.85 + 0.3 * clamp(into))
    const level = poziom(k.charge)
    if (level > was) zdarz('level', level)
    k.ease = into < 0.12 ? k.ease + dt : 0
    k.out = bend < 0.5 ? k.out + dt : 0
    // Koniec: kciuk prosto (z chwilą łaski), kontra, albo zakręt dawno minął.
    if (k.ease > 0.07 || into < -0.25 || k.out > 0.45) puscDrift(k, level, zdarz)
    else if (k.offT > 0.3) puscDrift(k, Math.max(0, level - 1) as 0 | 1 | 2, zdarz)
  }

  const grip = Math.min(1, k.v / 28)
  if (!k.drift) return { side: TUNE.steer * s * grip, slow: a > 0.55 && Math.abs(c) > 1 ? 1 - 0.07 * a : 1 }
  const into = clamp(s * k.drift)
  const inner = k.x * k.drift
  let net = -0.42 + 1.28 * into
  // Przy wewnętrznej krawędzi drift sam się prostuje.
  if (net > 0 && inner > 0.66) net *= clamp((0.98 - inner) / 0.32)
  return { side: k.drift * (net + 0.9 * Math.max(0, push * k.drift)) * grip, slow: 1 }
}

/**
 * Jeden krok własnego wózka. `hard` to trudność 1-10, `handicap` od 0 do 1.
 * Metę ogłasza raz; `done` ustawia ten, kto zna czas wyścigu, a wózek toczy się dalej sam.
 */
export function jedz(tor: Tor, k: Kierowca, dt: number, steer: number, opcje: { hard: number; handicap: number }, zdarz: Zdarz) {
  const hard = clamp((opcje.hard - 1) / 9)
  const handicap = clamp(opcje.handicap)
  const end = tor.N * tor.LAPS
  const over = k.done > 0 || k.d >= end
  const c = tor.at(k.d).c
  const old = k.d

  k.safe = Math.max(0, k.safe - dt)
  k.boost = Math.max(0, k.boost - dt)
  k.wallT = Math.max(0, k.wallT - dt)
  k.bumpT = Math.max(0, k.bumpT - dt)
  k.hop = Math.max(0, k.hop - dt)
  if (k.air > 0) {
    k.air = Math.max(0, k.air - dt)
    k.hop = (TUNE.hop * k.air) / TUNE.air
    if (!k.air) {
      if (k.trick) zryw(k, 0.6, 75)
      zdarz(k.trick ? 'trick' : 'land')
    }
  }

  if (k.spin > 0) {
    k.spin = Math.max(0, k.spin - dt / TUNE.spin)
    k.v += (VM * 0.42 - k.v) * Math.min(1, dt * 6)
    k.vx *= 1 - Math.min(1, dt * 5)
  } else {
    const pace = Math.min(1.15, k.v / VM)
    // Siła wyrzucająca z zakrętu: na średniej trudności jak w prototypie.
    const push = (c / 4) * TUNE.push * (0.72 + 0.32 * hard + 0.5 * hard ** 2) * (1 + 0.3 * handicap) * pace * pace
    let want = VM
    let side: number
    if (over) {
      k.drift = 0
      side = clamp((clamp(k.x, -0.6, 0.6) - k.x) * 3.2, -0.95, 0.95)
      k.steer += (clamp(c * 0.22, -1, 1) - k.steer) * Math.min(1, dt * 7)
    } else {
      const thumb = kieruj(k, dt, steer, c, tor.at(k.d + 5).c, push, 1 / (0.85 + 0.3 * hard), zdarz)
      want *= thumb.slow
      side = thumb.side - (k.air > 0 ? 0 : push)
      // Na prostej pobocze samo podpowiada powrót na jezdnię.
      if (Math.abs(k.x) > 1.05 && Math.abs(push) < 0.25) side -= Math.sign(k.x) * 0.4
    }
    k.vx += (side - k.vx) * Math.min(1, dt * (k.air > 0 ? 3 : TUNE.weight))
    k.off = Math.abs(k.x) > 1.05 && k.air <= 0
    k.offT = k.off ? k.offT + dt : 0
    if (k.boost > 0) want = Math.max(want, k.top)
    if (k.off) want *= k.boost > 0 ? 0.88 : (TUNE.offV + 0.12 - 0.24 * hard) * (Math.abs(k.x) > 1.25 ? 0.8 : 1)
    want = over ? VM * 0.6 : want * (1 - 0.05 * handicap)
    const speedUp = k.boost > 0 ? 7 : k.v < VM * 0.8 ? 2.6 : 1.7
    k.v += (want - k.v) * Math.min(1, dt * (want > k.v ? speedUp : k.off ? 3 : 1.5))
  }

  k.x += k.vx * dt
  if (Math.abs(k.x) > TUNE.wall) {
    const edge = Math.sign(k.x)
    k.x = edge * TUNE.wall
    k.vx = -edge * 0.7
    if (!k.wallT) {
      k.v *= 0.82
      k.wallT = 0.5
      zdarz('wall')
    }
  }
  // Wewnętrzna jest odrobinę krótsza.
  k.d += k.v * dt * (1 + clamp(c * k.x, -3, 3) * 0.007)
  const lean = k.drift ? k.drift * (0.75 + 0.35 * clamp(k.steer * k.drift)) : k.steer * 0.45
  k.lean += (lean - k.lean) * Math.min(1, dt * 9)
  if (over) return

  const passed = (d: number) => tor.gap(old, d) < 0 && tor.gap(k.d, d) >= 0
  if (k.air <= 0 && k.spin <= 0 && k.v > VM * 0.6 && tor.JUMP.some(passed)) {
    if (k.drift) puscDrift(k, poziom(k.charge), zdarz)
    k.air = TUNE.air
    k.kick = k.steer
    k.trick = 0
    zdarz('jump')
  }
  if (k.air <= 0 && tor.PAD.some(([d, x]) => passed(d) && Math.abs(k.x - x) < 0.36)) {
    zryw(k, 0.7, 77)
    zdarz('pad')
  }
  if (k.d >= end) {
    k.drift = 0
    zdarz('finish')
  } else if (old > 0 && Math.floor(old / tor.N) < Math.floor(k.d / tor.N)) zdarz('lap')
}
