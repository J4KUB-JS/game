import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { LIMIT_MS, MAX_STREAK, REGROW_FROM, drop, mugs, newRun, position, speed, type Mug, type Run } from './logic.ts'
import { sound, unlock } from './sound.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import { Lada, Tlo, Winda } from './Tlo.tsx'
import css from './wieza.module.css'

/** Lot kufla. W tym czasie przypadkowe drugie stuknięcie nic nie robi. */
const FALL_MS = 180
const FINALE_MS = 1000
const HURRY_MS = 5000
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
  const [dropX, setDropX] = useState(0)
  const [touch, setTouch] = useState<{ n: number; x: number; y: number } | null>(null)
  const [hurry, setHurry] = useState(false)
  const mover = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLDivElement>(null)
  const start = useRef(0)
  const timeUp = useRef(false)

  const { tower, streak, score, last } = run
  const placed = tower.length - 1
  const top = tower[placed]!
  const { fromRight, gold } = next(placed)
  const over = phase === 'miss' || phase === 'end'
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
      const after = drop(run, dropX, gold)
      setRun(after)
      celebrate(after)
      setPhase(!after.last!.mug ? 'miss' : timeUp.current ? 'end' : 'move')
    }, FALL_MS)
    return () => clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (!over) return
    if (phase === 'end') sound.finale()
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
        if (played.current) setPhase((now) => (now === 'move' ? 'end' : now))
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
    setTouch({ n: placed, x: event.clientX - box.left, y: event.clientY - box.top })
    setDropX(where())
    setPhase('fall')
  }

  const narrow = last?.mug && !last.perfect && last.mug.width < last.cut!.width
  const text =
    phase === 'miss'
      ? 'Pudło!'
      : phase === 'end'
        ? 'Koniec!'
        : !last
          ? 'Stuknij!'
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
  const moving = { x: phase === 'move' ? (fromRight ? 100 - top.width : 0) : dropX, width: top.width }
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
                : `${css.mug} ${css.landed} ${next(level - 1).gold ? css.gold : ''}`
            const color = level === 0 ? ({ '--keg': me.bg } as CSSProperties) : {}
            return <div key={level} data-level={level} className={look} style={{ ...place(mug, level), ...color }} />
          })}
          {last?.mug && last.cut && (
            <div key={`cut${placed}`} className={`${css.mug} ${css.cut} ${last.gold ? css.gold : ''}`} style={place(last.cut, placed)} />
          )}
          {last?.mug && (
            <div key={`fx${placed}`} className={css.effects} style={middle}>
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
          {phase === 'fall' && <div className={css.beam} style={place(moving, placed + 1)} />}
          {phase !== 'end' && (
            <div
              key={`mover${placed}`}
              ref={mover}
              data-testid="wieza-mover"
              className={`${css.mug} ${gold ? css.gold : ''} ${phase === 'fall' ? css.fall : phase === 'miss' ? css.miss : ''}`}
              style={{ ...place(moving, tower.length + 1.4), left: 0, translate: `${moving.x}cqw` }}
            />
          )}
        </div>
        <div className={css.me}>
          <div key={last?.perfect ? `jump${placed}` : 'me'} className={last?.perfect ? css.jump : ''}>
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
              <Okrzyk key={`text${placed}${over}`} ton={ton} znika={!over}>
                {text}
              </Okrzyk>
            </div>
          )
        )}
      </div>
      {streak >= REGROW_FROM && !over && (
        <p key={`grow${placed}`} className={css.grow}>
          Kufel rośnie!
        </p>
      )}
      {/* Ślad pod palcem: jeden na kufel, bo tylko jedno stuknięcie się liczy. */}
      {touch && <div key={touch.n} className={css.touch} style={{ left: touch.x, top: touch.y }} />}
    </div>
  )
}
