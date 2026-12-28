import { useRoomState } from '@colyseus/react'
import type { Snapshot } from '@colyseus/react'
import { useRef } from 'react'
import { COLORS } from '../shared/config.ts'
import type { GameState } from '../shared/state.ts'
import { Lobby } from './Lobby.tsx'
import { Play } from './Play.tsx'
import { Podium, Result } from './Result.tsx'
import type { GameConnection } from './session.ts'
import { Wheel } from './Wheel.tsx'

export type GameView = Snapshot<GameState>
export type PlayerView = GameView['players'][string]

export interface ScreenProps {
  room: GameConnection
  state: GameView
  /** Id gracza z tego telefonu. */
  myId: string
  /** false: nowe połączenie jeszcze nie dostało stanu i pokazujemy ostatni znany. */
  live: boolean
}

/** Pokazuje ekran fazy, w której jest pokój. */
export function Game({ room }: { room: GameConnection }) {
  const state = useRoomState(room)
  const last = useRef<{ roomId: string; state: GameView; myId: string } | null>(null)

  // Po powrocie do gry stan przez chwilę jest pusty. Zostajemy wtedy na ostatnim znanym,
  // żeby krótka utrata zasięgu nie zaczynała minigry od nowa.
  const myId = Object.entries(state?.players ?? {}).find(([, p]) => p.sessionId === room.sessionId)?.[0]
  const live = state !== undefined && myId !== undefined
  if (live) last.current = { roomId: room.roomId, state, myId }

  const known = last.current
  if (!known || known.roomId !== room.roomId || known.state.phase === 'lobby') return <Lobby room={room} />

  const props: ScreenProps = { room, state: known.state, myId: known.myId, live }
  switch (known.state.phase) {
    case 'wheel':
      // Ziarno też, bo koło może zakręcić się drugi raz w tej samej rundzie.
      return <Wheel key={`${known.state.round}/${known.state.seed}`} {...props} />
    case 'play':
      return <Play key={known.state.round} {...props} />
    case 'result':
      return <Result key={known.state.round} {...props} />
    case 'podium':
      return <Podium {...props} />
  }
}

export function Avatar({ player }: { player: PlayerView }) {
  const color = COLORS[player.color]!
  return (
    <span className="avatar" style={{ background: color.bg, color: color.ink }}>
      {Array.from(player.name)[0]}
    </span>
  )
}
