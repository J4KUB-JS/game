import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Scene } from './Scene.tsx'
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
    // offsetX jest w układzie gry, więc sterowanie zgadza się z obrazem także pod Lustrem.
    // Pełne wychylenie jest trochę przed brzegiem ekranu, żeby kciuk nie musiał tam sięgać.
    const side = (event.nativeEvent.offsetX / event.currentTarget.clientWidth - 0.5) * 2.5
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
  const danger = !over && Math.abs(tray.x) > half * 0.6
  const text = tray.fallen
    ? 'Brzdęk!'
    : over
      ? 'Utrzymane!'
      : finger || tray.ms > 2500
        ? String(Math.ceil((GAME_MS - tray.ms) / 1000))
        : 'Trzymaj palec'

  return (
    <div
      ref={root}
      className={`${css.game} ${danger ? css.danger : ''}`}
      onPointerDown={press}
      onPointerMove={(event) => event.pointerId === finger?.id && move(event)}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <Bulbs />
      <p key={text} className={`${css.text} ${css.pop}`} data-testid="taca-text">
        {text}
      </p>
      <p key={`c${cheer.id}`} className={`${css.cheer} ${css.pop}`}>
        {cheer.text}
      </p>
      <Scene tray={tray} half={half} color={me.bg} />
      <div className={css.rail}>
        <div className={css.track}>
          <div className={css.middle} />
          <div className={`${css.knob} ${finger ? css.held : ''}`} style={{ left: `${50 + (finger?.push ?? 0) * 40}%` }} />
        </div>
      </div>
    </div>
  )
}

/** Sznur lampek pod sufitem. */
function Bulbs() {
  return (
    <svg className={css.bulbs} viewBox="0 0 360 44" aria-hidden="true">
      <path d="M-5 4Q60 34 120 12T240 14T365 4" fill="none" stroke="var(--ink)" strokeWidth="4" />
      {[
        [30, 17, '#ffc928'],
        [82, 21, '#ff3d8b'],
        [134, 9, '#2fd3c9'],
        [186, 10, '#ffc928'],
        [238, 15, '#ff3d8b'],
        [290, 19, '#2fd3c9'],
        [336, 11, '#ffc928'],
      ].map(([x, y, fill]) => (
        <ellipse key={x} className={css.bulb} cx={x} cy={Number(y) + 10} rx="7" ry="9" fill={String(fill)} stroke="var(--ink)" strokeWidth="3" />
      ))}
    </svg>
  )
}
