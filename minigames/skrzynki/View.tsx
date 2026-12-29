import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { Imie, Postac } from '../wspolne/Postac.tsx'
import {
  COLS,
  CRATE_H,
  CRATE_W,
  GENTLE,
  GROUND,
  HEIGHT,
  PULL,
  WIDTH,
  activeId,
  canGrab,
  crateX,
  crateY,
  leanOf,
  placeShake,
  pullShake,
  safeSpeed,
  server,
  swayOf,
  teamPoints,
  teamScore,
  topSlot,
  turnMs,
  valueOf,
  type State,
} from './logic.ts'
import { sound, unlock } from './sound.ts'
import css from './skrzynki.module.css'

/** Tak często telefon wysyła położenie skrzynki. */
const SEND_MS = 80
/** Wyjęta skrzynka jest trochę nad palcem, żeby było ją widać. */
const LIFT = 7
const [W, H] = [CRATE_W, CRATE_H]

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Moja skrzynka. Telefon prowadzi ją sam, a serwer dostaje położenie i bujanie. */
interface Mine {
  turn: number
  row: number
  col: number
  value: number
  out: boolean
  /** Skąd ruszyła. */
  from: [number, number]
  /** Jaka część drogi z wieży jest już za nią. Liczy się ruch palca, więc brzeg ekranu nie przeszkadza. */
  pull: number
  x: number
  y: number
  /** O ile palec jest obok środka skrzynki. */
  grip: [number, number]
  lift: number
}

/** Skrzynka po piwie: im niżej stała, tym cieplejszy kolor i większa liczba. */
const Crate = memo(function Crate({ value, fixed }: { value: number; fixed?: boolean }) {
  return (
    <>
      <rect x={-W / 2 + 0.4} y={-H / 2 + 0.4} width={W - 0.8} height={H - 0.8} rx="1.6" className={`${css.crate} ${fixed ? css.fixed : css[`v${value}`]}`} />
      <rect x={-W * 0.2} y={-H * 0.36} width={W * 0.4} height={H * 0.17} rx={H * 0.08} className={css.handle} />
      {!fixed && (
        <text y={H * 0.36} className={css.number}>
          {value}
        </text>
      )}
    </>
  )
})

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  const known = raw as State | undefined
  const [first] = useState(() => server.init(players, difficulty, seed))
  const state = known ?? first
  const over = state.overAt !== null
  const fell = state.culprit !== null
  const latest = useRef(state)
  latest.current = state

  const active = players.find((player) => player.id === activeId(state)) ?? players[0]!
  const next = players.find((player) => player.id === state.order[(state.turn + 1) % state.order.length])
  const mineTurn = active.id === me.id && !over
  const started = state.time >= state.turnAt
  const limit = turnMs(state.order.length)

  const [note, setNote] = useState<{ n: number; text: string; look: Ton } | null>(null)
  const say = (text: string, look: Ton) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))
  /** Co mam w ręce, do pokazania. Położenie jest w `mine`, bo zmienia się w każdej klatce. */
  const [held, setHeld] = useState<{ row: number; col: number; value: number; out: boolean } | null>(null)
  const [fast, setFast] = useState(false)

  const offset = useRef<number | null>(null)
  useEffect(() => {
    if (!known) return
    const fresh = known.time - performance.now()
    const old = offset.current
    offset.current = old === null || Math.abs(fresh - old) > 300 ? fresh : old + (fresh - old) * 0.1
  }, [known?.time])
  const clock = () => (offset.current === null ? latest.current.time : performance.now() + offset.current)

  const table = useRef<HTMLDivElement>(null)
  const rows = useRef(new Map<number, SVGGElement>())
  const doll = useRef<HTMLDivElement>(null)
  const mine = useRef<Mine | null>(null)
  /** Tura, w której już odłożyłem skrzynkę. Zanim serwer to potwierdzi, nie biorę drugiej. */
  const done = useRef(-1)
  const finger = useRef<{ id: number; x: number; y: number; at: number; speed: number } | null>(null)
  /** Bujanie jeszcze niewysłane i chwila ostatniej wysyłki. */
  const debt = useRef({ shake: 0, at: 0, creak: 0 })

  function letGo() {
    mine.current = null
    finger.current = null
    setHeld(null)
    setFast(false)
  }

  useEffect(() => {
    if (over) return
    let spot: { x: number; y: number } | null = null
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const state = latest.current
      const time = clock()
      for (const [row, element] of rows.current) element.setAttribute('transform', `translate(${leanOf(state, row, time)} 0)`)
      const own = mine.current
      if (own) {
        // Uniesienie nad palec rośnie płynnie, gdy skrzynka jest już wolna.
        own.lift += ((own.out ? LIFT : 0) - own.lift) * 0.2
        const lean = own.out ? 0 : leanOf(state, own.row, time) * (1 - Math.min(1, own.pull))
        spot = { x: own.x + lean, y: own.y - own.lift }
        // Palec stoi: nie ma już żadnej prędkości.
        const touch = finger.current
        if (touch && performance.now() - touch.at > 70 && touch.speed) {
          touch.speed = 0
          setFast(false)
        }
      } else if (state.hold) {
        const { x, y } = state.hold
        spot = spot ? { x: spot.x + (x - spot.x) * 0.25, y: spot.y + (y - spot.y) * 0.25 } : { x, y }
      } else spot = null
      if (spot && doll.current) doll.current.style.transform = `translate(${(spot.x / WIDTH) * 100}cqw, ${(spot.y / HEIGHT) * 100}cqh)`
    })
    return () => cancelAnimationFrame(frame)
  }, [over])

  /** Miejsce dotyku w świecie gry. `offsetX` jest dobre także pod sabotażem, który odbija ekran. */
  const point = ({ nativeEvent, currentTarget }: PointerEvent<HTMLDivElement>): [number, number] => {
    const { clientWidth, clientHeight } = table.current!
    const x = nativeEvent.offsetX - (currentTarget.clientWidth - clientWidth) / 2
    const y = nativeEvent.offsetY - (currentTarget.clientHeight - clientHeight) / 2
    return [(x / clientWidth) * WIDTH, (y / clientHeight) * HEIGHT]
  }

  /** Skrzynka pod palcem, a gdy trafił obok, najbliższa wolna. */
  function crateAt(x: number, y: number) {
    let best: { row: number; col: number; gap: number } | null = null
    state.rows.forEach((crates, row) =>
      crates.forEach((_, col) => {
        if (!canGrab(state.rows, row, col)) return
        const side = Math.max(0, Math.abs(x - crateX(col) - leanOf(state, row, clock())) - W / 2)
        const gap = Math.hypot(side, Math.max(0, Math.abs(y - crateY(row)) - H / 2))
        if (gap < 4 && (!best || gap < best.gap)) best = { row, col, gap }
      }),
    )
    return best as { row: number; col: number } | null
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (over || finger.current) return
    if (!mineTurn) return say(`Teraz ${active.name}!`, 'ok')
    if (!started || done.current === state.turn) return
    const [x, y] = point(event)
    const own = mine.current
    if (own) {
      // Niesiona skrzynka daje się podnieść z każdego miejsca ekranu.
      own.grip = [x - own.x, y - own.y]
    } else {
      const found = crateAt(x, y)
      if (!found) {
        const row = Math.floor((GROUND - y) / H)
        if (row >= state.rows.length - 2 && row < state.rows.length) say('Szczyt zostaje!', 'bad')
        return
      }
      const { row, col } = found
      const from: [number, number] = [crateX(col), crateY(row)]
      const value = valueOf(state.rows.length, row)
      mine.current = { turn: state.turn, row, col, value, out: false, pull: 0, from, x: from[0], y: from[1], grip: [x - from[0], y - from[1]], lift: 0 }
      setHeld({ row, col, value, out: false })
      send({ grab: [row, col] })
      debt.current = { shake: 0, at: performance.now(), creak: 0 }
      sound.grab()
      navigator.vibrate?.(8)
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
    finger.current = { id: event.pointerId, x, y, at: performance.now(), speed: 0 }
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    const touch = finger.current
    const own = mine.current
    if (touch?.id !== event.pointerId || !own) return
    const [x, y] = point(event)
    const now = performance.now()
    const seconds = Math.max(0.004, Math.min(0.1, (now - touch.at) / 1000))
    const speed = Math.hypot(x - touch.x, y - touch.y) / seconds
    // Prędkość wygładzona z ostatnich 60 ms: pojedyncze drgnięcie palca nie boli.
    touch.speed += (speed - touch.speed) * Math.min(1, seconds / 0.06)
    touch.x = x
    touch.y = y
    touch.at = now
    own.x = Math.max(4, Math.min(WIDTH - 4, x - own.grip[0]))
    own.y = Math.max(4, Math.min(HEIGHT - 4, y - own.grip[1]))
    if (!own.out) {
      own.pull = Math.hypot(x - own.grip[0] - own.from[0], y - own.grip[1] - own.from[1]) / PULL
      debt.current.shake += pullShake(difficulty, own.value, touch.speed, seconds) * (1 + handicap * 0.6)
      const quick = touch.speed > safeSpeed(difficulty, own.value) * 1.15
      setFast(quick)
      if (quick && now - debt.current.creak > 110) {
        debt.current.creak = now
        sound.creak()
        navigator.vibrate?.(12)
      }
      if (own.pull >= 1) {
        own.out = true
        setHeld({ row: own.row, col: own.col, value: own.value, out: true })
        setFast(false)
        sound.out()
        navigator.vibrate?.(20)
        return report(1)
      }
    }
    if (now - debt.current.at >= SEND_MS) report(own.out ? 1 : Math.min(0.99, own.pull))
  }

  function report(pull: number) {
    const own = mine.current!
    send({ x: own.x, y: own.y - own.lift, pull, shake: debt.current.shake })
    debt.current.shake = 0
    debt.current.at = performance.now()
  }

  function release(event: PointerEvent) {
    unlock()
    const touch = finger.current
    if (touch?.id !== event.pointerId) return
    finger.current = null
    const own = mine.current
    if (!own) return
    setFast(false)
    if (!own.out) {
      if (debt.current.shake) report(Math.min(0.99, own.pull))
      send({ drop: true })
      return letGo()
    }
    report(1)
    if (event.type === 'pointercancel') return
    const slot = topSlot(state.rows)
    const near = own.y - own.lift < crateY(slot.row) + H * 1.6 && Math.abs(own.x - WIDTH / 2) < (COLS * W) / 2 + 12
    if (!near) return say('Wyżej, na szczyt!', 'bad')
    const speed = performance.now() - touch.at > 70 ? 0 : touch.speed
    const shake = placeShake(speed) * (1 + handicap * 0.6)
    done.current = own.turn
    send({ place: true, shake })
    if (speed > GENTLE * 1.6) sound.thud()
    else sound.place(own.value)
    navigator.vibrate?.(shake ? [40, 20, 40] : 25)
    letGo()
  }

  // Tura się skończyła, a ja dalej coś trzymam: nie zdążyłem.
  useEffect(() => {
    if (mine.current && mine.current.turn !== state.turn) {
      letGo()
      say('Za wolno!', 'bad')
    } else if (state.last && state.last.id !== me.id) {
      if (state.last.points) sound.other()
      else sound.creak()
    }
    if (mineTurn) {
      sound.turn()
      navigator.vibrate?.([60, 40, 60])
    }
  }, [state.turn])

  const place = 1 + new Set(state.hands.map(({ team }) => team).filter((team) => teamScore(state, team) > teamScore(state, me.team))).size
  useEffect(() => {
    if (!over) return
    letGo()
    if (fell) {
      sound.fall()
      navigator.vibrate?.(state.culprit === me.id ? [150, 60, 150] : 90)
      if (!calm()) table.current?.animate?.([0, 9, -9, 7, -5, 0].map((y) => ({ transform: `translateY(${y}px)` })), 420)
    }
    const timer = setTimeout(place === 1 ? sound.win : sound.lose, fell ? 1300 : 0)
    return () => clearTimeout(timer)
  }, [over])

  const sway = swayOf(state)
  const danger = !over && sway > 0.7
  useEffect(() => {
    if (danger) sound.alarm()
  }, [danger, state.turn])

  const left = Math.max(0, Math.min(limit, state.turnAt + limit - state.time))
  const seconds = Math.ceil(left / 1000)
  useEffect(() => {
    if (mineTurn && started && seconds > 0 && seconds <= 2) sound.tick()
  }, [seconds])

  const partner = players.find((player) => player.id !== me.id && player.team === me.team)
  const slot = topSlot(state.rows)
  const hold = held ?? (mineTurn ? null : state.hold)
  const culprit = players.find((player) => player.id === state.culprit)
  const myPoints = teamPoints(state.hands, me.team)
  // Najpierw widać upadek i winnego, potem miejsca.
  const podium = over && (!fell || state.time > state.overAt! + 1300)
  const hint = !held ? 'Wysuń skrzynkę, powoli' : fast ? 'Za szybko, buja się!' : held.out ? 'Połóż na szczycie' : 'Dobrze, powoli...'

  return (
    <div className={`${css.game} ${danger ? css.danger : ''}`} data-testid="skrzynki">
      <div className={css.head} data-testid="skrzynki-title">
        <Tabliczka label={partner ? 'Punkty pary' : 'Punkty'}>
          <span key={myPoints} className={css.points}>
            {myPoints}
          </span>
        </Tabliczka>
        <div className={css.sway} style={{ '--left': `${(partner ? 128 : 88) + `${myPoints}`.length * 14}px` } as CSSProperties}>
          <span>Buja</span>
          <div className={css.bar} data-testid="skrzynki-sway" data-sway={sway.toFixed(2)}>
            <i style={{ width: `${sway * 100}%`, background: sway > 0.7 ? 'var(--red)' : sway > 0.4 ? 'var(--beer)' : 'var(--good)' }} />
          </div>
        </div>
      </div>
      <ul className={css.race} aria-label="Kolejka">
        {state.order.map((id) => {
          const player = players.find((one) => one.id === id)
          if (!player) return null
          return (
            <li key={id} className={`${id === active.id && !over ? css.now : ''} ${id === me.id ? css.mine : player.team === me.team ? css.mate : ''}`}>
              <Postac bg={player.bg} ink={player.ink} mood={id === state.culprit ? 'hit' : 'ok'} />
              <span>{state.hands.find((hand) => hand.id === id)?.points ?? 0}</span>
            </li>
          )
        })}
      </ul>
      <div className={css.frame} onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={release}>
        <div ref={table} className={css.table} data-testid="skrzynki-table">
          <svg className={css.layer} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
            <rect x="3" y={GROUND} width={WIDTH - 6} height="3.5" rx="1.5" className={css.floor} />
            <g className={fell ? css.lying : ''}>
              {state.rows.map((crates, row) => (
                <g
                  key={row}
                  ref={(element) => {
                    if (element) rows.current.set(row, element)
                    else rows.current.delete(row)
                  }}
                >
                  {crates.map((crate, col) => {
                    const gone = !crate || (hold?.row === row && hold.col === col && !hold.out)
                    // Dziury są tylko w środku. Na szczycie to po prostu puste miejsce.
                    if (gone && (fell || row >= state.rows.length - 1)) return null
                    const turn = ((row * 7 + col * 13 + seed) % 9) - 4
                    return (
                      <g key={col} transform={`translate(${crateX(col)} ${crateY(row)})`}>
                        {gone ? (
                          <rect x={-W / 2 + 1} y={-H / 2 + 1} width={W - 2} height={H - 2} rx="1" className={css.hole} />
                        ) : (
                          <g
                            className={css.piece}
                            data-crate={`${row},${col}`}
                            style={{ '--dx': `${turn * 9 + (col - (COLS - 1) / 2) * 16}px`, '--dy': `${row * H * 0.9 + 12}px`, '--turn': `${turn * 50}deg`, animationDelay: `${(state.rows.length - row) * 25}ms` } as CSSProperties}
                          >
                            <Crate value={valueOf(state.rows.length, row)} fixed={!canGrab(state.rows, row, col)} />
                          </g>
                        )}
                      </g>
                    )
                  })}
                </g>
              ))}
            </g>
            {hold?.out && !over && (
              <rect x={crateX(slot.col) - W / 2} y={crateY(slot.row) - H / 2} width={W} height={H} rx="1.6" className={css.target} data-testid={held ? 'skrzynki-target' : undefined} />
            )}
          </svg>
          {hold && !over && (
            <div
              key={`skrzynka-${state.turn}-${hold.row}-${hold.col}`}
              ref={doll}
              className={`${css.held} ${held && fast ? css.fast : ''}`}
              style={{ transform: `translate(${crateX(hold.col)}cqw, ${(crateY(hold.row) / HEIGHT) * 100}cqh)` }}
              data-testid={held ? 'skrzynki-held' : undefined}
            >
              {!held && (
                <div className={css.owner}>
                  <Postac bg={active.bg} ink={active.ink} mood="effort" />
                </div>
              )}
              <svg viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`} style={{ width: `${W}cqw`, left: `${-W / 2}cqw`, top: `${-H / 2}cqw` }}>
                <Crate value={hold.value} />
              </svg>
            </div>
          )}
          {state.last && !over && (
            <b key={`punkty-${state.last.turn}`} className={css.gain} style={{ left: `${state.last.x}%`, top: `${((GROUND - (state.rows.length + 1) * H) / HEIGHT) * 100}%` }}>
              {state.last.points ? `+${state.last.points}` : 'Za wolno!'}
            </b>
          )}
          {!started && !over && (
            <div key={`kolej-${state.turn}`} className={css.call} style={{ background: active.bg, color: active.ink }} data-testid="skrzynki-call">
              <Postac bg={active.bg} ink={active.ink} mood="happy" />
              {mineTurn ? 'Twoja kolej!' : active.name}
            </div>
          )}
          {note && !over && (
            <div key={`okrzyk-${note.n}`} className={css.shout} data-testid="skrzynki-note">
              <Okrzyk ton={note.look} znika>
                <b className={note.text.length > 11 ? css.long : ''}>{note.text}</b>
              </Okrzyk>
            </div>
          )}
          {culprit && !podium && (
            <div className={css.fell} data-testid="skrzynki-fell">
              <Postac bg={culprit.bg} ink={culprit.ink} mood="hit" />
              {culprit.id === me.id ? 'Ty walisz wieżę!' : `Wali ${culprit.name}!`}
            </div>
          )}
          {podium && (
            <div className={css.shout}>
              <Okrzyk ton={place === 1 ? 'good' : 'ok'}>
                <b className={css.long}>{place === 1 ? 'Wygrywasz!' : teamScore(state, me.team) < 0 ? 'Przegrana!' : `Miejsce ${place}.`}</b>
              </Okrzyk>
            </div>
          )}
          {podium && (
            <ol className={css.podium} data-testid="skrzynki-podium">
              {players
                .map((player) => ({ player, score: teamScore(state, player.team) }))
                .filter(({ score }) => score >= 0)
                .sort((a, b) => b.score - a.score || Number(b.player.id === me.id) - Number(a.player.id === me.id))
                .slice(0, partner ? 2 : 3)
                .map(({ player, score }) => (
                  <li key={player.id}>
                    <Postac bg={player.bg} ink={player.ink} mood="happy" />
                    <Imie bg={player.bg} ink={player.ink} me={player.id === me.id}>
                      {player.id === me.id ? 'Ty' : player.name}
                    </Imie>
                    <span>{score} pkt</span>
                  </li>
                ))}
            </ol>
          )}
          {podium && place === 1 && (
            <div className={css.confetti}>
              {Array.from({ length: 36 }, (_, i) => (
                <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 50}ms` }} />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className={`${css.panel} ${mineTurn ? css.active : ''} ${fast ? css.warn : ''}`} data-testid="skrzynki-panel">
        <p>
          {over ? (fell ? 'Wieża runęła!' : 'Koniec, wieża stoi!') : mineTurn ? hint : `Ciągnie ${active.name}`}
          {!over && !mineTurn && next?.id === me.id && <small>Zaraz Ty!</small>}
        </p>
        {!over && (
          <div className={css.time}>
            <i style={{ transform: `scaleX(${left / limit})`, background: active.bg }} />
          </div>
        )}
      </div>
    </div>
  )
}
