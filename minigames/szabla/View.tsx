import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { Imie, Postac } from '../wspolne/Postac.tsx'
import {
  BREAK_LOSS,
  HEIGHT,
  MAX_TIMES,
  MILK_LOSS,
  ROW,
  SALVOS,
  SHAKE_AT,
  SHAKE_GAP,
  SHAKE_MS,
  STREAK_STEP,
  WIDTH,
  act,
  flying,
  hitOf,
  newHand,
  poseOf,
  seesMilk,
  server,
  teamPoints,
  throwsOf,
  timesOf,
  type Input,
  type Kind,
  type State,
} from './logic.ts'
import { Butelka, Czubek, Farby, GLASS, JUICE, Mleko, Olbrzym, Otwarta, Sala, Stluczona, Szabla, WielkiKorek } from './Butelka.tsx'
import { sound, unlock } from './sound.ts'
import css from './szabla.module.css'

/** Wolniejsza szabla nie ścina. Jednostki na sekundę. */
const SHARP = 55
/** Tak długo widać smugę za szablą. */
const TRAIL_MS = 150
/** Taka droga palca to jedno wstrząśnięcie. */
const SHAKE_WAY = 26
const GIANT_Y = 84
/** Od tylu wstrząśnięć szampan jest nabity do pełna. */
const FULL = 24

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const turn = (degrees: number) => (degrees * Math.PI) / 180

interface Blade {
  x: number
  y: number
  at: number
  points: { x: number; y: number; at: number }[]
  /** Droga od ostatniego wstrząśnięcia. */
  way: number
  loud: boolean
}
interface Hit {
  n: number
  kind: Kind
  look: 'korek' | 'szklo'
  x: number
  y: number
  /** Jak stała butelka i w którą stronę poszła szabla. */
  angle: number
  cut: number
  text: string
  clean?: boolean
  tone: '' | 'big' | 'bad'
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
  const sabre = useRef<HTMLDivElement>(null)
  const giant = useRef<HTMLDivElement>(null)
  /** Dokąd palec szarpnął wielką butelką. */
  const jerk = useRef({ x: 0, y: 0 })
  const blades = useRef(new Map<number, Blade>())
  const count = useRef(0)
  const row = useRef({ start: -1, cut: 0 })
  /** Które butelki są teraz w powietrzu. */
  const [air, setAir] = useState<number[]>([])
  const [phase, setPhase] = useState<'' | 'shake' | 'burst'>('')
  const [stunned, setStunned] = useState(false)
  const [hits, setHits] = useState<Hit[]>([])
  const [note, setNote] = useState<{ n: number; text: string; look: Ton } | null>(null)
  const say = (text: string, look: Ton) => setNote((now) => ({ n: (now?.n ?? 0) + 1, text, look }))

  const show = (hit: Omit<Hit, 'n'>) => {
    const n = ++count.current
    setHits((now) => [...now.slice(-9), { ...hit, n }])
  }

  function move(input: Input) {
    const before = own.current ?? latest.current.hands.find(({ id }) => id === me.id) ?? newHand(me.id, me.team)
    const after = act(before, throws, difficulty, input)
    if (after === before) return null
    own.current = after
    send(input)
    return { after, gain: after.points - before.points }
  }
  const quake = (far: number) => {
    if (!calm()) table.current?.animate?.([0, far, -far, far * 0.6, -far * 0.4, 0].map((dx) => ({ transform: `translate(${dx}px, ${dx / 2}px)` })), 320)
  }

  function strike(i: number, neck: boolean, clean: boolean, cut: number, time: number) {
    const one = throws[i]!
    const { x, y, angle } = poseOf(one, time)
    const done = move({ cut: i, neck, clean, at: time })
    if (!done) return
    const { after, gain } = done
    setAir((now) => now.filter((other) => other !== i))
    const base = { kind: one.kind, x, y, angle, cut }
    if (one.kind === 'mleko') {
      show({ ...base, look: 'szklo', text: `-${MILK_LOSS}`, tone: 'bad' })
      say('Fuj, mleko!', 'bad')
      sound.milk()
      navigator.vibrate?.([120, 40, 120])
      blades.current.clear()
      quake(12)
      return
    }
    if (!neck) {
      show({ ...base, look: 'szklo', text: `Brzdęk! -${BREAK_LOSS}`, tone: 'bad' })
      sound.crack()
      navigator.vibrate?.([40, 20, 40])
      quake(6)
      return
    }
    const gold = one.kind === 'szampan'
    /** Tylko w salwie kilka butelek rusza naraz. Pięć napisów obok siebie by się zlało. */
    const inRow = throws.filter(({ start }) => start === one.start).length === ROW
    show({ ...base, look: 'korek', text: `+${gain}`, clean: clean && !inRow, tone: (clean && !inRow) || gold ? 'big' : '' })
    sound.pop(after.streak, clean)
    if (gold) sound.gold()
    navigator.vibrate?.(clean ? 25 : 12)
    if (after.streak % STREAK_STEP === 0 && after.streak / STREAK_STEP < MAX_TIMES) {
      say(`Punkty ×${timesOf(after.streak)}!`, 'good')
      sound.level()
    }
    // Cały szereg z salwy ścięty co do jednej butelki.
    if (inRow) {
      row.current = row.current.start === one.start ? { start: one.start, cut: row.current.cut + 1 } : { start: one.start, cut: 1 }
      if (row.current.cut === ROW) {
        say('Cały szereg!', 'good')
        sound.gold()
      }
    }
  }

  // Widz nie macha sam, więc korki strzelają mu z tego, co przyszło z serwera.
  const seen = useRef(remote.done)
  useEffect(() => {
    if (!own.current) {
      for (const i of remote.done) {
        const one = throws[i]
        if (!one || seen.current.includes(i)) continue
        const { x, y, angle } = poseOf(one, state.time)
        show({ kind: one.kind, look: one.kind === 'mleko' ? 'szklo' : 'korek', x, y, angle, cut: angle, text: '', tone: '' })
      }
    }
    seen.current = remote.done
  }, [remote.done.join()])

  useEffect(() => {
    if (state.over) return
    let shown = ''
    const spot = { x: 0, y: 0, tilt: 0 }
    let lean = 0
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const time = clock()
      const mine = own.current ?? latest.current.hands.find(({ id }) => id === me.id)
      const now = throws.flatMap((one, i) => (flying(one, time) && seesMilk(one, handicap) && !mine?.done.includes(i) ? [i] : []))
      if (now.join() !== shown) {
        shown = now.join()
        setAir(now)
      }
      for (const [i, element] of items.current) {
        const { x, y, angle } = poseOf(throws[i]!, time)
        element.style.transform = `translate(${x}cqw, ${y}cqw) rotate(${angle}deg)`
      }
      if (giant.current) {
        const rise = Math.min(1, Math.max(0, (time - SHAKE_AT) / 450))
        const y = HEIGHT + 60 - (HEIGHT + 60 - GIANT_Y) * (1 - (1 - rise) ** 3)
        // Butelka goni palec i sama wraca na środek.
        jerk.current.x *= 0.86
        jerk.current.y *= 0.86
        spot.x += (jerk.current.x - spot.x) * 0.45
        spot.y += (jerk.current.y - spot.y) * 0.45
        spot.tilt = spot.x * 0.9 + Math.sin(time / 260) * 3
        giant.current.style.transform = `translate(${50 + spot.x}cqw, ${y + spot.y}cqw) rotate(${spot.tilt}deg)`
      }
      setPhase(time < SHAKE_AT ? '' : time < SHAKE_AT + SHAKE_MS ? 'shake' : 'burst')
      setStunned(time < (mine?.stun ?? 0))

      // Smuga za szablą: szeroka przy palcu, cienka na końcu.
      const at = performance.now()
      let path = ''
      let held: Blade | null = null
      for (const blade of blades.current.values()) {
        held = blade
        blade.points = blade.points.filter((point) => at - point.at < TRAIL_MS)
        const list = blade.points
        if (list.length < 2) continue
        const [left, right]: [string[], string[]] = [[], []]
        list.forEach((point, i) => {
          const [a, b] = [list[Math.max(0, i - 1)]!, list[Math.min(list.length - 1, i + 1)]!]
          const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
          const wide = (2.6 * i) / (list.length - 1)
          const [nx, ny] = [(-(b.y - a.y) / length) * wide, ((b.x - a.x) / length) * wide]
          left.push(`${(point.x + nx).toFixed(1)} ${(point.y + ny).toFixed(1)}`)
          right.unshift(`${(point.x - nx).toFixed(1)} ${(point.y - ny).toFixed(1)}`)
        })
        path += `M${[...left, ...right].join('L')}Z`
      }
      trail.current?.setAttribute('d', path)
      if (sabre.current) {
        sabre.current.style.visibility = held && time < SHAKE_AT ? 'visible' : 'hidden'
        if (held) {
          const old = held.points[0]
          const want = old ? Math.max(-65, Math.min(65, (held.x - old.x) * 1.6)) : 0
          lean += (want - lean) * 0.35
          sabre.current.style.transform = `translate(${held.x}cqw, ${held.y}cqw) rotate(${lean}deg)`
        }
      }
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
    blades.current.set(event.pointerId, { ...spot, at, points: [{ ...spot, at }], way: 0, loud: false })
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
    if (time >= SHAKE_AT) {
      jerk.current.x = Math.max(-16, Math.min(16, jerk.current.x + (x - fromX) * 0.7))
      jerk.current.y = Math.max(-16, Math.min(16, jerk.current.y + (y - fromY) * 0.7))
      blade.way += length
      if (blade.way < SHAKE_WAY || time < SHAKE_AT + 200 || time - (own.current?.shakeAt ?? 0) < SHAKE_GAP) return
      blade.way = 0
      const done = move({ shake: true, at: time })
      if (done) {
        sound.shake(done.after.shakes)
        navigator.vibrate?.(12)
      }
      return
    }
    if (speed < SHARP || time < (own.current?.stun ?? 0)) return
    if (!blade.loud && speed > SHARP * 3) {
      blade.loud = true
      sound.swish()
    }
    const cut = (Math.atan2(y - fromY, x - fromX) * 180) / Math.PI
    const found = throws
      .flatMap((one, i) => {
        if (!flying(one, time) || !seesMilk(one, handicap) || own.current?.done.includes(i)) return []
        const hit = hitOf(one, time, handicap, fromX, fromY, x, y)
        return hit ? [{ i, ...hit }] : []
      })
      .sort((a, b) => a.part - b.part)
    for (const { i, neck, clean } of found) strike(i, neck, clean, cut, time)
  }

  function release(event: PointerEvent) {
    unlock()
    blades.current.delete(event.pointerId)
  }

  const salvo = SALVOS.findIndex((start) => state.time > start - 900 && state.time < start + 900)
  useEffect(() => {
    if (salvo < 0 || state.over) return
    say('Salwa! Tnij wszerz!', 'good')
    sound.salvo()
  }, [salvo])
  useEffect(() => {
    if (phase === 'shake') say('Wstrząsaj!', 'good')
    if (phase === 'burst' && hand.shakes) {
      sound.burst()
      navigator.vibrate?.(80)
      quake(9)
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
    <div className={css.game} data-testid="szabla">
      <Sala />
      <div className={css.head}>
        <Tabliczka label={partner ? 'Punkty pary' : 'Punkty'}>
          <span key={total} className={css.points} data-testid="szabla-points">
            {total}
          </span>
        </Tabliczka>
        {hand.streak >= STREAK_STEP && !state.over && (
          <b key={timesOf(hand.streak)} className={css.times} data-testid="szabla-times">
            ×{timesOf(hand.streak)}
          </b>
        )}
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
      <div className={css.frame} onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={release} data-testid="szabla-field">
        <Farby />
        <div ref={table} className={css.table}>
          {hits.map(({ n, kind, look, x, y, angle }) => {
            const far = look === 'korek' ? 16 : 0
            return (
              <div key={`plama-${n}`} className={css.stain} style={{ left: `${x + Math.sin(turn(angle)) * far}cqw`, top: `${y - Math.cos(turn(angle)) * far}cqw`, color: look === 'korek' ? 'var(--foam)' : JUICE[kind], rotate: `${n * 73}deg` }}>
                <svg viewBox="-20 -20 40 40" aria-hidden="true">
                  <path fill="currentColor" d="M-3-11q7-5 10 2 8-1 8 6-1 6-7 5 1 9-7 8-5 0-5-5-8 3-10-4 0-5 5-6-3-5 6-6zM14-13a2 2 0 1 0 .1 0zM-15 9a1.6 1.6 0 1 0 .1 0zM15 11a1.3 1.3 0 1 0 .1 0z" />
                </svg>
              </div>
            )
          })}
          {!state.over &&
            air.map((i) => (
              <div
                key={`butelka-${i}`}
                ref={(element) => {
                  if (element) items.current.set(i, element)
                  else items.current.delete(i)
                }}
                className={css.flyer}
                data-bottle={i}
                data-kind={throws[i]!.kind}
                style={{ transform: `translate(${throws[i]!.x}cqw, ${HEIGHT + 30}cqw)` }}
              >
                <Butelka kind={throws[i]!.kind} />
              </div>
            ))}
          {hits.flatMap(({ n, kind, look, x, y, angle, cut }) => {
            const base = { left: `${x}cqw`, top: `${y}cqw`, '--angle': `${angle}deg` }
            const [upX, upY] = [Math.sin(turn(angle)), -Math.cos(turn(angle))]
            if (look === 'korek') {
              // Korek leci tam, gdzie machnęła szabla, a butelkę piana pcha w drugą stronę.
              const [goX, goY] = [upX * 22 + Math.cos(turn(cut)) * 22, upY * 22 + Math.sin(turn(cut)) * 22 - 10]
              const side = goX > 0 ? 1 : -1
              return [
                <div key={`otwarta-${n}`} className={css.half} style={{ ...base, '--dx': `${-upX * 9 - side * 4}cqw`, '--dy': `${-upY * 7}cqw`, '--rot': `${-side * 70}deg` } as CSSProperties}>
                  <Otwarta kind={kind} />
                </div>,
                <div key={`korek-${n}`} className={css.half} style={{ ...base, '--dx': `${goX}cqw`, '--dy': `${goY}cqw`, '--rot': `${side * 420}deg` } as CSSProperties}>
                  <Czubek kind={kind} />
                </div>,
                ...Array.from({ length: 7 }, (_, i) => {
                  const way = turn(angle - 90 + (((i * 37 + n * 11) % 70) - 35))
                  const far = 16 + ((i * 7 + n * 5) % 20)
                  const style = { left: `${x + upX * 11}cqw`, top: `${y + upY * 11}cqw`, background: i % 3 ? 'var(--foam)' : JUICE[kind], '--dx': `${Math.cos(way) * far}cqw`, '--dy': `${Math.sin(way) * far}cqw`, '--size': `${2.4 + (i % 3) * 1.3}cqw` }
                  return <i key={`piana-${n}-${i}`} className={css.drop} style={style as CSSProperties} />
                }),
              ]
            }
            return [
              ...([-1, 1] as const).map((side) => (
                <div key={`szklo-${n}-${side}`} className={css.half} style={{ ...base, '--dx': `${-side * upX * 11}cqw`, '--dy': `${-side * upY * 9}cqw`, '--rot': `${side * 90}deg` } as CSSProperties}>
                  <Stluczona kind={kind} side={side} />
                </div>
              )),
              ...Array.from({ length: 9 }, (_, i) => {
                const way = turn(i * 40 + n * 17)
                const far = 14 + ((i * 7) % 13)
                const style = { ...base, background: i % 2 ? GLASS[kind] : JUICE[kind], '--dx': `${Math.cos(way) * far}cqw`, '--dy': `${Math.sin(way) * far + 6}cqw`, '--rot': `${i * 90}deg`, '--size': `${3 + (i % 3) * 1.4}cqw` }
                return <i key={`odlamek-${n}-${i}`} className={i % 2 ? css.shard : css.drop} style={style as CSSProperties} />
              }),
            ]
          })}
          {hits.map(({ n, x, y, angle, cut, look }) =>
            look === 'korek' ? (
              <i key={`blysk-${n}`} className={css.slash} style={{ left: `${x + Math.sin(turn(angle)) * 9}cqw`, top: `${y - Math.cos(turn(angle)) * 9}cqw`, '--angle': `${cut}deg` } as CSSProperties} />
            ) : null,
          )}
          {phase === 'shake' && !state.over && (
            <>
              <div ref={giant} className={css.flyer} style={{ transform: `translate(50cqw, ${HEIGHT + 60}cqw)` }} data-testid="szabla-giant">
                <Olbrzym press={Math.min(1, hand.shakes / FULL)} />
              </div>
              <div className={css.gauge} aria-hidden="true">
                <i style={{ transform: `scaleY(${Math.min(1, hand.shakes / FULL)})` }} />
              </div>
            </>
          )}
          {/* Kto nie wstrząsał, temu butelka chowa się z powrotem. */}
          {phase === 'burst' && (
            <div className={`${css.after} ${hand.shakes ? '' : css.dud}`} style={{ top: `${GIANT_Y}cqw`, '--high': 0.35 + Math.min(1, hand.shakes / FULL) * 0.65 } as CSSProperties}>
              {hand.shakes > 0 && (
                <svg className={css.geyser} viewBox="-40 -120 80 122" aria-hidden="true">
                  <path className={css.thick} fill="var(--foam)" d="M-6 0Q-6-40-15-66q-13 2-14-10-9-8 1-15-3-13 11-13 5-11 17-7 13-5 18 6 13 0 11 13 9 7 0 15 0 12-13 11Q8-40 6 0z" />
                  <path fill="none" stroke="var(--beer)" strokeWidth="3" strokeLinecap="round" d="M-2-6Q-3-46-11-74M2-10Q4-50 12-78M0-30v-54" />
                </svg>
              )}
              <Olbrzym press={0} open={hand.shakes > 0} />
            </div>
          )}
          {phase === 'burst' && hand.shakes > 0 && (
            <>
              <div className={css.bigCork} style={{ top: `${GIANT_Y - 42}cqw` }}>
                <WielkiKorek />
              </div>
              {Array.from({ length: 8 + Math.min(16, hand.shakes) }, (_, i) => {
                const way = turn(-90 + ((i * 47) % 130) - 65)
                const far = 40 + ((i * 13) % 50)
                const style = { left: '50cqw', top: `${GIANT_Y - 44}cqw`, background: i % 4 ? 'var(--foam)' : 'var(--beer)', '--dx': `${Math.cos(way) * far}cqw`, '--dy': `${Math.sin(way) * far + 25}cqw`, '--size': `${3 + (i % 4) * 1.8}cqw` }
                return <i key={`fontanna-${i}`} className={`${css.drop} ${css.slow}`} style={style as CSSProperties} />
              })}
            </>
          )}
          <svg className={css.layer} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
            <path ref={trail} className={css.trail} style={{ stroke: me.bg }} />
          </svg>
          <div ref={sabre} className={`${css.flyer} ${css.held}`} style={{ visibility: 'hidden' }}>
            <Szabla color={me.bg} />
          </div>
          {/* Morze piany na dole rośnie razem z punktami. */}
          <svg className={css.sea} style={{ transform: `translateY(${-Math.min(9, hand.points / 90)}cqw)` }} viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
            <path className={css.wave} fill="var(--beer)" d="M-40 14q10-9 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0V40H-40z" />
            <path className={css.wave2} fill="var(--foam)" d="M-40 18q6-10 13-3 5-8 13-1 7-8 14 1 6-8 13-1 6-7 13 1 6-9 14-1 7-8 13 1 7-8 14-1 5-8 13 1 7-8 13-1 7-7 14 1 6-8 13-1 6-8 14 1 7-8 13-1 6-7 13 1 7-8 14-1 6-8 13 1V40H-40z" />
          </svg>
          {phase === 'shake' && hand.shakes > 0 && !state.over && (
            <b key={`wstrzasy-${hand.shakes}`} className={css.count} data-testid="szabla-shakes">
              ×{hand.shakes}
            </b>
          )}
          {hits.map(({ n, x, y, text, tone, clean }) =>
            text ? (
              <b key={`plus-${n}`} className={`${css.plus} ${tone ? css[tone] : ''}`} style={{ left: `${text.length > 4 ? Math.max(33, Math.min(67, x)) : Math.max(19, Math.min(81, x))}cqw`, top: `${Math.max(14, y - 18)}cqw` }}>
                {clean && <small>Idealnie!</small>}
                {text}
              </b>
            ) : null,
          )}
        </div>
        {stunned && !state.over && <Mleko />}
        {note && !state.over && (
          <div key={`okrzyk-${note.n}`} className={css.shout} data-testid="szabla-note">
            <Okrzyk ton={note.look} znika>
              <span className={note.text.length > 8 ? css.long : ''}>{note.text}</span>
            </Okrzyk>
          </div>
        )}
        {!hand.opened && state.time < 7000 && !state.over && <Podpowiedz>Machnij przez szyjkę!</Podpowiedz>}
        {state.over && (
          <div className={css.ending}>
            <Okrzyk ton={place === 1 ? 'good' : 'ok'}>
              <span className={css.long}>{place === 1 ? 'Wygrywasz!' : `Miejsce ${place}.`}</span>
            </Okrzyk>
          </div>
        )}
        {state.over && (
          <ol className={css.podium} data-testid="szabla-podium">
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
