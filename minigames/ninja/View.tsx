import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { Imie, Postac } from '../wspolne/Postac.tsx'
import {
  BOMB_LOSS,
  COMBO_FROM,
  HEIGHT,
  MELON_AT,
  MELON_GAP,
  MELON_MS,
  MELON_R,
  MELON_X,
  MELON_Y,
  STORMS,
  WIDTH,
  act,
  distance,
  flying,
  newHand,
  reachOf,
  seesBomb,
  server,
  spotOf,
  teamPoints,
  throwsOf,
  type Input,
  type State,
} from './logic.ts'
import { Arbuz, Farby, JUICE, Owoc, Plaster, Polowka, PolowkaArbuza, type Cuttable, type Scar } from './Owoc.tsx'
import { sound, unlock } from './sound.ts'
import css from './ninja.module.css'

/** Wolniejszy palec nie tnie. Jednostki na sekundę. */
const SHARP = 55
/** Tak długo widać ślad noża. */
const TRAIL_MS = 130
/** Taki kawałek drogi w arbuzie liczy się jako następne cięcie. */
const MELON_CUT = 24

/** Arbuz buja się w powietrzu. Stopnie. */
const swing = (time: number) => Math.sin(time / 210) * 7

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Blade {
  swipe: number
  x: number
  y: number
  at: number
  points: { x: number; y: number; at: number }[]
  /** Droga przebyta w arbuzie od ostatniego cięcia. */
  inside: number
  loud: boolean
}
interface Cut {
  n: number
  kind: Cuttable
  x: number
  y: number
  angle: number
  text: string
  look: '' | 'big' | 'bad'
}

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  const known = raw as State | undefined
  const [first] = useState(() => server.init(players, difficulty, seed))
  const state = known ?? first
  const latest = useRef(state)
  latest.current = state
  const throws = throwsOf(first)

  /** Moja gra liczona od razu na telefonie. Widz nie dotyka, więc ogląda tę z serwera. */
  const own = useRef<State['hands'][number] | null>(null)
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

  const table = useRef<HTMLDivElement>(null)
  const items = useRef(new Map<number, HTMLDivElement>())
  const trail = useRef<SVGPathElement>(null)
  const melon = useRef<HTMLDivElement>(null)
  const blades = useRef(new Map<number, Blade>())
  const swipes = useRef(0)
  /** Kierunek ostatniego cięcia: wzdłuż niego arbuz pęka na pół. */
  const burst = useRef(20)
  const count = useRef(0)
  /** Które rzuty są teraz w powietrzu. */
  const [air, setAir] = useState<number[]>([])
  const [phase, setPhase] = useState<'' | 'melon' | 'burst'>('')
  const [stunned, setStunned] = useState(false)
  const [cuts, setCuts] = useState<Cut[]>([])
  const [scars, setScars] = useState<Scar[]>([])
  const [note, setNote] = useState<{ n: number; text: string; look: Ton } | null>(null)
  const say = (text: string, look: Ton) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))

  const show = (cut: Omit<Cut, 'n'>) => {
    const n = ++count.current
    setCuts((now) => [...now.slice(-13), { ...cut, n }])
  }

  function move(input: Input) {
    const before = own.current ?? latest.current.hands.find(({ id }) => id === me.id) ?? newHand(me.id, me.team)
    const after = act(before, throws, difficulty, input)
    if (after === before) return null
    own.current = after
    send(input)
    return after
  }

  function slice(i: number, blade: Blade, angle: number, time: number) {
    const one = throws[i]!
    const { x, y } = spotOf(one, time)
    const after = move({ cut: i, swipe: blade.swipe, at: time })
    if (!after) return
    setAir((now) => now.filter((other) => other !== i))
    if (one.kind === 'bomba') {
      show({ kind: one.kind, x, y, angle, text: `-${BOMB_LOSS}`, look: 'bad' })
      say('Bum!', 'bad')
      sound.bomb()
      navigator.vibrate?.([120, 40, 120])
      blades.current.clear()
      if (!calm()) table.current?.animate?.([0, 12, -11, 8, -5, 0].map((dx) => ({ transform: `translate(${dx}px, ${dx / 2}px)` })), 380)
      return
    }
    const big = after.combo >= COMBO_FROM || one.kind === 'zloty'
    show({ kind: one.kind, x, y, angle, text: after.combo >= COMBO_FROM ? `Kombo ${after.combo}!` : one.kind === 'zloty' ? '+50' : '+10', look: big ? 'big' : '' })
    sound.cut(after.combo, one.kind === 'butelka')
    if (one.kind === 'zloty') sound.gold()
    navigator.vibrate?.(big ? 25 : 10)
  }

  /** Rozcina arbuza wzdłuż drogi palca: (`x`, `y`) to miejsce na tej drodze. */
  function gash(x: number, y: number, angle: number, time: number) {
    const way = (angle * Math.PI) / 180
    const [acrossX, acrossY] = [-Math.sin(way), Math.cos(way)]
    const off = Math.max(-17, Math.min(17, (x - MELON_X) * acrossX + (y - MELON_Y) * acrossY))
    const n = count.current + 1
    setScars((now) => [...now.slice(-6), { n, angle: angle - swing(time), off }])
    show({ kind: 'arbuz', x: MELON_X + acrossX * off, y: MELON_Y + acrossY * off, angle, text: '', look: 'big' })
    burst.current = angle
    if (calm()) return
    // Odskakuje w stronę cięcia, spłaszcza się i wraca.
    const [pushX, pushY] = [Math.cos(way) * 5, Math.sin(way) * 5]
    melon.current?.firstElementChild?.animate?.(
      [
        { transform: 'none' },
        { transform: `translate(${pushX}cqw, ${pushY}cqw) rotate(${off > 0 ? -9 : 9}deg) scale(1.1, 0.92)`, offset: 0.25 },
        { transform: `translate(${-pushX * 0.3}cqw, ${-pushY * 0.3}cqw) scale(0.97, 1.05)`, offset: 0.6 },
        { transform: 'none' },
      ],
      { duration: 210, easing: 'ease-out' },
    )
  }

  function hack(x: number, y: number, angle: number, time: number) {
    const after = move({ melon: true, at: time })
    if (!after) return
    gash(x, y, angle, time)
    sound.melon(after.melon)
    navigator.vibrate?.(12)
  }

  // Widz nie tnie sam, więc połówki pokazują mu się z tego, co przyszło z serwera.
  const seen = useRef(remote.done)
  useEffect(() => {
    if (!own.current) {
      for (const i of remote.done) {
        const one = throws[i]
        if (one && !seen.current.includes(i)) show({ kind: one.kind, ...spotOf(one, state.time), angle: (i * 47) % 180, text: '', look: '' })
      }
    }
    seen.current = remote.done
  }, [remote.done.join()])
  useEffect(() => {
    if (!own.current && remote.melon) gash(MELON_X, MELON_Y + ((remote.melon * 11) % 27) - 13, (remote.melon * 67) % 180, state.time)
  }, [remote.melon])

  useEffect(() => {
    if (state.over) return
    let shown = ''
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const time = clock()
      const mine = own.current ?? latest.current.hands.find(({ id }) => id === me.id)
      const now = throws.flatMap((one, i) => (flying(one, time) && seesBomb(one, handicap) && !mine?.done.includes(i) ? [i] : []))
      if (now.join() !== shown) {
        shown = now.join()
        setAir(now)
      }
      for (const [i, element] of items.current) {
        const one = throws[i]!
        const { x, y } = spotOf(one, time)
        element.style.transform = `translate(${x}cqw, ${y}cqw) rotate(${((time - one.start) / 1000) * one.spin}deg)`
      }
      const rise = Math.min(1, Math.max(0, (time - MELON_AT) / 450))
      if (melon.current) {
        const y = HEIGHT + 30 - (HEIGHT + 30 - MELON_Y) * (1 - (1 - rise) ** 3)
        melon.current.style.transform = `translate(${MELON_X}cqw, ${y}cqw) rotate(${swing(time)}deg)`
      }
      setPhase(time < MELON_AT ? '' : time < MELON_AT + MELON_MS ? 'melon' : 'burst')
      setStunned(time < (mine?.stun ?? 0))

      // Ślad noża: szeroki przy palcu, cienki na końcu.
      const at = performance.now()
      let path = ''
      for (const blade of blades.current.values()) {
        blade.points = blade.points.filter((point) => at - point.at < TRAIL_MS)
        const list = blade.points
        if (list.length < 2) continue
        const [left, right]: [string[], string[]] = [[], []]
        list.forEach((point, i) => {
          const [a, b] = [list[Math.max(0, i - 1)]!, list[Math.min(list.length - 1, i + 1)]!]
          const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
          const wide = (1.7 * i) / (list.length - 1)
          const [nx, ny] = [(-(b.y - a.y) / length) * wide, ((b.x - a.x) / length) * wide]
          left.push(`${(point.x + nx).toFixed(1)} ${(point.y + ny).toFixed(1)}`)
          right.unshift(`${(point.x - nx).toFixed(1)} ${(point.y - ny).toFixed(1)}`)
        })
        path += `M${[...left, ...right].join('L')}Z`
      }
      trail.current?.setAttribute('d', path)
    })
    return () => cancelAnimationFrame(frame)
  }, [state.over])

  /** Miejsce dotyku w świecie gry. `offsetX` jest dobre także pod sabotażem, który odbija ekran. */
  const point = ({ nativeEvent, currentTarget }: PointerEvent<HTMLDivElement>) => {
    const { clientWidth, clientHeight } = table.current!
    return {
      x: ((nativeEvent.offsetX - (currentTarget.clientWidth - clientWidth) / 2) / clientWidth) * WIDTH,
      y: ((nativeEvent.offsetY - (currentTarget.clientHeight - clientHeight)) / clientHeight) * HEIGHT,
    }
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (state.over) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    const at = performance.now()
    const spot = point(event)
    blades.current.set(event.pointerId, { ...spot, swipe: ++swipes.current, at, points: [{ ...spot, at }], inside: 0, loud: false })
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    const blade = blades.current.get(event.pointerId)
    if (!blade || state.over) return
    const time = clock()
    const at = performance.now()
    const { x, y } = point(event)
    const [fromX, fromY] = [blade.x, blade.y]
    const length = Math.hypot(x - fromX, y - fromY)
    const speed = length / (Math.max(4, at - blade.at) / 1000)
    blade.x = x
    blade.y = y
    blade.at = at
    blade.points.push({ x, y, at })
    if (speed < SHARP || time < (own.current?.stun ?? 0)) return
    if (!blade.loud && speed > SHARP * 3) {
      blade.loud = true
      sound.swish()
    }
    const angle = (Math.atan2(y - fromY, x - fromX) * 180) / Math.PI
    const hits = throws
      .flatMap((one, i) => {
        if (!flying(one, time) || !seesBomb(one, handicap) || own.current?.done.includes(i)) return []
        const spot = spotOf(one, time)
        return distance(spot.x, spot.y, fromX, fromY, x, y) < reachOf(one.kind, handicap) ? [{ i, far: Math.hypot(spot.x - fromX, spot.y - fromY) }] : []
      })
      .sort((a, b) => a.far - b.far)
    for (const { i } of hits) slice(i, blade, angle, time)

    if (time >= MELON_AT + 200 && distance(MELON_X, MELON_Y, fromX, fromY, x, y) < MELON_R) {
      blade.inside += length
      if (blade.inside >= MELON_CUT && time - (own.current?.melonAt ?? 0) >= MELON_GAP) {
        blade.inside = 0
        hack(x, y, angle, time)
      }
    } else blade.inside = MELON_CUT / 2
  }

  function release(event: PointerEvent) {
    unlock()
    blades.current.delete(event.pointerId)
  }

  const storm = STORMS.findIndex((start) => state.time > start - 250 && state.time < start + 900)
  useEffect(() => {
    if (storm < 0 || state.over) return
    say('Szał owoców!', 'good')
    sound.storm()
  }, [storm])
  useEffect(() => {
    if (phase === 'melon') say('Siekaj arbuza!', 'good')
    if (phase === 'burst' && hand.melon) {
      sound.burst()
      navigator.vibrate?.(60)
    }
  }, [phase])

  const total = teamPoints(hands, me.team)
  const teams = [...new Set(hands.map(({ team }) => team))].map((team) => teamPoints(hands, team))
  const place = 1 + teams.filter((points) => points > total).length
  const top = Math.max(...teams)
  useEffect(() => {
    if (!state.over) return
    blades.current.clear()
    if (place === 1) sound.win()
    else sound.lose()
  }, [state.over])

  const partner = players.find((player) => player.id !== me.id && player.team === me.team)

  return (
    <div className={css.game} data-testid="ninja">
      <div className={css.head}>
        <Tabliczka label={partner ? 'Punkty pary' : 'Punkty'}>
          <span key={total} className={css.points} data-testid="ninja-points">
            {total}
          </span>
        </Tabliczka>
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
      <div className={css.frame} onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={release} data-testid="ninja-field">
        <Farby />
        <div ref={table} className={css.table}>
          {cuts.map(({ n, kind, x, y }) =>
            kind === 'bomba' || kind === 'arbuz' ? null : (
              <div key={`plama-${n}`} className={css.stain} style={{ left: `${x}cqw`, top: `${y}cqw`, color: JUICE[kind], rotate: `${n * 73}deg` }}>
                <svg viewBox="-20 -20 40 40" aria-hidden="true">
                  <path fill="currentColor" d="M-3-11q7-5 10 2 8-1 8 6-1 6-7 5 1 9-7 8-5 0-5-5-8 3-10-4 0-5 5-6-3-5 6-6zM14-13a2 2 0 1 0 .1 0zM-15 9a1.600 1.600 0 1 0 .1 0zM15 11a1.300 1.300 0 1 0 .1 0z" />
                </svg>
              </div>
            ),
          )}
          {!state.over &&
            air.map((i) => (
              <div
                key={`rzut-${i}`}
                ref={(element) => {
                  if (element) items.current.set(i, element)
                  else items.current.delete(i)
                }}
                className={css.flyer}
                data-kind={throws[i]!.kind}
                style={{ transform: `translate(${throws[i]!.x}cqw, ${HEIGHT + 20}cqw)` }}
              >
                <Owoc kind={throws[i]!.kind} />
              </div>
            ))}
          {phase === 'melon' && !state.over && (
            <div ref={melon} className={css.flyer} style={{ transform: `translate(${MELON_X}cqw, ${HEIGHT + 30}cqw)` }} data-testid="ninja-melon">
              <Arbuz scars={scars} />
            </div>
          )}
          {phase === 'melon' && hand.melon > 0 && !state.over && (
            <b key={`ciecia-${hand.melon}`} className={css.hits} data-testid="ninja-hits">
              ×{hand.melon}
            </b>
          )}
          {/* Kto go nie ruszył, temu arbuz spada w całości. */}
          {phase === 'burst' && !hand.melon && (
            <div className={`${css.half} ${css.slow}`} style={{ left: `${MELON_X}cqw`, top: `${MELON_Y}cqw`, '--angle': '0deg', '--dx': '0cqw', '--dy': '-4cqw', '--rot': '40deg' } as CSSProperties}>
              <Arbuz scars={scars} />
            </div>
          )}
          {phase === 'burst' && hand.melon > 0 && (
            <>
              <i className={css.splash} />
              {([-1, 1] as const).map((side) => {
                const angle = burst.current
                const way = ((angle + 90 * side) * Math.PI) / 180
                const style = { left: `${MELON_X}cqw`, top: `${MELON_Y}cqw`, '--angle': `${angle}deg`, '--dx': `${Math.cos(way) * 20}cqw`, '--dy': `${Math.sin(way) * 20 - 5}cqw`, '--rot': `${side * 45}deg` }
                return (
                  <div key={`pol-arbuza-${side}`} className={`${css.half} ${css.slow}`} style={style as CSSProperties}>
                    <PolowkaArbuza side={side} />
                  </div>
                )
              })}
              {Array.from({ length: Math.min(12, 3 + hand.melon) }, (_, i) => {
                const way = i * 2.4
                const far = 24 + ((i * 17) % 22)
                const style = { left: `${MELON_X}cqw`, top: `${MELON_Y}cqw`, '--angle': `${i * 70}deg`, '--dx': `${Math.cos(way) * far}cqw`, '--dy': `${Math.sin(way) * far - 12}cqw`, '--rot': `${i % 2 ? 260 : -260}deg` }
                return (
                  <div key={`plaster-${i}`} className={`${css.half} ${css.slow}`} style={style as CSSProperties}>
                    <Plaster />
                  </div>
                )
              })}
              {Array.from({ length: 16 }, (_, i) => {
                const way = (i / 16) * 2 * Math.PI
                const far = 34 + ((i * 13) % 26)
                const style = { left: `${MELON_X}cqw`, top: `${MELON_Y}cqw`, '--dx': `${Math.cos(way) * far}cqw`, '--dy': `${Math.sin(way) * far}cqw`, '--size': `${2.5 + (i % 3) * 1.6}cqw` }
                return <i key={`krople-${i}`} className={css.chunk} style={style as CSSProperties} />
              })}
            </>
          )}
          {cuts.flatMap(({ n, kind, x, y, angle, look }) => {
            const base = { left: `${x}cqw`, top: `${y}cqw` }
            if (kind === 'bomba') return [<i key={`wybuch-${n}`} className={css.blast} style={base} />]
            const drops = Array.from({ length: look === 'big' ? 8 : 5 }, (_, i) => {
              const way = ((angle + (i % 2 ? 180 : 0) + ((i * 37 + n * 11) % 50) - 25) * Math.PI) / 180
              const far = 12 + ((i * 7 + n * 5) % 14)
              const style = { ...base, background: JUICE[kind], '--dx': `${Math.cos(way) * far}cqw`, '--dy': `${Math.sin(way) * far}cqw` }
              return <i key={`sok-${n}-${i}`} className={css.drop} style={style as CSSProperties} />
            })
            const slash = <i key={`blysk-${n}`} className={css.slash} style={{ ...base, '--angle': `${angle}deg`, '--long': kind === 'arbuz' ? '78cqw' : '40cqw' } as CSSProperties} />
            if (kind === 'arbuz') {
              const chips = ([-1, 1] as const).map((side) => {
                const way = ((angle + 90 * side + ((n * 29) % 50) - 25) * Math.PI) / 180
                const style = { ...base, '--angle': `${n * 50}deg`, '--dx': `${Math.cos(way) * 30}cqw`, '--dy': `${Math.sin(way) * 20 - 14}cqw`, '--rot': `${side * 220}deg` }
                return (
                  <div key={`plaster-${n}-${side}`} className={css.half} style={style as CSSProperties}>
                    <Plaster />
                  </div>
                )
              })
              return [...drops, ...chips, slash]
            }
            const halves = ([-1, 1] as const).map((side) => {
              // Połówki rozchodzą się w poprzek cięcia.
              const way = ((angle + 90 * side) * Math.PI) / 180
              const style = { ...base, '--angle': `${angle}deg`, '--dx': `${Math.cos(way) * 15}cqw`, '--dy': `${Math.sin(way) * 9}cqw`, '--rot': `${side * 80}deg` }
              return (
                <div key={`polowka-${n}-${side}`} className={css.half} style={style as CSSProperties}>
                  <Polowka kind={kind} side={side} />
                </div>
              )
            })
            return [...drops, ...halves, slash]
          })}
          <svg className={css.layer} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
            <path ref={trail} className={css.trail} />
          </svg>
          {cuts.map(({ n, x, y, text, look }) =>
            text ? (
              <b key={`plus-${n}`} className={`${css.plus} ${look ? css[look] : ''}`} style={{ left: `${text.length > 4 ? Math.max(33, Math.min(67, x)) : Math.max(16, Math.min(84, x))}cqw`, top: `${Math.max(14, y - 8)}cqw` }}>
                {text}
              </b>
            ) : null,
          )}
        </div>
        {stunned && !state.over && <div className={css.smoke} />}
        {note && !state.over && (
          <div key={`okrzyk-${note.n}`} className={css.shout} data-testid="ninja-note">
            <Okrzyk ton={note.look} znika>
              <span className={note.text.length > 8 ? css.long : ''}>{note.text}</span>
            </Okrzyk>
          </div>
        )}
        {!hand.cuts && state.time < 6000 && !state.over && <Podpowiedz>Tnij palcem!</Podpowiedz>}
        {state.over && (
          <div className={css.ending}>
            <Okrzyk ton={place === 1 ? 'good' : 'ok'}>
              <span className={css.long}>{place === 1 ? 'Wygrywasz!' : `Miejsce ${place}.`}</span>
            </Okrzyk>
          </div>
        )}
        {state.over && (
          <ol className={css.podium} data-testid="ninja-podium">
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
