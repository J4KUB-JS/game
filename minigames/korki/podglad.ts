import { CELLS, STEP_MS, advance, build, create, params, type Game } from './logic.ts'

// Podgląd dla widza. Ruch aut wynika z ziarna i z tego, kiedy które pole dostało drogę,
// więc widz dostaje spis budów i liczy całe miasto u siebie, klatka w klatkę.

/** Pola jako tekst, jeden znak na pole. */
const write = (cells: number[]) => String.fromCharCode(...cells.map((cell) => 48 + cell))
export const read = (text: string) => Array.from(text, (char) => char.charCodeAt(0) - 48).filter((cell) => cell >= 0 && cell < CELLS)

export interface Obraz {
  /** Czas od startu. Biegnie dalej także po końcu jazdy. */
  ms: number
  /** Utrudnienie grającego: od niego zależy prędkość aut. */
  h: number
  /** Budowy po kolei: krok symulacji i nowe pola. */
  b: [step: number, cells: string][]
  /** Gracz dotknął budynku, więc podpowiedź znika. */
  t?: 1
  /** Palec zaczął albo skończył w złym miejscu. */
  m?: 1
  /** Droga pod palcem. `o`: po puszczeniu zostanie. */
  d?: string
  o?: 1
  /** Rysunek, który niczego nie połączył, i kiedy to się stało. */
  f?: [path: string, ms: number]
}

/** To, co grający zapisuje po drodze, żeby złożyć obraz. */
export interface Notes {
  builds: [step: number, cells: string][]
  touched: boolean
  missed: boolean
  draft: { path: number[]; ok: boolean } | null
  failed: { path: number[]; ms: number } | null
  /** Wołaj tuż przed `build`: liczą się tylko pola, które jeszcze nie mają drogi. */
  log(game: Game, cells: number[]): void
}

export function fresh(): Notes {
  const builds: Notes['builds'] = []
  return {
    builds,
    touched: false,
    missed: false,
    draft: null,
    failed: null,
    log(game, cells) {
      const added = [...new Set(cells)].filter((cell) => !game.blocked[cell] && !game.roads[cell])
      if (added.length) builds.push([game.steps, write(added)])
    },
  }
}

export function pack(ms: number, h: number, { builds, touched, missed, draft, failed }: Notes): Obraz {
  // W dół, żeby widz nigdy nie policzył kroku, którego grający jeszcze nie zrobił.
  const image: Obraz = { ms: Math.floor(ms), h, b: [...builds] }
  if (touched) image.t = 1
  if (missed) image.m = 1
  if (draft) image.d = write(draft.path)
  if (draft?.ok) image.o = 1
  if (failed) image.f = [write(failed.path), Math.round(failed.ms)]
  return image
}

/** Doprowadza miasto widza do chwili `ms` i zwraca pola, które właśnie dostały drogę. Gdy obraz jest z innej gry, liczy ją od nowa. */
export function replay(game: Game, { h, b }: Obraz, ms: number, { seed, difficulty }: { seed: number; difficulty: number }): number[] {
  const all = b.map(([, cells]) => cells).join('')
  const missing = () => b.filter(([, cells]) => read(cells).some((cell) => !game.roads[cell]))
  const ahead = game.steps * STEP_MS - ms > 1000
  const alien = game.roads.some((road, cell) => road === 1 && !all.includes(write([cell])))
  const late = missing().some(([step]) => step < game.steps)
  if (ahead || alien || late || game.params.speed !== params(difficulty, h).speed) Object.assign(game, create(seed, difficulty, h, game.city))
  const added: number[] = []
  for (const [step, text] of missing()) {
    if (step * STEP_MS > ms) break
    const cells = read(text)
    advance(game, step * STEP_MS)
    build(game, cells)
    added.push(...cells)
  }
  advance(game, ms)
  return added
}
