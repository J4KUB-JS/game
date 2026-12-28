import { useEffect, useState } from 'react'
import { MIN_PLAYERS, RESULT_MIN_MS, ROUNDS } from '../shared/config.ts'
import { Avatar, type GameView, type PlayerView, type ScreenProps } from './Game.tsx'
import css from './game.module.css'
import { SabotagePicker } from './SabotagePicker.tsx'
import { leaveRoom, send } from './session.ts'
import { listNames } from './Sides.tsx'

/** Cztery łyki pije samotny, gdy przegra z resztą przy stawce dwóch. */
const sipsText = (sips: number) => (sips === 1 ? 'pije łyk' : sips === 2 ? 'pije dwa łyki' : 'pije cztery łyki')

/** Kto wygrał w układzie z drużynami. W każdym na każdego widać to w tabeli. */
function winnersText(state: GameView): string | null {
  const playing = Object.values(state.players).filter((p) => p.playing)
  if (state.layout === 'ffa' || !playing.length) return null
  const names = playing.filter((p) => p.gained > 0).map((p) => p.name)
  if (!names.length) return playing.some((p) => p.sips || p.hasTask) ? 'Remis, przegrywają wszyscy.' : null
  return `${names.length > 1 ? 'Wygrywają' : 'Wygrywa'} ${listNames(names)}.`
}

const guessed = (player: PlayerView) => player.bet >= 0 && player.gained > 0

function hitText(player: PlayerView, together: boolean): string {
  if (player.gives) return together ? 'rozdaje razem z drużyną' : 'rozdaje dwa łyki'
  const text = player.hasTask ? 'robi zadanie' : sipsText(player.sips)
  return player.bet >= 0 ? `pudło, ${text}` : text
}

function headline(me: PlayerView | undefined, players: PlayerView[]): string {
  if (me?.gives) return 'Rozdajesz!'
  if (me?.sips) return 'Pijesz!'
  if (me?.hasTask) return 'Masz zadanie!'
  if (me && guessed(me)) return 'Trafiasz!'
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
  // Drużyna rozdaje dwa łyki razem, a nie każdy po dwa.
  const together = (state.layout === '2v2' || state.layout === '1vRest') && players.filter((p) => p.gives).length > 1
  const winners = winnersText(state)
  const showTask = players.some((p) => p.hasTask) || (giveaway && players.some((p) => p.noAlcohol))

  return (
    <main>
      <h1 className="title">{headline(me, players)}</h1>
      {winners && <p className="rule">{winners}</p>}
      {me && guessed(me) && <p className="rule">Dobry typ, masz punkt.</p>}
      {me?.gives && (
        <p className="rule">{together ? 'Rozdajcie razem dwa łyki, komu chcecie.' : 'Rozdaj dwa łyki, komu chcesz.'}</p>
      )}
      {hit.length > 0 && (
        <ul className={css.rows}>
          {hit.map(([id, player]) => (
            <li key={id} className={player.gives ? css.gives : css.drinks}>
              <Avatar player={player} />
              <span className={css.name}>{player.name}</span>
              <span>{hitText(player, together)}</span>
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
