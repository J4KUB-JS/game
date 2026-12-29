import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, wstrzas, type Ton } from '../wspolne/Klocki.tsx'
import { Imie, Postac } from '../wspolne/Postac.tsx'
import {
  LANES,
  LINE,
  MAX_MULT,
  STEP,
  VIEW,
  act,
  chartOf,
  isPerfect,
  multOf,
  newHand,
  pass,
  rowAt,
  server,
  stunMs,
  teamPoints,
  type Input,
  type State,
  type Tile,
} from './logic.ts'
import { sound, unlock } from './sound.ts'
import css from './kawalek.module.css'

/** O tyle rzędu i toru można się pomylić, a stuknięcie dalej trafia. */
const NEAR_ROW = 0.35
const NEAR_LANE = 0.14
const ROW = 100 / VIEW

interface Finger {
  i: number
  /** Jak daleko od kreski leży palec, w rzędach. */
  below: number
  /** Ostatni rząd, który już zagrał przy trzymaniu. */
  played: number
}

/** Kufel na torze. Odmierza się go od rzędu zero, a przesuwa się cała taśma naraz. */
const Mug = memo(function Mug({ tile: { row, lane, len, kind }, hit, held, holding }: { tile: Tile; hit: boolean; held: boolean; holding: boolean }) {
  const gone = hit && !holding
  return (
    <div
      className={`${css.mug} ${css[kind]} ${gone ? css.hit : ''} ${holding ? css.holding : ''} ${held ? css.full2 : ''}`}
      style={{ left: `${(lane * 100) / LANES}%`, top: `${-(row + len - 0.5) * ROW}%`, height: `${len * ROW}%` }}
      data-kind={gone ? 'hit' : kind}
      data-len={len}
    >
      <i>{kind === 'gold' ? <b>★</b> : len > 1 ? <span>Trzymaj</span> : null}</i>
    </div>
  )
})

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  const known = raw as State | undefined
  const [first] = useState(() => server.init(players, difficulty, seed))
  const state = known ?? first
  const latest = useRef(state)
  latest.current = state
  const chart = chartOf(first)
  const voice = Math.max(0, players.findIndex(({ id }) => id === me.id))

  /** Moja gra liczona od razu na telefonie. Widz nie dotyka, więc ogląda tę z serwera. */
  const own = useRef<State['hands'][number] | null>(null)
  const [, redraw] = useState(0)
  const paint = () => redraw((n) => n + 1)
  const remote = state.hands.find(({ id }) => id === me.id) ?? newHand(me.id, me.team)
  const hand = state.over ? remote : (own.current ?? remote)
  const hands = state.hands.map((one) => (one.id === me.id ? hand : one))

  const offset = useRef<number | null>(null)
  useEffect(() => {
    if (!known) return
    const fresh = known.time - performance.now()
    const old = offset.current
    offset.current = old === null || Math.abs(fresh - old) > 300 ? fresh : old + (fresh - old) * 0.05
  }, [known?.time])
  const clock = () => (offset.current === null ? latest.current.time : performance.now() + offset.current)

  const board = useRef<HTMLDivElement>(null)
  const tape = useRef<HTMLDivElement>(null)
  const fingers = useRef(new Map<number, Finger>())
  const [near, setNear] = useState(-4)
  const [stunned, setStunned] = useState(false)
  const [splash, setSplash] = useState<{ n: number; x: number; y: number; text: string; best: boolean }[]>([])
  const [note, setNote] = useState<{ n: number; text: string; look: Ton } | null>(null)
  const say = (text: string, look: Ton) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))
  const count = useRef(0)

  function move(input: Input) {
    const before = own.current ?? latest.current.hands.find(({ id }) => id === me.id) ?? newHand(me.id, me.team)
    const after = act(before, chart, input)
    own.current = after
    send(input)
    if (multOf(after.streak) > multOf(before.streak)) {
      say(`Punkty x${multOf(after.streak)}!`, 'good')
      sound.up()
      navigator.vibrate?.([20, 30, 20])
    }
    paint()
    return after.points - before.points
  }

  function burst(tile: Tile, y: number, text: string, best: boolean) {
    const n = ++count.current
    setSplash((now) => [...now.slice(-5), { n, x: ((tile.lane + 0.5) * 100) / LANES, y: (y / VIEW) * 100, text, best }])
  }

  useEffect(() => {
    if (state.over) return
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const time = clock()
      const row = rowAt(chart, time)
      if (tape.current) tape.current.style.transform = `translateY(${(LINE + row) * ROW}%)`
      setNear(Math.floor(row))
      if (own.current) {
        const next = pass(own.current, chart, time)
        if (next !== own.current) {
          const lost = own.current.streak >= 5 && next.streak === 0
          own.current = next
          if (lost) say('Koniec serii!', 'bad')
          paint()
        }
        setStunned(time < own.current.stun)
      } else setStunned(time < (latest.current.hands.find(({ id }) => id === me.id)?.stun ?? 0))
      for (const [key, finger] of fingers.current) {
        const tile = chart.tiles[finger.i]!
        const under = row - finger.below
        // Trzymany kufel sam gra nuty z rzędów, które przykrywa.
        const reached = Math.min(tile.row + tile.len - 1, Math.floor(under + 0.5))
        if (reached > finger.played) {
          finger.played = reached
          sound.note(seed, reached, voice)
          navigator.vibrate?.(6)
        }
        if (under < tile.row + tile.len - 1) continue
        fingers.current.delete(key)
        const points = move({ held: finger.i, at: time })
        if (points) burst(tile, LINE + finger.below, `+${points}`, true)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [state.over])

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (state.over) return
    const time = clock()
    if (time < (own.current?.stun ?? 0)) return
    // `offsetX` jest dobre także pod sabotażem, który odbija ekran.
    const { clientWidth, clientHeight } = event.currentTarget
    const x = (event.nativeEvent.offsetX / clientWidth) * LANES
    const below = (event.nativeEvent.offsetY / clientHeight) * VIEW - LINE
    const at = rowAt(chart, time) - below
    const mine = own.current ?? remote
    const spare = (list: Tile[]) => {
      let best: { tile: Tile; gap: number } | null = null
      for (const tile of list) {
        const side = Math.max(0, tile.lane - x, x - tile.lane - 1)
        const up = Math.max(0, tile.row - 0.5 - at, at - (tile.row + tile.len - 0.5))
        if (side > NEAR_LANE || up > NEAR_ROW) continue
        const gap = side * 2 + up
        if (!best || gap < best.gap) best = { tile, gap }
      }
      return best?.tile
    }
    const done = (tile: Tile) => mine.done.includes(chart.tiles.indexOf(tile))
    const close = chart.tiles.filter((tile) => tile.row + tile.len > at - 2 && tile.row < at + 2)
    const tile = spare(close.filter((one) => one.kind !== 'empty' && !done(one)))
    if (tile) {
      const i = chart.tiles.indexOf(tile)
      const perfect = isPerfect(chart, tile, time)
      const points = move({ hit: i, at: time })
      if (!points) return
      sound.note(seed, tile.row, voice, tile.len > 1 ? 0.5 : 0.35)
      if (tile.kind === 'gold') sound.star()
      navigator.vibrate?.(tile.kind === 'gold' ? 25 : 10)
      burst(tile, LINE + below, `+${points}`, perfect || tile.kind === 'gold')
      if (tile.len > 1) {
        event.currentTarget.setPointerCapture?.(event.pointerId)
        fingers.current.set(event.pointerId, { i, below, played: tile.row })
      }
      return
    }
    // Podwójne stuknięcie w ten sam kufel i stukanie poza grą nic nie kosztują.
    const last = chart.tiles.at(-1)!
    if (at < -0.5 || at > last.row + last.len - 0.5 || spare(close.filter(done))) return
    const empty = spare(close.filter((one) => one.kind === 'empty'))
    fingers.current.clear()
    move({ miss: stunMs(difficulty, handicap), at: time })
    say(empty ? 'Pusty!' : 'Pudło!', 'bad')
    sound.wrong()
    navigator.vibrate?.([70, 40, 70])
  }

  function release(event: PointerEvent) {
    unlock()
    if (fingers.current.delete(event.pointerId)) paint()
  }

  const total = teamPoints(hands, me.team)
  const teams = [...new Set(hands.map(({ team }) => team))].map((team) => teamPoints(hands, team))
  const place = 1 + teams.filter((points) => points > total).length
  const top = Math.max(...teams)
  const leading = total > 0 && place === 1 && teams.length > 1
  const led = useRef(false)
  useEffect(() => {
    if (leading && !led.current && state.time > 9000 && !state.over) say('Prowadzisz!', 'ok')
    led.current = leading
  }, [leading])
  useEffect(() => {
    if (!state.over) return
    fingers.current.clear()
    if (place === 1) sound.win()
    else sound.lose()
  }, [state.over])

  const mult = multOf(hand.streak)
  const partner = players.find((player) => player.id !== me.id && player.team === me.team)
  const holding = new Set([...fingers.current.values()].map(({ i }) => i))
  // Lider wieczoru gra w pianie: kufle widać u niego później.
  const fog = Math.round(handicap * 40)

  return (
    <div className={css.game} data-testid="kawalek">
      <div className={css.head}>
        <Tabliczka label={partner ? 'Punkty pary' : 'Punkty'}>
          <span data-testid="kawalek-points">{total}</span>
        </Tabliczka>
        <div className={css.combo} data-testid="kawalek-streak" data-streak={hand.streak}>
          <div className={css.bar}>
            <i style={{ transform: `scaleX(${mult === MAX_MULT ? 1 : (hand.streak % STEP) / STEP})` }} />
          </div>
          <b key={mult} className={mult > 1 ? css.hot : ''}>
            x{mult}
          </b>
        </div>
      </div>
      <ul className={`${css.race} ${hands.length > 5 ? css.crowd : ''}`} aria-label="Punkty graczy">
        {hands.map((one) => {
          const player = players.find(({ id }) => id === one.id)
          if (!player) return null
          const first = top > 0 && teamPoints(hands, one.team) === top
          return (
            <li key={one.id} className={`${first ? css.first : ''} ${one.id === me.id ? css.mine : one.team === me.team ? css.mate : ''}`}>
              <Postac bg={player.bg} ink={player.ink} mood={state.time < one.stun ? 'hit' : first ? 'happy' : 'ok'} />
              <span>{one.points}</span>
            </li>
          )
        })}
      </ul>
      <div
        ref={board}
        className={`${css.board} ${css[`m${mult}`]} ${stunned && !state.over ? `${css.stunned} ${wstrzas}` : ''}`}
        style={{ '--row': `${ROW}%` } as CSSProperties}
        onPointerDown={press}
        onPointerUp={release}
        onPointerCancel={release}
        data-testid="kawalek-board"
      >
        <div className={css.line} style={{ top: `${LINE * ROW}%` }} />
        <div ref={tape} className={css.tape}>
          {!state.over &&
            chart.tiles.map((tile, i) =>
              tile.row < near + 5 && tile.row + tile.len > near - 3 ? (
                <Mug key={i} tile={tile} hit={hand.done.includes(i)} held={hand.done.includes(-i - 1)} holding={holding.has(i)} />
              ) : null,
            )}
        </div>
        {fog > 0 && <div className={css.fog} style={{ height: `${fog}%` }} />}
        {/* Płaska lista: klucze muszą zostać te same, inaczej stara piana pryska od nowa. */}
        {splash.flatMap(({ n, x, y, best }) =>
          Array.from({ length: best ? 7 : 5 }, (_, i) => {
            // Krople lecą nierówno i głównie w górę, bo to piana, a nie pierścień.
            const [far, side] = [30 + ((i * 29 + n * 13) % 45), ((i + 0.5) / (best ? 7 : 5) - 0.5) * 3.6]
            const style = {
              left: `${x}%`,
              top: `${y}%`,
              '--dx': `${Math.sin(side) * far * 0.5}px`,
              '--dy': `${-Math.cos(side) * far}px`,
              '--size': `${10 + ((i * 5 + n) % 4) * 4}px`,
            }
            return <i key={`piana-${n}-${i}`} className={css.drop} style={style as CSSProperties} />
          }),
        )}
        {splash.map(({ n, x, y, text, best }) => (
          <b key={`plus-${n}`} className={`${css.plus} ${best ? css.best : ''}`} style={{ left: `${x}%`, top: `${y}%` }}>
            {text}
          </b>
        ))}
        {note && !state.over && (
          <div key={`okrzyk-${note.n}`} className={`${css.shout} ${css.low}`}>
            <Okrzyk ton={note.look} znika>
              <span className={note.text.length > 10 ? css.long : ''}>{note.text}</span>
            </Okrzyk>
          </div>
        )}
        {!own.current && remote.points === 0 && state.time < 6000 && <Podpowiedz>Stukaj w pełne kufle</Podpowiedz>}
        {state.over && (
          <div className={css.shout}>
            <Okrzyk ton={place === 1 ? 'good' : 'ok'}>
              <span className={css.long}>{place === 1 ? 'Wygrywasz!' : `Miejsce ${place}.`}</span>
            </Okrzyk>
          </div>
        )}
        {state.over && (
          <ol className={css.podium} data-testid="kawalek-podium">
            {players
              .map((player) => ({ player, points: teamPoints(hands, player.team) }))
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
      </div>
    </div>
  )
}
