// Wspólne typy Wózkowiska. Odległości są w odcinkach toru, `x` to bok jezdni: od -1 (lewa krawędź) do 1 (prawa).

export type Przedmiot = 'kebab' | 'piwo' | 'kapsel' | 'ochrona'

/** Wózek w stanie gry. Tyle o cudzym wózku wie każdy telefon, więc pola są krótkie, a liczby zaokrąglone. */
export interface Wozek {
  /** Id gracza albo `bot0`, `bot1`… */
  id: string
  /** Numer postaci i koloru z `COLORS`. */
  i: number
  bot: boolean
  /** Droga od linii startu. Na polach startowych jest ujemna. */
  d: number
  x: number
  v: number
  vx: number
  /** Skręt od -1 do 1. */
  steer: number
  /** Kierunek driftu: -1, 0 albo 1. */
  drift: number
  /** Czas ładowania driftu, poziom liczy `poziom()`. */
  charge: number
  /** Ile sekund zostało zrywu i do jakiej prędkości. Powyżej 80 to kebab, który taranuje. */
  boost: number
  top: number
  /** Od 1 do 0: bączek po trafieniu. */
  spin: number
  /** Tyle sekund nic go nie rusza. */
  safe: number
  /** Od `TUNE.air` do 0: lot nad garbem. */
  air: number
  item: Przedmiot | null
  /** Sekunda mety albo 0. */
  done: number
}

export interface Kaluza {
  id: number
  d: number
  x: number
  /** Kto rozlał. Puste: była tu od początku. */
  by: string
  /** Sekunda, od której leży. */
  t: number
}

export interface Strzal {
  id: number
  kind: 'kapsel' | 'ochrona'
  by: string
  /** Cel. Puste: leci prosto przed siebie. */
  to: string
  d: number
  x: number
  /** Ile sekund leci i kiedy ma trafić. */
  t: number
  eta: number
}

/** Coś, o czym mają się dowiedzieć wszyscy. */
export interface Zdarzenie {
  n: number
  typ: 'trafiony' | 'uciekl' | 'rozlane' | 'strzal' | 'meta'
  /** Kogo dotyczy i kto to zrobił. */
  id: string
  by: string
  czym?: Przedmiot
}

/** Rzeczy, których potrzebuje rysunek, dźwięk i sterowanie, a które każdy telefon liczy sam. */
export interface Aktor extends Wozek {
  name: string
  /** Wózek, który prowadzi albo ogląda ten telefon. */
  me: boolean
  /** Wychylenie wózka i podskok (sekundy, najwyżej `TUNE.hop`). */
  lean: number
  hop: number
  /** Poza jezdnią. */
  off: boolean
  /** Miejsce od 1. */
  place: number
  /** W powietrzu machnął kciukiem. */
  trick: number
  /** Właśnie użyty przedmiot i chwila (`performance.now()`), od której postać go pokazuje i rzuca. */
  rzuca?: { co: Przedmiot; t0: number }
  /** Wybuch na wózku: trafienie albo nowy poziom driftu. `sila` od 0 do 1. */
  bum?: { t0: number; kolor: string; sila: number }
}

/** Jedna klatka gry do narysowania. */
export interface Scena {
  /** Sekunda wyścigu. */
  t: number
  /** Wszystkie wózki, w stałej kolejności. */
  k: Aktor[]
  me: Aktor
  mud: Kaluza[]
  shots: Strzal[]
  /** Torby z przedmiotami; `off` większe od zera znaczy, że ten telefon ją właśnie zebrał. */
  box: { d: number; x: number; off: number }[]
  /** Wstrząs w pikselach, błysk od 0 do 1 i chwila (`performance.now()`), do której coś nas goni. */
  shake: number
  flash: number
  /** Krótkie zbliżenie kamery po mocnym zdarzeniu, od 1 do 0. */
  cios: number
  warnTill: number
  bits: Iskra[]
}

export interface Iskra {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  c: string
  s: number
}

/** Tor na daną grę. Liczy się z ziarna, tak samo na serwerze i telefonach. */
export interface Tor {
  /** Zakręt i wysokość każdego odcinka. */
  T: { c: number; y: number }[]
  N: number
  LAPS: number
  /** Miejsca toreb, pól zrywu [odcinek, bok] i garbów. */
  BOX: number[]
  PAD: [number, number][]
  JUMP: number[]
  at(d: number): { c: number; y: number }
  /** Reszta z okrążenia i najkrótsza droga między dwoma miejscami toru. */
  wrap(d: number): number
  gap(a: number, b: number): number
}

/** Płótno i kamera, wspólne dla świata i wózków. Świat zmienia je co klatkę. */
export interface Kamera {
  x: CanvasRenderingContext2D
  /** Szerokość, wysokość (CSS px) i gęstość. */
  W: number
  H: number
  D: number
  F: number
  camD: number
  base: number
  /** Boczne wygięcie drogi na kolejnych odcinkach od `base`. */
  X_: Float64Array
  /** Bez ozdobnego ruchu (`prefers-reduced-motion`). */
  calm: boolean
}

export interface RysunkiWozkow {
  /** Rysują w punkcie (0,0) układu ustawionego przez świat. */
  kart(k: Aktor, now: number, scena: Scena): void
  crate(now: number): void
  mud(): void
  cap(now: number): void
  guard(now: number): void
}

export interface Swiat {
  kamera: Kamera
  /** Dopasowuje płótno do rozmiaru elementu. */
  fit(): void
  draw(scena: Scena, now: number): void
  /** Miejsce na ekranie; null, gdy za kamerą albo za horyzontem. Ważne po `draw`. */
  pt(d: number, x: number): { x: number; y: number; s: number } | null
}

/** Stan wspólnej gry na serwerze. */
export interface State {
  /** Ziarno i trudność 1-10. */
  seed: number
  hard: number
  ms: number
  /** Licznik losowań i numerów. */
  rng: number
  nr: number
  k: Wozek[]
  /** Pamięć botów i zegary graczy. Telefon jej nie potrzebuje, więc ma być mała. */
  bots: Record<string, Bot>
  gracze: Record<string, Lacze>
  mud: Kaluza[]
  shots: Strzal[]
  ev: Zdarzenie[]
  over: boolean
}

export interface Bot {
  lane: number
  act: number
  wait: number
  wob: number
  roll: number
}

export interface Lacze {
  /** Który telefon prowadzi (los z chwili wejścia) i jego zegar z ostatniego ruchu. Puste: nikt się jeszcze nie odezwał. */
  run: string
  c: number
  /** Milisekundy ciszy. Po dłuższej wózek jedzie sam. */
  cisza: number
  /** Milisekundy spokoju od strzałów botów. */
  spokoj: number
}

/** Ruch gracza, 20 razy na sekundę. Wózek liczy telefon, serwer pilnuje granic. */
export interface Ruch {
  run: string
  c: number
  /** Stan własnego wózka. */
  w?: Pick<Wozek, 'd' | 'x' | 'v' | 'vx' | 'steer' | 'drift' | 'charge' | 'boost' | 'top' | 'spin' | 'safe' | 'air' | 'item'>
  /** Użyty przedmiot. */
  uzyj?: Przedmiot
  /** Strzał, który trafił we mnie albo mnie minął. */
  strzal?: { id: number; hit: boolean }
  /** Kałuża, na której wpadłem w poślizg. */
  kaluza?: number
}
