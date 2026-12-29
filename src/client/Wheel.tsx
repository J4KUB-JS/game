import { useState, type CSSProperties } from 'react'
import { minigames } from '../../minigames/index.ts'
import { AUTHORS } from '../shared/autorzy.ts'
import { playable } from '../shared/layouts.ts'
import type { Layout } from '../shared/minigame.ts'
import type { Stake } from '../shared/round.ts'
import { wheelFor } from '../shared/settings.ts'
import type { ScreenProps } from './Game.tsx'
import css from './game.module.css'
import { Ikona } from './Ikona.tsx'
import { HitList, HitNotice } from './SabotagePicker.tsx'
import { Stawka } from './Stawka.tsx'
import { canBet, LAYOUT_NAMES, Sides } from './Sides.tsx'

const FIELDS: Record<Stake, string> = { shot: 'szot', task: 'zadanie', give: 'rozdaj' }
const LABELS: Record<Layout, Record<Exclude<Stake, 'give'>, string>> = {
  ffa: { shot: 'Ostatni pije szota', task: 'Ostatni robi zadanie' },
  duel: { shot: 'Przegrany pije szota', task: 'Przegrany robi zadanie' },
  '2v2': { shot: 'Przegrana para pije po szocie', task: 'Przegrana para robi zadanie' },
  '1vRest': { shot: 'Przegrani piją po szocie', task: 'Przegrani robią zadanie' },
}
const GIVERS: Record<Layout, string> = {
  ffa: 'Zwycięzca daje komuś',
  duel: 'Zwycięzca daje komuś',
  '2v2': 'Zwycięska para daje komuś',
  '1vRest': 'Zwycięzcy dają komuś',
}
const FIELD = 90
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
  const fields = wheelFor(state.shots)
  // Pola się powtarzają. Które z dwóch takich samych, rozstrzyga ziarno, więc każdy telefon pokazuje to samo.
  const same = fields.flatMap((stake, i) => (stake === state.stake ? [i] : []))
  const turn = 5 * 360 - ((same[state.seed % same.length] ?? 0) + 0.5) * FIELD

  return (
    <main className={css.wheelScreen} data-layout={state.layout}>
      <p className={css.round}>
        Runda {state.round} z {state.rounds}
      </p>
      <div className={css.reelBox}>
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
        {AUTHORS[state.gameId] && <p className={css.author}>by {AUTHORS[state.gameId]}</p>}
      </div>
      <div className={css.wheelBox} aria-hidden>
        <div className={css.pointer} />
        <div className={css.hub} />
        <div className={css.wheel} style={{ '--turn': `${turn}deg` } as CSSProperties}>
          {fields.map((stake, i) => (
            <span key={i} className={css.field} style={{ transform: `rotate(${(i + 0.5) * FIELD}deg)` }}>
              <span className={css.fieldName}>{FIELDS[stake]}</span>
              <Stawka stake={stake} />
            </span>
          ))}
        </div>
      </div>
      <p className={css.stake}>{state.stake === 'give' ? `${GIVERS[state.layout]} ${state.shots === 'none' ? 'zadanie' : 'szota'}` : LABELS[state.layout][state.stake]}</p>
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
