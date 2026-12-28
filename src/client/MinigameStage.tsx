import { useEffect, useRef, useState } from 'react'
import type { Minigame, MinigamePlayer, ViewProps } from '../shared/minigame.ts'
import { SABOTAGES, activeSabotages, type SabotageId } from '../shared/sabotage.ts'
import { SabotageLayer } from './sabotage/SabotageLayer.tsx'
import css from './stage.module.css'

type Props = Omit<ViewProps, 'finish'> & {
  game: Minigame
  /** Nakładki na samą rozgrywkę. Działają najwyżej dwie pierwsze. */
  sabotages?: SabotageId[]
  /** Wynik gracza albo null, gdy czas minął bez wyniku. */
  onEnd(score: number | null): void
}

/** Ekran zasady, odliczanie i sama minigra. Używa go strona testowa, a od kroku 4 także pokój. */
export function MinigameStage({ game, sabotages, onEnd, ...view }: Props) {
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

  const active = activeSabotages(sabotages).map((id) => SABOTAGES.find((sabotage) => sabotage.id === id)!.name)

  if (count > 0) {
    return (
      <div className={`stage ${css.intro}`}>
        <h1 className={css.name}>{game.name}</h1>
        <p className={css.rule}>{game.rule}</p>
        {active.length > 0 && <p className={css.warn}>Sabotaż: {active.join(' i ')}</p>}
        <p key={count} className={css.count}>
          {count}
        </p>
      </div>
    )
  }
  return (
    <div className="stage">
      <Hud me={view.me} durationMs={game.durationMs} sabotages={active} />
      <SabotageLayer sabotages={sabotages} seed={view.seed}>
        <game.View {...view} finish={(score) => end(Number.isFinite(score) ? score : null)} />
      </SabotageLayer>
    </div>
  )
}

/** Od tylu sekund przed końcem pasek robi się czerwony i odlicza. */
const ENDING_S = 5

function Hud({ me, durationMs, sabotages }: { me: MinigamePlayer; durationMs: number; sabotages: string[] }) {
  const [begin] = useState(() => performance.now())
  const [seconds, setSeconds] = useState(Math.ceil(durationMs / 1000))

  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.max(0, Math.ceil((begin + durationMs - performance.now()) / 1000))), 100)
    return () => clearInterval(timer)
  }, [])

  const ending = seconds <= ENDING_S
  return (
    <div className={`${css.hud} ${ending ? css.ending : ''}`}>
      <span className={css.me} style={{ background: me.bg, color: me.ink }}>
        {Array.from(me.name)[0]}
      </span>
      <div className={css.time}>
        <div className={css.fill} style={{ animationDuration: `${durationMs}ms` }} />
      </div>
      {sabotages.map((name) => (
        <span key={name} className={css.badge}>
          {name.split(' ')[0]}
        </span>
      ))}
      {ending && (
        <span key={seconds} className={css.seconds}>
          {seconds}
        </span>
      )}
    </div>
  )
}
