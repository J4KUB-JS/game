import { hasPenalty, todosOf, witnessesOf, type Todo } from '../shared/actions.ts'
import { Avatar, type GameView, type ScreenProps } from './Game.tsx'
import css from './game.module.css'
import own from './porundzie.module.css'
import { ShotGlass } from './ShotGlass.tsx'
import { send } from './session.ts'

export const todosIn = (state: GameView) =>
  todosOf(Object.entries(state.players), state.gift, state.round >= state.rounds)

const what = (hasTask: boolean) => (hasTask ? 'robi zadanie' : 'pije szota')

/** Kary tej rundy: przegrany klika „Zrobione”, a zwycięzca „Widziałem”. */
export function Kary({ room, state, myId }: ScreenProps) {
  const people = Object.entries(state.players)
  const rows = people.filter(([, player]) => hasPenalty(player))
  if (!rows.length) return null
  return (
    <ul className={css.rows}>
      {rows.map(([id, player]) => {
        const witnesses = witnessesOf(people, id)
        const names = witnesses.map((witness) => state.players[witness]!.name).join(' albo ')
        return (
          <li key={id} className={`${player.confirmed ? own.settled : css.drinks} ${own.penalty}`}>
            <Avatar player={player} mood={player.confirmed ? 'ok' : player.hasTask ? 'scared' : 'hit'} />
            <span className={css.name}>
              {player.name}
              <span className={css.fate}>
                {player.bet >= 0 && !state.gift ? `pudło, ${what(player.hasTask)}` : what(player.hasTask)}
                {!player.hasTask && <ShotGlass />}
              </span>
            </span>
            {player.confirmed ? (
              <span className={own.stamp}>zaliczone</span>
            ) : id === myId && !player.claimed ? (
              <button type="button" className={own.act} onClick={() => send(room, 'claim', null)}>
                Zrobione
              </button>
            ) : player.claimed && witnesses.includes(myId) ? (
              <button type="button" className={own.act} onClick={() => send(room, 'confirm', id)}>
                Widziałem
              </button>
            ) : (
              <span className={own.wait}>{player.claimed ? `potwierdza ${names}` : 'czekamy'}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Stawka „rozdaj”: zwycięzca wskazuje jedną osobę. */
export function Prezent({ room, state, myId }: ScreenProps) {
  const players = Object.entries(state.players)
  if (state.gift || !players.some(([, player]) => player.gives)) return null
  const givers = players.filter(([, player]) => player.gives)
  if (!state.players[myId]?.gives) {
    return <p className="rule">{givers.map(([, { name }]) => name).join(' i ')}: wybór, komu dać karę.</p>
  }
  return (
    <section className={css.picker}>
      <h2>{state.shots === 'none' ? 'Komu dajesz zadanie?' : 'Komu dajesz szota?'}</h2>
      {givers.length > 1 && <p>Wybieracie razem jedną osobę. Liczy się pierwsze kliknięcie.</p>}
      <div className={css.targets}>
        {players
          .filter(([, player]) => !player.gives)
          .map(([id, player]) => (
            <button key={id} type="button" onClick={() => send(room, 'give', id)}>
              <Avatar player={player} />
              <span className={css.name}>{player.name}</span>
            </button>
          ))}
      </div>
    </section>
  )
}

function todoText(state: GameView, { id, action, target }: Todo) {
  const { hasTask } = state.players[id]!
  if (action === 'claim') return hasTask ? 'robi zadanie' : 'pije szota'
  if (action === 'confirm') return `potwierdza: ${state.players[target!]!.name}`
  return action === 'give' ? 'rozdaje karę' : 'wybiera sabotaż'
}

/** Na kogo czeka stół. Kto ma coś do zrobienia, widzi siebie jako „Ty”. */
export function Czekamy({ state, myId }: Pick<ScreenProps, 'state' | 'myId'>) {
  const todos = todosIn(state)
  if (!todos.length) return null
  return (
    <section className={own.waiting}>
      <h2>Czekamy na</h2>
      <ul>
        {todos.map((todo) => (
          <li key={`${todo.id}/${todo.action}/${todo.target ?? ''}`} className={todo.id === myId ? own.me : ''}>
            <strong>{state.players[todo.id]!.name}</strong> {todoText(state, todo)}
          </li>
        ))}
      </ul>
    </section>
  )
}
