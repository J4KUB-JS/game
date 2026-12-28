import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Imie, Postac, type Mood } from '../wspolne/Postac.tsx'
import { BOARDS, HEIGHT, WIDTH, type Point } from './boards.ts'
import {
  MAX_SHOT,
  RADIUS,
  boardOf,
  cupOf,
  progress,
  cupScore,
  roll,
  rollAll,
  startTurn,
  trayAt,
  trayHalf,
  type Puck,
  type Shot,
  type State,
  type Turn,
} from './logic.ts'
import { sound, unlock } from './sound.ts'
import css from './golf.module.css'

/** Pociągnięcie o tyle pikseli to pełna siła, a krótsze od MIN_PULL_PX nic nie robi. */
const FULL_PULL_PX = 150
const MIN_PULL_PX = 14
const TRAIL = 16

/** 1 uderzenie, 2 uderzenia, 5 uderzeń. */
const strokesText = (count: number) => `${count} ${count === 1 ? 'uderzenie' : count < 5 ? 'uderzenia' : 'uderzeń'}`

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
  /** Tura, na którą mam już wycelowany strzał. */
  const [aimed, setAimed] = useState(0)
  const [home, setHome] = useState(false)

  const table = useRef<HTMLDivElement>(null)
  const dots = useRef(new Map<string, HTMLDivElement>())
  const trays = useRef<(SVGGElement | null)[]>([])
  const guide = useRef<SVGPolylineElement>(null)
  const band = useRef<SVGLineElement>(null)
  const tip = useRef<SVGCircleElement>(null)
  const trail = useRef<SVGPolylineElement>(null)
  const meter = useRef<HTMLDivElement>(null)
  const amount = useRef<HTMLElement>(null)
  const label = useRef<SVGTextElement>(null)
  const aim = useRef<Aim | null>(null)
  /** Wycelowany strzał, który czeka na start. */
  const locked = useRef<(Shot & { power: number }) | null>(null)
  const latest = useRef(state)
  latest.current = state

  // Wszystkie strzały są znane przed startem, więc telefon sam toczy krążki tymi samymi wzorami co serwer.
  const turn = useRef<Turn>({ t: 0, pucks: [], passing: new Set() })
  const seen = useRef({ hits: 0, knocks: 0, home: false })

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
  }, [state?.time])

  const round = state?.round ?? 1
  const rolling = !!state && state.launchAt !== null
  // Nowa tura albo start krążków: bierzemy ich stan z serwera.
  useEffect(() => {
    if (!state) return
    turn.current = startTurn(state)
    const mine = turn.current.pucks.find((puck) => puck.id === me.id)
    if (rolling) {
      locked.current = null
      aim.current = null
      setAiming(false)
      if (!mine || mine.doneAt !== null) return
      const power = Math.sqrt(mine.vx ** 2 + mine.vy ** 2) / MAX_SHOT
      if (power > 0) sound.shot(power)
      else say('Bez strzału!', 'bad')
      navigator.vibrate?.(10 + Math.round(power * 20))
    } else if (round > 1 && !over && mine?.doneAt === null) sound.turn()
  }, [round, rolling, over])

  /** Zegar planszy: stoi, gdy wszyscy celują. */
  function boardTime(now: number): number {
    const { clock: base, launchAt, rollMs } = latest.current!
    return launchAt === null ? base : base + Math.max(0, Math.min(rollMs, now - launchAt))
  }

  /** Strzał z obecnego pociągnięcia palcem albo null, gdy za krótkie. */
  function planned(): (Shot & { power: number }) | null {
    const pull = aim.current
    if (!pull) return null
    const dx = pull.fromX - pull.x
    const dy = pull.fromY - pull.y
    const length = Math.sqrt(dx * dx + dy * dy)
    if (length < MIN_PULL_PX) return null
    const power = Math.min(1, (length - MIN_PULL_PX) / (FULL_PULL_PX - MIN_PULL_PX))
    // Liderowi drży ręka: celownik kołysze się i trzeba trafić w moment.
    const sway = handicap * 0.16 * Math.sin(performance.now() / 210)
    const angle = Math.atan2(dy, dx) + sway
    const speed = MAX_SHOT * (0.12 + 0.88 * power)
    return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, power }
  }

  useEffect(() => {
    if (over) return
    const tail: Point[] = []
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const now = clock()
      if (now === null) return
      const { launchAt, aimUntil } = latest.current!
      const open = launchAt === null
      // Czas na celowanie minął, a palec dalej ciągnie: strzał leci taki, jaki jest.
      if (open && aim.current && now >= aimUntil) lock()
      const at = boardTime(now)
      board.trays.forEach((tray, i) => {
        trays.current[i]?.setAttribute('transform', `translate(${trayAt(tray, at, difficulty)} ${tray.y})`)
      })
      // W czasie celowania zegar stoi, więc nic się nie rusza.
      rollAll(turn.current, index, difficulty, at, latest.current!.round === 1)
      const mine = turn.current.pucks.find((puck) => puck.id === me.id)
      for (const body of turn.current.pucks) {
        const { id } = body
        const element = dots.current.get(id)
        if (!element) continue
        const { x, y } = body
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
      if (mine.knocks > seen.current.knocks) {
        seen.current.knocks = mine.knocks
        sound.clash(mine.force)
        navigator.vibrate?.([20, 20, 30])
        burst(mine.x, mine.y, false)
        const name = players.find((player) => player.id === mine.knockedBy)?.name
        if (mine.doneAt === null) say(`Bum! ${name}`, 'hit')
      }
      if (mine.doneAt !== null && !seen.current.home) {
        seen.current.home = true
        setHome(true)
        aim.current = null
        setAiming(false)
        sound.cup()
        navigator.vibrate?.([30, 30, 30, 30, 90])
        burst(mine.x, mine.y, true)
        say(mine.strokes === 1 ? 'Od pierwszego!' : `W ${strokesText(mine.strokes)}!`, 'great')
        if (!calm()) {
          table.current?.animate?.([{ transform: 'none' }, { transform: 'scale(1.04)' }, { transform: 'none' }], 260)
        }
      }

      tail.push([mine.x, mine.y])
      if (tail.length > TRAIL) tail.shift()
      const moving = mine.vx !== 0 || mine.vy !== 0
      trail.current?.setAttribute('points', moving ? path(tail) : '')

      const pulled = planned()
      const shot = pulled ?? locked.current
      const visible = !!shot && open && mine.doneAt === null
      guide.current?.classList.toggle(css.ready!, !pulled)
      guide.current?.setAttribute('points', visible ? path(preview(mine, shot, at)) : '')
      for (const part of [band.current, tip.current, label.current]) part?.setAttribute('opacity', visible && pulled ? '1' : '0')
      const percent = `${Math.round((shot?.power ?? 0) * 100)}%`
      if (amount.current) amount.current.textContent = percent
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
        // Moc obok krążka, w bok od strzału i w stronę środka planszy, żeby nie zasłaniała toru.
        const side = -shot.vy * (WIDTH / 2 - mine.x) + shot.vx * (HEIGHT / 2 - mine.y) < 0 ? -1 : 1
        label.current?.setAttribute('x', String(mine.x - (shot.vy / length) * 15 * side))
        label.current?.setAttribute('y', String(mine.y + (shot.vx / length) * 15 * side + 2.5))
        if (label.current) label.current.textContent = percent
        tip.current?.setAttribute('cx', String(x))
        tip.current?.setAttribute('cy', String(y))
        tip.current?.setAttribute('fill', heat)
      }
      meter.current?.style.setProperty('--power', String(shot?.power ?? 0))
    })
    return () => cancelAnimationFrame(frame)
  }, [over])

  /** Początek toru po strzale, razem z odbiciami. Im trudniej, tym krótszy. */
  function preview(mine: Puck, { vx, vy, power }: Shot & { power: number }, at: number): Point[] {
    const ghost: Puck = { ...mine, vx, vy, t: at }
    const points: Point[] = [[ghost.x, ghost.y]]
    // Słaby strzał ma krótki celownik, mocny długi, więc moc widać też na planszy.
    let left = (84 - (difficulty - 1) * 6) * (0.2 + 0.8 * power)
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

  /** Zapamiętuje strzał na tę turę. Do startu można wycelować od nowa. */
  function lock() {
    const shot = planned()
    aim.current = null
    setAiming(false)
    const current = latest.current
    if (!shot || !current || current.launchAt !== null || current.overAt !== null || seen.current.home) return
    locked.current = shot
    send({ vx: shot.vx, vy: shot.vy, round: current.round })
    setAimed(current.round)
    sound.lock()
    navigator.vibrate?.(12)
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (aim.current || over || home || rolling || !state) return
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
    if (event.type === 'pointercancel') {
      aim.current = null
      setAiming(false)
      return
    }
    aim.current.x = event.clientX
    aim.current.y = event.clientY
    lock()
  }

  // Kto już siedzi w kuflu, w kolejności wyniku. Przy remisie najpierw ja.
  const settled = !!state && !rolling
  const finished = (state?.pucks ?? [])
    .filter((puck) => puck.doneAt !== null)
    .sort((a, b) => cupScore(b) - cupScore(a) || Number(b.id === me.id) - Number(a.id === me.id))
  const rivals = finished.filter((puck) => puck.id !== me.id)
  useEffect(() => {
    // `strokes` w celowaniu to tura, która właśnie się skończyła.
    const fresh = rivals.filter((puck) => puck.strokes === (over ? round : round - 1))
    if (!fresh.length || over) return
    sound.rival()
    const name = players.find((player) => player.id === fresh[0]!.id)?.name
    if (!seen.current.home) say(fresh.length === 1 ? `${name} w kuflu!` : `${name} i ${fresh.length - 1} więcej w kuflu!`, 'bad')
  }, [rivals.length])

  const seconds = state && settled ? Math.max(0, Math.ceil((state.aimUntil - state.time) / 1000)) : 0
  const ready = aimed === round
  const hurry = settled && !over && !home && !ready && seconds <= 2
  useEffect(() => {
    if (hurry && seconds > 0) sound.tick()
  }, [seconds])
  useEffect(() => {
    if (over && !finished.some((puck) => puck.id === me.id)) sound.lose()
  }, [over])

  const mineDone = finished.find((puck) => puck.id === me.id)
  const place = mineDone ? 1 + finished.filter((puck) => cupScore(puck) > cupScore(mineDone)).length : 0
  const title = over ? (place === 1 ? 'Wygrywasz!' : place ? `Miejsce ${place}.` : 'Koniec gry!') : home ? 'Siedzisz w kuflu!' : `Uderzenie ${round}`
  const waiting = (state?.pucks ?? []).filter((puck) => puck.doneAt === null && !puck.aim).length
  const hint = home
    ? 'Czekamy na resztę'
    : rolling
      ? round === 2 ? 'Uwaga, zderzenia!' : 'Toczy się!'
      : ready
        ? waiting ? `czekamy na ${waiting}` : 'gotowe!'
        : 'Ciągnij: im dalej, tym mocniej'
  const moodOf = (puck: Puck): Mood => {
    if (puck.doneAt !== null) return 'happy'
    if (over) return 'hit'
    return rolling && Math.sqrt(puck.vx ** 2 + puck.vy ** 2) > 90 ? 'scared' : 'ok'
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
        {!over && <p className={css.board}>{board.name}</p>}
        {settled && !over && !home && (
          <p className={css.clock} aria-label="Sekundy na celowanie">
            {seconds}
          </p>
        )}
      </div>
      <ul className={css.race}>
        {players.map((player) => {
          const puck = state?.pucks.find((one) => one.id === player.id)
          const inCup = !!puck && puck.doneAt !== null
          const share = inCup ? 100 : puck ? progress(index, puck) : 0
          return (
            <li key={player.id} className={player.id === me.id ? css.mine : ''}>
              <Postac bg={player.bg} ink={player.ink} mood={inCup ? 'happy' : 'ok'} />
              {inCup ? <b>{puck.strokes}</b> : puck?.aim && settled && <b className={css.check}>✓</b>}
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
            <text ref={label} className={css.percent} opacity="0" />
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
                {self && !home && !aiming && !rolling && <i className={css.pointer} />}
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
          {round === 1 && !ready && !aiming && !rolling && !over && (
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
                    <span>{puck.strokes} ud.</span>
                    {/* Przy tylu samo uderzeniach widać, kto wpadł szybciej. */}
                    {finished.filter((other) => other.strokes === puck.strokes).length > 1 && (
                      <small>{(puck.doneIn / 1000).toFixed(1).replace('.', ',')} s</small>
                    )}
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
        {over ? null : home || rolling ? (
          <p data-testid="golf-hint">{hint}</p>
        ) : (
          <div ref={meter} className={css.meter}>
            <i />
            <p data-testid="golf-hint">
              {aiming || ready ? (
                <>
                  Moc <b ref={amount} />
                  {!aiming && ` · ${hint}`}
                </>
              ) : (
                hint
              )}
            </p>
          </div>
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
