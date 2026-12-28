import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Minigame, ViewProps } from '../shared/minigame.ts'
import type { SabotageId } from '../shared/sabotage.ts'
import { SabotageLayer } from './sabotage/SabotageLayer.tsx'

type Props = Omit<ViewProps, 'finish'> & {
  game: Minigame
  /** Nakładki na samą rozgrywkę. Działają najwyżej dwie pierwsze. */
  sabotages?: SabotageId[]
  /** Dopisek pod zasadą, np. od kogo jest sabotaż. */
  note?: ReactNode
  /** Wynik gracza albo null, gdy czas minął bez wyniku. */
  onEnd(score: number | null): void
}

/** Ekran zasady, odliczanie i sama minigra. Używa go strona testowa, a od kroku 4 także pokój. */
export function MinigameStage({ game, sabotages, note, onEnd, ...view }: Props) {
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
        {note}
        <p className="countdown">{count}</p>
      </div>
    )
  }
  return (
    <div className="stage">
      <div className="timebar" style={{ animationDuration: `${game.durationMs}ms` }} />
      <SabotageLayer sabotages={sabotages} seed={view.seed}>
        <game.View {...view} finish={(score) => end(Number.isFinite(score) ? score : null)} />
      </SabotageLayer>
    </div>
  )
}
