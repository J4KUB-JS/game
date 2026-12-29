import type { SharedLogic } from '../shared/minigame.ts'

/**
 * 20 razy na sekundę. Tyle zakładają Kapsle (wygładzają ruch między stanami co 50 ms) i strona testowa,
 * a stan 8 graczy to wtedy kilkanaście KB/s na telefon.
 */
export const TICK_MS = 50
/** Ruch gracza to kilka liczb. Większy jest błędem albo żartem. */
const MAX_INPUT_LENGTH = 2_000

interface Options {
  logic: SharedLogic
  durationMs: number
  /** Nowy stan jako JSON, najwyżej raz na TICK_MS. */
  onState(json: string): void
  /** Koniec gry. null: gra się zepsuła albo nie oddała wyników, więc rundy nie ma jak rozstrzygnąć. */
  onEnd(scores: Record<string, number> | null): void
}

/** Prowadzi jedną wspólną minigrę: pilnuje zegara, ruchów i końca. Błąd w minigrze nie wychodzi poza tę klasę. */
export class SharedGame {
  private state: unknown
  private ticks = 0
  private startedAt = 0
  private timer?: NodeJS.Timeout
  private running = false

  constructor(private options: Options) {}

  /** `elapsedMs` większe od zera, gdy gra wraca po zmianie kodu serwera. */
  start(init: () => unknown, elapsedMs = 0) {
    this.ticks = Math.floor(elapsedMs / TICK_MS)
    this.startedAt = performance.now() - this.ticks * TICK_MS
    this.running = true
    this.guard(() => {
      this.state = init()
      this.publish()
      this.schedule()
    })
  }

  stop() {
    this.running = false
    clearTimeout(this.timer)
  }

  get elapsedMs() {
    return this.ticks * TICK_MS
  }

  input(playerId: string, input: unknown) {
    if (!this.running) return
    try {
      // Przez JSON, żeby minigra dostała to samo co na stronie testowej.
      const json = JSON.stringify(input)
      if (!json || json.length > MAX_INPUT_LENGTH) return
      this.state = this.options.logic.input(this.state, playerId, JSON.parse(json))
    } catch (error) {
      console.error('Minigra odrzuciła ruch gracza', error)
    }
  }

  private step() {
    const { logic, durationMs } = this.options
    const last = Math.ceil(durationMs / TICK_MS)
    // Krok jest stały, a spóźniony zegar nadrabia, żeby czas gry nie odstawał od czasu na telefonach.
    const due = Math.min(last, Math.floor((performance.now() - this.startedAt + 1) / TICK_MS))
    // Zegar potrafi obudzić się o ułamek ms za wcześnie.
    if (due <= this.ticks) return this.schedule()
    let scores: Record<string, number> | null = null
    while (!scores && this.ticks < due) {
      this.state = logic.tick(this.state, TICK_MS)
      this.ticks++
      scores = logic.scores(this.state)
    }
    this.publish()
    if (scores || this.ticks >= last) this.end(scores)
    else this.schedule()
  }

  private schedule() {
    const next = this.startedAt + (this.ticks + 1) * TICK_MS
    this.timer = setTimeout(() => this.guard(() => this.step()), next - performance.now())
  }

  private publish() {
    this.options.onState(JSON.stringify(this.state))
  }

  private guard(action: () => void) {
    try {
      action()
    } catch (error) {
      console.error('Błąd wspólnej minigry', error)
      this.end(null)
    }
  }

  private end(scores: Record<string, number> | null) {
    if (!this.running) return
    this.stop()
    this.options.onEnd(scores)
  }
}
