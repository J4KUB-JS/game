import { useEffect, useRef, useState, type ReactNode } from 'react'
import { roundPlayers } from '../shared/layouts.ts'
import type { FrameMessage } from '../shared/messages.ts'
import type { Minigame } from '../shared/minigame.ts'
import type { ScreenProps } from './Game.tsx'
import { Nadajnik, nextTarget } from './nadajnik.ts'
import { send, type GameConnection } from './session.ts'
import { Watch } from './Watch.tsx'

/** Obraz własnej gry dla widzów. Zwraca `share` do kontraktu minigry. */
function useShare(room: GameConnection, on: boolean) {
  const current = useRef(room)
  current.current = room
  const [nadajnik] = useState(() => new Nadajnik((json) => send(current.current, 'frame', json)))
  // Po powrocie do gry pokój jest nowy, więc obraz idzie jeszcze raz.
  useEffect(() => {
    nadajnik.setOn(on)
    return () => nadajnik.setOn(false)
  }, [room, on])
  return nadajnik.share
}

/** Obrazy od serwera. Trzyma ostatni razem z id gracza, bo spóźniony może być jeszcze od poprzedniego. */
function useFrame(room: GameConnection) {
  const [image, setImage] = useState<{ id: string; frame: unknown }>()
  useEffect(
    () =>
      room.onMessage('frame', ({ id, frame }: FrameMessage) => {
        try {
          setImage({ id, frame: JSON.parse(frame) })
        } catch {
          // Zepsuty obraz pomijamy, zostaje poprzedni.
        }
      }),
    [room],
  )
  return image
}

/** Mówi serwerowi, kogo oglądamy. Po powrocie do gry serwer tego nie pamięta, więc pyta od nowa. */
function useWatching(room: GameConnection, live: boolean, want: string | null) {
  const sent = useRef<{ room: GameConnection; want: string | null }>(null)
  useEffect(() => {
    if (!live) return
    const before = sent.current?.room === room ? sent.current.want : null
    if (before === want) return
    sent.current = { room, want }
    send(room, 'watch', want)
  }, [room, live, want])
}

interface Podglad {
  share(frame: unknown): void
  /** Otwarty podgląd na cały ekran. */
  screen: ReactNode
  /** Przycisk na ekran czekania. Pusty, gdy nie ma czego oglądać. */
  button: ReactNode
}

/**
 * Podgląd cudzej gry dla tego, kto nie gra albo oddał już wynik. W `shared` stan wspólnej gry i tak jest
 * w pokoju. W `local` ekran czekania prosi o jeden obraz na próbę i dopiero gdy ten przyjdzie, pokazuje
 * przycisk, więc gra bez podglądu nigdy nie da pustego ekranu.
 */
export function usePodglad({ room, state, myId, live }: ScreenProps, game: Minigame | undefined, sharedState: unknown): Podglad {
  const [open, setOpen] = useState(false)
  const [chosen, setChosen] = useState<string>()
  const image = useFrame(room)
  const me = state.players[myId]!
  const local = game?.mode === 'local'
  const share = useShare(room, live && local && me.watched)

  const mayWatch = !me.playing || me.done
  const players = roundPlayers(Object.entries(state.players))
  const active = players.filter(({ id }) => {
    const player = state.players[id]!
    // Od rozłączonego obrazy nie przychodzą, a wspólną grę liczy serwer.
    return mayWatch && id !== myId && !player.done && (!local || player.sessionId !== '')
  })
  const target = nextTarget(players.map(({ id }) => id), active.map(({ id }) => id), chosen)
  const ready = target !== undefined && (local ? image !== undefined : sharedState !== undefined)
  useWatching(room, live, local && target !== undefined && (open || !image) ? target : null)

  // Przejście do następnego zostaje: gdy poprzedni wróci do gry, obraz nie przeskoczy z powrotem.
  useEffect(() => {
    if (open && target && target !== chosen) setChosen(target)
  }, [open, target])

  if (!game || !ready) return { share, screen: null, button: null }
  return {
    share,
    screen: open && (
      <Watch
        game={game}
        me={active.find(({ id }) => id === target)!}
        choices={active}
        players={players}
        state={sharedState}
        frame={local && image?.id === target ? image?.frame : undefined}
        difficulty={state.difficulty}
        handicap={state.players[target]!.handicap}
        seed={state.seed}
        onChoose={setChosen}
        onClose={() => setOpen(false)}
      />
    ),
    button: (
      <button type="button" className="primary" onClick={() => setOpen(true)}>
        Oglądaj grę
      </button>
    ),
  }
}
