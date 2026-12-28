import { useEffect, useState } from 'react'
import { minigames } from '../../minigames/index.ts'
import { COLORS } from '../shared/config.ts'
import type { MinigamePlayer } from '../shared/minigame.ts'
import { Avatar, type ScreenProps } from './Game.tsx'
import css from './game.module.css'
import { MinigameStage } from './MinigameStage.tsx'
import { HitNotice, hitsOn } from './SabotagePicker.tsx'
import { leaveRoom, send } from './session.ts'

const noop = () => {}

/** Minigra, a po oddaniu wyniku czekanie na pozostałych. */
export function Play({ room, state, myId, live }: ScreenProps) {
  /** undefined: jeszcze gra. null: czas minął bez wyniku. */
  const [score, setScore] = useState<number | null>()
  const me = state.players[myId]!
  const game = minigames.find((g) => g.id === state.gameId)

  // Wynik oddany bez zasięgu idzie drugi raz po powrocie, serwer i tak liczy pierwszy.
  useEffect(() => {
    if (live && typeof score === 'number' && !me.done) send(room, 'score', score)
  }, [room, live, score])

  const inRound = Object.entries(state.players).filter(([, player]) => player.playing)

  if (game && me.playing && !me.done && score === undefined) {
    const players = inRound.map(([id, { name, color }], team): MinigamePlayer => {
      const { bg, ink } = COLORS[color]!
      return { id, name, bg, ink, team }
    })
    return (
      <MinigameStage
        game={game}
        me={players.find((player) => player.id === myId)!}
        players={players}
        difficulty={state.difficulty}
        handicap={me.handicap}
        seed={state.seed}
        sabotages={hitsOn(state, myId).map((hit) => hit.sabotage)}
        note={<HitNotice state={state} myId={myId} />}
        send={noop}
        onEnd={setScore}
      />
    )
  }

  return (
    <main>
      <h1 className="title">{!me.playing ? 'Zaraz grasz' : score === null ? 'Koniec czasu' : 'Gotowe!'}</h1>
      <p className="rule">{me.playing ? 'Czekamy na resztę.' : 'Wchodzisz od następnej rundy.'}</p>
      <ul className={css.rows}>
        {inRound.map(([id, player]) => (
          <li key={id}>
            <Avatar player={player} />
            <span className={css.name}>{player.name}</span>
            <span>{player.done ? 'gotowe' : player.sessionId ? 'gra…' : 'rozłączony'}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="quiet" onClick={leaveRoom}>
        Wyjdź z pokoju
      </button>
    </main>
  )
}
