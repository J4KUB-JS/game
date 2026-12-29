// Zegar widza. Obrazy przychodzą kilka razy na sekundę i nierówno, a ruch ma być płynny.
// Ten sam plik mają `klient`, `korki`, `otchlan` i `zdrowie`, bo minigra nie sięga poza swój folder.

/** Widz ogląda grę z takim opóźnieniem. Zwykle ma już wtedy następny obraz i wie, dokąd zmierza ruch. */
const DELAY_MS = 180
/** Przy większej różnicy zegar przeskakuje, zamiast gonić. */
const JUMP_MS = 600
/** Gdy ekran był zgaszony, obrazy się zbierają. Starszych i tak nikt nie obejrzy. */
const MAX_IMAGES = 120

export class Tasma<Image> {
  /** Obrazy od najstarszego. Pierwszy jest sprzed chwili, którą widać. */
  images: Image[] = []
  private came = 0
  private read = 0
  private clock: number | null = null

  /** `when` podaje czas gry zapisany w obrazie. */
  constructor(private readonly when: (image: Image) => number) {}

  add(image: Image, time: number) {
    const last = this.images.at(-1)
    const later = last === undefined ? 1 : this.when(image) - this.when(last)
    // Czas się cofnął: to już inny gracz albo nowa gra.
    if (later < 0) {
      this.images = []
      this.clock = null
    }
    if (later === 0) this.images[this.images.length - 1] = image
    else {
      this.images = [...this.images, image].slice(-MAX_IMAGES)
      this.came = time
    }
  }

  /** Która chwila gry jest teraz na ekranie widza. Nigdy nie wyprzedza ostatniego obrazu. Null: nie ma jeszcze żadnego. */
  now(time: number): number | null {
    const last = this.images.at(-1)
    if (last === undefined) return null
    const newest = this.when(last)
    const goal = Math.max(0, newest + Math.min(DELAY_MS, time - this.came) - DELAY_MS)
    const dt = time - this.read
    this.read = time
    if (this.clock === null || Math.abs(goal - this.clock) > JUMP_MS) this.clock = goal
    else {
      // Zegar idzie równo, a różnicę nadrabia niezauważalną zmianą tempa.
      const drift = Math.min(0.2, Math.max(-0.2, (goal - this.clock - dt) / 800))
      this.clock = Math.min(newest, this.clock + dt * (1 + drift))
    }
    while (this.images.length > 1 && this.when(this.images[1]!) <= this.clock) this.images.shift()
    return this.clock
  }
}
