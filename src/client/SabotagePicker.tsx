import { useState } from 'react'
import { canHit, SABOTAGES, type SabotageId } from '../shared/sabotage.ts'
import { Avatar, type GameView, type ScreenProps } from './Game.tsx'
import css from './game.module.css'
import { send } from './session.ts'

const nameOf = (id: SabotageId) => SABOTAGES.find((sabotage) => sabotage.id === id)!.name

/** Sabotaże, które trafiły w tego gracza. */
export const hitsOn = (state: GameView, id: string) => Object.values(state.hits).filter((hit) => hit.target === id)

/** Co i od kogo dostał gracz z tego telefonu. */
export function HitNotice({ state, myId }: { state: GameView; myId: string }) {
  const mine = hitsOn(state, myId)
  if (mine.length === 0) return null
  return (
    <div className={css.hitNotice}>
      {mine.map((hit) => (
        <p key={hit.sabotage}>
          Przeszkadza ci {hit.by}: {nameOf(hit.sabotage)}
        </p>
      ))}
    </div>
  )
}

/** Kto w kogo trafił. `except`: ofiara, która ma już swój HitNotice. */
export function HitList({ state, except }: { state: GameView; except?: string }) {
  const hits = Object.entries(state.hits).filter(([, hit]) => hit.target !== except && state.players[hit.target])
  if (hits.length === 0) return null
  return (
    <ul className={css.hits}>
      {hits.map(([from, hit]) => (
        <li key={from}>
          {hit.by} → {state.players[hit.target]!.name}: {nameOf(hit.sabotage)}
        </li>
      ))}
    </ul>
  )
}

/** Zwycięzca wybiera ofiarę i sabotaż na następną rundę, reszta widzi, co wybrał. */
export function SabotagePicker({ state, myId, room }: Pick<ScreenProps, 'state' | 'myId' | 'room'>) {
  const hits = Object.entries(state.hits)
  const letGo = state.players[myId]?.picked === true && !state.hits[myId]
  const own = state.hits[myId]
  const [chosen, setChosen] = useState(own?.target)
  const target = chosen !== undefined && state.players[chosen] ? chosen : undefined

  if (!state.players[myId]?.won) {
    const waiting = Object.entries(state.players).filter(([, p]) => p.won && p.sessionId && !p.picked)
    if (waiting.length === 0 && hits.length === 0) return null
    return (
      <section className={css.picker}>
        <h2>Sabotaż na następną rundę</h2>
        {waiting.length > 0 && (
          <p>
            {waiting.length > 1 ? 'Wybierają' : 'Wybiera'}: {waiting.map(([, p]) => p.name).join(', ')}
          </p>
        )}
        <HitList state={state} />
      </section>
    )
  }

  const chooseTarget = (id: string) => {
    setChosen(id)
    // Wybrany już sabotaż przechodzi na nową osobę, a gdy się u niej nie mieści, trzeba wskazać inny.
    if (own && own.target !== id) {
      send(room, 'sabotage', canHit(hits, myId, id, own.sabotage) ? { target: id, sabotage: own.sabotage } : null)
    }
  }

  return (
    <section className={css.picker}>
      <h2>Wygrywasz! Komu utrudnisz następną rundę?</h2>
      <div className={css.targets}>
        {Object.entries(state.players)
          .filter(([id]) => id !== myId)
          .map(([id, player]) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === target}
              disabled={!SABOTAGES.some((sabotage) => canHit(hits, myId, id, sabotage.id))}
              onClick={() => chooseTarget(id)}
            >
              <Avatar player={player} />
              <span className={css.name}>{player.name}</span>
            </button>
          ))}
      </div>
      <div className={css.sabotages}>
        {SABOTAGES.map(({ id, name, description }) => {
          const on = own !== undefined && own.target === target && own.sabotage === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              disabled={target === undefined || !canHit(hits, myId, target, id)}
              onClick={() => target && send(room, 'sabotage', on ? null : { target, sabotage: id })}
            >
              <strong>{name}</strong>
              {description}
            </button>
          )
        })}
      </div>
      <button type="button" className={css.letGo} aria-pressed={letGo} onClick={() => send(room, 'sabotage', 'skip')}>
        Odpuszczam
      </button>
      <HitList state={state} />
    </section>
  )
}
