import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { buzz, chord, hum, tone, unlock } from './dzwiek.ts'
import { END_MS, LIMIT_MS, STEP_MS, current, metres, plan, press, release, start, step, type Event, type Game } from './logic.ts'
import { draw, type Bubble } from './rysunek.ts'
import css from './otchlan.module.css'

/** Po zablokowaniu telefonu gra rusza dalej, zamiast nadrabiać cały czas naraz. */
const MAX_FRAME_MS = 100
const MAX_BUBBLES = 80
const GOLD = '#ffc928'
const GOOD = '#8dffcf'
const BAD = '#ff8a73'

/** Im głębiej, tym dalsze zdanie. Nowe co tyle metrów. */
const SAY = ['Jeszcze można wrócić.', 'Czego tu szukasz?', 'Teraz ona patrzy na ciebie.', 'Tu nikt nie udaje.', 'Znasz to miejsce.', 'Puść.']
const SAY_EVERY = 55

interface Word {
  text: string
  color: string
  id: number
  until: number
}
interface Hud {
  sum: number
  depth: number
  word: Word
  say: string
}

const any = (from: number, to: number) => from + Math.random() * (to - from)

export function View({ me, difficulty, handicap, seed, finish }: ViewProps) {
  const [dives] = useState(() => plan(seed, difficulty, handicap))
  const game = useRef<Game>(start())
  const canvas = useRef<HTMLCanvasElement>(null)
  const finger = useRef<number | null>(null)
  const touched = useRef(false)
  const [hud, setHud] = useState<Hud>({ sum: 0, depth: 0, say: '', word: { text: 'Przytrzymaj!', color: '#fff', id: 0, until: Infinity } })

  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const board = canvas.current!
    const pen = board.getContext('2d')!
    const font = getComputedStyle(board).getPropertyValue('--display').trim() || 'sans-serif'
    let bubbles: Bubble[] = []
    let word: Word = { text: 'Przytrzymaj!', color: '#fff', id: 0, until: Infinity }
    let shake = 0
    let flash = 0
    let travel = 0
    let shown = 0
    let beat = 0
    let given = false

    const say = (text: string, color: string, ms = 1100) => {
      word = { text, color, id: word.id + 1, until: game.current.ms + ms }
    }
    const splash = (count: number, dir: 1 | -1) => {
      for (let i = 0; i < count; i++) bubbles.push({ angle: any(0, 2 * Math.PI), z: dir > 0 ? any(0.1, 0.6) : any(0.2, 2.2), dir, size: any(3, 10) })
    }

    function react(event: Event) {
      switch (event.type) {
        case 'dive':
          word = { ...word, text: '' }
          splash(16, 1)
          tone({ from: 300, to: 90, ms: 350, type: 'sine', volume: 0.2 })
          buzz(12)
          break
        case 'fake':
          tone({ from: 210, to: 160, ms: 220, type: 'sine', volume: 0.12 })
          break
        case 'warn':
          shake = 8
          tone({ from: 1400, to: 1900, ms: 260, type: 'square', volume: 0.05 })
          buzz([15, 20, 15, 20, 15])
          break
        case 'bank':
          hum(0)
          splash(30, -1)
          if (event.brave) {
            say(`W ostatniej chwili! +${event.gain}`, GOLD)
            flash = 0.35
            chord([523, 784, 1047, 1319])
            buzz([20, 20, 60])
          } else {
            say(`+${event.gain}`, GOOD)
            chord([440, 659])
            buzz(15)
          }
          break
        case 'blink':
          hum(0)
          say(event.lost > 60 ? `Mrugnęła. Przepadło ${event.lost} m` : 'Mrugnęła.', BAD, 1300)
          shake = 26
          tone({ from: 110, to: 30, ms: 700, type: 'sine', volume: 0.55 })
          tone({ from: 70, to: 38, ms: 1300, type: 'sawtooth', volume: 0.12 })
          buzz([120, 50, 160])
          break
        case 'end':
          say('Dno kufla!', GOLD, 5000)
          chord([392, 523, 659], 100)
          break
      }
    }

    // Kto nie dotknął ekranu, nie oddaje wyniku i jest ostatni.
    const give = () => {
      if (given) return
      given = true
      if (touched.current) finish(game.current.sum)
    }
    const limit = setTimeout(give, LIMIT_MS)
    const hide = () => {
      if (!document.hidden) return
      finger.current = null
      game.current = release(game.current, dives)
    }
    document.addEventListener('visibilitychange', hide)

    let last = performance.now()
    let left = 0
    let request = requestAnimationFrame(function frame() {
      const time = performance.now()
      const dt = Math.min(MAX_FRAME_MS, time - last)
      last = time
      left += dt
      let now = game.current
      while (left >= STEP_MS) {
        now = step(now, dives)
        left -= STEP_MS
      }
      const { events } = now
      now = game.current = { ...now, events: [] }
      events.forEach(react)

      const down = now.phase === 'down'
      const run = now.ms - now.since
      const depth = down ? metres(run) : 0
      const warned = down && run >= current(now, dives).blink - current(now, dives).lead
      if (down) {
        travel += (dt / 1000) * (1.6 + run * 0.0011)
        if (Math.random() < 0.35) splash(1, 1)
        hum(48 + run * 0.009 + (warned ? any(0, 120) : 0))
        // Serce bije coraz szybciej.
        if (now.ms > beat) {
          beat = now.ms + Math.max(210, 720 - run * 0.085)
          tone({ from: 72, to: 38, ms: 130, type: 'sine', volume: 0.4 })
          tone({ from: 60, to: 34, ms: 120, type: 'sine', volume: 0.28, after: 130 })
        }
      } else if (now.phase === 'rise') travel -= (dt / 1000) * 9

      bubbles = bubbles
        .map((bubble) => ({ ...bubble, z: bubble.z - ((bubble.dir * dt) / 1000) * (bubble.dir > 0 ? 1.1 : 2.4) }))
        .filter(({ z }) => z > -0.15 && z < 3)
        .slice(-MAX_BUBBLES)
      shake *= 0.986 ** dt
      flash *= 0.988 ** dt
      shown = now.sum - shown < 1 ? now.sum : shown + (now.sum - shown) * Math.min(1, dt * 0.012)

      draw(pen, { game: now, dive: current(now, dives), time, travel, bubbles, me, font, calm, shake: calm ? 0 : shake, flash: calm ? 0 : flash })
      if (now.ms > word.until) word = { ...word, text: '' }
      const next: Hud = { sum: Math.round(shown), depth, word, say: SAY[Math.min(SAY.length, Math.floor(depth / SAY_EVERY)) - 1] ?? '' }
      setHud((old) => (old.sum === next.sum && old.depth === next.depth && old.say === next.say && old.word === next.word ? old : next))

      if (now.overAt !== null && now.ms - now.overAt > END_MS) return give()
      request = requestAnimationFrame(frame)
    })
    return () => {
      cancelAnimationFrame(request)
      clearTimeout(limit)
      document.removeEventListener('visibilitychange', hide)
      hum(0)
    }
  }, [])

  function hold(event: PointerEvent<HTMLDivElement>) {
    unlock()
    // Liczy się jeden palec, drugi niczego nie zmienia.
    if (finger.current !== null) return
    finger.current = event.pointerId
    touched.current = true
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Palec zdążył już zniknąć.
    }
    game.current = press(game.current)
  }
  // Zgubiony palec to też puszczenie.
  function letGo(event: PointerEvent) {
    unlock()
    if (finger.current !== event.pointerId) return
    finger.current = null
    game.current = release(game.current, dives)
  }

  const { word } = hud
  return (
    <div className={css.game} onPointerDown={hold} onPointerUp={letGo} onPointerCancel={letGo} data-testid="otchlan">
      <canvas ref={canvas} className={css.canvas} />
      <div className={css.score}>
        <span>Wyłowione</span>
        <b data-testid="otchlan-suma">{hud.sum}</b>
      </div>
      {word.text && (
        <p key={word.id} className={css.word} style={{ color: word.color }}>
          {word.text}
        </p>
      )}
      {hud.depth > 0 && (
        <p className={css.depth} style={{ color: hud.depth > 240 ? BAD : hud.depth > 120 ? GOLD : '#fff' }}>
          {hud.depth} m
        </p>
      )}
      {hud.say && (
        <p key={hud.say} className={css.say}>
          {hud.say}
        </p>
      )}
    </div>
  )
}
