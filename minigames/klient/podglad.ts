import { INTRO_MS, start, type Event, type Fight } from './logic.ts'
import { clamp, mix } from './ruch.ts'

// Podgląd dla widza. Obraz to tylko te pola walki, które widać i które różnią się od jej początku.
// Kurz, iskry i napisy widz robi sam, z tego, co zmieniło się między obrazami.

type Hit = Extract<Event, { type: 'hit' }>
/** To, co grający wie ze zdarzeń, a czego nie ma w stanie walki. */
export interface Extra {
  /** Ostatni cios. */
  gain: number
  kind: Hit['kind']
  /** Ile razy zabrakło kondycji. */
  weak: number
  /** Ostatnia śmierć: zabrakło kondycji na unik, przepadły leżące dusze. */
  tired: boolean
  gone: boolean
}
export const NOTHING: Extra = { gain: 0, kind: 'plain', weak: 0, tired: false, gone: false }
export type Seen = Fight & Extra

const KEYS = [
  'clock', 'ms', 'slow', 'hp', 'stamina', 'max', 'souls', 'lost', 'combo', 'hits', 'hitAt', 'roll', 'diedAt', 'deaths', 'dodges',
  'boost', 'swing', 'attack', 'nextAt', 'riposte', 'rageAt', 'overAt', 'won', 'gain', 'kind', 'weak', 'tired', 'gone',
] as const satisfies (keyof Seen)[]
export type Obraz = Partial<Pick<Seen, (typeof KEYS)[number]>>

const begin = (difficulty: number): Seen => ({ ...start(difficulty, 0), ...NOTHING })
const FIRST = begin(1)
const short = (value: unknown): unknown =>
  typeof value === 'number'
    ? Math.round(value * 10) / 10
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([name, part]) => [name, short(part)]))
      : value

export function pack(fight: Fight, extra: Extra): Obraz {
  const all: Seen = { ...fight, ...extra }
  // Życie bossa zależy od trudności, więc idzie zawsze.
  return Object.fromEntries(KEYS.filter((key) => key === 'hp' || all[key] !== FIRST[key]).map((key) => [key, short(all[key])]))
}

export const unpack = (image: Obraz, difficulty: number): Seen => ({ ...begin(difficulty), ...image })

/** Ostatnia chwila, od której obraz mówi prawdę: późniejszego ciosu albo uniku nie wolno pokazać za wcześnie. */
const moment = ({ hitAt, roll, attack, diedAt, rageAt }: Seen) =>
  Math.max(hitAt, roll?.at ?? 0, attack ? (attack.landed ? attack.hit : attack.at) : 0, diedAt ?? 0, rageAt ?? 0)

/** Walka w chwili `clock` zegara ściennego. `images` idą od najstarszego i jest co najmniej jeden. */
export function watch(images: Seen[], clock: number): Seen {
  const found = images.findIndex((image) => image.clock >= clock)
  const at = found < 0 ? images.length - 1 : found
  const after = images[at]!
  const before = images[at - 1] ?? after
  const part = after === before ? 1 : clamp((clock - before.clock) / (after.clock - before.clock))
  const ms = mix(before.ms, after.ms, part)
  const known = images.slice(0, at + 1)
  const now = known.findLast((image) => moment(image) <= ms && (image.overAt ?? 0) <= clock) ?? known[0]!
  // Kondycja odnawia się płynnie, a spada od razu.
  return { ...now, clock, ms, stamina: after.stamina > before.stamina ? mix(before.stamina, after.stamina, part) : now.stamina }
}

/** Co się stało między dwiema chwilami, w takiej samej postaci, w jakiej mówi o tym `step`. */
export function changes(old: Seen, now: Seen): Event[] {
  const events: Event[] = []
  const { attack, roll } = now
  const enter = INTRO_MS * 0.4
  if (old.ms < enter && now.ms >= enter) events.push({ type: 'enter' })
  if (roll && roll.at !== old.roll?.at) events.push({ type: 'roll', side: roll.side })
  const known = attack && attack.at === old.attack?.at
  if (attack && !known) events.push({ type: 'wind', side: attack.side, second: attack.second })
  if (attack?.landed && !(known && old.attack!.landed)) events.push({ type: 'slam', side: attack.side, second: attack.second })
  // Idealny unik otwiera okno na cios krytyczny, a zwykły nie.
  if (now.dodges > old.dodges) events.push({ type: now.riposte > now.ms ? 'perfect' : 'dodge' })
  if (now.deaths > old.deaths) events.push({ type: 'die', left: now.lost, gone: +now.gone, tired: now.tired })
  else if (old.diedAt !== null && now.diedAt === null && now.overAt === null) events.push({ type: 'rise' })
  if (now.hits > old.hits) {
    events.push({ type: 'hit', gain: now.gain, combo: now.combo, kind: now.kind })
    if (old.lost && !now.lost) events.push({ type: 'back', gain: old.lost })
  }
  if (now.weak > old.weak) events.push({ type: 'tired' })
  if (now.rageAt !== null && old.rageAt === null) events.push({ type: 'rage' })
  if (now.overAt !== null && old.overAt === null) events.push(now.won ? { type: 'win', gain: 0 } : { type: 'end' })
  return events
}
