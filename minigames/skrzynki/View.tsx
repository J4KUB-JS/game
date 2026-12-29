import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Imie, Postac } from '../wspolne/Postac.tsx'
import {
  GENTLE,
  GROUND,
  HEIGHT,
  LOSS,
  PLAY_MS,
  PULL,
  RUSH_MS,
  WIDTH,
  canGrab,
  crateHeight,
  crateWidth,
  crateX,
  crateY,
  isHeld,
  leanOf,
  placeShake,
  pullShake,
  safeSpeed,
  server,
  shakeOf,
  teamPoints,
  topSlot,
  valueOf,
  type State,
} from './logic.ts'
import { sound, unlock } from './sound.ts'
import css from './skrzynki.module.css'

/** Tak często telefon wysyła położenie skrzynki. */
const SEND_MS = 80
/** Złapana skrzynka jest trochę nad palcem, żeby było ją widać. */
const LIFT = 7

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Moja skrzynka. Telefon prowadzi ją sam, a serwer dostaje położenie i bujanie. */
interface Mine {
  n: number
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
const Crate = memo(function Crate({ cols, value, fixed }: { cols: number; value: number; fixed?: boolean }) {
  const [w, h] = [crateWidth(cols), crateHeight(cols)]
  return (
    <>
      <rect x={-w / 2 + 0.4} y={-h / 2 + 0.4} width={w - 0.8} height={h - 0.8} rx="1.4" className={`${css.crate} ${fixed ? css.fixed : css[`v${value}`]}`} />
      <rect x={-w * 0.2} y={-h * 0.36} width={w * 0.4} height={h * 0.17} rx={h * 0.08} className={css.handle} />
      {!fixed && (
        <text y={h * 0.34} className={css.number}>
          {value}
        </text>
      )}
    </>
  )
})

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  const known = raw as State | undefined
  const [first] = useState(() => server.init(players, difficulty))
  const state = known ?? first
  const { cols } = state
  const over = state.overAt !== null
  const down = state.fallUntil > 0
  const latest = useRef(state)
  latest.current = state
  const [w, h] = [crateWidth(cols), crateHeight(cols)]

  const [note, setNote] = useState<{ n: number; text: string; look: string } | null>(null)
  const say = (text: string, look: string) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))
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

  const table = useRef<HTMLDivElement>(null)
  const rows = useRef(new Map<number, SVGGElement>())
  const dolls = useRef(new Map<string, HTMLDivElement>())
  const mine = useRef<Mine | null>(null)
  const count = useRef(0)
  const finger = useRef<{ id: number; x: number; y: number; at: number; speed: number } | null>(null)
  /** Bujanie jeszcze niewysłane i chwila ostatniej wysyłki. */
  const debt = useRef({ shake: 0, at: 0, creak: 0 })

  function lose() {
    mine.current = null
    setHeld(null)
    setFast(false)
  }

  useEffect(() => {
    if (over) return
    const spots = new Map<string, { x: number; y: number }>()
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const state = latest.current
      const time = offset.current === null ? state.time : performance.now() + offset.current
      for (const [row, element] of rows.current) {
        element.setAttribute('transform', `translate(${state.fallUntil ? 0 : leanOf(state, row, time)} 0)`)
      }
      const place = (id: string, x: number, y: number) => {
        const doll = dolls.current.get(id)
        if (doll) doll.style.transform = `translate(${(x / WIDTH) * 100}cqw, ${(y / HEIGHT) * 100}cqh)`
      }
      for (const { id, hold } of state.hands) {
        if (id === me.id || !hold) {
          spots.delete(id)
          continue
        }
        const old = spots.get(id) ?? hold
        const spot = { x: old.x + (hold.x - old.x) * 0.25, y: old.y + (hold.y - old.y) * 0.25 }
        spots.set(id, spot)
        place(id, spot.x, spot.y)
      }
      const own = mine.current
      if (!own) return
      // Uniesienie nad palec rośnie płynnie, gdy skrzynka jest już wolna.
      own.lift += ((own.out ? LIFT : 0) - own.lift) * 0.2
      const lean = own.out ? 0 : leanOf(state, own.row, time) * (1 - Math.min(1, own.pull))
      place(me.id, own.x + lean, own.y - own.lift)
      // Palec stoi: nie ma już żadnej prędkości.
      const touch = finger.current
      if (touch && performance.now() - touch.at > 70 && touch.speed) {
        touch.speed = 0
        setFast(false)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [over])

  const point = (event: PointerEvent): [number, number] => {
    const box = table.current!.getBoundingClientRect()
    return [((event.clientX - box.left) / box.width) * WIDTH, ((event.clientY - box.top) / box.height) * HEIGHT]
  }

  /** Skrzynka pod palcem, a gdy trafił obok, najbliższa wolna. */
  function crateAt(x: number, y: number) {
    const time = offset.current === null ? state.time : performance.now() + offset.current
    let best: { row: number; col: number; gap: number } | null = null
    state.rows.forEach((crates, row) =>
      crates.forEach((_, col) => {
        if (!canGrab(state, row, col)) return
        const gap = Math.hypot(Math.max(0, Math.abs(x - crateX(cols, col) - leanOf(state, row, time)) - w / 2), Math.max(0, Math.abs(y - crateY(cols, row)) - h / 2))
        if (gap < 4 && (!best || gap < best.gap)) best = { row, col, gap }
      }),
    )
    return best as { row: number; col: number } | null
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (over || down || finger.current) return
    const [x, y] = point(event)
    const own = mine.current
    if (own) {
      // Niesiona skrzynka daje się podnieść z każdego miejsca ekranu.
      own.grip = [x - own.x, y - own.y]
    } else {
      const found = crateAt(x, y)
      if (!found) {
        const row = Math.floor((GROUND - y) / h)
        if (row >= state.rows.length - 2 && row < state.rows.length) say('Szczyt musi zostać!', 'bad')
        return
      }
      const { row, col } = found
      const from: [number, number] = [crateX(cols, col), crateY(cols, row)]
      const value = valueOf(state.rows.length, row)
      mine.current = { n: ++count.current, row, col, value, out: false, pull: 0, from, x: from[0], y: from[1], grip: [x - from[0], y - from[1]], lift: 0 }
      setHeld({ row, col, value, out: false })
      send({ grab: [row, col], n: count.current })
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
        report(1)
        return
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
      return lose()
    }
    report(1)
    if (event.type === 'pointercancel') return
    const slot = topSlot(state.rows, cols)
    const near = own.y - own.lift < crateY(cols, slot.row) + h * 1.6 && Math.abs(own.x - WIDTH / 2) < (cols * w) / 2 + 12
    if (!near) return say('Wyżej, na szczyt!', 'bad')
    const speed = performance.now() - touch.at > 70 ? 0 : touch.speed
    const shake = placeShake(speed) * (1 + handicap * 0.6)
    send({ place: true, shake })
    if (speed > GENTLE * 1.6) {
      say('Delikatniej!', 'bad')
      sound.thud()
    } else sound.place(own.value * (rush ? 2 : 1))
    navigator.vibrate?.(shake ? [40, 20, 40] : 25)
    lose()
  }

  // Serwer odmówił, bo ktoś był szybszy, albo skrzynka się wyślizgnęła. `grabbed` potwierdza, że chodzi o tę samą.
  const kept = useRef(-1)
  const hand = state.hands.find(({ id }) => id === me.id)
  useEffect(() => {
    const own = mine.current
    if (!own || !hand || hand.grabbed !== own.n) return
    if (hand.hold) {
      kept.current = own.n
      return
    }
    finger.current = null
    lose()
    if (down) return
    say(kept.current === own.n ? 'Wyślizgnęła się!' : 'Ktoś był szybszy!', 'bad')
    sound.thud()
  }, [hand?.grabbed, !hand?.hold])

  // Wieża runęła.
  useEffect(() => {
    if (!state.falls) return
    finger.current = null
    lose()
    sound.fall()
    navigator.vibrate?.(state.culprit === me.id ? [150, 60, 150] : 90)
    if (!calm()) table.current?.animate?.([0, 9, -9, 7, -5, 0].map((y) => ({ transform: `translateY(${y}px)` })), 420)
  }, [state.falls])

  const lastEvent = state.events.at(-1)
  useEffect(() => {
    if (lastEvent && lastEvent.id !== me.id) sound.other()
  }, [lastEvent?.n])

  const seconds = Math.max(0, Math.ceil((PLAY_MS - state.time) / 1000))
  const rush = !over && state.time >= PLAY_MS - RUSH_MS
  useEffect(() => {
    if (!rush) return
    say('Punkty razy dwa!', 'great')
    sound.rush()
  }, [rush])
  useEffect(() => {
    if (!over && seconds > 0 && seconds <= 5) sound.tick()
  }, [seconds])

  const sway = shakeOf(state.hands)
  const danger = !over && !down && sway > 0.65
  useEffect(() => {
    if (!danger) return
    sound.alarm()
    const loop = setInterval(sound.alarm, 260)
    return () => clearInterval(loop)
  }, [danger])

  const teams = [...new Set(state.hands.map(({ team }) => team))]
  const myPoints = teamPoints(state.hands, me.team)
  const place = 1 + teams.filter((team) => teamPoints(state.hands, team) > myPoints).length
  useEffect(() => {
    if (!over) return
    if (place === 1) sound.win()
    else sound.lose()
  }, [over])

  const partner = players.find((player) => player.id !== me.id && player.team === me.team)
  const culprit = players.find((player) => player.id === state.culprit)
  const title = over ? (place === 1 ? 'Wygrywasz!' : `Miejsce ${place}.`) : `${myPoints} pkt`
  const slot = topSlot(state.rows, cols)
  const hint = down
    ? 'Zaraz stanie nowa wieża'
    : !held
      ? 'Złap skrzynkę i ciągnij powoli'
      : fast
        ? 'Za szybko, wieża się buja!'
        : held.out
          ? 'Połóż na szczycie, delikatnie'
          : 'Dobrze, powoli...'

  return (
    <div
      className={`${css.game} ${rush ? css.hurry : ''} ${danger ? css.danger : ''}`}
      onPointerDown={press}
      onPointerMove={drag}
      onPointerUp={release}
      onPointerCancel={release}
      data-testid="skrzynki"
    >
      <div className={css.head}>
        <p key={title} className={css.title} data-testid="skrzynki-title">
          {title}
        </p>
        {partner && !over && <p className={css.partner}>W parze: {partner.name}</p>}
        <p className={css.clock} aria-label="Sekundy do końca">
          {seconds}
        </p>
      </div>
      <ul className={css.race}>
        {players.map((player) => (
          <li key={player.id} className={player.id === me.id ? css.mine : player.team === me.team ? css.mate : ''}>
            <Postac bg={player.bg} ink={player.ink} mood={player.id === state.culprit ? 'hit' : 'ok'} />
            <span>{state.hands.find(({ id }) => id === player.id)?.points ?? 0}</span>
          </li>
        ))}
      </ul>
      <div className={css.sway}>
        <span>Buja</span>
        <div className={css.bar} data-testid="skrzynki-sway" data-sway={sway.toFixed(2)}>
          {players.map((player) => {
            const share = state.hands.find(({ id }) => id === player.id)?.shake ?? 0
            return share > 0.01 && <i key={player.id} style={{ width: `${Math.min(1, share) * 100}%`, background: player.bg }} />
          })}
        </div>
      </div>
      <div className={css.frame}>
        <div ref={table} className={css.table} data-testid="skrzynki-table">
          <svg className={css.layer} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
            <rect x="3" y={GROUND} width={WIDTH - 6} height="3.5" rx="1.5" className={css.floor} />
            <g key={`${state.falls}${down}`} className={down ? css.lying : css.rising}>
              {state.rows.map((crates, row) => (
                <g
                  key={row}
                  ref={(element) => {
                    if (element) rows.current.set(row, element)
                    else rows.current.delete(row)
                  }}
                >
                  {crates.map((crate, col) => {
                    const gone = !crate || isHeld(state.hands, row, col) || (held?.row === row && held.col === col && !held.out)
                    // Dziury są tylko w środku. Na szczycie to po prostu puste miejsce.
                    if (gone && row >= state.rows.length - 1) return null
                    const turn = ((row * 7 + col * 13 + seed) % 9) - 4
                    return (
                      <g key={col} transform={`translate(${crateX(cols, col)} ${crateY(cols, row)})`}>
                        {gone ? (
                          <rect x={-w / 2 + 1} y={-h / 2 + 1} width={w - 2} height={h - 2} rx="1" className={css.hole} />
                        ) : (
                          <g
                            className={css.piece}
                            data-crate={`${row},${col}`}
                            style={{ '--dx': `${turn * 9 + (col - (cols - 1) / 2) * 14}px`, '--dy': `${row * h * 0.9 + 12}px`, '--turn': `${turn * 50}deg`, animationDelay: `${(state.rows.length - row) * 25}ms` } as CSSProperties}
                          >
                            <Crate cols={cols} value={valueOf(state.rows.length, row)} fixed={!canGrab(state, row, col)} />
                          </g>
                        )}
                      </g>
                    )
                  })}
                </g>
              ))}
            </g>
            {held?.out && !down && (
              <rect x={crateX(cols, slot.col) - w / 2} y={crateY(cols, slot.row) - h / 2} width={w} height={h} rx="1.4" className={css.target} data-testid="skrzynki-target" />
            )}
          </svg>
          {players.map((player) => {
            const self = player.id === me.id
            const hold = self ? held : state.hands.find(({ id }) => id === player.id)?.hold
            if (!hold || over || down) return null
            return (
              <div
                key={player.id}
                ref={(element) => {
                  if (element) dolls.current.set(player.id, element)
                  else dolls.current.delete(player.id)
                }}
                className={`${css.held} ${self ? css.self : ''} ${self && fast ? css.fast : ''}`}
                style={{ transform: `translate(${crateX(cols, hold.col)}cqw, ${(crateY(cols, hold.row) / HEIGHT) * 100}cqh)` }}
                data-testid={self ? 'skrzynki-held' : undefined}
              >
                {!self && (
                  <div className={css.owner}>
                    <Postac bg={player.bg} ink={player.ink} mood="effort" />
                  </div>
                )}
                <svg viewBox={`${-w / 2} ${-h / 2} ${w} ${h}`} style={{ width: `${w}cqw`, left: `${-w / 2}cqw`, top: `${-h / 2}cqw` }}>
                  <Crate cols={cols} value={hold.value} />
                </svg>
              </div>
            )
          })}
          {state.events.map((event) => (
            <b key={event.n} className={css.gain} style={{ left: `${event.x}%`, top: `${((GROUND - (state.rows.length + 1) * h) / HEIGHT) * 100}%` }}>
              +{event.points}
            </b>
          ))}
          {culprit && !over && (
            <div className={css.fell} data-testid="skrzynki-fell">
              <Postac bg={culprit.bg} ink={culprit.ink} mood="hit" />
              {culprit.id === me.id ? 'Ty walisz wieżę!' : `Wali ${culprit.name}!`}
              <b>-{LOSS}</b>
            </div>
          )}
          {note && !over && !down && (
            <p key={note.n} className={`${css.note} ${css[note.look]}`} data-testid="skrzynki-note">
              {note.text}
            </p>
          )}
          {over && (
            <ol className={css.podium} data-testid="skrzynki-podium">
              {players
                .map((player) => ({ player, points: teamPoints(state.hands, player.team) }))
                .sort((a, b) => b.points - a.points || Number(b.player.id === me.id) - Number(a.player.id === me.id))
                .slice(0, partner ? 2 : 3)
                .map(({ player, points }) => (
                  <li key={player.id}>
                    <Postac bg={player.bg} ink={player.ink} mood="happy" />
                    <Imie bg={player.bg} ink={player.ink} me={player.id === me.id}>
                      {player.id === me.id ? 'Ty' : player.name}
                    </Imie>
                    <span>{points} pkt</span>
                  </li>
                ))}
            </ol>
          )}
          {over && place === 1 && (
            <div className={css.confetti}>
              {Array.from({ length: 36 }, (_, i) => (
                <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 50}ms` }} />
              ))}
            </div>
          )}
        </div>
      </div>
      <p className={`${css.hint} ${fast ? css.warn : ''}`} data-testid="skrzynki-hint">
        {over ? 'Koniec!' : hint}
      </p>
    </div>
  )
}
