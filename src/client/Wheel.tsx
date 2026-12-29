import { useState, type CSSProperties } from 'react'
import { minigames } from '../../minigames/index.ts'
import { ROUNDS } from '../shared/config.ts'
import { playable } from '../shared/layouts.ts'
import type { Layout } from '../shared/minigame.ts'
import { STAKES, type Stake } from '../shared/round.ts'
import type { ScreenProps } from './Game.tsx'
import css from './game.module.css'
import { Ikona } from './Ikona.tsx'
import { HitList, HitNotice } from './SabotagePicker.tsx'
import { Stawka } from './Stawka.tsx'
import { canBet, LAYOUT_NAMES, Sides } from './Sides.tsx'

const FIELDS: Record<Stake, string> = { sip: 'łyk', twoSips: '2 łyki', task: 'zadanie', give: 'rozdaj 2' }
const LABELS: Record<Layout, Record<Stake, string>> = {
  ffa: {
    sip: 'Ostatni pije łyk',
    twoSips: 'Ostatni pije dwa łyki',
    task: 'Ostatni robi zadanie',
    give: 'Zwycięzca rozdaje dwa łyki',
  },
  duel: {
    sip: 'Przegrany pije łyk',
    twoSips: 'Przegrany pije dwa łyki',
    task: 'Przegrany robi zadanie',
    give: 'Zwycięzca rozdaje dwa łyki',
  },
  '2v2': {
    sip: 'Przegrana para pije po łyku',
    twoSips: 'Przegrana para pije po dwa łyki',
    task: 'Przegrana para robi zadanie',
    give: 'Zwycięska para rozdaje dwa łyki',
  },
  '1vRest': {
    sip: 'Samotny pije dwa łyki albo reszta po łyku',
    twoSips: 'Samotny pije cztery łyki albo reszta po dwa',
    task: 'Przegrani robią zadanie',
    give: 'Zwycięzcy rozdają dwa łyki',
  },
}
const FIELD = 360 / STAKES.length
const REEL_LENGTH = 14

/** Wynik zna już serwer. Koło i bęben z nazwami tylko się na nim zatrzymują. */
export function Wheel(props: ScreenProps) {
  const { state, myId } = props
  const [reel] = useState(() => {
    const chosen = minigames.filter((game) => game.id === state.gameId)
    const possible = playable(minigames, Object.keys(state.players).length)
    const pool = minigames.filter((game) => game.id === state.gameId || possible.includes(game))
    if (pool.length < 2) return chosen
    // Od końca, żeby tuż przed wynikiem przeleciała inna gra.
    const at = pool.findIndex((game) => game.id === state.gameId)
    return Array.from({ length: REEL_LENGTH }, (_, i) => pool[(at + REEL_LENGTH - 1 - i) % pool.length]!)
  })
  const me = state.players[myId]
  const turn = 5 * 360 - (STAKES.indexOf(state.stake) + 0.5) * FIELD

  return (
    <main className={css.wheelScreen} data-layout={state.layout}>
      <p className={css.round}>
        Runda {state.round} z {ROUNDS}
      </p>
      <h1 className={css.reel} aria-label={reel.at(-1)?.name}>
        <span className={css.strip} style={{ '--steps': Math.max(0, reel.length - 1) } as CSSProperties}>
          {reel.map((game, i) => (
            <span key={i}>
              <Ikona id={game.id} />
              {game.name}
            </span>
          ))}
        </span>
      </h1>
      <div className={css.wheelBox} aria-hidden>
        <div className={css.pointer} />
        <div className={css.hub} />
        <div className={css.wheel} style={{ '--turn': `${turn}deg` } as CSSProperties}>
          {STAKES.map((stake, i) => (
            <span key={stake} className={css.field} style={{ transform: `rotate(${(i + 0.5) * FIELD}deg)` }}>
              <span className={css.fieldName}>{FIELDS[stake]}</span>
              <Stawka stake={stake} />
            </span>
          ))}
        </div>
      </div>
      <p className={css.stake}>{LABELS[state.layout][state.stake]}</p>
      <div className={css.hardships}>
        <HitNotice state={state} myId={myId} />
        {me?.playing && me.handicap > 0 && <p className={css.note}>Prowadzisz, więc masz trudniej.</p>}
        <HitList state={state} except={myId} />
      </div>
      <div className={css.lineup}>
        <h2 className={css.layout}>
          {LAYOUT_NAMES[state.layout]}
          {canBet(props) && '. Obstaw, kto wygra'}
        </h2>
        <Sides {...props} />
      </div>
      {state.layout === 'ffa' && !state.players[myId]?.playing && <p className={css.note}>Grasz od następnej rundy.</p>}
    </main>
  )
}
