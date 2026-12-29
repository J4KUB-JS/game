import { BRAVE, GAME_MS, current, metres, start, type Dive, type Event, type Game } from './logic.ts'

// Podgląd dla widza. Oko mruga według ziarna, a głębokość wynika z czasu, więc obraz to faza i jej początek.

const PHASES: Game['phase'][] = ['top', 'down', 'rise', 'shut']

export interface Obraz {
  ms: number
  /** Utrudnienie grającego: od niego zależy, kiedy oko zaczyna drżeć. */
  h: number
  /** Numer fazy i jej początek. */
  p: number
  s: number
  /** Numer następnego zanurzenia. */
  n: number
  /** Metry i czas ostatniego zanurzenia. */
  l: number
  t: number
  sum: number
}

export const pack = ({ ms, phase, since, next, last, lastMs, sum }: Game, h: number): Obraz => ({
  ms,
  h,
  p: PHASES.indexOf(phase),
  s: since,
  n: next,
  l: last,
  t: lastMs,
  sum,
})

/** Stan w chwili `ms`: ostatnia faza, która już się wtedy zaczęła. `images` idą od najstarszego. */
export function watch(images: Obraz[], ms: number): Game {
  const seen = images.findLast(({ s }) => s <= ms) ?? images[0]
  if (!seen) return start()
  const { p, s, n, l, t, sum } = seen
  return { ...start(), ms, phase: PHASES[p] ?? 'top', since: s, next: n, last: l, lastMs: t, sum, overAt: ms >= GAME_MS ? GAME_MS : null }
}

/** Co się stało między dwiema chwilami, w takiej samej postaci, w jakiej mówi o tym `step`. */
export function changes(old: Game, now: Game, dives: Dive[]): Event[] {
  const events: Event[] = []
  const { blink, lead } = current(now, dives)
  const { phase, last, lastMs } = now
  if (phase !== old.phase || now.next !== old.next) {
    if (phase === 'down') events.push({ type: 'dive' })
    if (phase === 'shut') events.push({ type: 'blink', lost: metres(blink) })
    if (phase === 'rise') {
      const brave = lastMs >= blink - lead
      events.push({ type: 'bank', gain: brave ? Math.round(last * BRAVE) : last, brave })
    }
  } else if (phase === 'down') {
    const warned = now.since + blink - lead
    if (old.ms < warned && now.ms >= warned) events.push({ type: 'warn' })
  }
  if (now.overAt !== null && old.overAt === null) events.push({ type: 'end' })
  return events
}
