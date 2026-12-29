import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Tasma } from '../../src/shared/tasma.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import type { Mood } from '../wspolne/Postac.tsx'
import { Floor, HEIGHT, Scene, WIDTH, splash, spot, type Drop, type Gain } from './Scene.tsx'
import { FAIL, WIN, burst, buzz, play, rising, shake, unlock } from './efekty.ts'
import { GAME_MS, LIMIT_MS, START, STEP_MS, drag, edge, idle, isBill, step, sway, tips, type Tray, type Vector } from './logic.ts'
import { between, toFrame, type Frame } from './podglad.ts'
import css from './taca.module.css'

const PAUSE_MS = 1000
/** Po zablokowaniu telefonu gra rusza dalej, zamiast nadrabiać cały czas naraz. */
const MAX_FRAME_MS = 100
/** Tyle pikseli od miejsca dotknięcia to pełny przechył. */
const REACH_PX = 60
/** Ostatnie sekundy gra odlicza, bo pasek czasu ma zapas i nie pokazuje jej końca. */
const LAST_S = 5
const NOTE_MS = 800

interface Grip {
  id: number
  from: Vector
  push: Vector
}

const ZERO: Vector = { x: 0, y: 0 }

export function View(props: ViewProps) {
  return props.frame === undefined ? <Gra {...props} /> : <Podglad {...props} />
}

function Gra({ me, difficulty, handicap, seed, finish, share }: ViewProps) {
  /** Drążek na ekranie. Rysuje się razem z tacą, a steruje `grip`, który zna każdy ruch palca od razu. */
  const [stick, setStick] = useState<Grip | null>(null)
  const screen = useScreen(seed, true)
  const { list, tray, setTray, react, pop, timers } = screen
  const grip = useRef<Grip | null>(null)
  /** Rozmiar pola z chwili dotknięcia, żeby widz dostał drążek w ułamkach ekranu. */
  const field = useRef({ w: 1, h: 1 })
  /** Wszystkie palce na ekranie i miejsca, w których ich dotknięcie się zaczęło. */
  const fingers = useRef(new Map<number, Vector>())
  const touched = useRef(false)
  const over = tray.ms >= GAME_MS

  useEffect(() => {
    const shakes = sway(seed)
    let now = START
    let last = performance.now()
    let left = 0

    function hide() {
      if (!document.hidden) return
      fingers.current.clear()
      grip.current = null
    }
    document.addEventListener('visibilitychange', hide)
    // Długo zgaszony ekran nie zabiera punktów, które gracz już ma. Szkielet liczy pierwsze `finish`.
    const limit = setTimeout(() => finish(now.score), LIMIT_MS)

    let frame = requestAnimationFrame(function draw() {
      const time = performance.now()
      left += Math.min(MAX_FRAME_MS, time - last)
      last = time
      while (left >= STEP_MS && now.ms < GAME_MS) {
        const before = now
        const push = grip.current?.push ?? ZERO
        now = touched.current ? step(now, push, shakes(now.ms), list, difficulty, handicap) : idle(now, shakes(now.ms), difficulty)
        left -= STEP_MS
        react(before, now)
      }
      setTray(now)
      setStick(grip.current)
      const held = grip.current
      const { w, h } = field.current
      share?.(toFrame(now, touched.current, held && { from: { x: held.from.x / w, y: held.from.y / h }, push: held.push }))
      if (now.ms < GAME_MS) frame = requestAnimationFrame(draw)
      else {
        play([...WIN, 1319], 90)
        pop({ x: 180, y: 220 }, 50, ['#ffc928', '#fff', me.bg, '#37c46b'])
        timers.current.push(setTimeout(() => finish(now.score), PAUSE_MS))
      }
    })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(limit)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])

  // offsetX jest w układzie gry, więc sterowanie zgadza się z obrazem także pod Lustrem.
  const place = (event: PointerEvent): Vector => ({ x: event.nativeEvent.offsetX, y: event.nativeEvent.offsetY })

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (over) return
    // Pierwszy palec na pustym ekranie: jeśli gra pamięta jakiś inny, to system zgubił jego puszczenie.
    if (event.isPrimary) {
      fingers.current.clear()
      grip.current = null
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    touched.current = true
    field.current = { w: event.currentTarget.clientWidth, h: event.currentTarget.clientHeight }
    const from = place(event)
    fingers.current.set(event.pointerId, from)
    grip.current ??= { id: event.pointerId, from, push: ZERO }
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== grip.current?.id) return
    grip.current = { id: event.pointerId, ...drag(grip.current.from, place(event), REACH_PX) }
  }
  function release(event: PointerEvent) {
    // Przy dotyku przeglądarka może włączyć dźwięk dopiero po puszczeniu palca.
    unlock()
    fingers.current.delete(event.pointerId)
    if (event.pointerId !== grip.current?.id) return
    // Przy zmianie kciuka drugi często ląduje, zanim pierwszy się uniesie. Wtedy to on przejmuje drążek.
    const [next] = fingers.current
    grip.current = next ? { id: next[0], from: next[1], push: ZERO } : null
  }

  return (
    <div className={css.game} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <Ekran me={me} handicap={handicap} screen={screen} touched={touched.current} stick={stick && { left: stick.from.x, top: stick.from.y, push: stick.push }} />
    </div>
  )
}

/** Ekran widza: taca z obrazów, wygładzona między nimi. Bez dźwięku i wibracji, bo to nie jego gra. */
function Podglad({ me, handicap, seed, frame }: ViewProps) {
  const [tasma] = useState(() => new Tasma<Frame>())
  const [shown, setShown] = useState(frame as Frame | null)
  const screen = useScreen(seed, false)

  useEffect(() => {
    if (frame) tasma.push(frame as Frame)
  }, [frame])

  useEffect(() => {
    let before: Tray | undefined
    let request = requestAnimationFrame(function draw() {
      const now = tasma.play(performance.now())
      if (now) {
        const tray = between(now.from.tray, now.to.tray, now.t)
        if (before) screen.react(before, tray)
        before = tray
        screen.setTray(tray)
        setShown(now.from)
      }
      request = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(request)
  }, [])

  const stick = shown?.stick
  return (
    <div className={css.game}>
      <Ekran
        me={me}
        handicap={handicap}
        screen={screen}
        touched={shown?.touched ?? false}
        stick={stick ? { left: `${stick.from.x * 100}%`, top: `${stick.from.y * 100}%`, push: stick.push } : null}
      />
    </div>
  )
}

/** To, co na ekranie wynika z samej tacy: napiwki, napisy, konfetti i upadki. */
function useScreen(seed: number, loud: boolean) {
  const [list] = useState(() => tips(seed))
  const [tray, setTray] = useState(START)
  const [gain, setGain] = useState<Gain | null>(null)
  /** Krótki napis za coś, co się właśnie stało, i czas gry, do którego wisi. */
  const [note, setNote] = useState({ text: '', until: 0 })
  const [drop, setDrop] = useState<Drop | null>(null)
  const board = useRef<HTMLDivElement>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const sound: typeof play = (...notes) => loud && play(...notes)
  const vibrate: typeof buzz = (pattern) => loud && buzz(pattern)

  /** Ile pikseli ma jednostka rysunku, który jest wpasowany w środek pola. */
  function fit() {
    const { clientWidth: w, clientHeight: h } = board.current!
    return { w, h, scale: Math.min(w / WIDTH, h / HEIGHT) }
  }
  /** Konfetti w punkcie rysunku. */
  function pop(at: Vector, count: number, colors: string[]) {
    const { w, h, scale } = fit()
    burst(board.current, 50 + (((at.x - WIDTH / 2) * scale) / w) * 100, 50 + (((at.y - HEIGHT / 2) * scale) / h) * 100, count, colors)
  }

  /** Co stało się między dwiema tacami: dźwięki, konfetti, napisy i upadek kufla. */
  function react(before: Tray, now: Tray) {
    if (now.tip > before.tip) {
      const at = spot(list[before.tip % list.length]!, now.tilt)
      const bill = isBill(before.tip)
      const glass = spot(now.at, now.tilt)
      const { w, h, scale } = fit()
      const top = (px: number) => HEIGHT / 2 + (px - h / 2) / scale
      // Napis staje nad pianą, a gdy brakuje tam miejsca pod sumą, obok kufla, po stronie bez ucha.
      const free = Math.min(at.y, glass.y) - 92
      const tight = free < top(66) + 30
      const label = tight ? { x: glass.x - 72, y: Math.max(top(66) + 30, glass.y - 40) } : { x: glass.x, y: free }
      label.x = Math.max(50, Math.min(310, label.x))
      setGain({ id: now.tip, at, sum: { x: WIDTH / 2 + (56 - w / 2) / scale, y: top(32) }, label, bill, text: `+${now.score - before.score}` })
      sound(bill ? WIN : [rising(before.streak), rising(before.streak + 2)], 55)
      vibrate(bill ? [30, 30, 60] : 18)
      pop(at, bill ? 34 : Math.min(20, 7 + now.streak), bill ? ['#37c46b', '#ffc928', '#fff'] : ['#ffc928', '#fff'])
    }
    if (now.falls > before.falls) {
      const fallen: Drop = { id: now.falls, at: before.at, v: before.v, tilt: before.tilt }
      setDrop(fallen)
      sound([700, 520, 380, 260], 80, 'sine')
      timers.current.push(
        setTimeout(() => {
          sound([2637, 1976, 3136, 1568], 35, 'square')
          sound(FAIL, 100)
          vibrate([90, 40, 50])
          shake(board.current)
          pop(splash(fallen), 26, ['#fff', '#f29a1f'])
        }, 380),
      )
    }
    if (now.down === 0 && before.down > 0) sound([392, 523], 60)
    // Brzeg czuć w palcach, a ucieczka znad niego dostaje pochwałę.
    if (now.risk && !before.risk) vibrate(12)
    if (now.saves > before.saves) {
      sound([587, 880], 60, 'sine')
      setNote({ text: 'Uff!', until: now.ms + NOTE_MS })
    }
    const seconds = Math.ceil((GAME_MS - now.ms) / 1000)
    if (seconds > 0 && seconds <= LAST_S && seconds < Math.ceil((GAME_MS - before.ms) / 1000)) sound([seconds === 1 ? 1175 : 880], 0, 'square')
  }
  return { list, tray, setTray, gain, note, drop, board, timers, react, pop }
}

interface EkranProps {
  me: ViewProps['me']
  handicap: number
  screen: ReturnType<typeof useScreen>
  touched: boolean
  stick: { left: number | string; top: number | string; push: Vector } | null
}

/** Cały rysunek gry, ten sam dla grającego i dla widza. */
function Ekran({ me, handicap, screen: { list, tray, gain, note, drop, board }, touched, stick }: EkranProps) {
  const over = tray.ms >= GAME_MS
  const left = Math.ceil((GAME_MS - tray.ms) / 1000)
  const [text, ton]: [string, Ton] = over
    ? ['Koniec zmiany!', 'ok']
    : tray.down > 0
      ? ['Brzdęk!', 'bad']
      : !touched
        ? ['', 'ok']
        : left <= LAST_S
          ? [`Jeszcze ${left}!`, 'ok']
          : tray.ms < note.until && !tray.risk
            ? [note.text, 'good']
            : isBill(tray.tip)
              ? ['Banknot: ×3!', 'ok']
              : tray.streak >= 3
                ? [`Seria ×${tray.streak}!`, 'good']
                : ['', 'ok']
  const hint = over || tray.down > 0 || tray.tip > 0 ? '' : touched ? 'Zbieraj napiwki' : 'Przeciągnij palcem'
  const mood: Mood = over ? 'happy' : tray.down > 0 ? 'hit' : tray.risk ? 'scared' : tray.streak >= 3 ? 'happy' : stick ? 'effort' : 'ok'

  return (
    <>
      <div ref={board} className={css.board}>
        <Floor still={over} />
        <Scene tray={tray} size={edge(handicap)} tip={list[tray.tip % list.length]!} me={me} mood={mood} drop={drop} gain={gain} />
      </div>
      <Tabliczka label="Napiwki">
        <span key={tray.score} className={`${css.pop} ${tray.streak >= 3 ? css.hot : ''}`} data-testid="taca-suma">
          {tray.score}
        </span>
      </Tabliczka>
      <div data-testid="taca-text">
        {text && (
          <div className={css.krzyk}>
            <Okrzyk key={text} ton={ton} znika={!over}>
              {text}
            </Okrzyk>
          </div>
        )}
        {hint && <Podpowiedz key={hint}>{hint}</Podpowiedz>}
      </div>
      {!touched && (
        <svg className={css.finger} viewBox="0 0 60 80" aria-hidden="true">
          <path d="M20 78Q4 60 6 48q8-4 14 6V12q0-8 8-8t8 8v26q18 0 20 12 0 16-8 28Z" fill="#fff" stroke="var(--ink)" strokeWidth="5" strokeLinejoin="round" />
        </svg>
      )}
      {stick && !over && (
        <div className={css.stick} style={{ left: stick.left, top: stick.top }}>
          <div className={css.thumb} style={{ transform: `translate(${stick.push.x * REACH_PX}px, ${stick.push.y * REACH_PX}px)` }} />
        </div>
      )}
    </>
  )
}
