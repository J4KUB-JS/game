import { expect, test } from 'vitest'
import klient from './index.ts'
import { DURATION_MS, FIGHT_MS, LIMIT_MS, ROLL_COST, STEP_MS, act, isSafe, place, plan, rules, start, step, worth, type Fight } from './logic.ts'
import { NOTHING, changes, pack, unpack, watch, type Seen } from './podglad.ts'
import { bossPose, heroPose } from './ruch.ts'

/** Mała losowość tylko dla testowego gracza. */
function noise(seed: number) {
  let n = seed + 1
  return () => ((n = (n * 16807) % 2147483647) / 2147483647) * 2 - 1
}

/** Gra jak człowiek: widzi zamach z opóźnieniem, a w unik nie trafia co do milisekundy. */
function play(seed: number, difficulty: number, handicap: number, style: 'careful' | 'greedy' | 'idle'): Fight {
  const swings = plan(seed, difficulty)
  const random = noise(seed * 31 + difficulty)
  let fight = start(difficulty, handicap)
  let last = -999
  let aim = 0
  let see = 0
  let side: -1 | 1 = 1
  let seen: number | null = null
  while (fight.overAt === null) {
    const { attack } = fight
    if (attack && attack.at !== seen) {
      seen = attack.at
      // Suma trzech losów daje pomyłki jak u człowieka: zwykle małe, czasem duże.
      aim = 250 + (random() + random() + random()) * 100
      see = 360 + (random() + random()) * 70
      // Na przetrzymany zamach człowiek co drugi raz się nabiera, a strony czasem myli.
      if (swings[fight.swing % swings.length]!.hold && !attack.second && random() < 0) aim += 420
      side = attack.side === -1 ? 1 : -1
      if (random() > 0.92) side = -side as -1 | 1
    }
    const danger = attack && !attack.landed && fight.ms > attack.at + see && attack.hit - fight.ms < aim
    if (style !== 'idle' && fight.clock - last > 210) {
      if (style === 'careful' && danger && !fight.roll) {
        fight = act(fight, side)
        last = fight.clock
      } else if (!fight.roll && (style === 'greedy' || (fight.stamina > ROLL_COST + 14 && !(attack && !attack.landed && attack.hit - fight.ms < aim + 160)))) {
        fight = act(fight, 'hit')
        last = fight.clock
      }
    }
    fight = step(fight, swings)
  }
  return fight
}
const seeds = Array.from({ length: 40 }, (_, i) => i + 1)
const mean = (difficulty: number, handicap: number, style: 'careful' | 'greedy' | 'idle', what: (fight: Fight) => number) =>
  seeds.reduce((sum, seed) => sum + what(play(seed, difficulty, handicap, style)), 0) / seeds.length
/** Puszcza czas do chwili tuż przed pierwszym ciosem. */
function until(left: number) {
  const swings = plan(3, 1)
  let fight = start(1, 0)
  while (!fight.attack || fight.attack.hit - fight.ms > left) fight = step(fight, swings)
  return { fight, swings, away: -fight.attack.side as -1 | 1 }
}
const run = (fight: Fight, swings: ReturnType<typeof plan>, ms: number) => {
  for (let i = 0; i < ms / STEP_MS; i++) fight = step(fight, swings)
  return fight
}

test('ciosy są te same dla wszystkich, a pierwsze dwa są bez sztuczek', () => {
  expect(plan(7, 5)).toEqual(plan(7, 5))
  expect(plan(7, 5)).not.toEqual(plan(8, 5))
  for (const seed of seeds) {
    for (const swing of plan(seed, 10).slice(0, 2)) expect([swing.hold, swing.double, swing.side === 0]).toEqual([0, false, false])
  }
})

test('unik w dobrą stronę ratuje, w złą zabija', () => {
  const { fight, swings, away } = until(300)
  expect(run(act(fight, away), swings, 400).deaths).toBe(0)
  expect(run(act(fight, -away as -1 | 1), swings, 400).deaths).toBe(1)
  expect(run(fight, swings, 400).deaths).toBe(1)
  expect(isSafe(0, 1) && isSafe(0, -1) && !isSafe(0, 0)).toBe(true)
})

test('unik w ostatniej chwili otwiera cios krytyczny, wczesny nie', () => {
  const late = until(rules(1).perfect - 60)
  const early = until(rules(1).perfect + 80)
  const perfect = run(act(late.fight, late.away), late.swings, 200)
  expect(perfect.events.some((e) => e.type === 'perfect')).toBe(true)
  expect(perfect.riposte).toBeGreaterThan(perfect.ms)
  expect(run(act(early.fight, early.away), early.swings, 350).riposte).toBe(0)
})

test('bez kondycji nie ma uniku', () => {
  const { fight, away } = until(300)
  const tired = act({ ...fight, stamina: ROLL_COST - 1 }, away)
  expect(tired.roll).toBe(null)
  expect(tired.events.at(-1)).toEqual({ type: 'tired' })
})

test('po śmierci wypada tylko część dusz: cios je oddaje, a druga śmierć zabiera na dobre', () => {
  const { fight, swings } = until(100)
  const dead = run({ ...fight, souls: 200 }, swings, 200)
  expect([dead.souls, dead.lost]).toEqual([140, 60])
  let alive = dead
  while (alive.diedAt !== null) alive = step(alive, swings)
  expect(act(alive, 'hit').souls).toBe(210)
  while (alive.deaths < 2) alive = step(alive, swings)
  expect([alive.souls, alive.lost]).toEqual([98, 42])
})

test('uniki podbijają mnożnik dusz, a śmierć go zeruje', () => {
  const { fight, swings, away } = until(300)
  const safe = run(act(fight, away), swings, 400)
  expect(safe.boost).toBe(1.5)
  expect(act({ ...safe, roll: null, attack: null }, 'hit').souls).toBe(15)
  expect(run({ ...fight, boost: 3 }, swings, 400).boost).toBe(1)
})

test('cios zrobiony w trakcie turlania wychodzi zaraz po nim', () => {
  const swings = plan(3, 1)
  let fight = act(start(1, 0), 1)
  while (fight.ms < 450) fight = step(fight, swings)
  expect(place(fight)).toBeLessThan(1)
  fight = act(fight, 'hit')
  expect(fight.hits).toBe(0)
  expect(run(fight, swings, 200).hits).toBe(1)
})

test('dłuższa seria, odsłonięty boss, krytyczny i szał są warte więcej', () => {
  expect(worth(3, 'plain', false)).toBeGreaterThan(worth(1, 'plain', false))
  expect(worth(1, 'open', false)).toBeGreaterThan(worth(1, 'plain', false))
  expect(worth(1, 'crit', false)).toBeGreaterThan(worth(1, 'open', false))
  expect(worth(1, 'plain', true)).toBe(worth(1, 'plain', false) * 2)
})

test('ostrożny wygrywa z zachłannym, a im trudniej, tym gorzej', () => {
  for (const difficulty of [1, 4, 7, 10]) {
    expect(mean(difficulty, 0, 'careful', (f) => f.souls)).toBeGreaterThan(mean(difficulty, 0, 'greedy', (f) => f.souls) * 1.5)
  }
  expect(mean(1, 0, 'careful', (f) => f.deaths)).toBeLessThan(0.6)
  expect(mean(1, 0, 'careful', (f) => +f.won)).toBeGreaterThan(0.5)
  expect(mean(10, 0, 'careful', (f) => f.deaths)).toBeGreaterThan(1.5)
  expect(mean(10, 0, 'careful', (f) => +f.won)).toBeLessThan(0.2)
})

test('lider ma trudniej na każdym poziomie', () => {
  for (let difficulty = 1; difficulty <= 10; difficulty++) {
    expect(mean(difficulty, 1, 'careful', (f) => f.souls)).toBeLessThan(mean(difficulty, 0, 'careful', (f) => f.souls) * 0.95)
  }
})

test('bezczynny gracz nic nie dostaje, a gra mieści się w czasie', () => {
  const idle = play(4, 5, 0, 'idle')
  expect([idle.souls, idle.hits, idle.hp]).toEqual([0, 0, rules(5).hp])
  expect(klient.durationMs).toBe(DURATION_MS)
  expect(DURATION_MS).toBeLessThanOrEqual(40_000)
  expect(FIGHT_MS).toBeLessThan(LIMIT_MS - 2500)
})

test('widz odtwarza walkę z małych obrazów co 125 ms', () => {
  const [difficulty, handicap] = [3, 0.1]
  const swings = plan(4, difficulty)
  let fight = start(difficulty, handicap)
  let extra = NOTHING
  const real: Fight[] = []
  const sent: string[] = []
  const count: Record<string, number> = {}
  while (fight.clock < FIGHT_MS + 1000) {
    const { attack } = fight
    // Trzeci zamach gracz przegapia, żeby zobaczyć też śmierć. Po ciosie młota reaguje jak człowiek, nie od razu.
    if (attack && !attack.landed && attack.hit - fight.ms < 180 && !fight.roll && (fight.swing !== 2 || fight.deaths)) fight = act(fight, attack.side === -1 ? 1 : -1)
    else if (fight.stamina > ROLL_COST + 14 && fight.clock % 150 === 0 && !fight.roll && !(attack?.landed && fight.ms - attack.hit < 130)) fight = act(fight, 'hit')
    fight = step(fight, swings)
    for (const event of fight.events) {
      count[event.type] = (count[event.type] ?? 0) + 1
      if (event.type === 'hit') extra = { ...extra, gain: event.gain, kind: event.kind }
    }
    fight = { ...fight, events: [] }
    real.push(fight)
    if (fight.clock % 125 === 0) {
      const image = pack(fight, extra)
      const text = JSON.stringify(image)
      expect(JSON.parse(text)).toEqual(image)
      sent.push(text)
    }
  }
  expect(Math.max(...sent.map((text) => text.length))).toBeLessThan(1024)
  const images = sent.map((text) => unpack(JSON.parse(text), difficulty))

  // W chwili obrazu wszystko jest na swoim miejscu.
  for (const image of images) {
    const truth = real.find((one) => one.clock === image.clock)!
    const { hits, souls, hp, lost, dodges, deaths, boost, combo, won, overAt } = truth
    expect(image).toMatchObject({ hits, souls, hp, lost, dodges, deaths, boost, combo, won, overAt })
    for (const pose of [bossPose, heroPose]) {
      const want = pose(truth) as unknown as Record<string, number | null>
      for (const [name, value] of Object.entries(pose(image))) if (value !== null) expect(Math.abs(value - want[name]!)).toBeLessThan(2)
    }
  }
  // Pomiędzy obrazami nic nie ginie i nic się nie zdarza dwa razy.
  const seen: Record<string, number> = {}
  let old: Seen = { ...start(difficulty, handicap), ...NOTHING }
  for (let clock = images[0]!.clock; clock <= images.at(-1)!.clock; clock += 16) {
    const now = watch(images, clock)
    expect(now.ms).toBeGreaterThanOrEqual(old.ms)
    for (const event of changes(old, now)) seen[event.type] = (seen[event.type] ?? 0) + 1
    old = now
  }
  for (const type of ['hit', 'roll', 'slam', 'die', 'rise', 'rage', 'win', 'end']) expect([type, seen[type] ?? 0]).toEqual([type, count[type] ?? 0])
  expect((seen.dodge ?? 0) + (seen.perfect ?? 0)).toBe((count.dodge ?? 0) + (count.perfect ?? 0))
  // Bez tych zdarzeń test niczego by nie sprawdził.
  for (const type of ['die', 'rise', 'rage', 'win', 'perfect']) expect([type, count[type] ?? 0]).not.toEqual([type, 0])
})
