import { Home } from './Home.tsx'
import { Lobby } from './Lobby.tsx'
import { useSession } from './session.ts'

export function App() {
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
      <Lobby room={session.room} />
    </>
  )
}
