import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Tasma } from '../../src/shared/tasma.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import type { Mood } from '../wspolne/Postac.tsx'
import { Scena, type SceneHandle } from './Scena.tsx'
import { LANDING_POINTS, RIDE_MS, STEP_MS, advance, distance, makeTerrain, score, slopeAt, startRide, type Pedals, type Ride, type Terrain } from './logic.ts'
import { between, toFrame, type Frame } from './podglad.ts'
import css from './gorki.module.css'

type Side = keyof Pedals
/** Po tylu metrach gracz umie już ruszyć i podpowiedź znika. */
const LEARNED = 8
const HAPPY_MS = 900
const CLEAN = ['Czysto!', 'Gładko!', 'Miodzio!']

const moodOf = (ride: Ride, pedals: Pedals, slope: number, happy: boolean): Mood =>
  ride.crash > 0 ? 'hit' : happy ? 'happy' : ride.air > 0.25 ? 'scared' : pedals.gas && slope > 0.25 ? 'effort' : 'ok'

const IDLE: Pedals = { gas: false, brake: false }

export function View(props: ViewProps) {
  return props.frame === undefined ? <Gra {...props} /> : <Podglad {...props} />
}

function Gra({ me, difficulty, handicap, seed, finish, share }: ViewProps) {
  const [terrain] = useState(() => makeTerrain(seed, difficulty))
  const [pressed, setPressed] = useState(IDLE)
  const screen = useScreen(terrain)
  const ride = useRef<Ride>(null!)
  ride.current ??= startRide(terrain)
  const start = useRef(0)
  /** Każdy palec trzyma własny pedał, więc oba działają naraz. */
  const fingers = useRef(new Map<number, Side>())
  const pedals = useRef(IDLE)

  const catchUp = (ms: number) => {
    ride.current = advance(ride.current, ms, pedals.current, terrain, handicap)
  }

  useEffect(() => {
    start.current = performance.now()
    let frame = requestAnimationFrame(function draw() {
      const ms = Math.min(performance.now() - start.current, RIDE_MS)
      catchUp(ms)
      const now = ride.current
      screen.show(now, pedals.current, ms, Math.max(0, ms - now.steps * STEP_MS) / 1000)
      share?.(toFrame(now, pedals.current))
      frame = requestAnimationFrame(draw)
    })
    const end = setTimeout(() => {
      catchUp(RIDE_MS)
      finish(score(ride.current))
    }, RIDE_MS)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(end)
    }
  }, [])

  /** Najpierw dolicz jazdę ze starymi pedałami, dopiero potem je zmień. */
  function update() {
    const sides = [...fingers.current.values()]
    catchUp(performance.now() - start.current)
    pedals.current = { gas: sides.includes('gas'), brake: sides.includes('brake') }
    setPressed(pedals.current)
  }
  function press(event: PointerEvent<HTMLDivElement>) {
    const right = event.nativeEvent.offsetX / event.currentTarget.clientWidth > 0.5
    event.currentTarget.setPointerCapture(event.pointerId)
    fingers.current.set(event.pointerId, right ? 'gas' : 'brake')
    update()
  }
  function release(event: PointerEvent) {
    if (fingers.current.delete(event.pointerId)) update()
  }

  return (
    <div
      className={css.game}
      data-testid="gorki-pole"
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Ekran me={me} terrain={terrain} screen={screen} pressed={pressed} />
    </div>
  )
}

/** Ekran widza: jazda z obrazów, wygładzona między nimi. */
function Podglad({ me, difficulty, seed, frame }: ViewProps) {
  const [terrain] = useState(() => makeTerrain(seed, difficulty))
  const [tasma] = useState(() => new Tasma<Frame>())
  const [pressed, setPressed] = useState(IDLE)
  const screen = useScreen(terrain)

  useEffect(() => {
    if (frame) tasma.push(frame as Frame)
  }, [frame])

  useEffect(() => {
    let shown: Frame | undefined
    let request = requestAnimationFrame(function draw() {
      const now = tasma.play(performance.now())
      if (now) {
        const { from, to, t } = now
        screen.show(between(from.ride, to.ride, t), from, from.ms + (to.ms - from.ms) * t, 0)
        if (from !== shown) setPressed((last) => (last.gas === from.gas && last.brake === from.brake ? last : from))
        shown = from
      }
      request = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(request)
  }, [])

  return (
    <div className={css.game}>
      <Ekran me={me} terrain={terrain} screen={screen} pressed={pressed} />
    </div>
  )
}

/** To, co na ekranie wynika z samej jazdy: scena, metry, mina i okrzyki. */
function useScreen(terrain: Terrain) {
  const [mood, setMood] = useState<Mood>('ok')
  const [learned, setLearned] = useState(false)
  const [shout, setShout] = useState<{ key: string; ton: Ton; text: string } | null>(null)
  const scene = useRef<SceneHandle>(null)
  const meters = useRef<HTMLSpanElement>(null)
  const seen = useRef<Ride>(null)
  const happyUntil = useRef(0)

  /** Jedna klatka: `ms` to czas jazdy, a `ahead` sekundy od ostatniego kroku fizyki. */
  function show(now: Ride, pedals: Pedals, ms: number, ahead: number) {
    const last = seen.current ?? now
    seen.current = now
    scene.current?.draw(now, ahead)
    if (meters.current) meters.current.textContent = `${Math.floor(score(now))} m`
    if (now.crashes > last.crashes) setShout({ key: `d${now.crashes}`, ton: 'bad', text: 'Dachowanie!' })
    else if (now.landings > last.landings) {
      happyUntil.current = ms + HAPPY_MS
      setShout({ key: `l${now.landings}`, ton: 'good', text: `${CLEAN[now.landings % CLEAN.length]} +${LANDING_POINTS}` })
    }
    if (now.caps.length > last.caps.length) happyUntil.current = ms + HAPPY_MS
    if (distance(now) > LEARNED) setLearned(true)
    setMood(moodOf(now, pedals, slopeAt(terrain, now.x), ms < happyUntil.current))
  }

  return { show, scene, meters, mood, learned, shout }
}

interface EkranProps {
  me: ViewProps['me']
  terrain: Terrain
  screen: ReturnType<typeof useScreen>
  pressed: Pedals
}

/** Cały rysunek gry, ten sam dla grającego i dla widza. */
const Ekran = ({ me, terrain, screen: { scene, meters, mood, learned, shout }, pressed }: EkranProps) => (
  <>
    <Scena ref={scene} terrain={terrain} bg={me.bg} ink={me.ink} mood={mood} />
    <Tabliczka label="Trasa">
      <span ref={meters}>0 m</span>
    </Tabliczka>
    {shout && (
      <Okrzyk key={shout.key} ton={shout.ton} znika>
        {shout.text}
      </Okrzyk>
    )}
    <div className={css.hint}>{!learned && <Podpowiedz>Trzymaj gaz!</Podpowiedz>}</div>
    <Pedal side="brake" down={pressed.brake} />
    <Pedal side="gas" down={pressed.gas} />
  </>
)

/** Sam rysunek. Dotyk łapie całe pole: lewa połowa to hamulec, prawa to gaz. */
const Pedal = ({ side, down }: { side: Side; down: boolean }) => (
  <div className={`${css.pedal} ${css[side]} ${down ? css.down : ''}`}>
    <i />
    <div className={css.plate}>
      <svg viewBox="0 0 140 92" preserveAspectRatio="none" aria-hidden="true">
        <rect className={css.rubber} x="0" y="0" width="140" height="92" />
        <path className={css.shade} d="M0 74h140v18H0z" />
        {[14, 30, 46].map((y) => (
          <g key={y}>
            <rect className={css.rib} x="18" y={y} width="104" height="9" rx="4.5" />
            <rect className={css.ribLight} x="22" y={y} width="96" height="3" rx="1.5" />
          </g>
        ))}
      </svg>
      <span>{side === 'gas' ? 'Gaz' : 'Hamulec'}</span>
    </div>
  </div>
)
