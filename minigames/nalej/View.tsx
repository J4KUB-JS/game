import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { GLASSES, OVERFLOW, level, miss, targets } from './logic.ts'
import css from './nalej.module.css'

const PAUSE_MS = 900

export function View({ difficulty, handicap, seed, finish }: ViewProps) {
  const [lines] = useState(() => targets(seed))
  const [misses, setMisses] = useState<number[]>([])
  const [poured, setPoured] = useState(0)
  const [phase, setPhase] = useState<'wait' | 'pour' | 'done'>('wait')
  const start = useRef(0)
  const finger = useRef<number | null>(null)

  const glass = phase === 'done' ? misses.length - 1 : misses.length
  const target = lines[glass]!

  function stop() {
    if (finger.current === null) return
    finger.current = null
    const amount = level(performance.now() - start.current, difficulty, handicap)
    setPoured(amount)
    setMisses([...misses, miss(amount, target)])
    setPhase('done')
  }

  // Lanie: poziom liczymy z czasu trzymania, a nie z liczby klatek, więc każdy telefon leje tak samo.
  useEffect(() => {
    if (phase !== 'pour') return
    let frame = requestAnimationFrame(function draw() {
      const amount = level(performance.now() - start.current, difficulty, handicap)
      setPoured(amount)
      if (amount > 100) stop()
      else frame = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(frame)
  }, [phase])

  // Chwila na zobaczenie wyniku, potem następny kufel albo koniec.
  useEffect(() => {
    if (phase !== 'done') return
    const timer = setTimeout(() => {
      if (misses.length === GLASSES) return finish(-misses.reduce((a, b) => a + b, 0))
      setPoured(0)
      setPhase('wait')
    }, PAUSE_MS)
    return () => clearTimeout(timer)
  }, [phase])

  function press(event: PointerEvent<HTMLDivElement>) {
    if (phase !== 'wait' || finger.current !== null) return
    finger.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = performance.now()
    setPhase('pour')
  }
  const release = (event: PointerEvent) => event.pointerId === finger.current && stop()

  const last = misses[misses.length - 1]
  const text =
    phase === 'wait' ? 'Przytrzymaj' : phase === 'pour' ? 'Puść!' : last === OVERFLOW ? 'Przelane!' : last === 0 ? 'Idealnie!' : `${last} mm`

  return (
    <div className={css.game} onPointerDown={press} onPointerUp={release} onPointerCancel={release}>
      <p className={css.count}>
        Kufel {glass + 1} z {GLASSES}
      </p>
      <div className={css.glass}>
        <div className={css.beer} style={{ transform: `scaleY(${Math.min(poured, 100) / 100})` }} />
        <div className={css.line} style={{ bottom: `${target}%` }} />
      </div>
      <p className={css.text} data-testid="nalej-text">
        {text}
      </p>
    </div>
  )
}
