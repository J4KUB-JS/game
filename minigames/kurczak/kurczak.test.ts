import { describe, expect, test } from 'vitest'
import { seededRandom } from '../../src/shared/random.ts'
import {
  COLS,
  DURATION_MS,
  HOP_MS,
  PLAY_MS,
  START_COL,
  gesture,
  isFree,
  isHit,
  makeStreet,
  newGame,
  press,
  rowAt,
  score,
  step,
  type Game,
  type Move,
  type Street,
} from './logic.ts'

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const seeds = (count: number) => Array.from({ length: count }, (_, i) => i * 7919 + 1)
const average = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length

/** Ulica bez ruchu i przeszkód: do sprawdzania samych skoków. */
function emptyGame(): Game {
  const game = newGame(1, 1, 0)
  game.street.rows = Array.from({ length: 400 }, () => ({ kind: 'pavement', blocked: [] }))
  return game
}

/** Jedna jezdnia w rzędzie 5, zastawiona w całości. */
function wallGame(handicap = 0): Game {
  const game = newGame(1, 1, handicap)
  game.street.rows = Array.from({ length: 400 }, (_, row) =>
    row === 5
      ? { kind: 'lane', vehicle: 'bus', dir: 1, speed: 1, period: 4, offset: 0, cars: [{ at: 0, len: 4.5 }] }
      : { kind: 'pavement', blocked: [] },
  )
  return game
}

/** Stuka na oślep `perSecond` razy na sekundę. */
function blind(seed: number, difficulty: number, handicap = 0, perSecond = 5): Game {
  const game = newGame(seed, difficulty, handicap)
  for (let t = 0; t < PLAY_MS; t += 1000 / perSecond) press(game, 'up', t)
  step(game, PLAY_MS)
  return game
}

/**
 * Uważny gracz: następną decyzję podejmuje dopiero po wylądowaniu. `errorMs` to pomyłka w ocenie,
 * kiedy auto dojedzie, a `reactionMs` czas od decyzji do skoku.
 * Patrzy na sąsiednie pola i na to, czy z następnego będzie dokąd uciec.
 */
function careful(seed: number, difficulty: number, handicap = 0, reactionMs = 90, errorMs = 0): Game {
  const random = seededRandom(seed)
  let error = 0
  const game = newGame(seed, difficulty, handicap)
  const { street, pace, hopMs } = game
  const ok = (row: number, col: number, from: number, to: number) => {
    if (!isFree(street, row, col)) return false
    for (let t = from; t <= to; t += 20) if (isHit(street, row, col, (t + error) * pace)) return false
    return true
  }
  const around = (row: number, col: number) => [[row + 1, col], [row, col - 1], [row, col + 1], [row - 1, col]] as const
  let t = 300
  while (t < PLAY_MS) {
    step(game, t)
    if (game.stunUntil > t || game.hop) {
      t += 20
      continue
    }
    error = (random() * 2 - 1) * errorMs
    const { row, col } = game
    const land = t + reactionMs + hopMs / 2
    const next = land + reactionMs + hopMs
    const good = (r: number, c: number) =>
      ok(r, c, land - 30, next) && (ok(r, c, next, next + 400) || around(r, c).some(([r2, c2]) => ok(r2, c2, next - 20, next + 250)))
    let move: Move | null = null
    if (good(row + 1, col)) move = 'up'
    else if (!isFree(street, row + 1, col)) {
      const open = Array.from({ length: COLS }, (_, c) => c).filter((c) => isFree(street, row + 1, c))
      const goal = open.sort((a, b) => Math.abs(a - col) - Math.abs(b - col))[0]!
      if (good(row, col + Math.sign(goal - col))) move = goal > col ? 'right' : 'left'
    }
    if (!move && !ok(row, col, t, t + 450)) {
      if (good(row, col - 1)) move = 'left'
      else if (good(row, col + 1)) move = 'right'
      else if (good(row - 1, col)) move = 'down'
    }
    if (move) press(game, move, t + reactionMs)
    t += move ? reactionMs + hopMs : 60
  }
  step(game, PLAY_MS)
  return game
}

/** Najdalszy rząd, do którego w ogóle da się dojść: przegląda wszystkie pola skok po skoku. */
function reachable(street: Street, { pace, hopMs }: Game, startMs: number, limit: number): number {
  let cells = new Set([START_COL])
  let far = 0
  const half = hopMs / 2
  const clear = (row: number, from: number, to: number, a: number, b: number) => {
    for (let i = 0; i <= 6; i++) if (isHit(street, row, a + ((b - a) * i) / 6, (from + ((to - from) * i) / 6) * pace)) return false
    return true
  }
  for (let t = startMs; t + hopMs <= PLAY_MS && far < limit; t += hopMs) {
    const next = new Set<number>()
    const mid = t + half
    const end = t + hopMs
    for (const cell of cells) {
      const row = Math.floor(cell / COLS)
      const col = cell % COLS
      if (clear(row, t, end, col, col)) next.add(cell)
      if (!clear(row, t, mid, col, col)) continue
      for (const to of [row + 1, row - 1])
        if (to >= 0 && isFree(street, to, col) && clear(to, mid, end, col, col)) next.add(to * COLS + col)
      for (const to of [col - 1, col + 1])
        if (isFree(street, row, to) && clear(row, t, end, col, to)) next.add(row * COLS + to)
    }
    cells = next
    for (const cell of cells) far = Math.max(far, Math.floor(cell / COLS))
  }
  return far
}

describe('ulica', () => {
  test('to samo ziarno daje tę samą ulicę, niezależnie od kolejności oglądania', () => {
    const a = makeStreet(5, 4)
    const b = makeStreet(5, 4)
    rowAt(b, 80)
    for (let row = 0; row < 80; row++) expect(rowAt(a, row)).toEqual(rowAt(b, row))
    const c = makeStreet(6, 4)
    rowAt(c, 80)
    expect(c.rows).not.toEqual(b.rows)
  })

  test('ruch zależy tylko od czasu', () => {
    const a = makeStreet(9, 7)
    const b = makeStreet(9, 7)
    for (let t = 0; t < 5000; t += 37) isHit(a, 12, 2, t)
    for (let row = 1; row < 40; row++) expect(isHit(a, row, 1, 8123)).toBe(isHit(b, row, 1, 8123))
  })

  test('start jest bezpieczny, a jezdnia zaczyna się zaraz za nim', () => {
    for (const seed of seeds(20)) {
      const street = makeStreet(seed, 10)
      expect(rowAt(street, 0)).toEqual({ kind: 'pavement', blocked: [] })
      expect(rowAt(street, 1).kind).toBe('pavement')
      expect(rowAt(street, 2).kind).toBe('lane')
    }
  })

  test('na każdej jezdni auta nie nachodzą na siebie i są luki', () => {
    for (const difficulty of LEVELS)
      for (const seed of seeds(30)) {
        const street = makeStreet(seed, difficulty)
        rowAt(street, 80)
        for (const lane of street.rows) {
          if (lane.kind !== 'lane') continue
          lane.cars.forEach((car, i) => {
            const next = lane.cars[i + 1]?.at ?? lane.period
            // Nawet liderowi luka zostawia czas na dwa skoki.
            expect((next - car.at - car.len) / lane.speed / 1.35).toBeGreaterThan((newGame(1, 1, 1).hopMs * 2) / 1000)
          })
        }
      }
  })

  test.each(LEVELS)('trudność %i: każdą ulicę da się przejść, także liderowi i od połowy czasu', (difficulty) => {
    for (const seed of seeds(12)) {
      for (const handicap of [0, 1])
        for (const start of [0, 15_000]) {
          const game = newGame(seed, difficulty, handicap)
          expect(reachable(game.street, game, start, 45)).toBe(45)
        }
    }
  })
})

describe('skoki', () => {
  test('stuknięcie rusza od razu, a stuknięcia w trakcie skoku czekają w kolejce', () => {
    const game = emptyGame()
    press(game, 'up', 100)
    expect(game.hop).toMatchObject({ row: 1, start: 100 })
    press(game, 'up', 130)
    press(game, 'left', 150)
    step(game, 100 + HOP_MS * 3)
    expect([game.row, game.col, game.hop, game.queue.length]).toEqual([2, START_COL - 1, null, 0])
  })

  test('szybkie stukanie, 8 razy na sekundę, nie gubi żadnego skoku', () => {
    const game = emptyGame()
    for (let i = 0; i < 80; i++) press(game, 'up', i * 125)
    step(game, 11_000)
    expect(game.row).toBe(80)
  })

  test('nie wychodzi za krawędź, za start ani na przeszkodę', () => {
    const game = emptyGame()
    game.street.rows[1] = { kind: 'pavement', blocked: [0] }
    press(game, 'down', 0)
    for (let i = 1; i < 6; i++) press(game, 'left', i * 200)
    press(game, 'up', 1400)
    step(game, 2000)
    expect([game.row, game.col, game.best]).toEqual([0, 0, 0])
  })

  test('liczba klatek nie zmienia wyniku', () => {
    const slow = newGame(3, 5, 0)
    const fast = newGame(3, 5, 0)
    for (let t = 0; t < PLAY_MS; t += 210) {
      press(slow, 'up', t)
      for (let f = t - 200; f < t; f += 7) step(fast, f)
      press(fast, 'up', t)
    }
    expect(score(slow)).toBe(score(fast))
    expect(slow.hits).toBe(fast.hits)
  })
})

describe('potrącenie', () => {
  test('ogłusza na około sekundę, cofa na chodnik i nie zabiera rekordu', () => {
    const game = wallGame()
    for (let i = 0; i < 5; i++) press(game, 'up', i * 200)
    step(game, 1000)
    expect(game.hits).toBe(1)
    expect(game.row).toBe(2)
    expect(game.best).toBe(4)
    expect(game.stunUntil - game.hitAt).toBe(1000)
    press(game, 'up', game.hitAt + 100)
    step(game, game.hitAt + 990)
    expect([game.row, game.hop]).toEqual([2, null])
    press(game, 'up', game.stunUntil + 10)
    step(game, game.stunUntil + 10 + HOP_MS)
    expect(game.row).toBe(3)
  })

  test('lider skacze wolniej i leży dłużej', () => {
    const game = wallGame(1)
    for (let i = 0; i < 5; i++) press(game, 'up', i * 200)
    step(game, 1000)
    expect(game.stunUntil - game.hitAt).toBe(1500)
    expect(game.hopMs).toBeGreaterThan(newGame(1, 1, 0).hopMs)
  })

  test('po cofnięciu zawsze stoi na wolnym polu chodnika', () => {
    for (const difficulty of [1, 10])
      for (const seed of seeds(20)) {
        const game = newGame(seed, difficulty, 0)
        for (let t = 0; t < PLAY_MS; t += 150) {
          const before = game.hits
          press(game, t % 450 ? 'up' : 'right', t)
          if (game.hits === before) continue
          expect(rowAt(game.street, game.row).kind).toBe('pavement')
          expect(isFree(game.street, game.row, game.col)).toBe(true)
        }
      }
  })
})

describe('wynik', () => {
  const reach = (rows: number, everyMs: number) => {
    const game = emptyGame()
    for (let i = 0; i < rows; i++) press(game, 'up', i * everyMs)
    step(game, PLAY_MS)
    return game
  }

  test('dalszy rząd zawsze wygrywa, a przy równym wcześniejszy', () => {
    expect(score(reach(11, 2900))).toBeGreaterThan(score(reach(10, 130)))
    expect(score(reach(10, 200))).toBeGreaterThan(score(reach(10, 201)))
  })

  test('powrót niżej nie odbiera wyniku', () => {
    const game = reach(10, 200)
    const before = score(game)
    const back = emptyGame()
    for (let i = 0; i < 10; i++) press(back, 'up', i * 200)
    for (let i = 0; i < 5; i++) press(back, 'down', 3000 + i * 200)
    step(back, PLAY_MS)
    expect(back.row).toBe(5)
    expect(score(back)).toBe(before)
  })

  test('kto nic nie robi, dostaje zero, a gra kończy się przed czasem szkieletu', () => {
    const game = newGame(1, 10, 1)
    step(game, DURATION_MS)
    expect([score(game), game.hits, game.t]).toEqual([0, 0, PLAY_MS])
    press(game, 'up', DURATION_MS)
    expect(game.hop).toBeNull()
    expect(DURATION_MS).toBeLessThanOrEqual(35_000)
    expect(DURATION_MS - PLAY_MS).toBeGreaterThan(1500)
  })
})

describe('dotyk', () => {
  test('krótki ruch to jeszcze nie przesunięcie', () => {
    expect(gesture(5, -8, 5)).toBeNull()
    // Trzęsawka przesuwa pole pod nieruchomym palcem.
    expect(gesture(0, 2, 25)).toBeNull()
  })
  test('cztery kierunki', () => {
    expect([gesture(30, 4, 30), gesture(-30, 4, -30), gesture(3, 30, 3), gesture(3, -30, 3)]).toEqual(['right', 'left', 'down', 'up'])
  })
  test('pod lustrem bok liczy się w układzie pola, więc kurczak skacze tam, gdzie widać ruch palca', () => {
    expect(gesture(30, 0, -30)).toBe('left')
    expect(gesture(-30, 0, 24)).toBe('right')
  })
  test('gdy trzęsawka zasłania kierunek, czeka na dłuższy ruch', () => {
    expect(gesture(24, 0, 4)).toBeNull()
    expect(gesture(24, 0, 4, true)).toBe('right')
  })
})

/** Zwykły człowiek: reaguje wolniej i myli się w ocenie odległości. */
const human = (seed: number, difficulty: number, handicap = 0) => careful(seed, difficulty, handicap, 200, 150)

describe('symulowani gracze', () => {
  const runs = seeds(60)
  const rows = (games: Game[]) => average(games.map((game) => game.best))

  test.each([1, 5, 10])('trudność %i: uważny wyraźnie wygrywa ze stukaniem na oślep', (difficulty) => {
    const report = [0, 1].map((handicap) => {
      const good = runs.map((seed) => careful(seed, difficulty, handicap))
      const plain = runs.map((seed) => human(seed, difficulty, handicap))
      const bad = runs.map((seed) => blind(seed, difficulty, handicap))
      const wins = good.filter((game, i) => score(game) > score(bad[i]!)).length
      return { handicap, careful: rows(good), carefulHits: average(good.map((g) => g.hits)), human: rows(plain), humanHits: average(plain.map((g) => g.hits)), blind: rows(bad), blindHits: average(bad.map((g) => g.hits)), wins, min: Math.min(...good.map((g) => g.best)) }
    })
    if (process.env.RAPORT) console.table(report)
    expect(report[0]!.careful).toBeGreaterThan(report[0]!.blind * 1.8)
    expect(report[0]!.human).toBeGreaterThan(report[0]!.blind * 1.5)
    expect(report[0]!.wins).toBeGreaterThanOrEqual(runs.length * 0.95)
  })

  test('każda większa trudność i handicap skracają drogę uważnego gracza', () => {
    const byLevel = [1, 4, 7, 10].map((difficulty) => rows(runs.map((seed) => careful(seed, difficulty))))
    for (let i = 1; i < byLevel.length; i++) expect(byLevel[i]).toBeLessThan(byLevel[i - 1]!)
    for (const difficulty of [1, 5, 10]) {
      const byHandicap = [0, 0.5, 1].map((handicap) => rows(runs.map((seed) => careful(seed, difficulty, handicap))))
      if (process.env.RAPORT) console.log(difficulty, byHandicap)
      expect(byHandicap[1]).toBeLessThan(byHandicap[0]!)
      expect(byHandicap[2]).toBeLessThan(byHandicap[1]!)
    }
  })
})
