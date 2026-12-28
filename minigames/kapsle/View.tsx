import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { CAP, MIN_POWER, TABLE, isReady, type Shot, type State } from './logic.ts'
import css from './kapsle.module.css'

/** Połowa boku rysunku: stół i trochę miejsca na spadające kapsle. */
const HALF = 112
/** Tyle trzeba odciągnąć palec, żeby strzelić z pełną siłą. W jednostkach stołu. */
const FULL_PULL = 60
/** Trochę więcej niż odstęp między stanami z serwera, żeby ruch nie stawał w oczekiwaniu na następny. */
const SMOOTH_MS = 60

/** Ząbkowany brzeg kapsla. */
const TEETH = Array.from({ length: 42 }, (_, i) => {
  const angle = (i / 42) * Math.PI * 2
  const radius = i % 2 ? CAP - 1.4 : CAP
  return `${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`
}).join(' ')

interface Drag {
  pointer: number
  x: number
  y: number
}

export function View({ me, players, handicap, state, send }: ViewProps) {
  const game = state as State | undefined
  const board = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [shot, setShot] = useState<Shot | null>(null)
  const { tableRef, capRef } = useSmoothMotion(game)

  const mine = game?.caps.find((cap) => cap.id === me.id)
  const playing = Boolean(mine && !mine.out)
  const ready = Boolean(mine && isReady(mine))

  // Kto spadł w trakcie celowania, ten już nie strzela.
  useEffect(() => {
    if (playing) return
    drag.current = null
    setShot(null)
  }, [playing])

  /** Siła i kierunek z ruchu palca. offsetX i offsetY są liczone w układzie elementu, więc lustro i trzęsawka nie szkodzą. */
  function aim(event: PointerEvent, from: Drag): Shot {
    const unit = board.current!.offsetWidth / (HALF * 2)
    const x = (from.x - event.nativeEvent.offsetX) / unit / FULL_PULL
    const y = (from.y - event.nativeEvent.offsetY) / unit / FULL_PULL
    const power = Math.max(1, Math.hypot(x, y))
    return { x: x / power, y: y / power }
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    if (!playing || drag.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { pointer: event.pointerId, x: event.nativeEvent.offsetX, y: event.nativeEvent.offsetY }
    setShot({ x: 0, y: 0 })
  }

  function move(event: PointerEvent) {
    if (drag.current?.pointer === event.pointerId) setShot(aim(event, drag.current))
  }

  function release(event: PointerEvent) {
    const from = drag.current
    if (from?.pointer !== event.pointerId) return
    drag.current = null
    setShot(null)
    const fired = aim(event, from)
    if (ready && Math.hypot(fired.x, fired.y) >= MIN_POWER) send(fired)
  }

  function cancel(event: PointerEvent) {
    if (drag.current?.pointer !== event.pointerId) return
    drag.current = null
    setShot(null)
  }

  const left = game?.caps.filter((cap) => !cap.out).length ?? players.length
  const text = !game ? '' : !playing ? 'Twój kapsel spadł' : !ready ? 'Chwila…' : shot ? 'Puść!' : 'Odciągnij i puść'
  // Własny kapsel na końcu, żeby leżał nad innymi.
  const order = [...players.filter((p) => p.id !== me.id), me]

  return (
    <div className={css.game} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel}>
      <p className={css.count}>Na stole: {left}</p>
      <div className={css.board} ref={board}>
        <svg className={css.svg} viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`}>
          <circle className={css.start} r={TABLE} />
          <circle className={css.table} ref={tableRef} />
          {game &&
            order.map((player) => {
              const cap = game.caps.find(({ id }) => id === player.id)
              if (!cap) return null
              const own = player.id === me.id
              return (
                <g key={player.id} ref={capRef(player.id)}>
                  <g className={cap.out ? css.fallen : css.cap}>
                    {own && <circle className={ready ? css.ready : css.waiting} r={CAP + 4} />}
                    {own && shot && <Aim shot={shot} handicap={handicap} ready={ready} />}
                    <polygon className={css.edge} points={TEETH} fill={player.bg} />
                    <text className={css.initial} fill={player.ink}>
                      {[...player.name.trim()][0]?.toUpperCase() ?? '?'}
                    </text>
                    {own && !shot && (
                      <text className={css.you} y={cap.y < -70 ? CAP + 14 : -CAP - 8}>
                        Ty
                      </text>
                    )}
                  </g>
                </g>
              )
            })}
        </svg>
      </div>
      <p className={css.text} data-testid="kapsle-text">
        {text}
      </p>
    </div>
  )
}

/** Guma za kapslem pokazuje siłę, strzałka przed nim kierunek. Liderowi strzałka się skraca. */
function Aim({ shot, handicap, ready }: { shot: Shot; handicap: number; ready: boolean }) {
  const power = Math.hypot(shot.x, shot.y)
  if (power < MIN_POWER) return null
  const angle = (Math.atan2(shot.y, shot.x) * 180) / Math.PI
  const tip = CAP + 8 + power * 50 * (1 - handicap * 0.7)
  return (
    <g className={ready ? css.aim : css.aimWaiting} transform={`rotate(${angle})`}>
      <line className={css.band} x1={-CAP - power * 34} x2={0} strokeWidth={3 + power * 6} />
      <line className={css.arrow} x1={CAP} x2={tip} />
      <polygon className={css.head} points={`${tip},-5 ${tip + 9},0 ${tip},5`} />
    </g>
  )
}

/** Między stanami z serwera przesuwa stół i kapsle płynnie z miejsca, w którym właśnie są, do nowego. */
function useSmoothMotion(game: State | undefined) {
  const table = useRef<SVGCircleElement>(null)
  const nodes = useRef(new Map<string, SVGGElement>())
  const shown = useRef(new Map<string, [number, number]>())

  useLayoutEffect(() => {
    if (!game) return
    const goals: [string, number, number][] = [['', game.r, 0], ...game.caps.map((c): [string, number, number] => [c.id, c.x, c.y])]
    const moves = goals.map(([id, x, y]) => ({ id, from: shown.current.get(id) ?? [x, y], to: [x, y] }) as const)
    const start = performance.now()
    let frame = 0
    const draw = () => {
      const part = Math.min(1, Math.max(0, (performance.now() - start) / SMOOTH_MS))
      for (const { id, from, to } of moves) {
        const x = from[0]! + (to[0]! - from[0]!) * part
        const y = from[1]! + (to[1]! - from[1]!) * part
        shown.current.set(id, [x, y])
        if (id === '') table.current?.setAttribute('r', String(x))
        else nodes.current.get(id)?.setAttribute('transform', `translate(${x} ${y})`)
      }
      if (part < 1) frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [game])

  const capRef = (id: string) => (node: SVGGElement | null) => {
    if (node) nodes.current.set(id, node)
    else nodes.current.delete(id)
  }
  return { tableRef: table, capRef }
}
