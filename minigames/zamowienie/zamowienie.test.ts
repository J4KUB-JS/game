import { describe, expect, test } from 'vitest'
import { seededRandom } from '../../src/shared/random.ts'
import zamowienie from './index.ts'
import {
  ANGRY_MS,
  END_MS,
  FAMILIES,
  PLAY_MS,
  advance,
  deal,
  rules,
  score,
  start,
  tap,
  tray,
  wanted,
  type Deal,
  type Game,
} from './logic.ts'

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const HANDICAPS = [0, 0.25, 0.5, 0.75, 1]

/** Przesuwa grę do chwili, w której można stukać. */
function toAnswer(game: Game, table: Deal): Game {
  while (game.phase !== 'answer' && game.phase !== 'done') game = advance(game, table, game.until)
  return game
}

const wrong = (game: Game, table: Deal) => table.drinks.find((drink) => drink !== wanted(game, table))!

describe('zamówienia', () => {
  test('to samo ziarno daje te same napoje, inne ziarno inne', () => {
    expect(deal(7, 5, 0)).toEqual(deal(7, 5, 0))
    expect(deal(7, 5, 0).orders).not.toEqual(deal(8, 5, 0).orders)
  })

  test('lider dostaje te same zamówienia co reszta', () => {
    for (const difficulty of LEVELS) {
      expect(deal(3, difficulty, 1).orders).toEqual(deal(3, difficulty, 0).orders)
      expect(deal(3, difficulty, 1).drinks).toEqual(deal(3, difficulty, 0).drinks)
    }
  })

  test('są z napojów na tacy i nigdy dwa takie same z rzędu', () => {
    for (const difficulty of LEVELS)
      for (let seed = 0; seed < 30; seed++) {
        const table = deal(seed, difficulty, 0)
        expect(new Set(table.drinks).size).toBe(table.rules.drinks)
        for (const order of table.orders)
          order.forEach((drink, i) => {
            expect(table.drinks).toContain(drink)
            expect(drink).not.toBe(order[i - 1])
          })
      }
  })

  test('na trudnym poziomie na tacy są bliźniaki, na łatwym nie ma', () => {
    const twins = (difficulty: number) => {
      const { drinks } = deal(11, difficulty, 0)
      return FAMILIES.filter((family) => family.every((drink) => drinks.includes(drink))).length
    }
    expect(twins(1)).toBe(0)
    expect(twins(10)).toBe(4)
    LEVELS.slice(1).forEach((level) => expect(twins(level)).toBeGreaterThanOrEqual(twins(level - 1)))
  })

  test('taca lidera się tasuje, ale ma te same napoje', () => {
    const plain = deal(5, 8, 0)
    const leader = deal(5, 8, 1)
    expect(tray(plain, 3)).toEqual(plain.drinks)
    expect(tray(leader, 3)).not.toEqual(leader.drinks)
    expect(tray(leader, 3)).toEqual(tray(leader, 3))
    expect([...tray(leader, 3)].sort()).toEqual([...leader.drinks].sort())
  })
})

describe('trudność', () => {
  test('z każdym poziomem jest nie łatwiej', () => {
    for (const level of LEVELS.slice(1)) {
      const [easy, hard] = [rules(level - 1, 0), rules(level, 0)]
      expect(hard.slotMs).toBeLessThan(easy.slotMs)
      expect(hard.seeMs).toBeLessThan(easy.seeMs)
      expect(hard.first).toBeGreaterThanOrEqual(easy.first)
      expect(hard.drinks).toBeGreaterThanOrEqual(easy.drinks)
      expect(hard.twins).toBeGreaterThanOrEqual(easy.twins)
    }
  })

  test('handicap skraca pokaz i zabiera czas, na każdym poziomie', () => {
    for (const level of LEVELS)
      HANDICAPS.slice(1).forEach((handicap, i) => {
        const [easy, hard] = [rules(level, HANDICAPS[i]!), rules(level, handicap)]
        expect(hard.seeMs).toBeLessThan(easy.seeMs)
        expect(hard.holdMs).toBeGreaterThan(easy.holdMs)
        expect(hard.swaps).toBeGreaterThanOrEqual(easy.swaps)
        expect(hard.slotMs).toBe(easy.slotMs)
      })
  })

  test('napój widać dość długo, żeby dało się go rozpoznać', () => {
    expect(rules(10, 1).seeMs).toBeGreaterThan(150)
  })
})

describe('przebieg', () => {
  const table = deal(1, 1, 0)

  test('pokazuje napoje po kolei, a stukanie w trakcie pokazu nic nie robi', () => {
    let game = start(table)
    const seen: string[] = []
    while (game.phase !== 'answer') {
      expect(tap(game, table, table.drinks[0]!, game.until - 1)).toBe(game)
      game = advance(game, table, game.until)
      if (game.phase === 'see') seen.push(table.orders[0]![game.at]!)
    }
    expect(seen).toEqual(table.orders[0]!.slice(0, 2))
    expect(game.at).toBe(0)
  })

  test('dobre zamówienie daje następne, dłuższe', () => {
    let game = toAnswer(start(table), table)
    const first = game.length
    for (let i = 0; i < first; i++) game = tap(game, table, wanted(game, table), 5000 + i)
    expect(game).toMatchObject({ phase: 'happy', drinks: first, last: 5000 + first - 1 })
    game = toAnswer(game, table)
    expect(game).toMatchObject({ order: 1, length: first + 1, at: 0 })
  })

  test('pomyłka kończy zamówienie i kosztuje czas, ale nie grę ani punkty', () => {
    let game = toAnswer(start(table), table)
    game = tap(game, table, wanted(game, table), 5000)
    const before = game.length
    game = tap(game, table, wrong(game, table), 5300)
    expect(game).toMatchObject({ phase: 'angry', drinks: 1, last: 5000, until: 5300 + ANGRY_MS })
    expect(toAnswer(game, table)).toMatchObject({ order: 1, length: before, at: 0, drinks: 1 })
  })

  test('spóźniony zegar nadrabia fazy bez przesuwania rytmu', () => {
    let game = start(table)
    while (game.phase !== 'answer') game = advance(game, table, game.until)
    expect(advance(start(table), table, 20_000)).toEqual(game)
  })

  test('po czasie stukanie już się nie liczy', () => {
    const game = toAnswer(start(table), table)
    expect(tap(game, table, wanted(game, table), PLAY_MS)).toMatchObject({ phase: 'over', drinks: 0 })
  })

  test('bezczynny gracz kończy z zerem, zanim szkielet zamknie grę', () => {
    for (const difficulty of LEVELS)
      for (const handicap of HANDICAPS) {
        const idle = deal(2, difficulty, handicap)
        const game = advance(start(idle), idle, END_MS)
        expect(game.phase).toBe('done')
        expect(score(game)).toBe(0)
      }
    expect(END_MS).toBeLessThan(zamowienie.durationMs)
    expect(zamowienie.durationMs).toBeLessThanOrEqual(35_000)
  })
})

describe('wynik', () => {
  test('więcej napojów zawsze wygrywa, a przy równej liczbie szybszy', () => {
    expect(score({ drinks: 8, last: PLAY_MS })).toBeGreaterThan(score({ drinks: 7, last: 1 }))
    expect(score({ drinks: 7, last: 20_000 })).toBeGreaterThan(score({ drinks: 7, last: 20_001 }))
    expect(score({ drinks: 1, last: PLAY_MS })).toBeGreaterThan(score({ drinks: 0, last: 0 }))
  })

  test('w parach szybkość nie przebije napoju, choć pokój liczy średnią', () => {
    const slow = (score({ drinks: 5, last: PLAY_MS }) + score({ drinks: 5, last: PLAY_MS })) / 2
    const fast = (score({ drinks: 5, last: 1 }) + score({ drinks: 4, last: 1 })) / 2
    expect(slow).toBeGreaterThan(fast)
  })
})

// Gracze udawani. Pamięć przeciętnego to założenie: im dłuższe zamówienie ponad jego zasięg, tym częściej się myli.
interface Bot {
  thinkMs: number
  tapMs: number
  /** Ile napojów mieści się w głowie przy spokojnym pokazie. */
  span: number
}

const PERFECT: Bot = { thinkMs: 350, tapMs: 260, span: Infinity }
const AVERAGE: Bot = { thinkMs: 650, tapMs: 480, span: 6.5 }

function chance(bot: Bot, length: number, table: Deal): number {
  if (bot.span === Infinity) return 1
  const { slotMs, seeMs, twins, holdMs, swaps } = table.rules
  const span = bot.span - (820 - slotMs) / 300 - twins * 0.15 - (holdMs - 250) / 1000 - Math.max(0, 250 - seeMs) / 150 - swaps * 0.05
  return 0.985 / (1 + Math.exp((length - span) * 1.3 - 3))
}

function play(bot: Bot, seed: number, difficulty: number, handicap: number) {
  const random = seededRandom(seed * 7919 + 13)
  const table = deal(seed, difficulty, handicap)
  let game = start(table)
  let served = 0
  let missed = 0
  while (game.phase !== 'done') {
    if (game.phase !== 'answer') {
      game = advance(game, table, game.until)
      continue
    }
    const pace = (0.8 + random() * 0.4) * (game.at === 0 ? bot.thinkMs : bot.tapMs)
    const now = Math.max(game.since, game.at ? game.last : 0) + pace
    const good = random() < chance(bot, game.length, table)
    game = tap(game, table, good ? wanted(game, table) : wrong(game, table), now)
    if (game.phase === 'happy') served++
    if (game.phase === 'angry') missed++
  }
  return { score: score(game), drinks: game.drinks, length: game.length, served, missed }
}

function simulate(bot: Bot, difficulty: number, handicap: number) {
  const games = Array.from({ length: 400 }, (_, seed) => play(bot, seed, difficulty, handicap))
  const mean = (pick: (g: (typeof games)[number]) => number) => games.reduce((sum, g) => sum + pick(g), 0) / games.length
  const served = mean((g) => g.served)
  const missed = mean((g) => g.missed)
  return { drinks: mean((g) => g.drinks), length: mean((g) => g.length), served, missed, rate: served / (served + missed) }
}

describe('symulacja', () => {
  const rows = [1, 5, 10].flatMap((difficulty) =>
    [0, 1].map((handicap) => ({
      difficulty,
      handicap,
      perfect: simulate(PERFECT, difficulty, handicap),
      average: simulate(AVERAGE, difficulty, handicap),
    })),
  )
  const at = (difficulty: number, handicap: number) => rows.find((r) => r.difficulty === difficulty && r.handicap === handicap)!

  test('liczby do strojenia', () => {
    if (process.env.ZAMOWIENIE_SIM)
      for (const { difficulty, handicap, perfect, average } of rows)
        console.log(
          `trudność ${difficulty}, handicap ${handicap}:`,
          ...[perfect, average].map(
            (r) => `| ${r.drinks.toFixed(1)} nap., dług. ${r.length.toFixed(1)}, dobre ${r.served.toFixed(1)}, złe ${r.missed.toFixed(1)}, ${(r.rate * 100).toFixed(0)}%`,
          ),
        )
    for (const { perfect } of rows) expect(perfect.missed).toBe(0)
  })

  test('przeciętnemu na 1 idzie dobrze, na 10 ledwo', () => {
    expect(at(1, 0).average.rate).toBeGreaterThan(0.7)
    expect(at(5, 0).average.rate).toBeLessThan(at(1, 0).average.rate)
    expect(at(10, 0).average.rate).toBeLessThan(0.4)
    expect(at(10, 0).average.rate).toBeGreaterThan(0.02)
  })

  test('handicap zabiera napoje i doskonałemu, i przeciętnemu', () => {
    for (const difficulty of [1, 5, 10]) {
      expect(at(difficulty, 1).perfect.drinks).toBeLessThan(at(difficulty, 0).perfect.drinks)
      expect(at(difficulty, 1).average.drinks).toBeLessThan(at(difficulty, 0).average.drinks * 0.9)
    }
  })

  test('remis jest prawie niemożliwy', () => {
    const table = Array.from({ length: 400 }, (_, i) => play(AVERAGE, i, 5, 0).score)
    expect(new Set(table).size).toBeGreaterThan(395)
  })
})
