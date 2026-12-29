import { useEffect, useState } from 'react'
import { COLORS, MIN_PLAYERS, RESULT_MIN_MS, SKIP_MS } from '../shared/config.ts'
import { Avatar, type GameView, type PlayerView, type ScreenProps } from './Game.tsx'
import { hasPenalty } from '../shared/actions.ts'
import { taskSeconds } from '../shared/tasks.ts'
import { TaskTimer } from './TaskTimer.tsx'
import css from './game.module.css'
import { Czekamy, Kary, Prezent, todosIn } from './PoRundzie.tsx'
import own from './porundzie.module.css'
import { OpinionCard, OpinionSummary } from './Opinie.tsx'
import { SabotagePicker } from './SabotagePicker.tsx'
import { leaveRoom, send } from './session.ts'
import { listNames } from './Sides.tsx'

/** Kto wygrał w układzie z drużynami. W każdym na każdego widać to w tabeli. */
function winnersText(state: GameView): string | null {
  const playing = Object.values(state.players).filter((p) => p.playing)
  if (state.layout === 'ffa' || !playing.length) return null
  const names = playing.filter((p) => p.gained > 0).map((p) => p.name)
  if (!names.length) return playing.some(hasPenalty) ? 'Remis, przegrywają wszyscy.' : null
  return `${names.length > 1 ? 'Wygrywają' : 'Wygrywa'} ${listNames(names)}.`
}

const guessed = (player: PlayerView) => player.bet >= 0 && player.gained > 0

function headline(me: PlayerView | undefined, players: PlayerView[]): string {
  if (me?.gives) return 'Rozdajesz!'
  if (me?.shots) return 'Pijesz!'
  if (me?.hasTask) return 'Masz zadanie!'
  if (me && guessed(me)) return 'Trafiasz!'
  if (players.some(hasPenalty)) return me?.playing ? 'Uff, nie ty' : 'Koniec rundy'
  if (players.some((p) => p.gives)) return 'Uważaj!'
  return 'Nikt nie pije'
}

/** Kolor szyldu: czerwony, gdy coś mnie czeka, niebieski, gdy rozdaję, zielony, gdy mam spokój. */
const tone = (me: PlayerView | undefined) => (me?.gives ? css.star : me && hasPenalty(me) ? '' : css.good)

/** Kto pije i kto to potwierdza, sabotaż na następną rundę, a pod spodem tabela wieczoru. */
export function Result(props: ScreenProps) {
  const { room, state, myId } = props
  const ready = useAfter(RESULT_MIN_MS)
  const canSkip = useAfter(SKIP_MS)

  const players = Object.values(state.players)
  const me = state.players[myId]
  const winners = winnersText(state)
  const slow = [...new Set(todosIn(state).map(({ id }) => id))]
  const waiting = slow.length > 0
  const isLast = state.round >= state.rounds
  const next = () => send(room, 'next', null)

  return (
    <main>
      <h1 className={`title ${tone(me)}`}>{headline(me, players)}</h1>
      {winners && <p className="rule">{winners}</p>}
      {me && guessed(me) && <p className="rule">Dobry typ, masz punkt.</p>}
      <Prezent {...props} />
      <Kary {...props} />
      {players.some((p) => p.hasTask) && (
        <div className="result card">
          Zadanie: {state.task}
          {taskSeconds(state.task) && <TaskTimer seconds={taskSeconds(state.task)!} />}
        </div>
      )}
      {!isLast && <SabotagePicker room={room} state={state} myId={myId} />}
      <Czekamy state={state} myId={myId} />
      {waiting && canSkip && (
        <button type="button" className={own.skip} onClick={next}>
          Nie czekamy, grajmy dalej
        </button>
      )}
      <OpinionCard room={room} state={state} />
      <Table state={state} myId={myId} gains />
      <Advance state={state} ready={ready && !waiting} onClick={next}>
        {waiting ? waitingText(slow, state, myId) : isLast ? 'Na podium' : 'Dalej'}
      </Advance>
    </main>
  )
}

/** Napis na zablokowanym przycisku: najpierw „Ty”, bo to jedyna osoba, którą ten telefon może pogonić. */
function waitingText(ids: string[], state: GameView, myId: string) {
  if (ids.includes(myId)) return 'Teraz ty'
  const more = ids.length > 1 ? ` +${ids.length - 1}` : ''
  return `Czekamy: ${state.players[ids[0]!]!.name}${more}`
}

function useAfter(ms: number) {
  const [passed, setPassed] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setPassed(true), ms)
    return () => clearTimeout(timer)
  }, [ms])
  return passed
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
        Tabela wieczoru{gains && `, runda ${state.round} z ${state.rounds}`}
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
