import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { draw, drawGround, type Effects } from './draw.ts'
import { COLS, END_STEPS, ROWS, STEP_MS, advance, build, create, firstRoute, isRoad, remove, score, trace } from './logic.ts'
import css from './korki.module.css'

const END_MS = END_STEPS * STEP_MS
const RESULT_MS = 900
/** Tyle czasu jest na drugie stuknięcie, które zabiera drogę. */
const MARK_MS = 1000

interface Finger {
  id: number
  /** Ostatnie pole i dokładne miejsce, w polach planszy. */
  cell: number
  x: number
  y: number
  /** Stuknięcie w gotową drogę: palec jeszcze nie opuścił pola. */
  tap: boolean
}

export function View({ difficulty, handicap, seed, finish }: ViewProps) {
  const [game] = useState(() => create(seed, difficulty, handicap))
  const [effects] = useState<Effects>(() => ({ pops: [], built: new Map(), marked: null, hint: firstRoute(game) }))
  const canvas = useRef<HTMLCanvasElement>(null)
  const refill = useRef<HTMLDivElement>(null)
  const finger = useRef<Finger | null>(null)
  const start = useRef(0)
  const done = useRef(finish)
  done.current = finish

  const [points, setPoints] = useState(0)
  const [pieces, setPieces] = useState(game.pieces)
  /** Ile razy zabrakło klocka: zmiana klucza powtarza potrząśnięcie licznika. */
  const [denied, setDenied] = useState(0)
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
      for (const event of game.events) {
        if (event.type === 'delivery') effects.pops.push({ cell: event.cell, text: `+${event.worth}`, at: now })
        if (event.type === 'lost') effects.pops.push({ cell: event.cell, text: '?', at: now })
      }
      game.events.length = 0
      setPoints(game.points)
      setPieces(game.pieces)
    }

    let frame = 0
    const paint = () => {
      const now = performance.now()
      update(now)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      if (node.width && ground.width) ctx.drawImage(ground, 0, 0)
      ctx.setTransform(node.width / COLS, 0, 0, node.height / ROWS, 0, 0)
      draw(ctx, game, effects, now, calm.matches)
      const part = ((game.steps * STEP_MS) % game.params.refillMs) / game.params.refillMs
      if (refill.current) refill.current.style.transform = `scaleX(${part})`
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

  function lay(cell: number) {
    const result = build(game, cell)
    if (result === 'empty') setDenied((n) => n + 1)
    if (result !== 'built') return
    effects.built.set(cell, performance.now())
    effects.hint = null
    setStarted(true)
    setPieces(game.pieces)
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    if (over || finger.current) return
    const { x, y } = place(event)
    // Trochę poza brzegiem planszy też się liczy, bo palec rzadko trafia idealnie.
    if (x < -0.3 || y < -0.3 || x > COLS + 0.3 || y > ROWS + 0.3) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const col = Math.min(COLS - 1, Math.max(0, Math.floor(x)))
    const row = Math.min(ROWS - 1, Math.max(0, Math.floor(y)))
    const cell = row * COLS + col
    finger.current = { id: event.pointerId, cell, x, y, tap: isRoad(game, cell) }
    lay(cell)
  }

  function move(event: PointerEvent) {
    const from = finger.current
    if (from?.id !== event.pointerId) return
    const to = place(event)
    for (const cell of trace(from.cell, from, to)) {
      from.cell = cell
      from.tap = false
      lay(cell)
    }
    from.x = to.x
    from.y = to.y
  }

  function release(event: PointerEvent) {
    const from = finger.current
    if (from?.id !== event.pointerId) return
    move(event)
    finger.current = null
    if (!from.tap) return
    const now = performance.now()
    if (effects.marked?.cell === from.cell && now <= effects.marked.until) {
      remove(game, from.cell)
      effects.marked = null
      setPieces(game.pieces)
    } else effects.marked = { cell: from.cell, until: now + MARK_MS }
  }

  function cancel(event: PointerEvent) {
    if (finger.current?.id === event.pointerId) finger.current = null
  }

  const text = !started ? 'Połącz dom ze sklepem' : pieces === 0 ? 'Brak drogi! Stuknij zbędną 2 razy' : 'Stuknij drogę 2 razy, żeby ją zabrać'

  return (
    <div className={css.game} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel}>
      <div className={css.top}>
        <p className={css.points} data-testid="korki-points">
          <span key={points} className={css.bump}>
            {points}
          </span>
          <small>pkt</small>
        </p>
        <div key={denied} className={`${css.stock} ${pieces === 0 ? css.none : ''} ${denied ? css.shake : ''}`}>
          <svg viewBox="0 0 24 28" aria-hidden="true">
            <path d="M4 3h16l-2 22H6Z" />
            <path d="M9 9h2M14 13h2M9 18h2" />
          </svg>
          <span data-testid="korki-pieces">{pieces}</span>
          <div className={css.refill}>
            <div ref={refill} />
          </div>
        </div>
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
