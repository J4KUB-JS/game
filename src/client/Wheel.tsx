import { useState, type CSSProperties } from 'react'
import { minigames } from '../../minigames/index.ts'
import { ROUNDS } from '../shared/config.ts'
import { playable, STAKES, type Stake } from '../shared/round.ts'
import type { ScreenProps } from './Game.tsx'
import css from './game.module.css'
import { HitList, HitNotice } from './SabotagePicker.tsx'

const LABELS: Record<Stake, { short: string; full: string }> = {
  sip: { short: 'łyk', full: 'Ostatni pije łyk' },
  twoSips: { short: '2 łyki', full: 'Ostatni pije dwa łyki' },
  task: { short: 'zadanie', full: 'Ostatni robi zadanie' },
  give: { short: 'rozdaj 2', full: 'Zwycięzca rozdaje dwa łyki' },
}
const FIELD = 360 / STAKES.length
const REEL_LENGTH = 14

/** Wynik zna już serwer. Koło i bęben z nazwami tylko się na nim zatrzymują. */
export function Wheel({ state, myId }: ScreenProps) {
  const [names] = useState(() => {
    const pool = playable(minigames)
    const chosen = minigames.find((game) => game.id === state.gameId)?.name ?? ''
    if (pool.length < 2) return [chosen]
    // Od końca, żeby tuż przed wynikiem przeleciała inna gra.
    const at = pool.findIndex((game) => game.id === state.gameId)
    return Array.from({ length: REEL_LENGTH }, (_, i) => pool[(at + REEL_LENGTH - 1 - i) % pool.length]!.name)
  })
  const me = state.players[myId]
  const turn = 5 * 360 - (STAKES.indexOf(state.stake) + 0.5) * FIELD

  return (
    <main className={css.wheelScreen}>
      <p className={css.round}>
        Runda {state.round} z {ROUNDS}
      </p>
      <h1 className={css.reel} aria-label={names.at(-1)}>
        <span className={css.strip} style={{ '--steps': names.length - 1 } as CSSProperties}>
          {names.map((name, i) => (
            <span key={i}>{name}</span>
          ))}
        </span>
      </h1>
      <div className={css.wheelBox} aria-hidden>
        <div className={css.pointer} />
        <div className={css.wheel} style={{ '--turn': `${turn}deg` } as CSSProperties}>
          {STAKES.map((stake, i) => (
            <span key={stake} className={css.field} style={{ transform: `rotate(${(i + 0.5) * FIELD}deg)` }}>
              {LABELS[stake].short}
            </span>
          ))}
        </div>
      </div>
      <p className={css.stake}>{LABELS[state.stake].full}</p>
      <div className={css.hardships}>
        <HitNotice state={state} myId={myId} />
        {me?.playing && me.handicap > 0 && <p className={css.note}>Prowadzisz, więc masz trudniej.</p>}
        <HitList state={state} except={myId} />
      </div>
      {!me?.playing && <p className={css.note}>Grasz od następnej rundy.</p>}
    </main>
  )
}
