import { seededRandom } from '../../src/shared/random.ts'

// Szerokości i pozycje są w procentach szerokości pola, więc każdy telefon gra na tym samym.
export const DURATION_MS = 30_000
/** Wtedy kończymy sami i pokazujemy finał. Szkielet uznałby gracza bez wyniku za bezczynnego. */
export const LIMIT_MS = DURATION_MS - 1500
/** Taki błąd liczy się jako idealne trafienie: kufel się nie zwęża. */
export const PERFECT = 1.8
/** Węższy skrawek nie ustoi. */
export const MIN_WIDTH = 2
/** Od tylu idealnych z rzędu kufel odrasta o `REGROW` za każde kolejne. */
export const REGROW_FROM = 3
export const REGROW = 3
export const MAX_STREAK = 5
/** W każdej piątce kufli jeden jest złoty i wart dwa razy tyle. */
export const GOLD_EVERY = 5
/** Tyle górnych kufli zabiera pudło, razem z ich punktami. */
export const SMASH = 2
/** W ostatnich sekundach każdy kufel jest złoty. */
export const HURRY_MS = 5000

export interface Mug {
  /** Lewa krawędź. */
  x: number
  width: number
}

export interface Placed extends Mug {
  gold: boolean
  gained: number
}

export interface Landing {
  /** To, co zostało na wieży, albo null przy pudle. */
  mug: Mug | null
  /** Odcięty kawałek albo null. */
  cut: Mug | null
  perfect: boolean
}

/** Beczka na dole. Lider dostaje węższą, a z nią węższe kufle. */
export function base(handicap: number): Mug {
  const width = 42 * (1 - handicap * 0.35)
  return { x: (100 - width) / 2, width }
}

/** Z której strony rusza kolejny kufel i czy jest złoty. Tak samo u wszystkich graczy. */
export function mugs(seed: number): (index: number) => { fromRight: boolean; gold: boolean } {
  const random = seededRandom(seed)
  const drawn: { fromRight: boolean; gold: boolean }[] = []
  return (index) => {
    while (drawn.length <= index) {
      // Pierwszy w piątce nigdy nie jest złoty, żeby nikt nie dostał złotego na dzień dobry.
      const golden = 1 + Math.floor(random() * (GOLD_EVERY - 1))
      for (let i = 0; i < GOLD_EVERY; i++) drawn.push({ fromRight: random() < 0.5, gold: i === golden })
    }
    return drawn[index]!
  }
}

/** Prędkość w procentach pola na sekundę. Rośnie też z każdym postawionym kuflem. */
export function speed(difficulty: number, placed: number): number {
  return (32 + (difficulty - 1) * 13) * (1 + placed * 0.04)
}

/** Lewa krawędź kufla, który jeździ od ściany do ściany. */
export function position(ms: number, width: number, unitsPerSecond: number, fromRight: boolean): number {
  const range = 100 - width
  const way = ((ms / 1000) * unitsPerSecond) % (2 * range)
  const x = way <= range ? way : 2 * range - way
  return fromRight ? range - x : x
}

export function land(top: Mug, x: number): Landing {
  const { width } = top
  const offset = x - top.x
  if (Math.abs(offset) <= PERFECT) return { mug: { x: top.x, width }, cut: null, perfect: true }
  const left = width - Math.abs(offset)
  if (left < MIN_WIDTH) return { mug: null, cut: null, perfect: false }
  return {
    mug: { x: Math.max(x, top.x), width: left },
    cut: { x: offset > 0 ? top.x + width : x, width: Math.abs(offset) },
    perfect: false,
  }
}

/** Kufel to 10 punktów, idealny dodatkowo 5 za każdy stopień serii. Złoty liczy się podwójnie. */
export function points(streak: number, gold: boolean): number {
  return (10 + 5 * Math.min(streak, MAX_STREAK)) * (gold ? 2 : 1)
}

export interface Run {
  /** Na dole stoi beczka, dlatego kufli jest o jeden mniej niż pięter. */
  tower: Placed[]
  /** Ile razy gracz już upuścił kufel. */
  drops: number
  /** Idealne trafienia z rzędu. */
  streak: number
  /** Suma punktów kufli, które stoją. */
  score: number
  /** Ostatni upuszczony kufel. `fallen` to kufle strącone przez pudło. */
  last: (Landing & { gained: number; gold: boolean; fallen: Placed[] }) | null
}

export const newRun = (handicap: number): Run => ({
  tower: [{ ...base(handicap), gold: false, gained: 0 }],
  drops: 0,
  streak: 0,
  score: 0,
  last: null,
})

export function drop(run: Run, x: number, gold: boolean): Run {
  const landing = land(run.tower.at(-1)!, x)
  const drops = run.drops + 1
  if (!landing.mug) {
    // Beczka zostaje zawsze.
    const kept = Math.max(1, run.tower.length - SMASH)
    const fallen = run.tower.slice(kept)
    const lost = fallen.reduce((sum, mug) => sum + mug.gained, 0)
    const last = { ...landing, gained: 0 - lost, gold, fallen }
    return { tower: run.tower.slice(0, kept), drops, streak: 0, score: run.score - lost, last }
  }
  const streak = landing.perfect ? run.streak + 1 : 0
  const mug = streak >= REGROW_FROM ? grow(landing.mug, run.tower[0]!.width) : landing.mug
  const gained = points(streak, gold)
  const last = { ...landing, mug, gained, gold, fallen: [] }
  return { tower: [...run.tower, { ...mug, gold, gained }], drops, streak, score: run.score + gained, last }
}

/** Odrasta równo z obu stron, najwyżej do szerokości beczki i nie poza pole. */
function grow(mug: Mug, max: number): Mug {
  const width = Math.min(max, mug.width + REGROW)
  const x = mug.x - (width - mug.width) / 2
  return { x: Math.max(0, Math.min(100 - width, x)), width }
}
