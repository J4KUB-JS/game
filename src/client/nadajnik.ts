import { FRAME_MAX_BYTES } from '../shared/config.ts'

/** Obraz idzie najwyżej co tyle, czyli 8 razy na sekundę. */
export const FRAME_MS = 125

/**
 * Wysyła obraz grającego. `share` można wołać co klatkę, bo tylko zapamiętuje ostatni obraz,
 * a JSON powstaje dopiero przy wysyłce. Gdy nikt nie ogląda, nic nie wychodzi.
 */
export class Nadajnik {
  private latest: unknown
  private fresh = false
  private on = false
  private sentAt = -Infinity
  private sentJson = ''
  private timer?: ReturnType<typeof setTimeout>

  constructor(private send: (json: string) => void) {}

  share = (frame: unknown) => {
    this.latest = frame
    this.fresh = true
    if (this.on) this.plan()
  }

  setOn(on: boolean) {
    this.on = on
    clearTimeout(this.timer)
    this.timer = undefined
    if (!on) return
    // Nowy widz potrzebuje obrazu, nawet gdy od ostatniego nic się nie zmieniło.
    this.sentJson = ''
    this.fresh = this.latest !== undefined
    if (this.fresh) this.plan()
  }

  private plan() {
    if (this.timer !== undefined) return
    const wait = this.sentAt + FRAME_MS - performance.now()
    if (wait <= 0) this.flush()
    else this.timer = setTimeout(() => this.flush(), wait)
  }

  private flush() {
    this.timer = undefined
    if (!this.fresh) return
    this.fresh = false
    const json = JSON.stringify(this.latest)
    if (json === undefined || json === this.sentJson) return
    this.sentJson = json
    this.sentAt = performance.now()
    if (json.length > FRAME_MAX_BYTES) console.warn(`Obraz podglądu ma ${json.length} znaków, serwer go odrzuci.`)
    this.send(json)
  }
}

/** Kogo oglądać: wybranego, a gdy już skończył, następnego przy stole, który jeszcze gra. */
export function nextTarget(all: string[], active: string[], chosen: string | undefined): string | undefined {
  const start = Math.max(0, all.indexOf(chosen ?? ''))
  return [...all.slice(start), ...all.slice(0, start)].find((id) => active.includes(id))
}
