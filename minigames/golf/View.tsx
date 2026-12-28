import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Imie, Postac, type Mood } from '../wspolne/Postac.tsx'
import { BOARDS, HEIGHT, WIDTH, type Point } from './boards.ts'
import {
  CHASE_MS,
  MAX_SHOT,
  PLAY_MS,
  RADIUS,
  STEP_MS,
  boardOf,
  cupOf,
  progress,
  roll,
  trayAt,
  trayHalf,
  type Puck,
  type Shot,
  type State,
} from './logic.ts'
import { sound, unlock } from './sound.ts'
import css from './golf.module.css'

/** Pociągnięcie o tyle pikseli to pełna siła, a krótsze od MIN_PULL_PX nic nie robi. */
const FULL_PULL_PX = 120
const MIN_PULL_PX = 14
const TRAIL = 16

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const path = (points: readonly Point[]) => points.map(([x, y]) => `${x},${y}`).join(' ')

interface Aim {
  id: number
  fromX: number
  fromY: number
  x: number
  y: number
}

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  // Tuż po starcie stanu może jeszcze nie być.
  const state = raw as State | undefined
  const index = state?.board ?? boardOf(seed)
  const board = BOARDS[index]!
  const over = state ? state.overAt !== null : false
  const [note, setNote] = useState<{ n: number; text: string; look: string } | null>(null)
  const [splash, setSplash] = useState<{ n: number; x: number; y: number; big: boolean } | null>(null)
  const [aiming, setAiming] = useState(false)
  const [shots, setShots] = useState(0)
  const [home, setHome] = useState(false)

  const table = useRef<HTMLDivElement>(null)
  const dots = useRef(new Map<string, HTMLDivElement>())
  const trays = useRef<(SVGGElement | null)[]>([])
  const guide = useRef<SVGPolylineElement>(null)
  const band = useRef<SVGLineElement>(null)
  const tip = useRef<SVGCircleElement>(null)
  const trail = useRef<SVGPolylineElement>(null)
  const meter = useRef<HTMLDivElement>(null)
  const aim = useRef<Aim | null>(null)
  const latest = useRef(state)
  latest.current = state

  // Każdy krążek telefon liczy sam tymi samymi wzorami co serwer. Stan z serwera tylko to potwierdza.
  const bodies = useRef(new Map<string, Puck>())
  /** Różnica między tym, co było na ekranie, a tym, co przyszło. Znika płynnie. */
  const slips = useRef(new Map<string, { x: number; y: number }>())
  const seen = useRef({ hits: 0, home: false })

  const say = (text: string, look: string) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))
  const burst = (x: number, y: number, big: boolean) => {
    if (!calm()) setSplash((now) => ({ n: (now?.n ?? 0) + 1, x, y, big }))
  }

  const offset = useRef<number | null>(null)
  const clock = () => (offset.current === null ? null : performance.now() + offset.current)
  useEffect(() => {
    if (!state) return
    const fresh = state.time - performance.now()
    const known = offset.current
    offset.current = known === null || Math.abs(fresh - known) > 300 ? fresh : known + (fresh - known) * 0.1
    const now = clock()!
    for (const puck of state.pucks) {
      const old = bodies.current.get(puck.id)
      // Mój strzał, o którym serwer jeszcze nie wie, liczy tylko telefon.
      const count = (one: Puck) => one.shots + (one.next ? 1 : 0)
      if (puck.id === me.id && old && count(old) > count(puck) && state.overAt === null) continue
      const next = roll({ ...puck }, index, difficulty, state.overAt ?? now)
      if (old) {
        const slip = slips.current.get(puck.id) ?? { x: 0, y: 0 }
        slips.current.set(puck.id, { x: slip.x + old.x - next.x, y: slip.y + old.y - next.y })
      }
      bodies.current.set(puck.id, next)
    }
  }, [state?.time])

  /** Strzał z obecnego pociągnięcia palcem albo null, gdy za krótkie. */
  function planned(): (Omit<Shot, 'at'> & { power: number }) | null {
    const pull = aim.current
    if (!pull) return null
    const dx = pull.fromX - pull.x
    const dy = pull.fromY - pull.y
    const length = Math.sqrt(dx * dx + dy * dy)
    if (length < MIN_PULL_PX) return null
    const power = Math.min(1, length / FULL_PULL_PX)
    // Liderowi drży ręka: celownik kołysze się i trzeba trafić w moment.
    const sway = handicap * 0.16 * Math.sin(performance.now() / 210)
    const angle = Math.atan2(dy, dx) + sway
    const speed = MAX_SHOT * (0.12 + 0.88 * power)
    return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, power }
  }

  useEffect(() => {
    if (over) return
    const tail: Point[] = []
    let before = performance.now()
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const now = clock()
      if (now === null) return
      const real = performance.now()
      const fade = Math.exp((before - real) / 70)
      before = real
      board.trays.forEach((tray, i) => {
        trays.current[i]?.setAttribute('transform', `translate(${trayAt(tray, now, difficulty)} ${tray.y})`)
      })
      const mine = bodies.current.get(me.id)
      for (const [id, body] of bodies.current) {
        roll(body, index, difficulty, now)
        const slip = slips.current.get(id) ?? { x: 0, y: 0 }
        slip.x *= fade
        slip.y *= fade
        const element = dots.current.get(id)
        if (!element) continue
        const x = body.x + slip.x
        const y = body.y + slip.y
        element.style.transform = `translate(${x}cqw, ${y}cqw)`
        element.classList.toggle(css.sunk!, body.doneAt !== null)
        // Kto stoi na mnie, robi się półprzezroczysty, żebym zawsze widział siebie.
        const covering = id !== me.id && !!mine && mine.doneAt === null && (x - mine.x) ** 2 + (y - mine.y) ** 2 < 49
        element.classList.toggle(css.ghost!, covering)
      }
      if (!mine) return
      if (mine.hits > seen.current.hits) {
        seen.current.hits = mine.hits
        if (mine.bumped) sound.bumper()
        else sound.knock(mine.force)
        navigator.vibrate?.(mine.bumped ? 25 : 8)
        if (mine.bumped || mine.force > 60) burst(mine.x, mine.y, false)
      }
      if (mine.doneAt !== null && !seen.current.home) {
        seen.current.home = true
        setHome(true)
        aim.current = null
        setAiming(false)
        sound.cup()
        navigator.vibrate?.([30, 30, 30, 30, 90])
        burst(mine.x, mine.y, true)
        const ahead = [...bodies.current.values()].filter((other) => other.doneAt !== null && other.doneAt < mine.doneAt!)
        say(ahead.length ? `${ahead.length + 1}. miejsce!` : 'Pierwsze miejsce!', 'great')
        if (!calm()) {
          table.current?.animate?.([{ transform: 'none' }, { transform: 'scale(1.04)' }, { transform: 'none' }], 260)
        }
      }

      tail.push([mine.x, mine.y])
      if (tail.length > TRAIL) tail.shift()
      const moving = mine.vx !== 0 || mine.vy !== 0
      trail.current?.setAttribute('points', moving ? path(tail) : '')

      const shot = planned()
      const visible = !!shot && mine.doneAt === null
      guide.current?.setAttribute('points', visible ? path(preview(mine, shot, now)) : '')
      for (const part of [band.current, tip.current]) part?.setAttribute('opacity', visible ? '1' : '0')
      if (visible) {
        const heat = shot.power > 0.8 ? '#d92b12' : shot.power > 0.45 ? '#ffe45c' : '#fff'
        const length = Math.sqrt(shot.vx ** 2 + shot.vy ** 2)
        const back = 6 + shot.power * 14
        const x = mine.x - (shot.vx / length) * back
        const y = mine.y - (shot.vy / length) * back
        for (const [name, value] of [['x1', mine.x], ['y1', mine.y], ['x2', x], ['y2', y]] as const) {
          band.current?.setAttribute(name, String(value))
        }
        band.current?.setAttribute('stroke', heat)
        tip.current?.setAttribute('cx', String(x))
        tip.current?.setAttribute('cy', String(y))
        tip.current?.setAttribute('fill', heat)
      }
      meter.current?.style.setProperty('--power', String(shot?.power ?? 0))
    })
    return () => cancelAnimationFrame(frame)
  }, [over])

  /** Początek toru po strzale, razem z odbiciami. Im trudniej, tym krótszy. */
  function preview(mine: Puck, { vx, vy }: Omit<Shot, 'at'>, now: number): Point[] {
    const at = Math.max(mine.t, Math.floor(now / STEP_MS) * STEP_MS)
    const ghost: Puck = { ...mine, vx, vy, t: at, next: null }
    const points: Point[] = [[ghost.x, ghost.y]]
    let left = 74 - (difficulty - 1) * 5.5
    for (let step = 1; step < 90 && left > 0 && ghost.doneAt === null; step++) {
      const { x, y } = ghost
      roll(ghost, index, difficulty, at + step * 15)
      const moved = Math.sqrt((ghost.x - x) ** 2 + (ghost.y - y) ** 2)
      if (moved === 0) break
      left -= moved
      points.push([ghost.x, ghost.y])
    }
    return points
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (aim.current || over || home || !state) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    const { clientX: x, clientY: y } = event
    aim.current = { id: event.pointerId, fromX: x, fromY: y, x, y }
    setAiming(true)
  }
  function drag(event: PointerEvent) {
    if (aim.current?.id !== event.pointerId) return
    aim.current.x = event.clientX
    aim.current.y = event.clientY
  }
  function release(event: PointerEvent) {
    unlock()
    if (aim.current?.id !== event.pointerId) return
    if (event.type !== 'pointercancel') {
      aim.current.x = event.clientX
      aim.current.y = event.clientY
    }
    const shot = event.type === 'pointercancel' ? null : planned()
    aim.current = null
    setAiming(false)
    const now = clock()
    const mine = bodies.current.get(me.id)
    if (!shot || now === null || !mine || mine.doneAt !== null || over) return
    // W ruchu można oddać jeden strzał na zapas: poleci, gdy krążek stanie.
    if (mine.next) return
    const at = Math.max(mine.restAt, Math.floor(now / STEP_MS) * STEP_MS)
    const next = { vx: shot.vx, vy: shot.vy, at }
    mine.next = next
    send(next)
    setShots(shots + 1)
    sound.shot(shot.power)
    navigator.vibrate?.(10 + Math.round(shot.power * 20))
  }

  // Wieści o pozostałych: kto już siedzi w kuflu.
  const finished = (state?.pucks ?? []).filter((puck) => puck.doneAt !== null).sort((a, b) => a.doneAt! - b.doneAt!)
  const lastIn = finished.at(-1)
  useEffect(() => {
    if (!lastIn || lastIn.id === me.id || over) return
    sound.rival()
    if (!seen.current.home) say(`${players.find((player) => player.id === lastIn.id)?.name} w kuflu!`, 'bad')
  }, [finished.length])

  const deadline = state?.deadline ?? PLAY_MS
  const seconds = state ? Math.max(0, Math.ceil((deadline - state.time) / 1000)) : PLAY_MS / 1000
  const hurry = !over && seconds <= 5
  useEffect(() => {
    if (hurry && seconds > 0 && !home) sound.tick()
  }, [seconds])
  useEffect(() => {
    if (over && !finished.some((puck) => puck.id === me.id)) sound.lose()
  }, [over])

  const place = finished.findIndex((puck) => puck.id === me.id) + 1
  const title = over
    ? place
      ? `Koniec! Miejsce ${place}.`
      : 'Czas minął!'
    : home
      ? 'Siedzisz w kuflu!'
      : deadline < PLAY_MS
        ? 'Szybko, zanim zamkną!'
        : board.name
  const moodOf = (puck: Puck): Mood => {
    if (puck.doneAt !== null) return 'happy'
    if (over) return 'hit'
    return Math.sqrt(puck.vx ** 2 + puck.vy ** 2) > 90 ? 'scared' : 'ok'
  }

  return (
    <div
      className={`${css.game} ${hurry ? css.hurry : ''}`}
      onPointerDown={press}
      onPointerMove={drag}
      onPointerUp={release}
      onPointerCancel={release}
      data-testid="golf"
    >
      <div className={css.head}>
        <p key={title} className={css.title} data-testid="golf-title">
          {title}
        </p>
        <p className={css.clock} aria-label="Sekundy do końca">
          {seconds}
        </p>
      </div>
      <ul className={css.race}>
        {players.map((player) => {
          const puck = state?.pucks.find((one) => one.id === player.id)
          const rank = finished.findIndex((one) => one.id === player.id) + 1
          const share = rank ? 100 : puck ? progress(index, puck) : 0
          return (
            <li key={player.id} className={player.id === me.id ? css.mine : ''}>
              <Postac bg={player.bg} ink={player.ink} mood={rank ? 'happy' : 'ok'} />
              {rank > 0 && <b>{rank}</b>}
              <div>
                <i style={{ width: `${share}%`, background: player.bg }} />
              </div>
            </li>
          )
        })}
      </ul>
      <div className={css.frame}>
        <div ref={table} className={css.table} data-testid="golf-table">
          <Course index={index} difficulty={difficulty} />
          <svg className={css.layer} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
            {board.trays.map((tray, i) => {
              const half = trayHalf(tray, difficulty)
              return (
                <g key={i} ref={(group) => void (trays.current[i] = group)} transform={`translate(${tray.from} ${tray.y})`}>
                  <line x1={-half} x2={half} className={css.trayInk} />
                  <line x1={-half} x2={half} className={css.tray} />
                  {[-0.6, 0, 0.6].map((spot) => (
                    <circle key={spot} cx={spot * half} r="1.1" className={css.shotGlass} />
                  ))}
                </g>
              )
            })}
            <polyline ref={trail} className={css.trail} style={{ stroke: me.bg }} />
            <polyline ref={guide} className={css.guide} />
            <line ref={band} className={css.band} opacity="0" />
            <circle ref={tip} r="2.6" className={css.tip} opacity="0" />
          </svg>
          {players.map((player) => {
            const puck = state?.pucks.find((one) => one.id === player.id)
            const self = player.id === me.id
            return (
              <div
                key={player.id}
                ref={(element) => {
                  if (element) dots.current.set(player.id, element)
                  else dots.current.delete(player.id)
                }}
                className={`${css.puck} ${self ? css.self : ''}`}
                style={{ transform: `translate(${board.tee[0]}cqw, ${board.tee[1]}cqw)` }}
                data-testid={self ? 'golf-me' : undefined}
              >
                <div className={css.disc} style={{ background: player.bg, '--size': `${RADIUS * 2}cqw` } as CSSProperties}>
                  <Postac bg={player.bg} ink={player.ink} mood={puck ? moodOf(puck) : 'ok'} />
                </div>
                {self && !home && !aiming && <i className={css.pointer} />}
              </div>
            )
          })}
          {splash && (
            <div
              key={splash.n}
              className={`${css.splash} ${splash.big ? css.big : ''}`}
              style={{ left: `${splash.x}cqw`, top: `${splash.y}cqw` }}
            >
              {Array.from({ length: splash.big ? 22 : 6 }, (_, i, count = splash.big ? 22 : 6) => {
                const angle = (i / count) * 2 * Math.PI
                const far = (splash.big ? 22 : 8) + (i % 3) * (splash.big ? 8 : 2)
                const style = { '--dx': `${Math.cos(angle) * far}cqw`, '--dy': `${Math.sin(angle) * far}cqw` }
                return <i key={i} style={style as CSSProperties} />
              })}
            </div>
          )}
          {shots === 0 && !aiming && !over && (
            <div
              className={css.lesson}
              style={{ left: `${board.tee[0]}cqw`, top: `${board.tee[1]}cqw` } as CSSProperties}
              aria-hidden="true"
            >
              <i />
            </div>
          )}
          {note && !over && (
            <p key={note.n} className={`${css.note} ${css[note.look]}`} data-testid="golf-note">
              {note.text}
            </p>
          )}
          {over && (
            <ol className={css.podium} data-testid="golf-podium">
              {finished.slice(0, 3).map((puck) => {
                const player = players.find((one) => one.id === puck.id)!
                return (
                  <li key={puck.id}>
                    <Postac bg={player.bg} ink={player.ink} mood="happy" />
                    <Imie bg={player.bg} ink={player.ink} me={player.id === me.id}>
                      {player.id === me.id ? 'Ty' : player.name}
                    </Imie>
                  </li>
                )
              })}
              {finished.length === 0 && <li>Nikt nie wpadł</li>}
            </ol>
          )}
          {over && place > 0 && (
            <div className={css.confetti}>
              {Array.from({ length: 36 }, (_, i) => (
                <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 50}ms` }} />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className={css.foot}>
        {over ? null : home ? (
          <p>Strzały: {shots}. Czekamy na resztę.</p>
        ) : aiming ? (
          <div ref={meter} className={css.meter}>
            <i />
          </div>
        ) : (
          <p>{shots === 0 ? 'Pociągnij palcem do tyłu i puść' : deadline < PLAY_MS ? `Zostało ${Math.min(seconds, CHASE_MS / 1000)} s` : `Strzały: ${shots}`}</p>
        )}
      </div>
    </div>
  )
}

/** Nieruchoma część planszy. Rysuje się raz. */
const Course = memo(function Course({ index, difficulty }: { index: number; difficulty: number }) {
  const { outline, walls, bumpers, puddles, boosts, cup, tee } = BOARDS[index]!
  const { radius } = cupOf(difficulty)
  const [x, y] = cup
  const closed = path([...outline, outline[0]!])
  const wood = (points: string, key: string, look: string) => <polyline key={key} points={points} className={look} />
  return (
    <svg className={css.layer} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <defs>
        <pattern id="golf-mat" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="14" height="14" fill="#3fbf8f" />
          <rect width="7" height="14" fill="#38b485" />
        </pattern>
      </defs>
      <polygon points={closed} fill="url(#golf-mat)" />
      <circle cx={tee[0]} cy={tee[1]} r="7" className={css.tee} />
      {puddles.map((puddle) => (
        <g key={`${puddle.x}${puddle.y}`} transform={`translate(${puddle.x} ${puddle.y}) scale(${puddle.r / 10})`}>
          <path d="M-10 0C-11-7-4-11 1-10 8-11 11-5 10 0 12 6 6 11 0 10-6 12-11 6-10 0z" className={css.beer} />
          <path d="M-6-3q2-4 6-4M3 4a1.4 1.4 0 1 0 .1 0M-3 2a1 1 0 1 0 .1 0M5-2a.9.9 0 1 0 .1 0" className={css.foam} />
        </g>
      ))}
      {boosts.map((boost) => (
        <g key={boost.x} transform={`translate(${boost.x} ${boost.y})`}>
          <rect width={boost.w} height={boost.h} rx="3" className={css.boost} />
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${boost.w / 2 - 6} ${7 + i * 5.5}l6-5 6 5`} className={css.chevron} style={{ animationDelay: `${(2 - i) * 150}ms` }} />
          ))}
        </g>
      ))}
      {/* Kufel z góry: szkło, piana i ucho. */}
      <circle cx={x} cy={y} r={radius + 3} className={css.beacon} />
      <path
        d={`M${radius - 0.5}-3h3.6a3 3 0 0 1 0 6h-3.6`}
        transform={`translate(${x} ${y}) scale(${x > 80 ? -1 : 1} 1)`}
        className={css.handle}
      />
      <circle cx={x} cy={y} r={radius} className={css.cup} />
      <circle cx={x} cy={y} r={radius * 0.66} className={css.gold} />
      {[...walls.map(path), closed].map((points, i) => wood(points, `ink${i}`, css.wallInk!))}
      {[...walls.map(path), closed].map((points, i) => wood(points, `wood${i}`, css.wall!))}
      {bumpers.map((bumper) => (
        <g key={`${bumper.x}${bumper.y}`}>
          <circle cx={bumper.x} cy={bumper.y} r={bumper.r - 0.5} className={css.bumper} />
          <circle cx={bumper.x} cy={bumper.y} r={bumper.r * 0.55} className={css.bumperTop} />
        </g>
      ))}
      <g transform={`translate(${x} ${y})`} className={css.flag}>
        <path d="M0-1V-14" />
        <path d="M0-14l9 3-9 3z" />
      </g>
    </svg>
  )
})
