import { Imie } from '../../minigames/wspolne/Postac.tsx'
import type { Minigame, MinigamePlayer } from '../shared/minigame.ts'
import { MinigameStage } from './MinigameStage.tsx'
import css from './watch.module.css'

const noop = () => {}

interface Props {
  game: Minigame
  /** Oglądany gracz i wszyscy, których można teraz wybrać. */
  me: MinigamePlayer
  choices: MinigamePlayer[]
  players: MinigamePlayer[]
  /** Stan wspólnej gry, tylko `shared`. */
  state: unknown
  /** Obraz oglądanego gracza, tylko `local`. undefined: jeszcze nie przyszedł. */
  frame: unknown
  difficulty: number
  handicap: number
  seed: number
  onChoose(id: string): void
  onClose(): void
}

/** Podgląd trwającej gry oczami wybranego gracza. Dotyk zatrzymuje się na nakładce, więc widz nic nie zepsuje. */
export function Watch({ game, me, choices, frame, onChoose, onClose, ...view }: Props) {
  return (
    <>
      {game.mode === 'local' && frame === undefined ? (
        <p className={css.waiting}>Czekamy na obraz</p>
      ) : (
        <div className={css.scene}>
          <MinigameStage key={me.id} {...view} game={game} me={me} frame={frame} started send={noop} onEnd={noop} />
        </div>
      )}
      <div className={css.watch}>
        <div className={css.bar}>
          <span className={css.label}>Oglądasz</span>
          <div className={css.names}>
            {choices.map((player) => (
              <button key={player.id} type="button" aria-pressed={player.id === me.id} onClick={() => onChoose(player.id)}>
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
