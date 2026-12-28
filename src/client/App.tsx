import { useRoom, useRoomState } from '@colyseus/react'
import { ROOM_NAME } from '../shared/config.ts'
import { playerCount, type GameState } from '../shared/state.ts'
import { client } from './connection.ts'

// Tymczasowy ekran: pokazuje, że telefony widzą się przez serwer. Pokoje z kodem zastąpią go w kroku 2.
export function App() {
  const { room, error } = useRoom(() => client.joinOrCreate<GameState>(ROOM_NAME))
  const count = useRoomState(room, (state) => playerCount(state))

  return (
    <main>
      <h1>Gra imprezowa</h1>
      {error ? (
        <p role="alert">Brak połączenia z serwerem. Odśwież stronę.</p>
      ) : count === undefined ? (
        <p>Łączę…</p>
      ) : (
        <p>
          Przy stole: <strong data-testid="count">{count}</strong>
        </p>
      )}
    </main>
  )
}
