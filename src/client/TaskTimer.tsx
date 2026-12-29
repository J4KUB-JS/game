import { useEffect, useState } from 'react'
import css from './timer.module.css'

/** Stoper do zadania na czas. Rusza dopiero po stuknięciu, na telefonie tego, kto stuknął. */
export function TaskTimer({ seconds }: { seconds: number }) {
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [left, setLeft] = useState(seconds)

  useEffect(() => {
    if (endsAt === null) return
    const timer = setInterval(() => {
      const rest = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000))
      setLeft(rest)
      if (rest === 0) {
        clearInterval(timer)
        navigator.vibrate?.(300)
      }
    }, 100)
    return () => clearInterval(timer)
  }, [endsAt])

  function start() {
    setLeft(seconds)
    setEndsAt(performance.now() + seconds * 1000)
  }

  if (endsAt === null || left === 0) {
    return (
      <div className={css.timer}>
        {left === 0 && <p className={css.end}>Koniec czasu!</p>}
        <button type="button" className={css.start} onClick={start}>
          {left === 0 ? 'Jeszcze raz' : `Start: ${seconds} s`}
        </button>
      </div>
    )
  }
  return (
    <div className={css.timer} role="timer">
      <span key={left} className={`${css.left} ${left <= 3 ? css.last : ''}`}>
        {left}
      </span>
      <div className={css.bar}>
        <div key={endsAt} className={css.fill} style={{ animationDuration: `${seconds}s` }} />
      </div>
    </div>
  )
}
