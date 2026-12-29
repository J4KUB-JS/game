import { seededRandom } from '../../src/shared/random.ts'

/** Bliźniaki: podobny kolor, inny kształt. Na trudnych poziomach na tacę trafiają oba. */
export const FAMILIES = [
  ['kufel', 'pokal'],
  ['martini', 'margarita'],
  ['wino', 'koniak'],
  ['butelka', 'karafka'],
  ['kokos', 'ananas'],
] as const

export type Drink = (typeof FAMILIES)[number][number]

/** Tyle trwa gra. Potem chwila na „Zamykamy!” i wynik, zanim szkielet sam ją zamknie. */
export const PLAY_MS = 33_300
export const END_MS = PLAY_MS + 900
export const HAPPY_MS = 650
export const ANGRY_MS = 1300
const GREET_MS = 550

const ORDERS = 24
const MAX_LENGTH = 14

export interface Rules {
  /** Długość pierwszego zamówienia. */
  first: number
  /** Ile różnych napojów stoi na tacy i ile jest wśród nich par bliźniaków. */
  drinks: number
  twins: number
  /** Co ile pojawia się napój i jak długo go widać. */
  slotMs: number
  seeMs: number
  /** Przerwa między pokazem a stukaniem. */
  holdMs: number
  /** Ile razy przed zamówieniem zamieniają się miejscami dwa przyciski. */
  swaps: number
}

/** Handicap nie skraca rytmu, tylko widoczność: szybszy pokaz dawałby liderowi więcej czasu na granie. */
export function rules(difficulty: number, handicap: number): Rules {
  const drinks = difficulty < 3 ? 4 : difficulty < 7 ? 6 : 8
  const slotMs = 820 - (difficulty - 1) * 50
  return {
    first: 2 + Math.floor((difficulty - 1) / 3),
    drinks,
    twins: Math.floor((difficulty - 1) / 2),
    slotMs,
    seeMs: slotMs * 0.75 * (1 - handicap * 0.4),
    holdMs: 250 + handicap * 900,
    swaps: Math.round((handicap * drinks) / 2),
  }
}

/** Wszystko, co wynika z ziarna i poziomu: taca i zamówienia. */
export interface Deal {
  seed: number
  rules: Rules
  drinks: Drink[]
  /** Pełna lista napojów każdego zamówienia. Gracz dostaje z niej tyle, ile wynosi jego długość. */
  orders: Drink[][]
}

function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const result = [...list]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

export function deal(seed: number, difficulty: number, handicap: number): Deal {
  const random = seededRandom(seed)
  const table = rules(difficulty, handicap)
  const picked = shuffle(FAMILIES, random)
    .slice(0, table.drinks - table.twins)
    .flatMap((family, i): Drink[] => (i < table.twins ? [...family] : [family[Math.floor(random() * 2)]!]))
  const drinks = shuffle(picked, random)
  const orders = Array.from({ length: ORDERS }, () => {
    const order: Drink[] = []
    while (order.length < MAX_LENGTH) {
      const others = drinks.filter((drink) => drink !== order[order.length - 1])
      order.push(others[Math.floor(random() * others.length)]!)
    }
    return order
  })
  return { seed, rules: table, drinks, orders }
}

/** Układ przycisków przy tym zamówieniu. Zmienia się tylko liderowi. */
export function tray({ seed, rules, drinks }: Deal, order: number): Drink[] {
  const random = seededRandom(seed + (order + 1) * 1009)
  const places = shuffle(
    drinks.map((_, i) => i),
    random,
  )
  const result = [...drinks]
  // Każda zamiana bierze inną parę miejsc, więc żadna nie cofa poprzedniej.
  for (let i = 0; i < rules.swaps; i++) {
    const [a, b] = [places[i * 2]!, places[i * 2 + 1]!]
    ;[result[a], result[b]] = [result[b]!, result[a]!]
  }
  return result
}

export interface Game {
  /** greet: gość podchodzi, see: widać napój, gap: przerwa, answer: stukanie, happy i angry: reakcja, over: koniec czasu. */
  phase: 'greet' | 'see' | 'gap' | 'answer' | 'happy' | 'angry' | 'over' | 'done'
  /** Od kiedy i do kiedy trwa faza, w milisekundach od początku gry. */
  since: number
  until: number
  order: number
  length: number
  /** Który napój: w pokazie oglądany, przy stukaniu następny do podania. */
  at: number
  /** Dobrze podane napoje i chwila ostatniego z nich. */
  drinks: number
  last: number
  tapped: { drink: Drink; good: boolean; count: number } | null
}

export function start({ rules }: Deal): Game {
  return { phase: 'greet', since: 0, until: GREET_MS, order: 0, length: rules.first, at: 0, drinks: 0, last: 0, tapped: null }
}

/** Napój, który teraz trzeba podać. */
export const wanted = (game: Game, { orders }: Deal): Drink => orders[game.order]![Math.min(game.at, game.length - 1)]!

const enter = (game: Game, phase: Game['phase'], lasts: number, rest: Partial<Game> = {}): Game => ({
  ...game,
  ...rest,
  phase,
  since: game.until,
  until: phase === 'over' ? END_MS : Math.min(PLAY_MS, game.until + lasts),
})

function next(game: Game, { rules }: Deal): Game {
  if (game.phase === 'over') return { ...game, phase: 'done', since: END_MS, until: Infinity }
  if (game.until >= PLAY_MS) return enter(game, 'over', 0)
  const { seeMs, slotMs, holdMs } = rules
  switch (game.phase) {
    case 'greet':
      return enter(game, 'see', seeMs)
    case 'see':
      return enter(game, 'gap', slotMs - seeMs + (game.at === game.length - 1 ? holdMs : 0))
    case 'gap':
      return game.at < game.length - 1 ? enter(game, 'see', seeMs, { at: game.at + 1 }) : enter(game, 'answer', Infinity, { at: 0 })
    default:
      return enter(game, 'greet', GREET_MS, {
        order: Math.min(game.order + 1, ORDERS - 1),
        length: Math.min(MAX_LENGTH, game.length + (game.phase === 'happy' ? 1 : 0)),
        at: 0,
        tapped: null,
      })
  }
}

/** Stan gry w chwili `now`. Bez zmiany oddaje ten sam obiekt. */
export function advance(game: Game, table: Deal, now: number): Game {
  while (game.phase !== 'done' && game.until <= now) game = next(game, table)
  return game
}

export function tap(before: Game, table: Deal, drink: Drink, now: number): Game {
  const game = advance(before, table, now)
  if (game.phase !== 'answer') return game
  const good = drink === wanted(game, table)
  const tapped = { drink, good, count: (game.tapped?.count ?? 0) + 1 }
  // Reakcja zaczyna się teraz, a nie na końcu fazy.
  const cut = { ...game, until: now, tapped }
  if (!good) return enter(cut, 'angry', ANGRY_MS)
  const served = { drinks: game.drinks + 1, last: now, at: game.at + 1 }
  if (served.at === game.length) return enter(cut, 'happy', HAPPY_MS, served)
  return { ...game, ...served, tapped }
}

/** Liczą się napoje. Szybkość daje mniej niż pół napoju, więc nie przebije go także w średniej pary. */
export function score({ drinks, last }: Pick<Game, 'drinks' | 'last'>): number {
  if (drinks === 0) return 0
  return Math.round((drinks * 1000 + 499 * (1 - last / PLAY_MS)) * 1000) / 1000
}
