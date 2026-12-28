import { useEffect, useMemo, useState } from 'react'
import type { GameConnection } from './session.ts'

/** Co tyle serwer wysyła stan wspólnej gry (TICK_MS w src/server/sharedGame.ts). */
const STEP_MS = 50
/** Większego spóźnienia nie wyrównujemy, bo gracz czułby je w sterowaniu. */
const MAX_DELAY_MS = 150
/** Z tylu ostatnich stanów (2 sekundy) oceniamy, jak bardzo szarpie sieć. */
const WINDOW = 40

/**
 * Bufor na nierówną sieć. Stan numer i powinien przyjść po i * 50 ms od pierwszego. Najszybsze w oknie wyznaczają
 * początek osi czasu, najwolniejsze zapas, z jakim gramy. Na równej sieci zapasu nie ma, a po długiej przerwie
 * stany już spóźnione przepadają i zostaje najnowszy.
 */
export class Playout {
  private count = 0
  private queue: { json: string; at: number }[] = []
  private offsets: number[] = []

  push(json: string, now: number) {
    const due = this.count++ * STEP_MS
    this.offsets.push(now - due)
    if (this.offsets.length > WINDOW) this.offsets.shift()
    const start = Math.min(...this.offsets)
    const delay = Math.min(MAX_DELAY_MS, Math.max(...this.offsets) - start)
    this.queue.push({ json, at: start + due + delay })
  }

  /** Stan do pokazania w tej klatce albo undefined, gdy zostaje poprzedni. */
  next(now: number): string | undefined {
    let json: string | undefined
    while (this.queue.length > 0 && this.queue[0]!.at <= now) json = this.queue.shift()!.json
    return json
  }
}

/** Stan wspólnej gry w równym rytmie. `active` jest prawdą, gdy trwa wspólna gra. */
export function useSteadyState(room: GameConnection, active: boolean, current: string): unknown {
  const [json, setJson] = useState(current)

  useEffect(() => {
    if (!active) return setJson('')
    const playout = new Playout()
    let last = ''
    const take = () => {
      const fresh = room.state?.shared
      if (!fresh || fresh === last) return
      last = fresh
      playout.push(fresh, performance.now())
    }
    take()
    room.onStateChange(take)
    let frame = requestAnimationFrame(function draw() {
      const next = playout.next(performance.now())
      if (next !== undefined) setJson(next)
      frame = requestAnimationFrame(draw)
    })
    return () => {
      room.onStateChange.remove(take)
      cancelAnimationFrame(frame)
    }
  }, [room, active])

  return useMemo<unknown>(() => (json ? JSON.parse(json) : undefined), [json])
}
