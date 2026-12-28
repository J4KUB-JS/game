import type { Layout } from '../shared/minigame.ts'
import { Avatar, type GameView } from './Game.tsx'
import css from './game.module.css'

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

/** Kto z kim gra: dwie strony obok siebie. W układzie każdy na każdego nie ma stron. */
export function Sides({ state }: { state: GameView }) {
  if (state.layout === 'ffa') return null
  return (
    <div className={css.sides}>
      {[0, 1].map((team) => (
        <div key={team} className={css.side}>
          {state.layout === '1vRest' && team === 1 ? (
            <span>Reszta</span>
          ) : (
            side(state, team).map(([id, player]) => (
              <span key={id} className={css.member}>
                <Avatar player={player} />
                <span className={css.name}>{player.name}</span>
              </span>
            ))
          )}
        </div>
      ))}
    </div>
  )
}
