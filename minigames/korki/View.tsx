import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { draw, drawGround, type Effects } from './draw.ts'
import { COLS, END_STEPS, ROWS, STEP_MS, advance, build, buildingNear, connection, create, extend, firstRoute, isLinked, mateAt, score, trace, type Building } from './logic.ts'
import css from './korki.module.css'

const END_MS = END_STEPS * STEP_MS
const RESULT_MS = 900

interface Finger {
  id: number
  /** Ostatnie pole i dokładne miejsce, w polach planszy. */
  cell: number
  x: number
  y: number
  start: Building
  path: number[]
}

export function View({ difficulty, handicap, seed, finish }: ViewProps) {
  const [game] = useState(() => create(seed, difficulty, handicap))
  const [effects] = useState<Effects>(() => ({ pops: [], built: new Map(), draft: null, failed: null, hint: firstRoute(game) }))
  const canvas = useRef<HTMLCanvasElement>(null)
  const finger = useRef<Finger | null>(null)
  const start = useRef(0)
  const done = useRef(finish)
  done.current = finish

  const [points, setPoints] = useState(0)
  const [waiting, setWaiting] = useState(1)
  /** Palec zaczął albo skończył w złym miejscu. */
  const [missed, setMissed] = useState(false)
  const [started, setStarted] = useState(false)
  const [over, setOver] = useState(false)

  useEffect(() => {
    const node = canvas.current!
    const ctx = node.getContext('2d')!
    const ground = document.createElement('canvas')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    start.current = performance.now()

    const resize = () => {
      const density = Math.min(2, window.devicePixelRatio || 1)
      for (const target of [node, ground]) {
        target.width = Math.round(node.clientWidth * density)
        target.height = Math.round(node.clientHeight * density)
      }
      const back = ground.getContext('2d')!
      back.setTransform(ground.width / COLS, 0, 0, ground.height / ROWS, 0, 0)
      drawGround(back, game)
    }

    const update = (now: number) => {
      advance(game, now - start.current)
      for (const { cell } of game.events) effects.pops.push({ cell, at: now })
      game.events.length = 0
      setPoints(game.deliveries)
      setWaiting(game.buildings.filter((b) => b.kind === 'house' && !isLinked(game, b)).length)
    }

    let frame = 0
    const paint = () => {
      const now = performance.now()
      update(now)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      if (node.width && ground.width) ctx.drawImage(ground, 0, 0)
      ctx.setTransform(node.width / COLS, 0, 0, node.height / ROWS, 0, 0)
      draw(ctx, game, effects, now, calm.matches)
      frame = requestAnimationFrame(paint)
    }

    const observer = new ResizeObserver(() => {
      resize()
      cancelAnimationFrame(frame)
      paint()
    })
    observer.observe(node)

    // Koniec idzie z zegara, a nie z klatek: zasłonięta karta nie rysuje, a wynik i tak musi wyjść.
    let timer = setTimeout(() => {
      const now = performance.now()
      update(Math.max(now, start.current + END_MS + 1))
      finger.current = null
      effects.draft = null
      setOver(true)
      const late = document.hidden || now - start.current > END_MS + 300
      if (late) done.current(score(game))
      else timer = setTimeout(() => done.current(score(game)), RESULT_MS)
    }, END_MS)

    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      observer.disconnect()
    }
  }, [game, effects])

  /** Miejsce palca w polach planszy. offsetX liczy się w układzie .game, więc lustro i trzęsawka nie szkodzą. */
  function place(event: PointerEvent) {
    const board = canvas.current!
    return {
      x: ((event.nativeEvent.offsetX - board.offsetLeft) / board.clientWidth) * COLS,
      y: ((event.nativeEvent.offsetY - board.offsetTop) / board.clientHeight) * ROWS,
    }
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    if (over || finger.current) return
    const { x, y } = place(event)
    const start = buildingNear(game, x, y)
    setMissed(!start)
    if (!start) return
    event.currentTarget.setPointerCapture(event.pointerId)
    finger.current = { id: event.pointerId, cell: start.cell, x, y, start, path: [start.cell] }
    effects.hint = null
  }

  function move(event: PointerEvent) {
    const from = finger.current
    if (from?.id !== event.pointerId) return
    const to = place(event)
    for (const cell of trace(from.cell, from, to)) {
      from.cell = cell
      from.path = extend(game, from.path, cell)
      // Palec dojechał do pary: droga gotowa, nie trzeba go podnosić.
      if (mateAt(game, from.start, cell)) return finishRoad(from)
    }
    from.x = to.x
    from.y = to.y
    effects.draft = { start: from.start, path: from.path, ok: connection(game, from.start, from.path) !== null }
  }

  function finishRoad({ start, path }: Finger) {
    const now = performance.now()
    const cells = connection(game, start, path)
    finger.current = null
    effects.draft = null
    setMissed(!cells)
    if (cells) {
      build(game, cells)
      for (const cell of cells) effects.built.set(cell, now)
      setStarted(true)
    } else if (path.length > 1) effects.failed = { path, at: now }
  }

  function release(event: PointerEvent) {
    move(event)
    if (finger.current?.id === event.pointerId) finishRoad(finger.current)
  }

  function cancel(event: PointerEvent) {
    if (finger.current?.id !== event.pointerId) return
    finger.current = null
    effects.draft = null
  }

  const text = missed
    ? 'Zacznij na domu, skończ przy sklepie'
    : !started
      ? 'Przeciągnij od domu do sklepu'
      : waiting
        ? 'Połącz dom, który miga'
        : 'Wszystko jeździ! Czekaj na nowy dom'

  return (
    <div className={css.game} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel}>
      <div className={css.top}>
        <p className={css.points} data-testid="korki-points">
          <span key={points} className={css.bump}>
            {points}
          </span>
          <small>pkt</small>
        </p>
      </div>
      <canvas ref={canvas} className={css.board} role="img" aria-label="Plan miasta" />
      <p className={css.text}>{text}</p>
      {over && (
        <div className={css.over}>
          <p>Koniec!</p>
          <p>{points} pkt</p>
        </div>
      )}
    </div>
  )
}
