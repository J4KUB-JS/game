import { useEffect, useState } from 'react'
import { COLORS, MIN_PLAYERS, RESULT_MIN_MS, ROUNDS } from '../shared/config.ts'
import { Avatar, type GameView, type PlayerView, type ScreenProps } from './Game.tsx'
import { taskSeconds } from '../shared/tasks.ts'
import { TaskTimer } from './TaskTimer.tsx'
import css from './game.module.css'
import { OpinionCard, OpinionSummary } from './Opinie.tsx'
import { SabotagePicker } from './SabotagePicker.tsx'
import { leaveRoom, send } from './session.ts'
import { listNames } from './Sides.tsx'

/** Cztery łyki pije samotny, gdy przegra z resztą przy stawce dwóch. */
const sipsText = (sips: number) => (sips === 1 ? 'pije łyk' : sips === 2 ? 'pije dwa łyki' : 'pije cztery łyki')

/** Kto wygrał w układzie z drużynami. W każdym na każdego widać to w tabeli. */
function winnersText(state: GameView): string | null {
  const playing = Object.values(state.players).filter((p) => p.playing)
  if (state.layout === 'ffa' || !playing.length) return null
  const names = playing.filter((p) => p.gained > 0).map((p) => p.name)
  if (!names.length) return playing.some((p) => p.sips || p.hasTask) ? 'Remis, przegrywają wszyscy.' : null
  return `${names.length > 1 ? 'Wygrywają' : 'Wygrywa'} ${listNames(names)}.`
}

const guessed = (player: PlayerView) => player.bet >= 0 && player.gained > 0

function hitText(player: PlayerView, together: boolean): string {
  if (player.gives) return together ? 'rozdaje razem z drużyną' : 'rozdaje dwa łyki'
  const text = player.hasTask ? 'robi zadanie' : sipsText(player.sips)
  return player.bet >= 0 ? `pudło, ${text}` : text
}

function headline(me: PlayerView | undefined, players: PlayerView[]): string {
  if (me?.gives) return 'Rozdajesz!'
  if (me?.sips) return 'Pijesz!'
  if (me?.hasTask) return 'Masz zadanie!'
  if (me && guessed(me)) return 'Trafiasz!'
  if (players.some((p) => p.gives)) return 'Uważaj!'
  if (players.some((p) => p.sips || p.hasTask)) return me?.playing ? 'Uff, nie ty' : 'Koniec rundy'
  return 'Nikt nie pije'
}

/** Kolor szyldu: czerwony, gdy coś mnie czeka, niebieski, gdy rozdaję, zielony, gdy mam spokój. */
const tone = (me: PlayerView | undefined) => (me?.gives ? css.star : me?.sips || me?.hasTask ? '' : css.good)

/** Kto pije i ile, pod spodem tabela wieczoru. */
export function Result({ room, state, myId }: ScreenProps) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), RESULT_MIN_MS)
    return () => clearTimeout(timer)
  }, [])

  const players = Object.values(state.players)
  const me = state.players[myId]
  const hit = Object.entries(state.players).filter(([, p]) => p.sips || p.hasTask || p.gives)
  // Rozdane łyki mogą trafić na kogoś bez alkoholu, wtedy też należy się zadanie.
  const giveaway = players.some((p) => p.gives)
  // Drużyna rozdaje dwa łyki razem, a nie każdy po dwa.
  const together = (state.layout === '2v2' || state.layout === '1vRest') && players.filter((p) => p.gives).length > 1
  const winners = winnersText(state)
  const showTask = players.some((p) => p.hasTask) || (giveaway && players.some((p) => p.noAlcohol))

  return (
    <main>
      <h1 className={`title ${tone(me)}`}>{headline(me, players)}</h1>
      {winners && <p className="rule">{winners}</p>}
      {me && guessed(me) && <p className="rule">Dobry typ, masz punkt.</p>}
      {me?.gives && (
        <p className="rule">{together ? 'Rozdajcie razem dwa łyki, komu chcecie.' : 'Rozdaj dwa łyki, komu chcesz.'}</p>
      )}
      {hit.length > 0 && (
        <ul className={css.rows}>
          {hit.map(([id, player]) => (
            <li key={id} className={player.gives ? css.gives : css.drinks}>
              <Avatar player={player} mood={player.gives ? 'happy' : player.hasTask ? 'scared' : 'hit'} />
              <span className={css.name}>
                {player.name}
                <span className={css.fate}>
                  {hitText(player, together)}
                  {Array.from({ length: player.gives ? 2 : player.sips }, (_, i) => (
                    <Mug key={i} />
                  ))}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {showTask && (
        <div className="result card">
          {giveaway ? 'Bez alkoholu? Zamiast łyków: ' : 'Zadanie: '}
          {state.task}
          {taskSeconds(state.task) && <TaskTimer seconds={taskSeconds(state.task)!} />}
        </div>
      )}
      <OpinionCard room={room} state={state} />
      {state.round < ROUNDS && <SabotagePicker room={room} state={state} myId={myId} />}
      <Table state={state} myId={myId} gains />
      <Advance state={state} ready={ready} onClick={() => send(room, 'next', null)}>
        {state.round >= ROUNDS ? 'Na podium' : 'Dalej'}
      </Advance>
    </main>
  )
}

export function Podium({ room, state, myId }: ScreenProps) {
  const ranked = ranking(state)
  const winners = ranked.filter(({ place }) => place === 1).map(({ player }) => player.name)
  // Drugie miejsce po lewej, pierwsze w środku, trzecie po prawej.
  const steps = [ranked[1], ranked[0], ranked[2]].filter((entry) => entry !== undefined)

  return (
    <main>
      <Konfetti />
      <h1 className={`title ${css.star}`}>Podium</h1>
      <p className="rule">
        {winners.length > 1 ? 'Wygrywają' : 'Wygrywa'} {winners.join(', ')}
      </p>
      <div className={css.podium}>
        {steps.map(({ id, player, place }) => (
          <div key={id}>
            {place === 1 && <Crown />}
            <Avatar player={player} mood={place === 1 ? 'happy' : 'ok'} />
            <span className={css.name}>{player.name}</span>
            <span className={css.step} data-place={place}>
              {place}
            </span>
          </div>
        ))}
      </div>
      <Table state={state} myId={myId} />
      <OpinionSummary room={room} />
      <Advance state={state} ready onClick={() => send(room, 'rematch', null)}>
        Rewanż
      </Advance>
    </main>
  )
}

/** Kto ma tyle samo punktów, dzieli miejsce. */
function ranking(state: GameView) {
  const players = Object.entries(state.players)
  return players
    .map(([id, player]) => ({ id, player, place: 1 + players.filter(([, p]) => p.points > player.points).length }))
    .sort((a, b) => a.place - b.place)
}

function Table({ state, myId, gains = false }: { state: GameView; myId: string; gains?: boolean }) {
  return (
    <section className={css.table}>
      <h2>
        Tabela wieczoru{gains && `, runda ${state.round} z ${ROUNDS}`}
      </h2>
      <ol>
        {ranking(state).map(({ id, player, place }) => (
          <li key={id} className={id === myId ? css.mine : ''}>
            <span className={css.place} data-place={place}>
              {place}
            </span>
            <Avatar player={player} />
            <span className={css.name}>{player.name}</span>
            {gains && player.gained > 0 && <small>+{player.gained}</small>}
            <strong>{player.points} pkt</strong>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function Mug() {
  return (
    <svg className={css.mug} viewBox="0 0 34 34" aria-hidden="true" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round">
      <path d="M23 14h4q4 0 4 4v4q0 4-4 4h-4" fill="none" />
      <path d="M5 11h18v20H5Z" fill="#f29a1f" />
      <path d="M3 12q-1-6 5-6 3-5 8-2 7-1 8 4 3 4-1 6-5 3-9 0-6 3-11-2Z" fill="#fff" />
    </svg>
  )
}

const PAPERS = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  animationDelay: `${-((i * 0.61) % 5)}s`,
  animationDuration: `${4 + (i % 4) * 0.7}s`,
  background: COLORS[i % COLORS.length]!.bg,
}))

const Konfetti = () => (
  <div className={css.confetti} aria-hidden="true">
    {PAPERS.map((style, i) => (
      <i key={i} style={style} />
    ))}
  </div>
)

function Crown() {
  return (
    <svg className={css.crown} viewBox="0 0 48 32" aria-hidden="true">
      <path d="M5 28L3 7l12 8 9-12 9 12 12-8-2 21Z" fill="var(--bg)" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  )
}

interface AdvanceProps {
  state: GameView
  ready: boolean
  onClick(): void
  children: string
}

function Advance({ state, ready, onClick, children }: AdvanceProps) {
  const alone = Object.values(state.players).filter((p) => p.sessionId).length < MIN_PLAYERS
  return (
    <div className={css.advance}>
      <button type="button" className="primary" disabled={!ready || alone} onClick={onClick}>
        {alone ? 'Czekamy, aż ktoś wróci' : children}
      </button>
      <button type="button" className="quiet" onClick={leaveRoom}>
        Wyjdź z pokoju
      </button>
    </div>
  )
}
