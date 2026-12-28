import { useEffect, useState } from 'react'
import { MIN_PLAYERS, RESULT_MIN_MS, ROUNDS } from '../shared/config.ts'
import { Avatar, type GameView, type PlayerView, type ScreenProps } from './Game.tsx'
import css from './game.module.css'
import { SabotagePicker } from './SabotagePicker.tsx'
import { leaveRoom, send } from './session.ts'

const sipsText = (sips: number) => (sips === 1 ? 'pije łyk' : 'pije dwa łyki')

function headline(me: PlayerView | undefined, players: PlayerView[]): string {
  if (me?.gives) return 'Rozdajesz!'
  if (me?.sips) return 'Pijesz!'
  if (me?.hasTask) return 'Masz zadanie!'
  if (players.some((p) => p.gives)) return 'Uważaj!'
  if (players.some((p) => p.sips || p.hasTask)) return me?.playing ? 'Uff, nie ty' : 'Koniec rundy'
  return 'Nikt nie pije'
}

/** Kto pije i ile, pod spodem tabela wieczoru. */
export function Result({ room, state, myId }: ScreenProps) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), RESULT_MIN_MS)
    return () => clearTimeout(timer)
  }, [])

  const players = Object.values(state.players)
  const me = state.players[myId]
  const hit = Object.entries(state.players).filter(([, p]) => p.sips || p.hasTask || p.gives)
  // Rozdane łyki mogą trafić na kogoś bez alkoholu, wtedy też należy się zadanie.
  const giveaway = players.some((p) => p.gives)
  const showTask = players.some((p) => p.hasTask) || (giveaway && players.some((p) => p.noAlcohol))

  return (
    <main>
      <h1 className="title">{headline(me, players)}</h1>
      {me?.gives && <p className="rule">Rozdaj dwa łyki, komu chcesz.</p>}
      {hit.length > 0 && (
        <ul className={css.rows}>
          {hit.map(([id, player]) => (
            <li key={id} className={player.gives ? css.gives : css.drinks}>
              <Avatar player={player} />
              <span className={css.name}>{player.name}</span>
              <span>{player.gives ? 'rozdaje dwa łyki' : player.hasTask ? 'robi zadanie' : sipsText(player.sips)}</span>
            </li>
          ))}
        </ul>
      )}
      {showTask && (
        <p className="result">
          {giveaway ? 'Bez alkoholu? Zamiast łyków: ' : 'Zadanie: '}
          {state.task}
        </p>
      )}
      {state.round < ROUNDS && <SabotagePicker room={room} state={state} myId={myId} />}
      <Table state={state} gains />
      <Advance state={state} ready={ready} onClick={() => send(room, 'next', null)}>
        {state.round >= ROUNDS ? 'Na podium' : 'Dalej'}
      </Advance>
    </main>
  )
}

export function Podium({ room, state }: ScreenProps) {
  const ranked = ranking(state)
  const winners = ranked.filter(({ place }) => place === 1).map(({ player }) => player.name)
  // Drugie miejsce po lewej, pierwsze w środku, trzecie po prawej.
  const steps = [ranked[1], ranked[0], ranked[2]].filter((entry) => entry !== undefined)

  return (
    <main>
      <h1 className="title">Podium</h1>
      <p className="rule">
        {winners.length > 1 ? 'Wygrywają' : 'Wygrywa'} {winners.join(', ')}
      </p>
      <div className={css.podium}>
        {steps.map(({ id, player, place }) => (
          <div key={id}>
            <Avatar player={player} />
            <span className={css.name}>{player.name}</span>
            <span className={css.step} data-place={place}>
              {place}
            </span>
          </div>
        ))}
      </div>
      <Table state={state} />
      <Advance state={state} ready onClick={() => send(room, 'rematch', null)}>
        Rewanż
      </Advance>
    </main>
  )
}

/** Kto ma tyle samo punktów, dzieli miejsce. */
function ranking(state: GameView) {
  const players = Object.entries(state.players)
  return players
    .map(([id, player]) => ({ id, player, place: 1 + players.filter(([, p]) => p.points > player.points).length }))
    .sort((a, b) => a.place - b.place)
}

function Table({ state, gains = false }: { state: GameView; gains?: boolean }) {
  return (
    <section className={css.table}>
      <h2>
        Tabela wieczoru{gains && `, runda ${state.round} z ${ROUNDS}`}
      </h2>
      <ol>
        {ranking(state).map(({ id, player, place }) => (
          <li key={id}>
            <span>{place}.</span>
            <span className={css.name}>{player.name}</span>
            {gains && player.gained > 0 && <small>+{player.gained}</small>}
            <strong>{player.points} pkt</strong>
          </li>
        ))}
      </ol>
    </section>
  )
}

interface AdvanceProps {
  state: GameView
  ready: boolean
  onClick(): void
  children: string
}

function Advance({ state, ready, onClick, children }: AdvanceProps) {
  const alone = Object.values(state.players).filter((p) => p.sessionId).length < MIN_PLAYERS
  return (
    <div className={css.advance}>
      <button type="button" className="primary" disabled={!ready || alone} onClick={onClick}>
        {alone ? 'Czekamy, aż ktoś wróci' : children}
      </button>
      <button type="button" className="quiet" onClick={leaveRoom}>
        Wyjdź z pokoju
      </button>
    </div>
  )
}
