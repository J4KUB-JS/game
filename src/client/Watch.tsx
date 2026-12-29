import { useState } from 'react'
import { Imie } from '../../minigames/wspolne/Postac.tsx'
import type { Minigame, MinigamePlayer } from '../shared/minigame.ts'
import { MinigameStage } from './MinigameStage.tsx'
import css from './watch.module.css'

const noop = () => {}

interface Props {
  game: Minigame
  players: MinigamePlayer[]
  state: unknown
  difficulty: number
  seed: number
  onClose(): void
}

/** Podgląd trwającej wspólnej gry oczami wybranego gracza. Dotyk zatrzymuje się na nakładce, więc widz nic nie zepsuje. */
export function Watch({ game, players, state, difficulty, seed, onClose }: Props) {
  const [chosen, setChosen] = useState(players[0]!.id)
  const me = players.find(({ id }) => id === chosen) ?? players[0]!
  return (
    <>
      <MinigameStage key={me.id} game={game} me={me} players={players} difficulty={difficulty} handicap={0} seed={seed} state={state} started send={noop} onEnd={noop} />
      <div className={css.watch}>
        <div className={css.bar}>
          <span className={css.label}>Oglądasz</span>
          <div className={css.names}>
            {players.map((player) => (
              <button key={player.id} type="button" aria-pressed={player.id === me.id} onClick={() => setChosen(player.id)}>
                <Imie bg={player.bg} ink={player.ink}>
                  {player.name}
                </Imie>
              </button>
            ))}
          </div>
          <button type="button" className={css.close} onClick={onClose}>
            Wróć
          </button>
        </div>
      </div>
    </>
  )
}
