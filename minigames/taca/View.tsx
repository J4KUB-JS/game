import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { FAIL, WIN, burst, buzz, play, rising, shake, unlock } from './efekty.ts'
import { CENTER, GAME_MS, START, STEP_MS, edge, points, step, wobble } from './logic.ts'
import css from './taca.module.css'

const PAUSE_MS = 1000
/** Po zablokowaniu telefonu gra rusza dalej, zamiast nadrabiać cały czas naraz. */
const MAX_FRAME_MS = 100

export function View({ me, difficulty, handicap, seed, finish }: ViewProps) {
  const [tray, setTray] = useState(START)
  const [finger, setFinger] = useState<{ id: number; push: number } | null>(null)
  const [cheer, setCheer] = useState({ id: 0, text: '' })
  const root = useRef<HTMLDivElement>(null)
  const push = useRef(0)
  const touched = useRef(false)
  const over = tray.fallen || tray.ms >= GAME_MS

  useEffect(() => {
    const lean = wobble(seed)
    let now = START
    let last = performance.now()
    let left = 0
    let calmSince = 0
    let streak = 0
    let danger = false
    const say = (text: string) => setCheer((old) => ({ id: old.id + 1, text }))

    // Nagrody po drodze: seria za środek i ulga po uratowaniu szkła znad brzegu.
    function reward() {
      const off = Math.abs(now.x)
      if (off > CENTER) {
        calmSince = now.ms
        streak = 0
      } else if (now.ms - calmSince >= (streak + 1) * 1000) {
        streak++
        say(`Idealnie! ${streak} s`)
        play([rising(streak - 1)])
        burst(root.current, 50, 45, Math.min(24, 4 + streak * 2), ['#fff', '#f29a1f', me.bg])
      }
      if (off > edge(handicap) * 0.75) danger = true
      else if (danger && off < edge(handicap) * 0.45) {
        danger = false
        say('Uff, uratowane!')
        play([392, 784], 90)
        buzz(30)
      }
    }

    let frame = requestAnimationFrame(function draw() {
      const time = performance.now()
      left += Math.min(MAX_FRAME_MS, time - last)
      last = time
      while (left >= STEP_MS && !now.fallen && now.ms < GAME_MS) {
        now = step(now, push.current, lean(now.ms), difficulty, handicap)
        left -= STEP_MS
      }
      setTray(now)
      if (now.fallen) {
        say(now.ms > GAME_MS * 0.8 ? 'Tak blisko!' : '')
        play([2093, 1568, 2637, ...FAIL], 60, 'square')
        buzz([100, 40, 60])
        shake(root.current)
        burst(root.current, 50 + now.x * 35, 60, 26, ['#fff', '#f29a1f'])
      } else if (now.ms >= GAME_MS) {
        say('Kelner roku!')
        play([...WIN, 1319, 1568], 90)
        buzz([40, 40, 120])
        burst(root.current, 50, 45, 60, ['#fff', '#f29a1f', me.bg, '#d92b12'])
      } else if (touched.current) reward()
      if (!now.fallen && now.ms < GAME_MS) frame = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    if (!over) return
    // Kto ani razu nie dotknął tacy, nie dostaje punktów za samo czekanie.
    const timer = setTimeout(() => finish(touched.current ? points(tray) : 0), PAUSE_MS)
    return () => clearTimeout(timer)
  }, [over])

  function move(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    // Pełne wychylenie jest trochę przed brzegiem ekranu, żeby kciuk nie musiał tam sięgać.
    const side = ((event.clientX - box.left) / box.width - 0.5) * 2.5
    push.current = Math.max(-1, Math.min(1, side))
    setFinger({ id: event.pointerId, push: push.current })
  }
  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (finger || over) return
    event.currentTarget.setPointerCapture(event.pointerId)
    touched.current = true
    move(event)
  }
  function release(event: PointerEvent) {
    if (event.pointerId !== finger?.id) return
    push.current = 0
    setFinger(null)
  }

  const half = edge(handicap)
  const text = tray.fallen
    ? 'Brzdęk!'
    : over
      ? 'Utrzymane!'
      : finger || tray.ms > 2500
        ? `${Math.ceil((GAME_MS - tray.ms) / 1000)} s`
        : 'Trzymaj palec'

  return (
    <div
      ref={root}
      className={css.game}
      onPointerDown={press}
      onPointerMove={(event) => event.pointerId === finger?.id && move(event)}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <p className={css.text} data-testid="taca-text">
        {text}
      </p>
      <p key={cheer.id} className={`${css.cheer} ${css.pop}`}>
        {cheer.text}
      </p>
      <div className={css.scene}>
        <div className={css.tilt} style={{ transform: `rotate(${Math.max(-1.3, Math.min(1.3, tray.tilt)) * 16}deg)` }}>
          <div className={css.slide} style={{ transform: `translateX(${tray.x * 50}%)` }}>
            <div className={`${css.glass} ${tray.fallen ? (tray.x < 0 ? css.left : css.right) : ''}`}>
              <div className={css.beer} />
            </div>
          </div>
          {/* Szkło spada, gdy jego środek minie brzeg tacy. */}
          <div className={css.tray} style={{ width: `${half * 100}%`, background: me.bg }}>
            <div className={css.center} style={{ width: `${(CENTER / half) * 100}%` }} />
          </div>
        </div>
        <div className={css.hand} />
      </div>
      <div className={css.rail}>
        <div className={css.knob} style={{ left: `${50 + (finger?.push ?? 0) * 40}%`, opacity: finger ? 1 : 0.35 }} />
      </div>
    </div>
  )
}
