import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka } from '../wspolne/Klocki.tsx'
import { Postac } from '../wspolne/Postac.tsx'
import { BLEED, Sprites, draw, drawGround, drawRoads, type Effects } from './draw.ts'
import { COLS, END_STEPS, ROWS, STEP_MS, advance, build, buildingNear, connection, create, extend, firstRoute, mateAt, score, trace, type Building } from './logic.ts'
import { fresh, pack, read, replay, type Obraz } from './podglad.ts'
import { drawTable } from './stol.ts'
import { Tasma } from '../wspolne/zegarWidza.ts'
import css from './korki.module.css'

const END_MS = END_STEPS * STEP_MS
const RESULT_MS = 900
/** Tyle postać przy macie cieszy się z dostawy. */
const JOY_MS = 700

interface Finger {
  id: number
  /** Ostatnie pole i dokładne miejsce, w polach planszy. */
  cell: number
  x: number
  y: number
  start: Building
  path: number[]
}

export function View({ me, difficulty, handicap, seed, finish, share, frame: image }: ViewProps) {
  /** Ekran widza: miasto prowadzą obrazy od grającego, a nie palec. */
  const watching = image !== undefined
  const [tape] = useState(() => new Tasma<Obraz>(({ ms }) => ms))
  const [notes] = useState(fresh)
  const tell = useRef(share)
  tell.current = share
  const [game] = useState(() => create(seed, difficulty, handicap))
  const [effects] = useState<Effects>(() => ({ pops: [], built: new Map(), draft: null, failed: null, hint: firstRoute(game) }))
  const root = useRef<HTMLDivElement>(null)
  /** Trzy warstwy: stół rysowany raz, drogi po każdej zmianie, ruch w każdej klatce. Drogi mają dokładnie rozmiar planszy. */
  const table = useRef<HTMLCanvasElement>(null)
  const roads = useRef<HTMLCanvasElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const finger = useRef<Finger | null>(null)
  const start = useRef(0)
  const done = useRef(finish)
  done.current = finish

  const [points, setPoints] = useState(0)
  const [joy, setJoy] = useState(false)
  /** Palec zaczął albo skończył w złym miejscu. */
  const [missed, setMissed] = useState(false)
  const [started, setStarted] = useState(false)
  const [over, setOver] = useState(false)

  useEffect(() => {
    if (image) tape.add(image as Obraz, performance.now())
  }, [image])

  useEffect(() => {
    const node = canvas.current!
    const ctx = node.getContext('2d')!
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    let sprites = new Sprites(1)
    /** Drogi i budynki, dla których powstała warstwa dróg. */
    let drawn = ''
    let joyAt = -Infinity
    start.current = performance.now()

    const resize = () => {
      const density = Math.min(2, window.devicePixelRatio || 1)
      const board = roads.current!
      const { offsetLeft, offsetTop } = board.parentElement!
      const { clientWidth, clientHeight } = root.current!
      const cell = board.clientWidth / COLS
      const scale = cell * density
      const back = table.current!
      back.width = Math.round(clientWidth * density)
      back.height = Math.round(clientHeight * density)
      const far = back.getContext('2d')!
      far.setTransform(scale, 0, 0, scale, offsetLeft * density, offsetTop * density)
      drawTable(far, -offsetLeft / cell, -offsetTop / cell, (clientWidth - offsetLeft) / cell, (clientHeight - offsetTop) / cell)
      drawGround(far, game)
      for (const [layer, bleed] of [[board, 0], [node, BLEED]] as const) {
        layer.width = Math.round((COLS + 2 * bleed) * scale)
        layer.height = Math.round((ROWS + 2 * bleed) * scale)
        layer.getContext('2d')!.setTransform(scale, 0, 0, scale, bleed * scale, bleed * scale)
      }
      sprites = new Sprites(scale)
      drawn = ''
    }

    let failedAt = -1
    /** Widz: miasto z chwili, którą pokazuje taśma. */
    const follow = (now: number) => {
      const ms = tape.now(now)
      if (ms === null) return
      const { h, b, t, m, d, o, f } = tape.images.at(-1)!
      const before = game.steps
      const added = replay(game, { ms, h, b }, ms, { seed, difficulty })
      // Kto dołączył w środku gry, nie ogląda naraz wszystkich dostaw i budów.
      if (game.steps < before || game.steps - before > 60) game.events.length = 0
      else for (const cell of added) effects.built.set(cell, now)
      const path = read(d ?? '')
      const from = game.buildings.find(({ cell }) => cell === path[0])
      effects.draft = from ? { start: from, path, ok: o === 1 } : null
      if (t) effects.hint = null
      if (f && f[1] !== failedAt) effects.failed = { path: read(f[0]), at: now }
      failedAt = f?.[1] ?? -1
      setMissed(m === 1)
      setStarted(b.length > 0)
      setOver(ms >= END_MS)
    }

    const update = (now: number) => {
      if (watching) follow(now)
      else advance(game, now - start.current)
      for (const { cell } of game.events) {
        effects.pops.push({ cell, at: now })
        joyAt = now
      }
      game.events.length = 0
      setPoints(game.deliveries)
      setJoy(now - joyAt < JOY_MS)
    }

    let frame = 0
    const paint = () => {
      const now = performance.now()
      update(now)
      const state = `${game.roads.join('')} ${game.buildings.length}`
      if (state !== drawn) {
        drawn = state
        drawRoads(roads.current!.getContext('2d')!, game)
      }
      draw(ctx, game, effects, now, calm.matches, sprites)
      if (!watching) {
        // Nieudany rysunek znika sam, wtedy znika też z obrazu.
        if (!effects.failed) notes.failed = null
        tell.current?.(pack(now - start.current, handicap, { ...notes, draft: effects.draft }))
      }
      frame = requestAnimationFrame(paint)
    }

    const observer = new ResizeObserver(() => {
      // Przy zamykaniu gry plansza znika, zanim obserwator zostanie odłączony.
      if (!roads.current) return
      resize()
      cancelAnimationFrame(frame)
      paint()
    })
    observer.observe(root.current!)
    observer.observe(roads.current!)

    // Koniec idzie z zegara, a nie z klatek: zasłonięta karta nie rysuje, a wynik i tak musi wyjść.
    let timer = watching ? undefined : setTimeout(() => {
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
    const board = roads.current!
    const { offsetLeft, offsetTop } = board.parentElement!
    return {
      x: ((event.nativeEvent.offsetX - offsetLeft) / board.clientWidth) * COLS,
      y: ((event.nativeEvent.offsetY - offsetTop) / board.clientHeight) * ROWS,
    }
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    if (over || finger.current) return
    const { x, y } = place(event)
    const start = buildingNear(game, x, y)
    setMissed(!start)
    notes.missed = !start
    if (!start) return
    event.currentTarget.setPointerCapture(event.pointerId)
    finger.current = { id: event.pointerId, cell: start.cell, x, y, start, path: [start.cell] }
    effects.hint = null
    notes.touched = true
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

  function finishRoad({ start: from, path }: Finger) {
    const now = performance.now()
    const cells = connection(game, from, path)
    finger.current = null
    effects.draft = null
    setMissed(!cells)
    notes.missed = !cells
    if (cells) {
      notes.log(game, cells)
      build(game, cells)
      for (const cell of cells) effects.built.set(cell, now)
      setStarted(true)
    } else if (path.length > 1) {
      effects.failed = { path, at: now }
      notes.failed = { path, ms: now - start.current }
    }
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

  return (
    <div ref={root} className={css.game} {...(!watching && { onPointerDown: press, onPointerMove: move, onPointerUp: release, onPointerCancel: cancel })}>
      <div className={css.board}>
        <canvas ref={roads} className={css.roads} />
        <div className={css.who}>
          <Postac bg={me.bg} ink={me.ink} mood={over || joy ? 'happy' : missed ? 'hit' : 'ok'} />
        </div>
        <canvas ref={canvas} className={css.moving} role="img" aria-label="Plan miasta" />
      </div>
      <canvas ref={table} className={css.table} />
      <Tabliczka label="Punkty">
        <span key={points} className={css.bump} data-testid="korki-points">
          {points}
        </span>
      </Tabliczka>
      {!over && (missed || !started) && (
        <Podpowiedz key={String(missed)}>
          <span className={css.text}>{missed ? 'Zacznij na domu, skończ przy sklepie' : 'Przeciągnij od domu do sklepu'}</span>
        </Podpowiedz>
      )}
      {over && <Okrzyk ton="good">Koniec!</Okrzyk>}
      {over && <Podpowiedz>Wynik: {points} pkt</Podpowiedz>}
    </div>
  )
}
