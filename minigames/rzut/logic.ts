import { seededRandom } from '../../src/shared/random.ts'

// Stół widziany z góry. Jednostka to szerokość stołu, więc każdy telefon ma te same warunki.
export const DURATION_MS = 30_000
export const THROWS = 5
export const HEIGHT = 1.6
export const BALL = { x: 0.5, y: 1.36 }
export const BALL_RADIUS = 0.055
export const FLIGHT_MS = 600

export interface Point {
  x: number
  y: number
}
export interface Sample extends Point {
  ms: number
}
export interface Cup extends Point {
  /** Wychylenie na boki, pełny okres w ms i początek ruchu. */
  sway: number
  period: number
  phase: number
}

/** Na stół patrzymy trochę z ukosa, więc otwór kubka jest niższy niż szerszy. */
export const OVAL = 0.8

/** Połowa szerokości kubka. Trafia piłka, której środek wpadnie w otwór. */
export function radius(difficulty: number, handicap: number): number {
  return (0.17 - (difficulty - 1) * 0.0095) * (1 - handicap * 0.3)
}

/** Kubki na kolejne rzuty, te same dla wszystkich. Od trudności 3 jeżdżą na boki. */
export function cups(seed: number, difficulty: number): Cup[] {
  const random = seededRandom(seed)
  const sway = Math.max(0, difficulty - 2) * 0.03
  return Array.from({ length: THROWS }, () => ({
    x: 0.5 + (random() - 0.5) * (0.56 - sway * 1.8),
    y: BALL.y - 0.75 - random() * 0.35,
    sway,
    period: 4200 - difficulty * 200,
    phase: random() * 2 * Math.PI,
  }))
}

export function cupAt(cup: Cup, ms: number): Point {
  return { x: cup.x + cup.sway * Math.sin((ms / cup.period) * 2 * Math.PI + cup.phase), y: cup.y }
}

/** Tyle ms końcówki ruchu liczy się do rzutu. */
const FLICK_MS = 120
/** Palec, który stoi dłużej przed puszczeniem, rozmyślił się i nie rzuca. */
const STOP_MS = 100

const way = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
/** Początek liczonej końcówki ruchu, gdy kończy się on próbką `end`. */
const startOf = (samples: Sample[], end: Sample) => samples.findIndex((s) => end.ms - s.ms <= FLICK_MS)

/**
 * Koniec ruchu, bez stania w miejscu tuż przed puszczeniem. Wiele telefonów przy puszczeniu
 * powtarza ostatnie miejsce kilkanaście ms później i bez tego rzut byłby na nich słabszy.
 */
function endOf(samples: Sample[]): number {
  let end = samples.length - 1
  while (end > 0) {
    const last = samples[end]!
    const before = samples[end - 1]!
    const start = samples[startOf(samples, before)]!
    const speed = way(start, before) / Math.max(1, before.ms - start.ms)
    if (way(before, last) > (speed / 4) * (last.ms - before.ms)) break
    end--
  }
  return end
}

/**
 * Ile ms palec naprawdę się ruszał. Telefon milczy, dopóki palec stoi, więc pierwszy odcinek potrafi mieć w sobie
 * samo czekanie po dotknięciu. Odcinek ponad dwa razy wolniejszy od dalszego ruchu to rozpęd i liczy się krócej.
 */
function movingMs(samples: Sample[], start: number, end: number): number {
  let ms = 0
  for (let i = end; i > start; i--) {
    const here = samples[i]!
    const before = samples[i - 1]!
    const gap = here.ms - before.ms
    const speed = way(here, samples[end]!) / Math.max(1, ms)
    // Z krótszej resztki ruchu nie da się uczciwie policzyć prędkości.
    ms += ms < 16 || speed === 0 ? gap : Math.min(gap, (2 * way(before, here)) / speed)
  }
  return ms
}

/** Z końcówki ruchu palca liczy miejsce lądowania. Null, gdy to nie był rzut w górę. */
export function landing(samples: Sample[]): Point | null {
  if (samples.length === 0) return null
  const end = endOf(samples)
  const last = samples[end]!
  if (samples.at(-1)!.ms - last.ms > STOP_MS) return null
  // Liczy się samo pstryknięcie, a nie wcześniejsze celowanie palcem.
  const start = startOf(samples, last)
  const first = samples[start]!
  const dx = last.x - first.x
  const dy = last.y - first.y
  const length = Math.hypot(dx, dy)
  if (dy >= 0 || length < 0.06) return null
  const speed = length / (Math.max(16, movingMs(samples, start, end)) / 1000)
  // Pierwiastek łagodzi różnice siły: dwa razy szybciej to tylko 1,4 raza dalej.
  // Najmocniejszy rzut kończy się na brzegu stołu.
  const distance = Math.min(BALL.y - BALL_RADIUS, 0.45 * Math.sqrt(speed))
  return { x: BALL.x + (dx / length) * distance, y: BALL.y + (dy / length) * distance }
}

/** Odległość piłki od środka kubka, liczona tak, że brzeg otworu jest wszędzie w odległości `radius`. */
export function miss(ball: Point, cup: Point): number {
  return Math.hypot(ball.x - cup.x, (ball.y - cup.y) / OVAL)
}

/** Trafienie to 100 i do 20 za sam środek, pudło do 40 za bliskość. Dzięki temu rzadko jest remis. */
export function points(ball: Point, cup: Point, r: number): number {
  const off = miss(ball, cup)
  if (off <= r) return 100 + Math.round(20 * (1 - off / r))
  return Math.round(40 * Math.max(0, 1 - (off - r) / 0.5))
}

export const isHit = (score: number) => score >= 100

/** Ile trafień z rzędu jest na końcu listy. */
export function streak(scores: number[]): number {
  return scores.length - 1 - scores.findLastIndex((score) => !isHit(score))
}

/** Suma gry: każde kolejne trafienie z rzędu daje o 25 więcej, a ostatni, złoty kubek liczy się podwójnie. */
export function gains(scores: number[]): number[] {
  return scores.map((score, i) => {
    const bonus = isHit(score) ? (streak(scores.slice(0, i + 1)) - 1) * 25 : 0
    return (score + bonus) * (i === THROWS - 1 ? 2 : 1)
  })
}

export const total = (scores: number[]) => gains(scores).reduce((a, b) => a + b, 0)

/** Gdzie leży piłka po pudle. Obok kubka odbija się od niego, a dalej toczy się w kierunku rzutu. */
export function bounce(ball: Point, cup: Point, r: number, from: Point): Point {
  const near = miss(ball, cup) < r * 2
  const dx = near ? ball.x - cup.x : ball.x - from.x
  const dy = near ? ball.y - cup.y : ball.y - from.y
  const length = Math.hypot(dx, dy) || 1
  return { x: ball.x + (dx / length) * 0.24, y: ball.y + (dy / length) * 0.24 }
}
