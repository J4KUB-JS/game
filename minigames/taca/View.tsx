import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { HEIGHT, Scene, WIDTH, spot, type Drop } from './Scene.tsx'
import { FAIL, WIN, burst, buzz, play, rising, shake, unlock } from './efekty.ts'
import { GAME_MS, START, STEP_MS, edge, isBill, step, sway, tips, type Tray, type Vector } from './logic.ts'
import css from './taca.module.css'

const PAUSE_MS = 1000
/** Po zablokowaniu telefonu gra rusza dalej, zamiast nadrabiać cały czas naraz. */
const MAX_FRAME_MS = 100
/** Tyle pikseli od miejsca dotknięcia to pełny przechył. */
const REACH_PX = 74

interface Grip {
  id: number
  from: Vector
  push: Vector
}

export function View({ me, difficulty, handicap, seed, finish }: ViewProps) {
  const [list] = useState(() => tips(seed))
  const [tray, setTray] = useState(START)
  const [grip, setGrip] = useState<Grip | null>(null)
  const [gain, setGain] = useState<{ id: number; at: Vector; text: string } | null>(null)
  const [drop, setDrop] = useState<Drop | null>(null)
  const board = useRef<HTMLDivElement>(null)
  const push = useRef<Vector>({ x: 0, y: 0 })
  const touched = useRef(false)
  const over = tray.ms >= GAME_MS
  const size = edge(handicap)

  /** Konfetti w punkcie rysunku, który jest wpasowany w środek pola. */
  function pop(at: Vector, count: number, colors: string[]) {
    const { clientWidth: w, clientHeight: h } = board.current!
    const scale = Math.min(w / WIDTH, h / HEIGHT)
    burst(board.current, 50 + (((at.x - WIDTH / 2) * scale) / w) * 100, 50 + (((at.y - HEIGHT / 2) * scale) / h) * 100, count, colors)
  }

  useEffect(() => {
    const shakes = sway(seed)
    const timers: ReturnType<typeof setTimeout>[] = []
    let now = START
    let last = performance.now()
    let left = 0

    function react(before: Tray) {
      if (now.tip > before.tip) {
        const at = spot(list[before.tip % list.length]!, now.tilt)
        const bill = isBill(before.tip)
        setGain({ id: now.tip, at, text: `+${now.score - before.score}` })
        play(bill ? WIN : [rising(before.streak), rising(before.streak + 2)], 55)
        buzz(bill ? [30, 30, 60] : 18)
        pop(at, bill ? 34 : Math.min(20, 7 + now.streak), bill ? ['#37c46b', '#ffc928', '#fff'] : ['#ffc928', '#fff'])
      }
      if (now.falls > before.falls) {
        const { at, v, tilt } = before
        const from = spot(at, tilt)
        const speed = Math.hypot(v.x, v.y) || 1
        setDrop({ id: now.falls, at, v, tilt })
        play([700, 520, 380, 260], 80, 'sine')
        timers.push(
          setTimeout(() => {
            play([2637, 1976, 3136, 1568], 35, 'square')
            play(FAIL, 100)
            buzz([90, 40, 50])
            shake(board.current)
            pop({ x: from.x + (v.x / speed) * 58, y: from.y + (v.y / speed) * 40 + 86 }, 26, ['#fff', '#f29a1f'])
          }, 380),
        )
      }
      if (now.down === 0 && before.down > 0) play([392, 523], 60)
    }

    let frame = requestAnimationFrame(function draw() {
      const time = performance.now()
      left += Math.min(MAX_FRAME_MS, time - last)
      last = time
      while (left >= STEP_MS && now.ms < GAME_MS) {
        const before = now
        now = step(now, push.current, shakes(now.ms), list, difficulty, handicap)
        left -= STEP_MS
        react(before)
      }
      setTray(now)
      if (now.ms < GAME_MS) frame = requestAnimationFrame(draw)
      else {
        play([...WIN, 1319], 90)
        pop({ x: 180, y: 220 }, 50, ['#ffc928', '#fff', me.bg, '#37c46b'])
        // Kto ani razu nie dotknął tacy, nie dostaje punktów za przypadkowe napiwki.
        timers.push(setTimeout(() => finish(touched.current ? now.score : 0), PAUSE_MS))
      }
    })
    return () => {
      cancelAnimationFrame(frame)
      timers.forEach(clearTimeout)
    }
  }, [])

  // offsetX jest w układzie gry, więc sterowanie zgadza się z obrazem także pod Lustrem.
  const place = (event: PointerEvent): Vector => ({ x: event.nativeEvent.offsetX, y: event.nativeEvent.offsetY })

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (grip || over) return
    event.currentTarget.setPointerCapture(event.pointerId)
    touched.current = true
    setGrip({ id: event.pointerId, from: place(event), push: push.current })
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== grip?.id) return
    const at = place(event)
    let { from } = grip
    const dx = at.x - from.x
    const dy = at.y - from.y
    const far = Math.hypot(dx, dy)
    // Środek drążka idzie za palcem, więc zmiana kierunku działa od razu, bez wracania.
    if (far > REACH_PX) from = { x: at.x - (dx / far) * REACH_PX, y: at.y - (dy / far) * REACH_PX }
    push.current = { x: (at.x - from.x) / REACH_PX, y: (at.y - from.y) / REACH_PX }
    setGrip({ ...grip, from, push: push.current })
  }
  function release(event: PointerEvent) {
    if (event.pointerId !== grip?.id) return
    push.current = { x: 0, y: 0 }
    setGrip(null)
  }

  const text = over
    ? 'Koniec zmiany!'
    : tray.down > 0
      ? 'Brzdęk!'
      : !touched.current
        ? 'Przeciągnij palcem'
        : tray.streak >= 3
          ? `Seria ×${tray.streak}!`
          : isBill(tray.tip)
            ? 'Banknot: ×3!'
            : 'Zbieraj napiwki'

  return (
    <div className={css.game} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
      <div ref={board} className={css.board}>
        <Scene tray={tray} size={size} tip={list[tray.tip % list.length]!} sleeve={me.bg} drop={drop} gain={gain} />
      </div>
      <p key={tray.score} className={`${css.sum} ${css.pop}`} data-testid="taca-suma">
        {tray.score}
      </p>
      <p key={text} className={`${css.text} ${css.pop}`} data-testid="taca-text">
        {text}
      </p>
      {!touched.current && (
        <svg className={css.finger} viewBox="0 0 60 80" aria-hidden="true">
          <path d="M20 78Q4 60 6 48q8-4 14 6V12q0-8 8-8t8 8v26q18 0 20 12 0 16-8 28Z" fill="#fff" stroke="var(--ink)" strokeWidth="5" strokeLinejoin="round" />
        </svg>
      )}
      {grip && (
        <div className={css.stick} style={{ left: grip.from.x, top: grip.from.y }}>
          <div className={css.thumb} style={{ transform: `translate(${grip.push.x * REACH_PX}px, ${grip.push.y * REACH_PX}px)` }} />
        </div>
      )}
    </div>
  )
}
