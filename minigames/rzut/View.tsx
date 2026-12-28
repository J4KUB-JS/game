import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { FAIL, WIN, burst, buzz, play, rising, shake, unlock } from './efekty.ts'
import {
  BALL,
  BALL_RADIUS,
  DURATION_MS,
  FLIGHT_MS,
  HEIGHT,
  THROWS,
  cupAt,
  cups,
  gains,
  isHit,
  landing,
  points,
  radius,
  streak,
  total,
  type Point,
  type Sample,
} from './logic.ts'
import css from './rzut.module.css'

const PAUSE_MS = 900
/** Kto nie zdąży z piątym rzutem, oddaje wynik z poprzednich tuż przed końcem czasu. */
const LIMIT_MS = DURATION_MS - 300

interface Flight {
  to: Point
  at: number
}

/** Koło na stole: środek i promień w szerokościach stołu. */
const circle = ({ x, y }: Point, r: number): CSSProperties => ({
  left: `${(x - r) * 100}%`,
  top: `${((y - r) / HEIGHT) * 100}%`,
  width: `${r * 200}%`,
})

export function View({ me, difficulty, handicap, seed, finish }: ViewProps) {
  const [table] = useState(() => cups(seed, difficulty))
  const [begin] = useState(() => performance.now())
  const [now, setNow] = useState(0)
  const [flight, setFlight] = useState<Flight | null>(null)
  const [scores, setScores] = useState<number[]>([])
  const field = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ id: number; samples: Sample[] } | null>(null)
  const live = useRef(scores)

  const r = radius(difficulty, handicap)
  const cup = table[scores.length]
  const golden = scores.length === THROWS - 1
  const end = () => finish(total(live.current))

  useEffect(() => {
    let frame = requestAnimationFrame(function draw() {
      setNow(performance.now() - begin)
      frame = requestAnimationFrame(draw)
    })
    const limit = setTimeout(() => live.current.length > 0 && end(), LIMIT_MS)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(limit)
    }
  }, [])

  // Lot, chwila na zobaczenie wyniku, potem następny kubek albo koniec.
  useEffect(() => {
    if (!flight || !cup) return
    const score = points(flight.to, cupAt(cup, flight.at + FLIGHT_MS), r)
    play([330, 494], 60, 'sine')
    const land = setTimeout(() => {
      live.current = [...scores, score]
      const x = flight.to.x * 100
      const y = (flight.to.y / HEIGHT) * 100
      if (isHit(score)) {
        const row = streak(live.current)
        play(golden ? [...WIN, 1319, 1568] : [rising(row), rising(row + 2), rising(row + 4)])
        buzz(golden ? [40, 40, 120] : 40)
        burst(field.current, x, y, golden ? 70 : 16 + row * 10, ['#ffc928', '#f29a1f', me.bg, '#fff'])
      } else {
        play(FAIL, 90)
        shake(field.current)
      }
    }, FLIGHT_MS)
    const next = setTimeout(() => {
      if (live.current.length === THROWS) return end()
      setScores(live.current)
      setFlight(null)
    }, FLIGHT_MS + PAUSE_MS)
    return () => {
      clearTimeout(land)
      clearTimeout(next)
    }
  }, [flight])

  function sample(event: PointerEvent): Sample {
    const box = field.current!.getBoundingClientRect()
    return {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.width,
      ms: performance.now(),
    }
  }
  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (flight || swipe.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    swipe.current = { id: event.pointerId, samples: [sample(event)] }
  }
  function move(event: PointerEvent) {
    if (event.pointerId === swipe.current?.id) swipe.current.samples.push(sample(event))
  }
  function release(event: PointerEvent) {
    if (event.pointerId !== swipe.current?.id) return
    const to = landing([...swipe.current.samples, sample(event)])
    swipe.current = null
    if (to) setFlight({ to, at: performance.now() - begin })
  }
  function cancel(event: PointerEvent) {
    if (event.pointerId === swipe.current?.id) swipe.current = null
  }

  const progress = flight ? Math.max(0, Math.min(1, (now - flight.at) / FLIGHT_MS)) : 0
  // Po wylądowaniu kubek staje, żeby było widać, gdzie spadła piłka.
  const cupNow = cupAt(cup!, flight ? Math.min(now, flight.at + FLIGHT_MS) : now)
  const ball = flight
    ? { x: BALL.x + (flight.to.x - BALL.x) * progress, y: BALL.y + (flight.to.y - BALL.y) * progress }
    : BALL
  const score = flight && progress === 1 ? points(flight.to, cupNow, r) : null
  const hit = score !== null && isHit(score)
  const all = score === null ? scores : [...scores, score]
  const row = streak(all)
  const close = score !== null && Math.hypot(flight!.to.x - cupNow.x, flight!.to.y - cupNow.y) < r + 0.07
  const text =
    score === null
      ? flight
        ? ''
        : golden
          ? 'Złoty kubek: ×2!'
          : row > 1
            ? `Seria ×${row}! Dalej!`
            : 'Pstryknij w górę'
      : `${hit ? (row > 1 ? `Seria ×${row}!` : 'Trafiony!') : close ? 'O włos!' : 'Pudło'} +${gains(all).at(-1)}`

  return (
    <div className={css.game} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel}>
      <p className={css.count}>
        Rzut {scores.length + 1} z {THROWS}
        <span key={total(all)} className={css.pop}>
          {total(all)} pkt
        </span>
      </p>
      <div className={css.space}>
        <div ref={field} className={css.field}>
          <div className={`${css.cup} ${golden ? css.golden : ''} ${hit ? css.hit : ''}`} style={circle(cupNow, r)} />
          <div
            className={css.ball}
            style={{
              ...circle(ball, BALL_RADIUS),
              background: me.bg,
              transform: `scale(${1 + Math.sin(progress * Math.PI) * 0.8 - (hit ? 0.25 : 0)})`,
            }}
          />
        </div>
      </div>
      <p key={text} className={`${css.text} ${css.pop}`} data-testid="rzut-text">
        {text}
      </p>
    </div>
  )
}
