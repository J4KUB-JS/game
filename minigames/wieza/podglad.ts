import { base, type Mug, type Placed, type Run } from './logic.ts'

export type Phase = 'move' | 'fall' | 'miss' | 'end'

export interface Stan {
  run: Run
  phase: Phase
  /** Upuszczony kufel: gdzie, na jakim poziomie i czy złoty. */
  dropped: Mug & { level: number; gold: boolean }
  /** Miejsce dotyku w procentach ekranu gry. */
  touch: { n: number; x: number; y: number } | null
  hurry: boolean
  /** Od kiedy trwa ten stan i od kiedy jeździ kufel, w milisekundach od początku gry. */
  since: number
  start: number
}

/** Tyle górnych pięter dostaje widz. Niższe są już pod ekranem, także po pudle. */
export const PIETRA = 12

/** x, szerokość i 1, gdy złoty. */
type Kufel = [number, number, number]

/** Obraz dla widza. Strony, z których ruszają kufle, i ich prędkość widz liczy z ziarna i poziomu. */
export interface Obraz {
  t: number
  since: number
  start: number
  phase: Phase
  /** Ile kufli stoi, a z nich najwyższe, od dołu. Beczkę widz zna sam. */
  placed: number
  tower: Kufel[]
  drops: number
  streak: number
  score: number
  last: { hit: boolean; cut: Kufel | null; perfect: boolean; gained: number; gold: boolean; fallen: Kufel[] } | null
  dropped: [...Kufel, number] | null
  touch: [number, number, number] | null
  hurry: boolean
}

const round = (value: number) => Math.round(value * 100) / 100
const pack = ({ x, width }: Mug, gold = false): Kufel => [round(x), round(width), gold ? 1 : 0]
const unpack = ([x, width, gold]: Kufel): Placed => ({ x, width, gold: gold === 1, gained: 0 })

export function obraz({ run, phase, dropped, touch, hurry, since, start }: Stan, t: number): Obraz {
  const { tower, drops, streak, score, last } = run
  const flying = phase === 'fall' || phase === 'miss'
  return {
    t: Math.round(t),
    since: Math.round(since),
    start: Math.round(start),
    phase,
    placed: tower.length - 1,
    tower: tower.slice(Math.max(1, tower.length - PIETRA)).map((mug) => pack(mug, mug.gold)),
    drops,
    streak,
    score,
    last: last && {
      hit: !!last.mug,
      cut: last.cut && pack(last.cut),
      perfect: last.perfect,
      gained: last.gained,
      gold: last.gold,
      fallen: last.fallen.map((mug) => pack(mug, mug.gold)),
    },
    dropped: flying ? [...pack(dropped, dropped.gold), round(dropped.level)] : null,
    touch: touch && [touch.n, round(touch.x), round(touch.y)],
    hurry,
  }
}

/** Wieża widza: na niewidocznych piętrach jest null. */
export type Widok = Omit<Stan, 'run'> & { run: Omit<Run, 'tower'> & { tower: (Placed | null)[] } }

export function odtworz(frame: Obraz, handicap: number): Widok {
  const { placed, last, dropped, touch } = frame
  const tower = frame.tower.map(unpack)
  const hidden = Array.from({ length: placed - tower.length }, () => null)
  const [x, width, gold, level] = dropped ?? [0, 0, 0, 0]
  return {
    run: {
      tower: [{ ...base(handicap), gold: false, gained: 0 }, ...hidden, ...tower],
      drops: frame.drops,
      streak: frame.streak,
      score: frame.score,
      last: last && { ...last, mug: last.hit ? tower.at(-1)! : null, cut: last.cut && unpack(last.cut), fallen: last.fallen.map(unpack) },
    },
    phase: frame.phase,
    dropped: { ...unpack([x, width, gold]), level },
    touch: touch && { n: touch[0], x: touch[1], y: touch[2] },
    hurry: frame.hurry,
    since: frame.since,
    start: frame.start,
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
