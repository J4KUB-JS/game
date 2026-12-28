import { useEffect, useRef, useState } from 'react'
import type { Minigame, ViewProps } from '../shared/minigame.ts'

type Props = Omit<ViewProps, 'finish'> & {
  game: Minigame
  /** Wynik gracza albo null, gdy czas minął bez wyniku. */
  onEnd(score: number | null): void
}

/** Ekran zasady, odliczanie i sama minigra. Używa go strona testowa, a od kroku 4 także pokój. */
export function MinigameStage({ game, onEnd, ...view }: Props) {
  const [count, setCount] = useState(3)
  const ended = useRef(false)

  const end = (score: number | null) => {
    if (ended.current) return
    ended.current = true
    onEnd(score)
  }

  useEffect(() => {
    const timer = setTimeout(
      () => (count > 0 ? setCount(count - 1) : end(null)),
      count > 0 ? 1000 : game.durationMs,
    )
    return () => clearTimeout(timer)
  }, [count])

  if (count > 0) {
    return (
      <div className="stage intro">
        <h1 className="title">{game.name}</h1>
        <p className="rule">{game.rule}</p>
        <p className="countdown">{count}</p>
      </div>
    )
  }
  return (
    <div className="stage">
      <div className="timebar" style={{ animationDuration: `${game.durationMs}ms` }} />
      <game.View {...view} finish={(score) => end(Number.isFinite(score) ? score : null)} />
    </div>
  )
}
