import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { Imie, Postac, type Mood } from '../wspolne/Postac.tsx'
import {
  LATE_MS,
  PLAY_MS,
  heatOf,
  holds,
  isFree,
  server,
  teamPoints,
  windowMs,
  type News,
  type Shaker as ShakerState,
  type State,
} from './logic.ts'
import { Farby, Piana, Shaker, Wybuch } from './Rysunki.tsx'
import { sound, unlock } from './sound.ts'
import css from './shaker.module.css'

/** Świat ma 100 na 140 jednostek. Ja siedzę na dole, reszta dookoła stołu. */
const WIDTH = 100
const HEIGHT = 140
const HAND = { x: 50, y: 88 }
/** Mój shaker jest większy, bo to nim się gra. */
const BIG = 2.3
/** Krótszy ruch palca to stuknięcie. */
const FLICK = 7

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const levelOf = (heat: number) => (heat < 0.3 ? 0 : heat < 0.6 ? 1 : 2)

interface Spot {
  x: number
  y: number
}
/** Gdzie siedzi gracz. `turn` 0 to ja, dalsi idą po kolei wzdłuż stołu. */
function seatOf(turn: number, others: number): Spot {
  if (turn === 0) return { x: 50, y: 124 }
  const span = Math.min(204, 78 * (others - 1))
  const angle = ((270 - span / 2 + (others > 1 ? (span * (turn - 1)) / (others - 1) : 0)) * Math.PI) / 180
  return { x: 50 + 39 * Math.cos(angle), y: 60 + 43 * Math.sin(angle) }
}

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  const known = raw as State | undefined
  const [first] = useState(() => server.init(players, difficulty, seed))
  const state = known ?? first
  const latest = useRef(state)
  latest.current = state
  const over = state.overAt !== null

  const mine = Math.max(0, players.findIndex(({ id }) => id === me.id))
  const around = players.map((_, i) => players[(mine + i) % players.length]!)
  const seats = new Map(around.map(({ id }, turn) => [id, seatOf(turn, players.length - 1)]))
  /** Gdzie gracz trzyma shaker: krok od siebie w stronę środka stołu. */
  const handOf = (id: string | null): Spot => {
    if (id === null) return { x: 50, y: 58 }
    if (id === me.id) return HAND
    const seat = seats.get(id)!
    const [dx, dy] = [50 - seat.x, 66 - seat.y]
    const far = Math.hypot(dx, dy) || 1
    return { x: seat.x + (dx / far) * 15, y: seat.y + (dy / far) * 15 + 2 }
  }

  const ready = known !== undefined
  useEffect(() => {
    if (ready && handicap > 0) send({ handicap })
  }, [ready])

  const offset = useRef<number | null>(null)
  useEffect(() => {
    if (!known) return
    const fresh = known.time - performance.now()
    const old = offset.current
    offset.current = old === null || Math.abs(fresh - old) > 300 ? fresh : old + (fresh - old) * 0.05
  }, [known?.time])
  const clock = () => (offset.current === null ? latest.current.time : performance.now() + offset.current)

  const table = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLDivElement | null)[]>([])
  const ring = useRef<HTMLDivElement>(null)
  const glow = useRef<HTMLDivElement>(null)
  const pot = useRef<HTMLElement>(null)
  /** Palec na ekranie: gdzie zaczął i gdzie jest. */
  const finger = useRef<{ id: number; from: Spot; at: Spot } | null>(null)
  /** Komu już podałem. Shaker czeka wychylony, aż serwer go puści. */
  const thrown = useRef<{ start: number; to: string; until: number } | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [tapped, setTapped] = useState(-1)
  const [learned, setLearned] = useState({ pass: false, bounce: false })
  const [pops, setPops] = useState<News[]>([])
  const [note, setNote] = useState<{ n: number; text: string; look: Ton } | null>(null)
  const say = (text: string, look: Ton) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))

  const held = state.shakers.find((shaker) => holds(shaker, me.id, state.time))
  const coming = state.shakers.find((shaker) => shaker.to === me.id && shaker.land > state.time)
  const free = (id: string) => id !== me.id && isFree(state, id)

  // Serwer opowiada, co się stało, a telefon to gra i pokazuje.
  const heard = useRef(0)
  const newest = state.news.at(-1)?.n ?? 0
  useEffect(() => {
    const fresh = state.news.filter(({ n }) => n > heard.current)
    if (!fresh.length) return
    heard.current = newest
    setPops((now) => [...now, ...fresh].slice(-10))
    for (const { kind, id, to, points } of fresh) {
      const own = id === me.id
      if (kind === 'boom') {
        sound.boom(own)
        if (!own) continue
        say('Bum!', 'bad')
        navigator.vibrate?.([200, 60, 200])
        if (!calm()) table.current?.animate?.([0, 14, -12, 9, -6, 0].map((dx) => ({ transform: `translate(${dx}px, ${dx / 2}px)` })), 420)
      } else if (kind === 'early') {
        if (!own) continue
        say('Za wcześnie!', 'bad')
        sound.early()
      } else {
        sound.throw()
        if (kind === 'bounce') sound.bounce()
        if (own) {
          sound.bank(points)
          navigator.vibrate?.(kind === 'bounce' ? [20, 30, 20] : 20)
          if (kind === 'bounce') say('Odbite!', 'good')
          setLearned((now) => ({ ...now, [kind]: true }))
        } else if (kind === 'bounce' && to === me.id) say('Wraca!', 'bad')
      }
    }
  }, [newest])
  useEffect(() => {
    if (!held) return
    sound.catch()
    navigator.vibrate?.(15)
  }, [held?.start])
  const hurry = state.time > PLAY_MS - 5000 && !over
  useEffect(() => {
    if (hurry) say('Zaraz koniec!', 'ok')
  }, [hurry])

  useEffect(() => {
    if (over) return
    let beat = 0
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const now = latest.current
      const time = clock()
      const quiet = calm()
      let mineHeat = 0
      let potText = ''
      now.shakers.forEach((shaker, i) => {
        const element = items.current[i]
        if (!element) return
        element.style.display = shaker.to === null ? 'none' : ''
        if (shaker.to === null) return
        const heat = Math.min(1, heatOf(shaker, difficulty) + Math.max(0, time - Math.max(now.time, shaker.land)) / 9000)
        const from = handOf(shaker.from)
        const to = handOf(shaker.to)
        const size = (id: string | null) => (id === me.id ? BIG : 1)
        const part = Math.max(0, Math.min(1, (time - shaker.start) / (shaker.land - shaker.start)))
        let x = from.x + (to.x - from.x) * part
        let y = from.y + (to.y - from.y) * part - Math.sin(part * Math.PI) * 12
        let turn = 0
        let scale = size(shaker.from) + (size(shaker.to) - size(shaker.from)) * part
        if (part < 1) {
          turn = part * 360 * (to.x >= from.x ? 1 : -1)
          scale *= 1 + Math.sin(part * Math.PI) * 0.35
        } else {
          // Im goręcej, tym mocniej trzęsie. Trzęsienie ma wyglądać na nerwowe, a nie na równe bujanie.
          if (!quiet) {
            turn = (Math.sin(time * 0.047) + Math.sin(time * 0.071)) * (1.5 + heat * 9)
            x += Math.sin(time * 0.063) * heat * 1.6
            y += Math.sin(time * 0.083) * heat * 1.4
            scale *= 1 + Math.sin(time * 0.012) * 0.03 + heat * 0.12
          }
          if (shaker.to === me.id) {
            mineHeat = Math.max(0.05, heat)
            potText = shaker.pot >= 1 ? `+${Math.round(shaker.pot)}` : ''
            const touch = finger.current
            const gone = thrown.current
            if (gone && gone.start === shaker.start && time < gone.until) {
              const seat = seats.get(gone.to)!
              x += (seat.x - x) * 0.22
              y += (seat.y - y) * 0.22
            } else if (touch) {
              // Shaker idzie za palcem, ale nie za daleko.
              const [dx, dy] = [touch.at.x - touch.from.x, touch.at.y - touch.from.y]
              const far = Math.hypot(dx, dy) || 1
              const pull = Math.min(far, 16)
              x += (dx / far) * pull
              y += (dy / far) * pull
            }
          }
        }
        element.style.transform = `translate(${x}cqw, ${y}cqw) rotate(${turn}deg) scale(${scale})`
        element.style.setProperty('--heat', String(heat ** 0.6))
      })

      // Grzechot przyspiesza razem z ciepłem.
      if (mineHeat && time > beat) {
        beat = time + 520 - mineHeat * 430
        sound.rattle(mineHeat)
        if (mineHeat > 0.6) navigator.vibrate?.(12)
      }
      if (glow.current) glow.current.style.opacity = String(mineHeat * 0.85)
      if (pot.current) {
        if (pot.current.textContent !== potText) pot.current.textContent = potText
        pot.current.style.scale = String(1 + mineHeat * 0.5)
      }
      const flying = now.shakers.find((shaker) => shaker.to === me.id && shaker.from !== null && !shaker.early && !shaker.back && time < shaker.land + 60)
      if (ring.current) {
        ring.current.style.display = flying ? '' : 'none'
        if (flying) {
          const flight = flying.land - flying.start
          const left = Math.max(0, flying.land - time)
          ring.current.style.setProperty('--ring', String(1 + (1.15 * left) / flight))
          ring.current.dataset.now = left <= windowMs(difficulty, flight) ? '1' : ''
        }
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [over])

  /** Miejsce dotyku w świecie gry. `offsetX` jest dobre także pod sabotażem, który odbija ekran. */
  const point = ({ nativeEvent, currentTarget }: PointerEvent<HTMLDivElement>): Spot => {
    const { clientWidth, clientHeight } = table.current!
    return {
      x: ((nativeEvent.offsetX - (currentTarget.clientWidth - clientWidth) / 2) / clientWidth) * WIDTH,
      y: ((nativeEvent.offsetY - (currentTarget.clientHeight - clientHeight) / 2) / clientHeight) * HEIGHT,
    }
  }
  /** Do kogo celuje palec: ruch wybiera osobę w tym kierunku, a stuknięcie osobę pod palcem. */
  const aimed = ({ from, at }: { from: Spot; at: Spot }): string | null => {
    const [dx, dy] = [at.x - from.x, at.y - from.y]
    const flick = Math.hypot(dx, dy) >= FLICK
    let best: string | null = null
    let least = flick ? 70 : 15
    for (const [id, seat] of seats) {
      if (!free(id)) continue
      const turn = Math.atan2(seat.y - HAND.y, seat.x - HAND.x) - Math.atan2(dy, dx)
      const away = flick ? (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 180) / Math.PI : Math.hypot(seat.x - at.x, seat.y - at.y)
      if (away < least) {
        least = away
        best = id
      }
    }
    return best
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (over) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    const at = point(event)
    finger.current = { id: event.pointerId, from: at, at }
    const time = clock()
    const flying = latest.current.shakers.find((shaker) => shaker.to === me.id && shaker.from !== null && time < shaker.land + LATE_MS / 3)
    if (flying && tapped !== flying.start) {
      setTapped(flying.start)
      send({ tap: true, at: time })
    }
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (finger.current?.id !== event.pointerId) return
    finger.current.at = point(event)
    const now = held && Math.hypot(finger.current.at.x - finger.current.from.x, finger.current.at.y - finger.current.from.y) >= FLICK ? aimed(finger.current) : null
    if (now !== target) setTarget(now)
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    unlock()
    const touch = finger.current
    if (touch?.id !== event.pointerId) return
    finger.current = null
    setTarget(null)
    if (event.type === 'pointercancel' || !held || over) return
    const to = aimed({ ...touch, at: point(event) })
    if (!to) return
    thrown.current = { start: held.start, to, until: clock() + 1500 }
    send({ pass: to })
  }

  const total = teamPoints(state.hands, me.team)
  const teams = [...new Set(state.hands.map(({ team }) => team))].map((team) => teamPoints(state.hands, team))
  const place = 1 + teams.filter((points) => points > total).length
  const top = Math.max(...teams)
  useEffect(() => {
    if (!over) return
    finger.current = null
    if (place === 1) sound.win()
    else sound.lose()
  }, [over])

  const partner = players.find((player) => player.id !== me.id && player.team === me.team)
  const moodOf = (id: string): Mood => {
    if (pops.some((pop) => pop.kind === 'boom' && pop.id === id && pop.n > newest - 2)) return 'hit'
    const shaker = state.shakers.find(({ to }) => to === id)
    if (shaker) return heatOf(shaker, difficulty) > 0.45 ? 'scared' : 'effort'
    return top > 0 && teamPoints(state.hands, players.find((player) => player.id === id)!.team) === top ? 'happy' : 'ok'
  }
  const at = ({ x, y }: Spot): CSSProperties => ({ left: `${x}cqw`, top: `${y}cqw` })
  const aimSpot = target ? seats.get(target)! : null

  return (
    <div className={css.game} data-testid="shaker">
      <Farby />
      <div className={css.head}>
        <Tabliczka label={partner ? 'Punkty pary' : 'Punkty'}>
          <span key={total} className={css.points} data-testid="shaker-points">
            {total}
          </span>
        </Tabliczka>
      </div>
      <div className={css.frame} onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={release} data-testid="shaker-field">
        <div ref={glow} className={css.glow} />
        <div ref={table} className={css.table}>
          <div className={css.top} />
          {aimSpot && (
            <div
              className={css.aim}
              style={{ ...at(HAND), width: `${Math.hypot(aimSpot.x - HAND.x, aimSpot.y - HAND.y) - 10}cqw`, rotate: `${Math.atan2(aimSpot.y - HAND.y, aimSpot.x - HAND.x)}rad` }}
            />
          )}
          {around.map((player, turn) => {
            const seat = seats.get(player.id)!
            const hand = state.hands.find(({ id }) => id === player.id)
            const look = [css.seat, turn === 0 ? css.self : '', held && !over ? (free(player.id) ? css.open : turn ? css.busy : '') : '', target === player.id ? css.target : '']
            return (
              <div key={player.id} className={look.join(' ')} style={at(seat)} data-player={player.id} data-free={free(player.id) ? '1' : ''}>
                <Postac bg={player.bg} ink={player.ink} mood={moodOf(player.id)} />
                {turn > 0 && (
                  <div className={css.name}>
                    <Imie bg={player.bg} ink={player.ink}>
                      {player.name}
                    </Imie>
                  </div>
                )}
                {(turn > 0 || partner) && <b className={css.score}>{hand?.points ?? 0}</b>}
              </div>
            )
          })}
          {!over &&
            state.shakers.map((shaker: ShakerState, i) => (
              <div
                key={`shaker-${i}`}
                ref={(element) => {
                  items.current[i] = element
                }}
                className={css.item}
                style={{ display: 'none' }}
                data-testid={shaker.to === me.id ? 'shaker-mine' : undefined}
              >
                <Shaker level={levelOf(heatOf(shaker, difficulty))} />
              </div>
            ))}
          <div ref={ring} className={css.ring} style={{ ...at(HAND), display: 'none' }} data-testid="shaker-ring">
            <i />
            <b>Odbij!</b>
          </div>
          {!over && <b ref={pot} className={css.pot} data-testid="shaker-pot" />}
          {pops.map(({ n, kind, id, points }) => {
            const spot = kind === 'boom' ? handOf(id) : seats.get(id)!
            if (kind === 'early') return null
            return (
              <div key={`zdarzenie-${n}`} className={css.pop} style={at(spot)}>
                {kind === 'boom' && (
                  <div className={id === me.id ? css.huge : ''}>
                    <Wybuch />
                  </div>
                )}
                {points !== 0 && <b className={points < 0 ? css.minus : ''}>{points > 0 ? `+${points}` : points}</b>}
              </div>
            )
          })}
        </div>
        {pops.filter(({ kind, id }) => kind === 'boom' && id === me.id).slice(-1).map(({ n }) => <Piana key={`piana-${n}`} />)}
        {note && !over && (
          <div key={`okrzyk-${note.n}`} className={css.shout} data-testid="shaker-note">
            <Okrzyk ton={note.look} znika>
              <span className={note.text.length > 8 ? css.long : ''}>{note.text}</span>
            </Okrzyk>
          </div>
        )}
        {!over && held && !learned.pass && <Podpowiedz>Pstryknij w kogoś!</Podpowiedz>}
        {!over && !held && coming?.from && !learned.bounce && <Podpowiedz>Stuknij na zielone!</Podpowiedz>}
        {over && (
          <div className={css.ending}>
            <Okrzyk ton={place === 1 ? 'good' : 'ok'}>
              <span className={css.long}>{place === 1 ? 'Wygrywasz!' : `Miejsce ${place}.`}</span>
            </Okrzyk>
          </div>
        )}
        {over && (
          <ol className={css.podium} data-testid="shaker-podium">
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
      </div>
    </div>
  )
}
