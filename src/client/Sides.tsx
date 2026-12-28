import type { Layout } from '../shared/minigame.ts'
import { Avatar, type GameView, type ScreenProps } from './Game.tsx'
import css from './game.module.css'
import { send } from './session.ts'

export const LAYOUT_NAMES: Record<Layout, string> = {
  ffa: 'Każdy na każdego',
  duel: 'Pojedynek',
  '2v2': '2 na 2',
  '1vRest': 'Jeden na resztę',
}

/** „Anna, Bartek i Celina” */
export const listNames = (names: string[]) => new Intl.ListFormat('pl').format(names)

const side = (state: GameView, team: number) =>
  Object.entries(state.players).filter(([, player]) => player.playing && player.team === team)

export const teamNames = (state: GameView, team: number) =>
  listNames(side(state, team).map(([, player]) => player.name))

export const canBet = ({ state, myId }: Pick<ScreenProps, 'state' | 'myId'>) =>
  state.betsOpen && state.players[myId]?.playing === false

/** Kto z kim gra: dwie strony obok siebie. Kto nie gra, naciska stronę, na którą stawia. */
export function Sides(props: ScreenProps) {
  const { room, state, myId } = props
  if (state.layout === 'ffa') return null
  const bet = state.players[myId]?.bet
  return (
    <div className={css.sides}>
      {[0, 1].map((team) => {
        const content =
          state.layout === '1vRest' && team === 1 ? (
            <span>Reszta</span>
          ) : (
            side(state, team).map(([id, player]) => (
              <span key={id} className={css.member}>
                <Avatar player={player} />
                <span className={css.name}>{player.name}</span>
              </span>
            ))
          )
        return canBet(props) ? (
          <button
            key={team}
            type="button"
            className={css.side}
            aria-pressed={bet === team}
            onClick={() => send(room, 'bet', team)}
          >
            {content}
          </button>
        ) : (
          <div key={team} className={css.side} data-bet={bet === team}>
            {content}
          </div>
        )
      })}
    </div>
  )
}
