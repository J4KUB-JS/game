import { useEffect, useRef, useState, type HTMLAttributes, type PointerEvent, type RefObject } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { COLORS } from '../../src/shared/config.ts'
import { Okrzyk, Podpowiedz, Tabliczka } from '../wspolne/Klocki.tsx'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import { Ball, Cup, Hint, Marks, Room, Table } from './Scene.tsx'
import { FAIL, WIN, burst, buzz, play, rising, shake, unlock } from './efekty.ts'
import {
  BALL,
  DURATION_MS,
  FLIGHT_MS,
  HEIGHT,
  THROWS,
  bounce,
  cupAt,
  cups,
  gains,
  isHit,
  landing,
  miss,
  points,
  radius,
  streak,
  total,
  type Point,
  type Sample,
} from './logic.ts'
import { obraz, zegar, type Flight, type Obraz } from './podglad.ts'
import css from './rzut.module.css'

const PAUSE_MS = 1000
/** Kto nie zdąży z piątym rzutem, oddaje tuż przed końcem czasu wynik dotychczasowych, razem z piłką w locie. */
const LIMIT_MS = DURATION_MS - 300
/** Tak daleko piłka idzie za palcem, zanim gracz ją puści. */
const LEASH = 0.16

/** Dwoje kibiców po drugiej stronie stołu, zawsze w innych kolorach niż gracz. */
const fansOf = (bg: string) => {
  const mine = COLORS.findIndex((color) => color.bg === bg)
  return [1, 5].map((step) => COLORS[(mine + step + COLORS.length) % COLORS.length]!)
}

const mix = (a: Point, b: Point, part: number): Point => ({ x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part })
const clamp = (value: number) => Math.max(0, Math.min(1, value))

/** To, co widać po wylądowaniu piłki. `all` to wyniki razem z tym rzutem. */
function splash(field: HTMLElement | null, to: Point, all: number[], team: string) {
  if (!isHit(all.at(-1)!)) return shake(field)
  const x = to.x * 100
  const y = (to.y / HEIGHT) * 100
  burst(field, x, y, 14, ['#f29a1f', '#fff'])
  burst(field, x, y, all.length === THROWS ? 60 : streak(all) * 10, ['#ffc928', '#d92b12', team, '#fff'])
}

export function View(props: ViewProps) {
  return props.frame === undefined ? <Player {...props} /> : <Viewer key={`${props.me.id} ${props.seed}`} {...props} />
}

function Player({ me, difficulty, handicap, seed, finish, share }: ViewProps) {
  const [table] = useState(() => cups(seed, difficulty))
  const [begin] = useState(() => performance.now())
  const [now, setNow] = useState(0)
  const [held, setHeld] = useState<Point | null>(null)
  const [flight, setFlight] = useState<Flight | null>(null)
  const [scores, setScores] = useState<number[]>([])
  const field = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ id: number; samples: Sample[] } | null>(null)
  /** Wyniki razem z piłką w locie: gdzie spadnie, wiadomo już przy puszczeniu. */
  const live = useRef(scores)
  const done = useRef(false)

  const r = radius(difficulty, handicap)
  const cup = table[scores.length]!
  const golden = scores.length === THROWS - 1
  const end = () => {
    if (done.current) return
    done.current = true
    finish(total(live.current))
  }

  useEffect(() => {
    let frame = requestAnimationFrame(function draw() {
      setNow(performance.now() - begin)
      frame = requestAnimationFrame(draw)
    })
    const limit = setTimeout(() => live.current.length > 0 && end(), LIMIT_MS)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(limit)
    }
  }, [])

  useEffect(() => share?.(obraz(now, held, flight, scores)))

  // Lot, chwila na zobaczenie wyniku, potem następny kubek albo koniec.
  useEffect(() => {
    if (!flight) return
    const score = points(flight.to, cupAt(cup, flight.at + FLIGHT_MS), r)
    live.current = [...scores, score]
    play([330, 494], 60, 'sine')
    const land = setTimeout(() => {
      splash(field.current, flight.to, live.current, me.bg)
      if (isHit(score)) {
        const row = streak(live.current)
        // Plusk, a zaraz po nim nagroda, tym wyższa, im dłuższa seria.
        play([700, 420, 260], 35, 'sine')
        play(golden ? [...WIN, 1319, 1568] : [rising(row), rising(row + 2), rising(row + 4)])
        buzz(golden ? [40, 40, 120] : 40)
      } else {
        play([1200, 900, 700], 150, 'square')
        play(FAIL, 90)
      }
    }, FLIGHT_MS)
    const next = setTimeout(() => {
      if (live.current.length === THROWS) return end()
      setScores(live.current)
      setFlight(null)
      // Palec już czeka na stole: do nowego rzutu liczy się dopiero ruch od tej chwili.
      if (swipe.current) swipe.current.samples = swipe.current.samples.slice(-1)
      setHeld(swipe.current && BALL)
    }, FLIGHT_MS + PAUSE_MS)
    return () => {
      clearTimeout(land)
      clearTimeout(next)
    }
  }, [flight])

  function sample(event: PointerEvent): Sample {
    // Liczą się tylko różnice, więc początek układu może być rogiem całego ekranu gry.
    const { offsetX, offsetY } = event.nativeEvent
    const width = field.current!.clientWidth
    return {
      x: offsetX / width,
      y: offsetY / width,
      // Czas samego dotyku. Gdy telefon się przytnie, zdarzenia przychodzą naraz i zegar pokazałby bzdury.
      ms: event.timeStamp,
    }
  }
  /** Piłka idzie za palcem, ale tylko kawałek, więc nie da się jej donieść do kubka. */
  function follow(samples: Sample[]): Point {
    const first = samples[0]!
    const last = samples.at(-1)!
    const dx = last.x - first.x
    const dy = last.y - first.y
    const pull = Math.min(1, LEASH / (Math.hypot(dx, dy) || 1))
    return { x: BALL.x + dx * pull, y: BALL.y + dy * pull }
  }
  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    // Drugi palec nie przeszkadza. Gdy telefon zgubił puszczenie pierwszego, nowy pierwszy palec zaczyna od nowa.
    if (swipe.current && !event.isPrimary) return
    swipe.current = { id: event.pointerId, samples: [sample(event)] }
    setHeld(BALL)
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Palec zdążył już zniknąć. Bez przechwycenia rzut działa, dopóki palec jest nad polem gry.
    }
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== swipe.current?.id) return
    swipe.current.samples.push(sample(event))
    setHeld(follow(swipe.current.samples))
  }
  function release(event: PointerEvent) {
    // Przy dotyku przeglądarka może włączyć dźwięk dopiero po puszczeniu palca.
    unlock()
    if (event.pointerId !== swipe.current?.id) return
    const samples = [...swipe.current.samples, sample(event)]
    const to = landing(samples)
    swipe.current = null
    setHeld(null)
    if (to && !flight) setFlight({ from: follow(samples), to, at: performance.now() - begin })
  }
  function cancel(event: PointerEvent) {
    if (event.pointerId !== swipe.current?.id) return
    swipe.current = null
    setHeld(null)
  }

  const touch = { onPointerDown: press, onPointerMove: move, onPointerUp: release, onPointerCancel: cancel, onLostPointerCapture: cancel }
  return <Screen me={me} field={field} touch={touch} cup={cup} r={r} now={now} held={held} flight={flight} scores={scores} />
}

/** Ekran widza: ten sam obraz gry, tylko stan przychodzi od grającego. */
function Viewer({ me, difficulty, handicap, seed, frame }: ViewProps) {
  const { t, held, flight, scores } = (frame as Obraz | null) ?? { held: null, flight: null, scores: [] }
  const [table] = useState(() => cups(seed, difficulty))
  const [clock] = useState(() => zegar(t))
  const [now, setNow] = useState(clock.teraz)
  /** Piłka płynnie dogania palec grającego. */
  const [ball, setBall] = useState(held)
  const target = useRef(held)
  const field = useRef<HTMLDivElement>(null)

  const r = radius(difficulty, handicap)
  const cup = table[Math.min(scores.length, THROWS - 1)]!

  useEffect(() => {
    target.current = held
    if (t !== undefined) clock.dostroj(t)
  }, [frame])

  useEffect(() => {
    let last = performance.now()
    let request = requestAnimationFrame(function draw() {
      const time = performance.now()
      const part = 1 - Math.exp((last - time) / 50)
      last = time
      setNow(clock.teraz())
      setBall((current) => target.current && mix(current ?? BALL, target.current, part))
      request = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(request)
  }, [])

  useEffect(() => {
    if (!flight) return
    const wait = flight.at + FLIGHT_MS - clock.teraz()
    // Kto dołączył po lądowaniu, widzi już tylko jego skutek.
    if (wait < 0) return
    const all = [...scores, points(flight.to, cupAt(cup, flight.at + FLIGHT_MS), r)]
    const timer = setTimeout(() => splash(field.current, flight.to, all, me.bg), wait)
    return () => clearTimeout(timer)
  }, [flight?.at])

  return <Screen me={me} field={field} cup={cup} r={r} now={now} held={held && (ball ?? BALL)} flight={flight} scores={scores} />
}

interface ScreenProps {
  me: ViewProps['me']
  field: RefObject<HTMLDivElement | null>
  /** Widz nie ma dotyku. */
  touch?: HTMLAttributes<HTMLDivElement>
  cup: ReturnType<typeof cups>[number]
  r: number
  now: number
  held: Point | null
  flight: Flight | null
  scores: number[]
}

function Screen({ me, field, touch, cup, r, now, held, flight, scores }: ScreenProps) {
  const [fans] = useState(() => fansOf(me.bg))
  const golden = scores.length === THROWS - 1
  const progress = flight ? clamp((now - flight.at) / FLIGHT_MS) : 0
  const after = flight ? clamp((now - flight.at - FLIGHT_MS) / 700) : 0
  // Po wylądowaniu kubek staje, żeby było widać, gdzie spadła piłka.
  const cupNow = cupAt(cup, flight ? Math.min(now, flight.at + FLIGHT_MS) : now)
  const score = flight && progress === 1 ? points(flight.to, cupNow, r) : null
  const hit = score !== null && isHit(score)
  const all = score === null ? scores : [...scores, score]
  const row = streak(all)
  const fire = streak(scores) >= 2

  /** Miejsce piłki na stole i jej wysokość nad nim, w szerokościach stołu. */
  function ballAt(part: number): { at: Point; up: number } {
    if (!flight) return { at: held ?? BALL, up: held ? 0.03 : 0 }
    if (part < 1) return { at: mix(flight.from, flight.to, part), up: Math.sin(part * Math.PI) * 0.3 }
    if (hit) return { at: mix(flight.to, cupNow, clamp(after * 4)), up: -r * 1.6 * clamp(after * 4) }
    // Dwa coraz niższe odbicia.
    const up = after < 0.6 ? Math.sin((after / 0.6) * Math.PI) * 0.11 : Math.sin(((after - 0.6) / 0.4) * Math.PI) * 0.04
    return { at: mix(flight.to, bounce(flight.to, cupNow, r, flight.from), after), up }
  }

  const close = score !== null && miss(flight!.to, cupNow) < r + 0.07
  const text =
    score === null
      ? flight
        ? ''
        : golden
          ? 'Złoty kubek: ×2!'
          : fire
            ? 'Piłka w ogniu!'
            : 'Pstryknij w górę'
      : hit
        ? row > 1
          ? `Seria ×${row}!`
          : 'Trafiony!'
        : close
          ? 'O włos!'
          : 'Pudło'

  const mood: Mood = score !== null ? (hit ? 'happy' : 'hit') : flight ? 'scared' : held ? 'effort' : 'ok'
  // Kibic po lewej trzyma z graczem, ten po prawej czeka na pudło.
  const cheer: Mood[] = score !== null ? (hit ? ['happy', 'hit'] : ['scared', 'happy']) : flight ? ['scared', 'scared'] : ['ok', 'ok']

  const ball = <Ball {...ballAt(progress)} color={me.bg} fire={fire} shadow={!hit} sunk={hit ? clamp(after * 4) : 0} spin={progress * 540} />

  return (
    <div className={css.game} {...touch}>
      <div className={css.space}>
        <div ref={field} className={css.field}>
          {/* Bar i stół na osobnych, nieruchomych warstwach: lot piłki nie każe rysować ich od nowa. */}
          <svg className={`${css.svg} ${css.still}`} viewBox="0 0 100 160" aria-hidden="true">
            <Room />
          </svg>
          {fans.map((fan, i) => (
            <div key={fan.bg} className={css.fan} style={{ left: `${63 + i * 19}%` }}>
              <Postac bg={fan.bg} ink={fan.ink} mood={cheer[i]} />
            </div>
          ))}
          <svg className={`${css.svg} ${css.still}`} viewBox="0 0 100 160" aria-hidden="true">
            <Table team={me.bg} />
          </svg>
          <div className={`${css.dusk} ${golden ? css.on : ''}`} />
          <div className={css.me}>
            <Postac bg={me.bg} ink={me.ink} mood={mood} />
          </div>
          <svg className={css.svg} viewBox="0 0 100 160" aria-hidden="true">
            {scores.length === 0 && !flight && !held && <Hint />}
            {/* Rzut za kubek leży za nim, trafiona piłka tonie w środku, a reszta jest przed kubkiem. */}
            {flight && !hit && progress === 1 && flight.to.y < cupNow.y && ball}
            <Cup key={scores.length} at={cupNow} r={r} golden={golden} hit={hit}>
              {hit && ball}
            </Cup>
            {flight && progress > 0 && progress < 1 &&
              [0.2, 0.15, 0.1, 0.05].map((back, i) => {
                const { at, up } = ballAt(Math.max(0, progress - back))
                return (
                  <circle
                    key={back}
                    cx={at.x * 100}
                    cy={(at.y - up) * 100}
                    r={2 + i}
                    fill={fire ? ['#d92b12', '#f25a12', '#f29a1f', '#ffc928'][i] : '#fff'}
                    opacity={fire ? 0.9 : 0.2 + i * 0.12}
                  />
                )
              })}
            {!hit && !(flight && progress === 1 && flight.to.y < cupNow.y) && ball}
            {score !== null && (
              <text className={css.gain} x={Math.max(16, Math.min(84, cupNow.x * 100))} y={Math.max(16, (cupNow.y - r) * 100 - 6)}>
                +{gains(all).at(-1)}
              </text>
            )}
          </svg>
        </div>
      </div>
      <Tabliczka label="">
        <Marks scores={all} current={scores.length} />
        <span key={total(all)} className={css.pop}>
          {total(all)}
        </span>
      </Tabliczka>
      <div data-testid="rzut-text" className={css.text}>
        {text !== '' &&
          (score !== null || golden || fire ? (
            <Okrzyk key={text} ton={score === null ? 'ok' : hit ? 'good' : close ? 'ok' : 'bad'} znika={score === null}>
              {score === null ? <small>{text}</small> : text}
            </Okrzyk>
          ) : (
            scores.length === 0 && <Podpowiedz>{text}</Podpowiedz>
          ))}
      </div>
    </div>
  )
}
