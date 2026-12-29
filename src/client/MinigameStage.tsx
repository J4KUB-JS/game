import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Postac } from '../../minigames/wspolne/Postac.tsx'
import type { Minigame, MinigamePlayer, ViewProps } from '../shared/minigame.ts'
import { AUTHORS } from '../shared/autorzy.ts'
import { SABOTAGES, activeSabotages, type SabotageId } from '../shared/sabotage.ts'
import { SabotageLayer } from './sabotage/SabotageLayer.tsx'
import { Ikona } from './Ikona.tsx'
import css from './stage.module.css'

type Props = Omit<ViewProps, 'finish'> & {
  game: Minigame
  /** Nakładki na samą rozgrywkę. Działają najwyżej dwie pierwsze. */
  sabotages?: SabotageId[]
  /** Dopisek pod zasadą, np. od kogo jest sabotaż. */
  note?: ReactNode
  /** Wspólna gra już trwa. Kto wrócił w środku, nie ogląda odliczania. */
  started?: boolean
  /** Wynik gracza albo null, gdy czas minął bez wyniku. */
  onEnd(score: number | null): void
}

/** Ekran zasady, odliczanie i sama minigra. Używa go strona testowa, a od kroku 4 także pokój. */
export function MinigameStage({ game, sabotages, note, started = false, onEnd, ...view }: Props) {
  const [count, setCount] = useState(started ? 0 : 3)
  /** Wszedł w środku gry, więc pasek czasu pokazywałby nieprawdę. */
  const [late, setLate] = useState(started)
  const ended = useRef(false)

  const end = (score: number | null) => {
    if (ended.current) return
    ended.current = true
    onEnd(score)
  }

  useEffect(() => {
    if (started && count > 0) {
      setLate(count > 1)
      setCount(0)
      return
    }
    const timer = setTimeout(
      () => (count > 0 ? setCount(count - 1) : end(null)),
      count > 0 ? 1000 : game.durationMs,
    )
    return () => clearTimeout(timer)
  }, [count, started])

  const active = activeSabotages(sabotages).map((id) => SABOTAGES.find((sabotage) => sabotage.id === id)!.name)

  if (count > 0) {
    return (
      <div className={`stage ${css.intro}`}>
        <Ikona id={game.id} className={css.icon} />
        <h1 className={css.name}>{game.name}</h1>
        {AUTHORS[game.id] && <p className={css.author}>by {AUTHORS[game.id]}</p>}
        <p className={css.rule}>{game.rule}</p>
        {note ?? (active.length > 0 && <p className={css.warn}>Sabotaż: {active.join(' i ')}</p>)}
        <p key={count} className={css.count}>
          {count}
        </p>
      </div>
    )
  }
  return (
    <div className="stage">
      <Hud me={view.me} durationMs={game.durationMs} sabotages={active} late={late} />
      <SabotageLayer sabotages={sabotages} seed={view.seed}>
        <game.View {...view} finish={(score) => end(Number.isFinite(score) ? score : null)} />
      </SabotageLayer>
    </div>
  )
}

/** Od tylu sekund przed końcem pasek robi się czerwony i odlicza. */
const ENDING_S = 5

interface HudProps {
  me: MinigamePlayer
  durationMs: number
  sabotages: string[]
  /** Bez czasu, bo gracz wszedł w środku gry i nie wiadomo, ile zostało. */
  late: boolean
}

function Hud({ me, durationMs, sabotages, late }: HudProps) {
  const [begin] = useState(() => performance.now())
  const [seconds, setSeconds] = useState(Math.ceil(durationMs / 1000))

  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.max(0, Math.ceil((begin + durationMs - performance.now()) / 1000))), 100)
    return () => clearInterval(timer)
  }, [])

  const ending = !late && seconds <= ENDING_S
  return (
    <div className={`${css.hud} ${ending ? css.ending : ''}`}>
      <span className={css.me}>
        <Postac bg={me.bg} ink={me.ink} />
      </span>
      <div className={css.time}>
        {!late && <div className={css.fill} style={{ animationDuration: `${durationMs}ms` }} />}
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
