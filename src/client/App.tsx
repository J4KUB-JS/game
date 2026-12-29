import { Game } from './Game.tsx'
import { Home } from './Home.tsx'
import { Sala } from './Sala.tsx'
import { useSession } from './session.ts'

export function App() {
  return (
    <>
      <Sala />
      <Screen />
    </>
  )
}

function Screen() {
  const session = useSession()

  if (session.status === 'joining') {
    return (
      <main className="center">
        <p className="title">Wchodzę…</p>
      </main>
    )
  }
  if (session.status === 'home') return <Home error={session.error} />
  return (
    <>
      {!session.online && (
        <p className="offline" role="status">
          Brak połączenia. Wracam do gry…
        </p>
      )}
      <Game room={session.room} />
    </>
  )
}
