import { lazy, Suspense } from 'react'
import { useDevCode } from './dev/wejscie.ts'
import { Game } from './Game.tsx'
import { Home } from './Home.tsx'
import { Sala } from './Sala.tsx'
import { useSession } from './session.ts'

const Dev = lazy(() => import('./dev/Dev.tsx'))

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
  const devCode = useDevCode()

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
      {devCode !== null && (
        <Suspense>
          <Dev room={session.room} code={devCode} />
        </Suspense>
      )}
    </>
  )
}
