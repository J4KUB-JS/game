import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { HURRY_MS, LIMIT_MS, MAX_STREAK, REGROW_FROM, drop, mugs, newRun, position, speed, type Mug, type Run } from './logic.ts'
import { sound, unlock } from './sound.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import { Lada, Tlo, Winda } from './Tlo.tsx'
import css from './wieza.module.css'

/** Lot kufla. W tym czasie przypadkowe drugie stuknięcie nic nie robi. */
const FALL_MS = 180
const FINALE_MS = 1000
/** Tyle po pudle rusza następny kufel. */
const MISS_MS = 750
/** Od tylu poziomów kamera jedzie w górę razem z wieżą. */
const VISIBLE = 3
/** Wyżej jest już tylko niebo, więc tło przestaje się przesuwać. */
const SKY_LIMIT = 22
const PRAISE = ['Idealnie!', 'Pięknie!', 'Mistrz!', 'Szaleństwo!', 'Legenda!']

const place = ({ x, width }: Mug, level: number) =>
  ({ left: `${x}cqw`, width: `${width}cqw`, '--level': level }) as CSSProperties

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function View({ me, difficulty, handicap, seed, finish }: ViewProps) {
  const [next] = useState(() => mugs(seed))
  const [run, setRun] = useState<Run>(() => newRun(handicap))
  const [phase, setPhase] = useState<'move' | 'fall' | 'miss' | 'end'>('move')
  /** Upuszczony kufel: gdzie, na jakim poziomie i czy złoty. */
  const [dropped, setDropped] = useState({ x: 0, width: 0, level: 0, gold: false })
  const [touch, setTouch] = useState<{ n: number; x: number; y: number } | null>(null)
  const [hurry, setHurry] = useState(false)
  const mover = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLDivElement>(null)
  const start = useRef(0)
  const timeUp = useRef(false)

  const { tower, streak, score, last, drops } = run
  const placed = tower.length - 1
  const top = tower[placed]!
  const { fromRight } = next(placed)
  const gold = hurry || next(placed).gold
  const over = phase === 'end'
  const where = () => position(performance.now() - start.current, top.width, speed(difficulty, placed), fromRight)

  // Pozycję liczymy z czasu, a nie z liczby klatek, i wpisujemy wprost do elementu, bez renderowania.
  useEffect(() => {
    if (phase !== 'move') return
    start.current = performance.now()
    let frame = requestAnimationFrame(function draw() {
      if (mover.current) mover.current.style.translate = `${where()}cqw`
      frame = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(frame)
  }, [phase])

  useEffect(() => {
    if (phase !== 'fall') return
    const timer = setTimeout(() => {
      const after = drop(run, dropped.x, dropped.gold)
      setRun(after)
      celebrate(after)
      setPhase(timeUp.current ? 'end' : after.last!.mug ? 'move' : 'miss')
    }, FALL_MS)
    return () => clearTimeout(timer)
  }, [phase])

  // Pudło boli, ale gra toczy się dalej.
  useEffect(() => {
    if (phase !== 'miss') return
    const timer = setTimeout(() => setPhase('move'), MISS_MS)
    return () => clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (!over) return
    sound.finale()
    const timer = setTimeout(() => finish(score), FINALE_MS)
    return () => clearTimeout(timer)
  }, [over])

  // Koniec czasu: kto stawiał kufle, ma finał i wynik. Kto nic nie zrobił, zostaje bez wyniku.
  const played = useRef(false)
  useEffect(() => {
    const timers = [setTimeout(() => setHurry(true), LIMIT_MS - HURRY_MS)]
    for (let ms = HURRY_MS; ms > 0; ms -= 1000) timers.push(setTimeout(sound.tick, LIMIT_MS - ms))
    timers.push(
      setTimeout(() => {
        timeUp.current = true
        // Kufel w locie jeszcze się liczy.
        if (played.current) setPhase((now) => (now === 'fall' ? now : 'end'))
      }, LIMIT_MS),
    )
    return () => timers.forEach(clearTimeout)
  }, [])

  function celebrate({ last, streak }: Run) {
    if (!last) return
    if (!last.mug) sound.miss()
    else sound.thud()
    if (last.perfect) sound.perfect(streak)
    if (last.mug && last.gold) sound.gold()
    // Wibracje ma tylko Android.
    navigator.vibrate?.(!last.mug ? [60, 40, 120] : last.perfect ? [15, 30, 25] : 12)
    if (calm()) return
    const power = !last.mug ? 12 : last.perfect ? 3 + Math.min(streak, MAX_STREAK) : 2
    field.current?.animate?.(
      [
        { transform: 'none' },
        { transform: `translate(${power / 2}px, ${power}px) scale(${last.perfect ? 1 + power / 250 : 1})` },
        { transform: `translate(${-power / 2}px, ${-power / 2}px)` },
        { transform: 'none' },
      ],
      { duration: last.mug ? 200 : 380, easing: 'ease-out' },
    )
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (phase !== 'move') return
    played.current = true
    const box = event.currentTarget.getBoundingClientRect()
    setTouch({ n: drops, x: event.clientX - box.left, y: event.clientY - box.top })
    setDropped({ x: where(), width: top.width, level: tower.length + 1.4, gold })
    setPhase('fall')
  }

  const narrow = last?.mug && !last.perfect && last.mug.width < last.cut!.width
  const text =
    phase === 'end'
      ? 'Koniec!'
      : !last
        ? 'Stuknij!'
        : !last.mug
          ? last.fallen.length
            ? `Pudło! ${last.gained}`
            : 'Pudło!'
          : last.perfect
            ? PRAISE[Math.min(streak, PRAISE.length) - 1]
            : narrow
              ? 'O włos!'
              : last.gold
                ? 'Złoty!'
                : ''
  const ton: Ton = phase === 'miss' ? 'bad' : phase === 'end' || last?.perfect ? 'good' : 'ok'
  const camera = Math.max(0, placed - VISIBLE)
  const mood: Mood =
    phase === 'miss' ? 'hit' : phase === 'end' || last?.perfect ? 'happy' : phase === 'fall' || narrow ? 'scared' : 'ok'
  const flying = phase === 'fall' || phase === 'miss'
  const moving = flying ? dropped : { x: fromRight ? 100 - top.width : 0, width: top.width }
  const shiny = flying ? dropped.gold : gold
  const middle = { left: `${top.x + top.width / 2}cqw`, '--level': placed } as CSSProperties
  const burst = !last?.mug ? 0 : last.gold ? 18 : last.perfect ? 8 + 2 * Math.min(streak, MAX_STREAK) : 4

  return (
    <div className={`${css.game} ${hurry && !over ? css.hurry : ''}`} onPointerDown={press} onPointerUp={unlock}>
      <div ref={field} className={css.field}>
        <div className={css.backdrop} style={{ '--camera': Math.min(camera, SKY_LIMIT) } as CSSProperties}>
          <Tlo />
        </div>
        {/* Drobinki w świetle lamp, wyżej świecą jak gwiazdy. */}
        <div className={css.motes}>
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37 + 8) % 100}%`, top: `${(i * 23 + 6) % 74}%`, animationDelay: `${-i * 0.7}s` }} />
          ))}
        </div>
        <div className={css.me}>
          <Winda part="liny" />
        </div>
        <div className={css.world} style={{ '--camera': camera } as CSSProperties}>
          <Lada />
          {tower.map((mug, level) => {
            const look =
              level === 0
                ? css.keg
                : `${css.mug} ${css.landed} ${mug.gold ? css.gold : ''}`
            const color = level === 0 ? ({ '--keg': me.bg } as CSSProperties) : {}
            return <div key={level} data-level={level} className={look} style={{ ...place(mug, level), ...color }} />
          })}
          {last?.mug && last.cut && (
            <div key={`cut${drops}`} className={`${css.mug} ${css.cut} ${last.gold ? css.gold : ''}`} style={place(last.cut, placed)} />
          )}
          {last?.mug && (
            <div key={`fx${drops}`} className={css.effects} style={middle}>
              {last.perfect && <i className={css.ring} />}
              {Array.from({ length: burst }, (_, i) => {
                const angle = (i / burst) * 2 * Math.PI
                const far = 16 + (i % 3) * 8
                const style = { '--dx': `${Math.cos(angle) * far}cqw`, '--dy': `${Math.sin(angle) * far}cqw` }
                return <i key={i} className={last.gold ? css.spark : css.foam} style={style as CSSProperties} />
              })}
              <b className={css.gain}>+{last.gained}</b>
            </div>
          )}
          {phase === 'miss' &&
            last?.fallen.map((mug, i) => (
              <div
                key={`fallen${drops}-${i}`}
                className={`${css.mug} ${css.fallen} ${mug.gold ? css.gold : ''}`}
                style={{ ...place(mug, tower.length + i), '--side': i % 2 ? 1 : -1 } as CSSProperties}
              />
            ))}
          {phase === 'fall' && <div className={css.beam} style={place(dropped, placed + 1)} />}
          {phase !== 'end' && (
            <div
              key={`mover${drops}${phase === 'miss'}`}
              ref={mover}
              data-testid="wieza-mover"
              className={`${css.mug} ${shiny ? css.gold : ''} ${phase === 'fall' ? css.fall : phase === 'miss' ? css.miss : ''}`}
              style={{ ...place(moving, flying ? dropped.level : tower.length + 1.4), left: 0, translate: `${moving.x}cqw` }}
            />
          )}
        </div>
        <div className={css.me}>
          <div key={last?.perfect ? `jump${drops}` : 'me'} className={last?.perfect ? css.jump : ''}>
            <Postac bg={me.bg} ink={me.ink} mood={mood} />
          </div>
          <Winda part="skrzynka" />
        </div>
        {phase === 'end' && (
          <div className={css.confetti}>
            {Array.from({ length: 36 }, (_, i) => (
              <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 50}ms` }} />
            ))}
          </div>
        )}
      </div>
      <Tabliczka label="Punkty">
        <span key={`score${score}`} className={css.score} data-testid="wieza-score">
          {score}
        </span>
        <span className={css.streak} role="img" aria-label={`Seria: ${streak}`}>
          {Array.from({ length: MAX_STREAK }, (_, i) => (
            <i key={i} className={i < streak ? css.lit : ''} />
          ))}
        </span>
      </Tabliczka>
      <div data-testid="wieza-text">
        {!last && !over ? (
          <Podpowiedz>{text}</Podpowiedz>
        ) : (
          text && (
            <div className={over ? '' : css.shout}>
              <Okrzyk key={`text${drops}${over}`} ton={ton} znika={!over}>
                {text}
              </Okrzyk>
            </div>
          )
        )}
      </div>
      {hurry && !over && <p className={css.grow}>Złota końcówka: x2!</p>}
      {streak >= REGROW_FROM && !over && !hurry && (
        <p key={`grow${drops}`} className={css.grow}>
          Kufel rośnie!
        </p>
      )}
      {/* Ślad pod palcem: jeden na kufel, bo tylko jedno stuknięcie się liczy. */}
      {touch && <div key={touch.n} className={css.touch} style={{ left: touch.x, top: touch.y }} />}
    </div>
  )
}
