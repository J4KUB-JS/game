import { seededRandom } from '../../src/shared/random.ts'

// Walka liczy się stałym krokiem, żeby szybki i wolny telefon dawały to samo.
export const STEP_MS = 5
/** Tyle trwa walka na zegarze ściennym, razem z wejściem bossa. */
export const FIGHT_MS = 26_000
/** Wejście bossa. Jeszcze nie bije, ale jego już można. */
export const INTRO_MS = 1300
export const DURATION_MS = 30_500
/** Kto stracił czas przez zablokowany telefon, oddaje to, co ma, zanim szkielet go zamknie. */
export const LIMIT_MS = DURATION_MS - 1000

/** Poniżej tej części życia boss wpada w szał, a dusze liczą się podwójnie. */
export const RAGE_AT = 0.4
export const HIT_COST = 13
export const ROLL_COST = 30
/** Szybciej bić się nie da. Stuknięcie w tym czasie czeka w kolejce. */
const HIT_GAP_MS = 130
/** Przerwa dłuższa niż ta kończy serię ciosów. */
const COMBO_MS = 900
/** Tyle czeka na swoją kolej ruch zrobiony ciut za wcześnie. */
const QUEUE_MS = 220
export const ROLL_MS = 560
/** Tyle po idealnym uniku czeka cios krytyczny. */
const RIPOSTE_MS = 1300
/** Po ciosie boss wyciąga młot z podłogi i jest odsłonięty. */
export const OPEN_MS = 950
const AGAIN_MS = 230
export const DEAD_MS = 1800
export const WIN_BONUS = 500
/** Tyle dusz wypada po śmierci. Reszta jest bezpieczna, więc jeden błąd nie kasuje całej walki. */
export const DROP = 0.3
/** Każdy unik podnosi mnożnik dusz o pół, idealny o jeden, a śmierć go zeruje. */
export const MAX_BOOST = 3

/** Strona, w którą wali młot: -1 lewa, 1 prawa. 0 to skok na środek, przed którym można uciec w obie strony. */
export type Side = -1 | 0 | 1

export interface Swing {
  side: Side
  /** Długość zamachu. */
  wind: number
  /** Przerwa przed zamachem. */
  gap: number
  /** Ile boss przetrzymuje zamach, żeby gracz uciekł za wcześnie. */
  hold: number
  /** Od razu po ciosie wali jeszcze raz, w drugą stronę. */
  double: boolean
}

/** Te same ciosy w tej samej kolejności na każdym telefonie. */
export function plan(seed: number, difficulty: number): Swing[] {
  const random = seededRandom(seed)
  const hard = (difficulty - 1) / 9
  return Array.from({ length: 40 }, (_, i) => {
    const [a, b, c, d, e, f] = Array.from({ length: 6 }, random) as [number, number, number, number, number, number]
    // Pierwsze dwa ciosy uczą: zawsze w bok, bez sztuczek.
    const jump = i > 1 && a < 0.25
    const wind = (1250 - hard * 740) * (0.92 + c * 0.16)
    return {
      side: jump ? 0 : b < 0.5 ? -1 : 1,
      wind: jump ? Math.max(850, wind) : wind,
      gap: 950 - hard * 450 + d * 600,
      hold: i > 1 && !jump && difficulty >= 3 && e < 0.15 + hard * 0.25 ? 420 : 0,
      double: i > 1 && !jump && difficulty >= 6 && f < 0.1 + hard * 0.45,
    }
  })
}

export interface Attack {
  side: Side
  at: number
  /** Chwila uderzenia. */
  hit: number
  second: boolean
  landed: boolean
}

export type Event =
  | { type: 'enter' | 'glint' | 'dodge' | 'perfect' | 'rage' | 'tired' | 'rise' | 'end' }
  | { type: 'wind' | 'slam'; side: Side; second: boolean }
  | { type: 'hit'; gain: number; combo: number; kind: 'plain' | 'open' | 'crit' }
  | { type: 'back'; gain: number }
  | { type: 'roll'; side: Side }
  | { type: 'die'; left: number; gone: number; tired: boolean }
  | { type: 'win'; gain: number }

type Move = 'hit' | -1 | 1

export interface Fight {
  /** Zegar ścienny. Do niego liczy się koniec walki. */
  clock: number
  /** Czas walki. Zwalnia przy ciosach i po idealnym uniku. */
  ms: number
  freeze: number
  slow: number
  hp: number
  stamina: number
  /** Pełna kondycja. Lider ma mniejszą. */
  max: number
  rules: Rules
  souls: number
  /** Dusze, które leżą na ziemi. */
  lost: number
  combo: number
  hits: number
  hitAt: number
  usedAt: number
  roll: { side: -1 | 1; at: number } | null
  queue: { move: Move; at: number } | null
  diedAt: number | null
  deaths: number
  dodges: number
  /** Mnożnik dusz, od 1 do MAX_BOOST. */
  boost: number
  swing: number
  attack: Attack | null
  nextAt: number
  riposte: number
  rageAt: number | null
  overAt: number | null
  won: boolean
  /** Co się właśnie stało. Ekran zamienia to na dźwięki i efekty, a potem czyści. */
  events: Event[]
}

/** Co zmienia trudność poza samymi ciosami. */
export interface Rules {
  /** Życie bossa. */
  hp: number
  /** Do tej chwili turlania gracz jest poza zasięgiem. Im krócej, tym dokładniej trzeba wymierzyć. */
  away: number
  /** Unik zaczęty tak późno przed ciosem jest idealny. */
  perfect: number
}
export const rules = (difficulty: number): Rules => {
  const hard = (difficulty - 1) / 9
  return { hp: Math.round(46 + hard * 22), away: 440 - hard * 170, perfect: 230 - hard * 90 }
}

export function start(difficulty: number, handicap: number): Fight {
  const max = 100 - handicap * 35
  const set = rules(difficulty)
  return {
    clock: 0,
    ms: 0,
    freeze: 0,
    slow: 0,
    hp: set.hp,
    stamina: max,
    max,
    rules: set,
    souls: 0,
    lost: 0,
    combo: 0,
    hits: 0,
    hitAt: -9999,
    usedAt: -9999,
    roll: null,
    queue: null,
    diedAt: null,
    deaths: 0,
    dodges: 0,
    boost: 1,
    swing: 0,
    attack: null,
    nextAt: INTRO_MS + 500,
    riposte: 0,
    rageAt: null,
    overAt: null,
    won: false,
    events: [],
  }
}

/** Gdzie jest gracz: 0 na środku, -1 i 1 to pełny odskok. */
export function place(fight: Fight): number {
  if (!fight.roll) return 0
  const ms = fight.ms - fight.roll.at
  const { away } = fight.rules
  const out = ms < 120 ? 1 - (1 - ms / 120) ** 3 : ms < away ? 1 : Math.max(0, 1 - (ms - away) / (ROLL_MS - away)) ** 2
  return fight.roll.side * out
}

export const isSafe = (side: Side, at: number) => (side === 0 ? Math.abs(at) > 0.55 : at * -side > 0.55)
export const isOpen = (fight: Fight) => fight.attack?.landed === true
/** Szał podwaja dusze, odsłonięty boss też. Krytyczny po idealnym uniku liczy się poczwórnie. */
export function worth(combo: number, kind: 'plain' | 'open' | 'crit', rage: boolean): number {
  return (10 + Math.min(combo - 1, 8) * 5) * { plain: 1, open: 2, crit: 4 }[kind] * (rage ? 2 : 1)
}

const free = (fight: Fight) => fight.diedAt === null && fight.overAt === null

/** Ruch gracza. Zrobiony w trakcie turlania albo ciosu poczeka chwilę na swoją kolej. */
export function act(fight: Fight, move: Move): Fight {
  if (!free(fight)) return fight
  if (fight.roll || (move === 'hit' && fight.ms - fight.hitAt < HIT_GAP_MS)) return { ...fight, queue: { move, at: fight.ms } }
  if (fight.stamina < (move === 'hit' ? HIT_COST : ROLL_COST)) return { ...fight, events: [...fight.events, { type: 'tired' }] }
  return move === 'hit' ? hit(fight) : dash(fight, move)
}

function dash(fight: Fight, side: -1 | 1): Fight {
  return {
    ...fight,
    stamina: fight.stamina - ROLL_COST,
    usedAt: fight.ms,
    roll: { side, at: fight.ms },
    events: [...fight.events, { type: 'roll', side }],
  }
}

function hit(fight: Fight): Fight {
  const { ms } = fight
  const kind = ms < fight.riposte ? 'crit' : isOpen(fight) ? 'open' : 'plain'
  const combo = ms - fight.hitAt < COMBO_MS ? fight.combo + 1 : 1
  const gain = Math.round(worth(combo, kind, fight.rageAt !== null) * fight.boost)
  const events: Event[] = [...fight.events, { type: 'hit', gain, combo, kind }]
  const next: Fight = {
    ...fight,
    events,
    combo,
    hits: fight.hits + 1,
    hitAt: ms,
    usedAt: ms,
    stamina: fight.stamina - HIT_COST,
    hp: Math.max(0, fight.hp - { plain: 1, open: 2, crit: 5 }[kind]),
    souls: fight.souls + gain + fight.lost,
    lost: 0,
    riposte: 0,
    // Zatrzymanie w chwili ciosu daje mu ciężar.
    freeze: { plain: 35, open: 55, crit: 170 }[kind],
  }
  if (fight.lost) events.push({ type: 'back', gain: fight.lost })
  if (next.hp === 0) {
    // Wcześniejsza wygrana nie może się nie opłacać: reszta czasu też jest coś warta.
    const bonus = WIN_BONUS + Math.max(0, Math.round((FIGHT_MS - fight.clock) / 100) * 10)
    events.push({ type: 'win', gain: bonus })
    return { ...next, souls: next.souls + bonus, won: true, overAt: fight.clock, attack: null, freeze: 420, slow: 700 }
  }
  if (fight.rageAt === null && next.hp <= fight.rules.hp * RAGE_AT) {
    events.push({ type: 'rage' })
    return { ...next, rageAt: ms, attack: null, nextAt: ms + 1500, freeze: 120 }
  }
  return next
}

/** Młot spada: gracz uciekł albo ginie. */
function land(fight: Fight, attack: Attack): Fight {
  const events: Event[] = [...fight.events, { type: 'slam', side: attack.side, second: attack.second }]
  const next: Fight = { ...fight, events, attack: { ...attack, landed: true } }
  if (isSafe(attack.side, place(fight))) {
    const perfect = fight.ms - fight.roll!.at <= fight.rules.perfect
    events.push({ type: perfect ? 'perfect' : 'dodge' })
    return {
      ...next,
      dodges: fight.dodges + 1,
      boost: Math.min(MAX_BOOST, fight.boost + (perfect ? 1 : 0.5)),
      stamina: Math.min(fight.max, fight.stamina + (perfect ? 40 : 12)),
      riposte: perfect ? fight.ms + RIPOSTE_MS : 0,
      slow: perfect ? 480 : 0,
    }
  }
  const left = Math.round(fight.souls * DROP)
  events.push({ type: 'die', left, gone: fight.lost, tired: !fight.roll && fight.stamina < ROLL_COST })
  return {
    ...next,
    diedAt: fight.ms,
    deaths: fight.deaths + 1,
    souls: fight.souls - left,
    lost: left,
    boost: 1,
    combo: 0,
    roll: null,
    queue: null,
    riposte: 0,
    // Boss korzysta z okazji i dolewa sobie do kufla.
    hp: Math.min(fight.rules.hp, fight.hp + 8),
    slow: 350,
  }
}

/** Jeden krok, STEP_MS zegara ściennego. */
export function step(before: Fight, swings: Swing[]): Fight {
  const speed = before.freeze > 0 ? 0.04 : before.slow > 0 ? 0.3 : 1
  const dt = STEP_MS * speed
  let fight: Fight = {
    ...before,
    clock: before.clock + STEP_MS,
    ms: before.ms + dt,
    freeze: Math.max(0, before.freeze - STEP_MS),
    slow: before.freeze > 0 ? before.slow : Math.max(0, before.slow - STEP_MS),
  }
  if (before.ms < INTRO_MS * 0.4 && fight.ms >= INTRO_MS * 0.4) fight.events = [...fight.events, { type: 'enter' }]
  if (fight.roll && fight.ms - fight.roll.at >= ROLL_MS) fight.roll = null
  if (fight.overAt !== null) return fight
  if (fight.clock >= FIGHT_MS) return { ...fight, overAt: fight.clock, attack: null, diedAt: null, events: [...fight.events, { type: 'end' }] }

  if (fight.diedAt !== null) {
    if (fight.ms - fight.diedAt < DEAD_MS) return fight
    return { ...fight, diedAt: null, attack: null, stamina: fight.max * 0.5, nextAt: fight.ms + 1000, events: [...fight.events, { type: 'rise' }] }
  }

  const rest = fight.ms - fight.usedAt
  if (rest > 280) fight.stamina = Math.min(fight.max, fight.stamina + (rest > 700 ? 48 : 30) * (dt / 1000))
  if (fight.queue) {
    const { move, at } = fight.queue
    if (fight.ms - at > QUEUE_MS) fight.queue = null
    else if (!fight.roll && (move !== 'hit' || fight.ms - fight.hitAt >= HIT_GAP_MS)) fight = act({ ...fight, queue: null }, move)
  }
  if (!free(fight)) return fight

  const rage = fight.rageAt === null ? 1 : 0.8
  const swing = swings[fight.swing % swings.length]!
  const { attack } = fight
  if (!attack) {
    if (fight.ms < fight.nextAt) return fight
    const hit = fight.ms + (swing.side === 0 ? swing.wind : swing.wind * rage) + swing.hold
    return {
      ...fight,
      attack: { side: swing.side, at: fight.ms, hit, second: false, landed: false },
      events: [...fight.events, { type: 'wind', side: swing.side, second: false }],
    }
  }
  if (!attack.landed) {
    if (before.ms < attack.hit - GLINT_MS && fight.ms >= attack.hit - GLINT_MS) fight.events = [...fight.events, { type: 'glint' }]
    return fight.ms >= attack.hit ? land(fight, attack) : fight
  }
  if (swing.double && !attack.second) {
    if (fight.ms < attack.hit + AGAIN_MS) return fight
    const side = -attack.side as Side
    return {
      ...fight,
      attack: { side, at: fight.ms, hit: fight.ms + Math.max(430, swing.wind * 0.65 * rage), second: true, landed: false },
      events: [...fight.events, { type: 'wind', side, second: true }],
    }
  }
  if (fight.ms < attack.hit + OPEN_MS) return fight
  const next = swings[(fight.swing + 1) % swings.length]!
  return { ...fight, attack: null, swing: fight.swing + 1, nextAt: fight.ms + next.gap * (rage === 1 ? 1 : 0.65) }
}

/** Młot błyska na chwilę przed ciosem. To znak do uniku. */
export const GLINT_MS = 260
