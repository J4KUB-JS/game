import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { LIMIT_MS, base, land, points, position, sides, speed, type Landing, type Mug } from './logic.ts'
import css from './wieza.module.css'

/** Lot kufla i chwila spokoju, w której przypadkowe drugie stuknięcie nic nie robi. */
const FALL_MS = 240
const OVER_MS = 900
/** Od tylu poziomów kamera jedzie w górę razem z wieżą. */
const VISIBLE = 4

const place = ({ x, width }: Mug, level: number) =>
  ({ left: `${x}cqw`, width: `${width}cqw`, '--level': level }) as CSSProperties

export function View({ me, difficulty, handicap, seed, finish }: ViewProps) {
  const [side] = useState(() => sides(seed))
  // Na dole stoi beczka, dlatego postawionych kufli jest o jeden mniej niż pięter.
  const [tower, setTower] = useState<Mug[]>(() => [base(handicap)])
  const [perfects, setPerfects] = useState(0)
  const [phase, setPhase] = useState<'move' | 'fall' | 'over'>('move')
  const [dropX, setDropX] = useState(0)
  const [last, setLast] = useState<Landing | null>(null)
  const mover = useRef<HTMLDivElement>(null)
  const start = useRef(0)

  const placed = tower.length - 1
  const top = tower[placed]!
  const score = points(placed, perfects)
  const where = () =>
    position(performance.now() - start.current, top.width, speed(difficulty, placed), side(placed))

  // Pozycję liczymy z czasu, a nie z liczby klatek, i wpisujemy wprost do elementu, bez renderowania.
  useEffect(() => {
    if (phase !== 'move') return
    start.current = performance.now()
    let frame = requestAnimationFrame(function draw() {
      if (mover.current) mover.current.style.left = `${where()}cqw`
      frame = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(frame)
  }, [phase])

  useEffect(() => {
    if (phase !== 'fall') return
    const timer = setTimeout(() => {
      const landing = land(top, dropX)
      setLast(landing)
      if (!landing.mug) return setPhase('over')
      setTower([...tower, landing.mug])
      if (landing.perfect) setPerfects(perfects + 1)
      setPhase('move')
    }, FALL_MS)
    return () => clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (phase !== 'over') return
    const timer = setTimeout(() => finish(score), OVER_MS)
    return () => clearTimeout(timer)
  }, [phase])

  // Koniec czasu: kto stawiał kufle, dostaje wynik. Kto nic nie zrobił, zostaje bez wyniku.
  const current = useRef<number | null>(null)
  current.current = placed > 0 || phase !== 'move' ? score : null
  useEffect(() => {
    const timer = setTimeout(() => current.current !== null && finish(current.current), LIMIT_MS)
    return () => clearTimeout(timer)
  }, [])

  function press() {
    if (phase !== 'move') return
    setDropX(where())
    setPhase('fall')
  }

  const text = phase === 'over' ? 'Pudło!' : !last ? 'Stuknij!' : last.perfect ? 'Idealnie!' : ''
  const moving = { x: phase === 'move' ? (side(placed) ? 100 - top.width : 0) : dropX, width: top.width }

  return (
    <div className={css.game} onPointerDown={press}>
      <div className={css.head}>
        <p className={css.count} data-testid="wieza-count">
          {placed}
        </p>
        <p key={tower.length} className={css.text} data-testid="wieza-text">
          {text}
        </p>
      </div>
      <div className={css.field}>
        <div className={css.world} style={{ '--camera': Math.max(0, placed - VISIBLE) } as CSSProperties}>
          <div className={css.bar} />
          {tower.map((mug, level) =>
            level === 0 ? (
              <div key={level} className={css.keg} style={{ ...place(mug, level), background: me.bg }} />
            ) : (
              <div key={level} className={css.mug} style={place(mug, level)} />
            ),
          )}
          {last?.cut && <div key={`cut${placed}`} className={`${css.mug} ${css.cut}`} style={place(last.cut, placed)} />}
          <div
            key={`mover${placed}`}
            ref={mover}
            data-testid="wieza-mover"
            className={`${css.mug} ${phase === 'fall' ? css.fall : phase === 'over' ? css.miss : ''}`}
            style={place(moving, tower.length + 1.4)}
          />
        </div>
      </div>
    </div>
  )
}
