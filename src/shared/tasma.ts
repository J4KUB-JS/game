/** Większe opóźnienie widza to przerwa w sieci: podgląd przeskakuje wtedy bliżej końca. */
const MAX_LAG_MS = 600
const LAG_MS = 150

/**
 * Taśma podglądu. Obrazy przychodzą co ok. 125 ms i nierówno, a widz ma widzieć płynny ruch, więc taśma
 * mówi w każdej klatce, między którymi dwoma obrazami jest i jak daleko. `ms` to czas gry w obrazie.
 * Nie wybiega przed ostatni obraz: gdy go zabraknie, staje, i tak sama dobiera zapas do sieci.
 */
export class Tasma<T extends { ms: number }> {
  private frames: T[] = []
  private head = 0
  private last?: number

  push(frame: T) {
    const end = this.frames.at(-1)
    // Gra zaczęła się od nowa, np. po odświeżeniu strony.
    if (end && frame.ms < end.ms) this.frames = []
    if (this.frames.at(-1)?.ms === frame.ms) this.frames.pop()
    if (this.frames.length === 0) this.head = frame.ms
    this.frames.push(frame)
  }

  /** `t` od 0 (`from`) do 1 (`to`). null: nie ma jeszcze żadnego obrazu. */
  play(now: number): { from: T; to: T; t: number } | null {
    const passed = now - (this.last ?? now)
    this.last = now
    const end = this.frames.at(-1)
    if (!end) return null
    this.head = end.ms - this.head > MAX_LAG_MS ? end.ms - LAG_MS : Math.min(end.ms, this.head + passed)
    while (this.frames.length > 1 && this.frames[1]!.ms <= this.head) this.frames.shift()
    const from = this.frames[0]!
    const to = this.frames[1] ?? from
    return { from, to, t: to === from ? 0 : Math.max(0, (this.head - from.ms) / (to.ms - from.ms)) }
  }
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Obraz ma być mały, a trzy miejsca po przecinku wystarczą do rysunku. */
export const round3 = (value: number) => Math.round(value * 1000) / 1000
