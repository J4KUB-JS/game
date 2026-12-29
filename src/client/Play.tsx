import { useEffect, useState } from 'react'
import { minigames } from '../../minigames/index.ts'
import { hasBets, roundPlayers } from '../shared/layouts.ts'
import { getsTask } from '../shared/settings.ts'
import { Avatar, type ScreenProps } from './Game.tsx'
import css from './game.module.css'
import { Ikona } from './Ikona.tsx'
import { MinigameStage } from './MinigameStage.tsx'
import { HitNotice, hitsOn } from './SabotagePicker.tsx'
import { useSteadyState } from './playout.ts'
import { leaveRoom, send } from './session.ts'
import { canBet, LAYOUT_NAMES, Sides, teamNames } from './Sides.tsx'
import { Watch } from './Watch.tsx'

const noop = () => {}

/** Minigra, a po oddaniu wyniku czekanie na pozostałych. */
export function Play(props: ScreenProps) {
  const { room, state, myId, live } = props
  /** undefined: jeszcze gra. null: czas minął bez wyniku. */
  const [score, setScore] = useState<number | null>()
  const me = state.players[myId]!
  const game = minigames.find((g) => g.id === state.gameId)

  // Wynik oddany bez zasięgu idzie drugi raz po powrocie, serwer i tak liczy pierwszy.
  useEffect(() => {
    if (live && typeof score === 'number' && !me.done) send(room, 'score', score)
  }, [room, live, score])

  const shared = game?.mode === 'shared'
  // Ten sam obiekt, dopóki nie przyjdzie nowy stan: po jego zmianie minigra poznaje nowy ruch.
  const sharedState = useSteadyState(room, shared && Boolean(state.shared), state.shared)
  const [watching, setWatching] = useState(false)

  const inRound = Object.entries(state.players).filter(([, player]) => player.playing)

  if (game && me.playing && !me.done && score === undefined) {
    const players = roundPlayers(Object.entries(state.players))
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
        state={sharedState}
        started={sharedState !== undefined}
        send={shared ? (input) => send(room, 'input', input) : noop}
        // Wspólną grę kończy serwer i sam zna wyniki.
        onEnd={shared ? noop : setScore}
      />
    )
  }

  // W pojedynku i 2 na 2 reszta stołu patrzy. Kto dołączył do innego układu w trakcie, czeka na swoją rundę.
  if (!me.playing && state.layout !== 'ffa') {
    const betting = canBet(props)
    const canWatch = game && sharedState !== undefined
    if (canWatch && watching) {
      return (
        <Watch
          game={game}
          players={roundPlayers(Object.entries(state.players))}
          state={sharedState}
          difficulty={state.difficulty}
          seed={state.seed}
          onClose={() => setWatching(false)}
        />
      )
    }
    return (
      <main>
        <h1 className="title">{betting ? 'Kto wygra?' : LAYOUT_NAMES[state.layout]}</h1>
        <p className="rule">
          {betting
            ? `Trafienie to punkt, pudło to ${getsTask(state.shots, me.noAlcohol, me.justDrank) ? 'zadanie' : 'szot'}.`
            : me.bet >= 0
              ? `Stawiasz na: ${teamNames(state, me.bet)}.`
              : hasBets(state.layout)
                ? 'W tej rundzie nie obstawiasz.'
                : 'Wchodzisz od następnej rundy.'}
        </p>
        <Sides {...props} />
        {game && (
          <p className={css.gameName}>
            <Ikona id={game.id} />
            Minigra: {game.name}
          </p>
        )}
        {canWatch && (
          <button type="button" className="primary" onClick={() => setWatching(true)}>
            Oglądaj grę
          </button>
        )}
        <button type="button" className="quiet" onClick={leaveRoom}>
          Wyjdź z pokoju
        </button>
      </main>
    )
  }

  return (
    <main>
      <h1 className={`title ${score === null ? '' : css.good}`}>
        {!me.playing ? 'Zaraz grasz' : score === null ? 'Koniec czasu' : 'Gotowe!'}
      </h1>
      <p className="rule">{me.playing ? 'Czekamy na resztę.' : 'Wchodzisz od następnej rundy.'}</p>
      <ul className={css.rows}>
        {inRound.map(([id, player]) => (
          <li key={id}>
            <Avatar player={player} mood={player.done ? 'happy' : player.sessionId ? 'effort' : 'scared'} />
            <span className={css.name}>{player.name}</span>
            <span className={player.done ? css.done : css.busy}>
              {player.done ? 'gotowe' : player.sessionId ? 'gra…' : 'rozłączony'}
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="quiet" onClick={leaveRoom}>
        Wyjdź z pokoju
      </button>
    </main>
  )
}
