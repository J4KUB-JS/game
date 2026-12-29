import { PLAY_MS, type Game, type Move } from './logic.ts'

const MOVES: Move[] = ['up', 'down', 'left', 'right']

/** Obraz dla widza. Ulicę i auta widz liczy z ziarna i czasu, więc idą tylko ostatnie skoki i potrącenia. */
export interface Obraz {
  t: number
  /** Skok: początek, skąd (rząd, kolumna), dokąd i numer kierunku. */
  hops: [number, number, number, number, number, number][]
  /** Ile było potrąceń, a z ostatnich: kiedy, gdzie (rząd i miejsce) i dokąd odrzuciło kurczaka. */
  hits: number
  knocks: [number, number, number, number, number][]
  best: number
  bestAt: number
  pressed: boolean
}

export const obraz = (game: Game, now: number, pressed: boolean): Obraz => ({
  t: Math.round(now),
  hops: game.trail.map(({ start, fromRow, fromCol, row, col, move }) => [Math.round(start), fromRow, fromCol, row, col, MOVES.indexOf(move)]),
  hits: game.hits,
  knocks: game.knocks.map(({ at, row, x, backRow, backCol }) => [Math.round(at), row, Math.round(x * 100) / 100, backRow, backCol]),
  best: game.best,
  bestAt: Math.round(game.bestAt),
  pressed,
})

/** Ustawia grę widza tak, jak wyglądała u grającego w chwili `now`. Pokazuje tylko to, co do tej chwili się stało. */
export function pokaz(game: Game, { hops, hits, knocks, best, bestAt }: Obraz, now: number) {
  const time = Math.min(now, PLAY_MS)
  game.t = time
  if (bestAt <= time) game.best = Math.max(game.best, best)

  const past = knocks.filter(([at]) => at <= time)
  const knock = past.at(-1)
  if (knock) {
    const [at, row, x, backRow, backCol] = knock
    game.hits = hits - (knocks.length - past.length)
    game.hitAt = at
    game.hitRow = row
    game.hitX = x
    game.stunUntil = at + game.stunMs
    game.row = backRow
    game.col = backCol
  }

  // Skoki sprzed potrącenia są już nieważne: kurczak wylądował tam, dokąd go odrzuciło.
  const jumps = hops.filter(([start]) => start <= time && start > game.hitAt)
  const last = jumps.at(-1)
  const flying = !!last && time < last[0] + game.hopMs
  for (const [, , , row, col] of flying ? jumps.slice(0, -1) : jumps) {
    game.best = Math.max(game.best, row)
    game.row = row
    game.col = col
  }
  if (!flying) game.hop = null
  // Ten sam skok zostaje tym samym obiektem, bo po zmianie obiektu poznaje się lądowanie.
  else if (game.hop?.start !== last[0]) {
    const [start, fromRow, fromCol, row, col, move] = last
    game.hop = { start, fromRow, fromCol, row, col, move: MOVES[move]! }
  }
}

/** Widz ogląda grę z takim opóźnieniem, żeby następny obraz zdążył przyjść, zanim będzie potrzebny. */
export const LAG_MS = 160

/**
 * Czas gry grającego odtworzony u widza. Najszybciej dostarczony obraz wyznacza zegar, więc spóźnione go nie cofają.
 * Ten sam zegar mają `rzut`, `wieza`, `zamowienie` i `kurczak`, bo minigra nie sięga poza swój folder.
 */
export function zegar(t?: number) {
  let offset = Infinity
  const dostroj = (ms: number) => {
    offset = Math.min(offset, performance.now() - ms)
  }
  if (t !== undefined) dostroj(t)
  return {
    dostroj,
    /** Przed pierwszym obrazem stoi na zerze. */
    teraz: () => (offset === Infinity ? 0 : Math.max(0, performance.now() - offset - LAG_MS)),
  }
}
