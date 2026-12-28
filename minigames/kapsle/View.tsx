import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, wstrzas } from '../wspolne/Klocki.tsx'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import { CAP, MIN_POWER, TABLE, isReady, type Shot, type State } from './logic.ts'
import css from './kapsle.module.css'
import { Podloga, Stol } from './Stol.tsx'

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
  const [fired, setFired] = useState(false)
  const { tableRef, capRef } = useSmoothMotion(game)
  const { bangs, shout } = useBangs(game, me.id)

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
    const next = aim(event, from)
    if (!ready || Math.hypot(next.x, next.y) < MIN_POWER) return
    setFired(true)
    send(next)
  }

  function cancel(event: PointerEvent) {
    if (drag.current?.pointer !== event.pointerId) return
    drag.current = null
    setShot(null)
  }

  const alive = new Set(game?.caps.filter((cap) => !cap.out).map(({ id }) => id) ?? players.map(({ id }) => id))
  const hint = !game ? '' : !playing ? 'Twój kapsel spadł' : fired ? '' : shot ? 'Puść!' : 'Odciągnij i puść'
  // Własny kapsel na końcu, żeby leżał nad innymi.
  const order = [...players.filter((p) => p.id !== me.id), me]

  return (
    <div className={css.game} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel}>
      <div className={css.board} ref={board}>
        {/* Podłoga na osobnej warstwie: ruch kapsli nie każe rysować jej od nowa. */}
        <svg className={`${css.svg} ${css.still}`} viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`}>
          <Podloga />
        </svg>
        <svg className={`${css.svg} ${game && !playing ? wstrzas : ''}`} viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`}>
          <Stol ref={tableRef} />
          {game &&
            order.map((player) => {
              const cap = game.caps.find(({ id }) => id === player.id)
              if (!cap) return null
              const own = player.id === me.id
              const near = Math.hypot(cap.x, cap.y) > game.r - CAP * 1.6
              const mood: Mood = cap.out ? 'hit' : alive.size === 1 ? 'happy' : near ? 'scared' : own && shot ? 'effort' : 'ok'
              return (
                <g key={player.id} ref={capRef(player.id)}>
                  <g className={cap.out ? css.fallen : css.cap}>
                    <ellipse className={css.shadow} cx="2.5" cy="4" rx={CAP + 1.5} ry={CAP} />
                    {own && <circle className={ready ? css.ready : css.waiting} r={CAP + 4} />}
                    {own && shot && <Aim shot={shot} handicap={handicap} ready={ready} />}
                    <polygon className={css.edge} points={TEETH} fill={player.bg} />
                    <circle className={css.inner} r={CAP - 3} />
                    <svg x="-13" y="-29" width="26" height="31" overflow="visible">
                      <Postac bg={player.bg} ink={player.ink} mood={mood} />
                    </svg>
                    {own && !shot && (
                      <g transform="translate(0 20)">
                        <rect className={css.tag} x="-9" y="-6" width="18" height="12" rx="4" fill={player.bg} />
                        <text className={css.you} fill={player.ink}>
                          Ty
                        </text>
                      </g>
                    )}
                  </g>
                </g>
              )
            })}
          {bangs.map(({ key, x, y, fall }) => (
            <g key={key} transform={`translate(${x} ${y})`}>
              <path className={fall ? css.dust : css.bang} d={STAR} />
            </g>
          ))}
        </svg>
      </div>
      <Tabliczka label="Na stole">
        <span className={css.faces}>
          {players.map((player) => (
            <span key={player.id} className={alive.has(player.id) ? css.face : css.gone}>
              <Postac bg={player.bg} ink={player.ink} mood={alive.has(player.id) ? 'ok' : 'hit'} />
            </span>
          ))}
        </span>
      </Tabliczka>
      {shout && (
        <Okrzyk key={shout.key} ton={shout.own ? 'bad' : 'good'} znika>
          {shout.own ? 'Spadasz!' : 'Zleciał!'}
        </Okrzyk>
      )}
      <div data-testid="kapsle-text">{hint && <Podpowiedz>{hint}</Podpowiedz>}</div>
    </div>
  )
}

/** Gwiazdka zderzenia. */
const STAR = `M${Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2
  const radius = i % 2 ? 5 : 12
  return `${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius).toFixed(1)}`
}).join('L')}z`

interface Bang {
  key: number
  x: number
  y: number
  fall: boolean
}

/** Zderzenia i upadki odczytane z różnicy dwóch kolejnych stanów. Tylko do efektów. */
function useBangs(game: State | undefined, myId: string) {
  const before = useRef<State | undefined>(undefined)
  const count = useRef(0)
  const [bangs, setBangs] = useState<Bang[]>([])
  const [shout, setShout] = useState<{ key: number; own: boolean } | null>(null)

  useEffect(() => {
    const old = before.current
    before.current = game
    if (!old || !game) return
    const kicked = game.caps.filter((cap) => {
      const was = old.caps.find(({ id }) => id === cap.id)
      return was && !cap.out && Math.hypot(cap.vx - was.vx, cap.vy - was.vy) > 18
    })
    const fresh: Bang[] = []
    kicked.forEach((a, i) => {
      for (const b of kicked.slice(i + 1)) {
        if (Math.hypot(a.x - b.x, a.y - b.y) < CAP * 3) fresh.push({ key: ++count.current, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, fall: false })
      }
    })
    for (const cap of game.caps) {
      if (!cap.out || old.caps.find(({ id }) => id === cap.id)?.out) continue
      fresh.push({ key: ++count.current, x: cap.x, y: cap.y, fall: true })
      setShout({ key: count.current, own: cap.id === myId })
    }
    if (fresh.length) setBangs((all) => [...all, ...fresh].slice(-6))
  }, [game])

  return { bangs, shout }
}

/** Guma za kapslem pokazuje siłę, strzałka przed nim kierunek. Liderowi strzałka się skraca. */
function Aim({ shot, handicap, ready }: { shot: Shot; handicap: number; ready: boolean }) {
  const power = Math.hypot(shot.x, shot.y)
  if (power < MIN_POWER) return null
  const angle = (Math.atan2(shot.y, shot.x) * 180) / Math.PI
  const tip = CAP + 8 + power * 50 * (1 - handicap * 0.7)
  return (
    <g className={ready ? css.aim : css.aimWaiting} transform={`rotate(${angle})`}>
      <line className={css.bandInk} x1={-CAP - power * 34} x2={0} strokeWidth={6 + power * 6} />
      <line className={css.band} x1={-CAP - power * 34} x2={0} strokeWidth={3 + power * 6} />
      <path className={css.arrow} d={`M${CAP + 3}-2.5H${tip}v-5l11 7.5-11 7.5v-5H${CAP + 3}z`} />
    </g>
  )
}

/** Między stanami z serwera przesuwa stół i kapsle płynnie z miejsca, w którym właśnie są, do nowego. */
function useSmoothMotion(game: State | undefined) {
  const table = useRef<SVGGElement>(null)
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
        if (id === '') for (const circle of table.current?.querySelectorAll<SVGCircleElement>('[data-r]') ?? []) circle.setAttribute('r', String(Math.max(0, x + Number(circle.dataset.r))))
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
