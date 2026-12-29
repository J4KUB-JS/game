import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import type { MinigamePlayer, ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Tabliczka, wstrzas, type Ton } from '../wspolne/Klocki.tsx'
import { Imie, Postac, type Mood as Mina } from '../wspolne/Postac.tsx'
import { buzz, chord, tone, unlock } from './dzwiek.ts'
import { Filozof, type Mood } from './Filozof.tsx'
import { BULL, ROUNDS, loner, restOf, times, verdict, worth, type Move, type State, type Verdict } from './logic.ts'
import { TAKES } from './mysli.ts'
import { Tlo } from './Tlo.tsx'
import css from './noc.module.css'

/** Kolejność odkrycia: bębny, twarze od lewej, werdykt stołu, a na końcu mój strzał. */
const FACES_AT = 900
const FACES_MS = 1500
const SHOUT_AT = FACES_AT + FACES_MS + 200
const MINE_AT = SHOUT_AT + 900
const POINTS_AT = MINE_AT + 450

const WORD_MS = 130
/** Tyle ruchów na sekundę wystarczy, żeby po końcu czasu liczyło się miejsce, które gracz widział. */
const SEND_MS = 100
/** Margines linii po obu stronach pola dotyku, w pikselach. Ten sam jest w CSS. */
const EDGE = 26

const SHOUTS: Record<Verdict, { text: string; mood: Mood; ton: Ton; notes: number[] }> = {
  split: { text: 'Stół pękł na pół!', mood: 'wow', ton: 'bad', notes: [392, 494, 698] },
  same: { text: 'Jednomyślnie!', mood: 'glad', ton: 'good', notes: [392, 494, 587] },
  true: { text: 'To jest prawda.', mood: 'glad', ton: 'good', notes: [392, 494, 587] },
  false: { text: 'Bzdura!', mood: 'sad', ton: 'bad', notes: [392, 330, 294] },
  depends: { text: 'To zależy…', mood: 'think', ton: 'ok', notes: [392, 440, 494] },
  silent: { text: 'Cisza przy stole.', mood: 'sad', ton: 'ok', notes: [330, 294] },
}

export function View({ me, players, handicap, state, send }: ViewProps) {
  // Szkielet może narysować grę, zanim przyjdzie pierwszy stan.
  return state ? <Table me={me} players={players} handicap={handicap} state={state as State} send={send} /> : <div className={css.game}><Tlo /></div>
}

function Table({ me, players, handicap, state, send }: Omit<ViewProps, 'finish' | 'seed' | 'difficulty' | 'state'> & { state: State }) {
  const { round, phase, ms } = state
  const words = useMemo(() => TAKES[state.takes[round]!]!.split(' '), [state.takes[round]])
  const pair = players.length === 2
  const last = round === ROUNDS - 1
  const show = phase === 'show'
  const talking = phase === 'own' && ms < words.length * WORD_MS + 300
  const result = SHOUTS[verdict(state)]
  const mood: Mood = talking ? 'talk' : show && ms >= SHOUT_AT ? result.mood : 'think'
  const shownSum = show && ms < POINTS_AT ? state.sum[me.id]! - state.got[me.id]! : state.sum[me.id]!

  useEffect(() => {
    if (!talking) return
    const timer = setInterval(() => tone({ from: 120 + Math.random() * 50, ms: 90, type: 'sawtooth', volume: 0.05 }), WORD_MS)
    return () => clearInterval(timer)
  }, [talking])

  const rest = restOf(state, me.id)
  const guess = state.guess[me.id]
  const share = rest === null || guess === undefined ? 0 : worth(Math.abs(rest - guess), state.difficulty)
  const got = state.got[me.id] ?? 0
  const ton: Ton = got === 0 ? 'bad' : share >= 60 ? 'good' : share >= 25 || rest === null ? 'ok' : 'bad'
  const pointed = show && ms >= POINTS_AT

  return (
    <div className={css.game} data-testid="noc" data-phase={phase} data-round={round}>
      {/* Tło na osobnej warstwie: ruch filozofa nie każe rysować go od nowa. */}
      <Tlo />
      <Tabliczka label="Punkty">
        <span data-testid="noc-suma">{shownSum}</span>
      </Tabliczka>
      <p className={`${css.round} ${last ? css.gold : ''}`}>{last ? 'Ostatnia myśl ×2' : `Myśl ${round + 1} z ${ROUNDS}`}</p>
      <p key={round} className={css.take}>
        {words.map((word, i) => (
          <span key={i} style={{ animationDelay: `${i * WORD_MS}ms` }}>
            {word}{' '}
          </span>
        ))}
      </p>
      <div className={css.scene}>
        <Filozof mood={mood} />
        <div className={`${css.okrzyk} ${pointed ? css.mniejszy : ''}`}>
          {show && ms >= SHOUT_AT && ms < MINE_AT + 300 && (
            <Okrzyk key="stol" ton={result.ton}>
              <b className={css.napis}>{result.text}</b>
            </Okrzyk>
          )}
          {pointed && (
            <Okrzyk key="moje" ton={ton}>
              +{got}
            </Okrzyk>
          )}
        </div>
      </div>
      <div className={`${css.panel} ${pointed && ton === 'bad' ? wstrzas : ''}`}>
        {show ? (
          <Reveal state={state} me={me} players={players} pair={pair} notes={result.notes} />
        ) : (
          <Choice key={`${round}${phase}`} state={state} me={me} players={players} pair={pair} handicap={handicap} send={send} />
        )}
      </div>
    </div>
  )
}

interface ChoiceProps {
  state: State
  me: MinigamePlayer
  players: MinigamePlayer[]
  pair: boolean
  handicap: number
  send(input: unknown): void
}

/** Jeden wybór na linii: najpierw własne zdanie, potem reszta stołu. */
function Choice({ state, me, players, pair, handicap, send }: ChoiceProps) {
  const { phase, round, sure } = state
  const own = phase === 'own'
  // Kto wrócił w środku gry, widzi swój poprzedni wybór.
  const [aim, setAim] = useState<number | null>(() => (own ? state.own : state.guess)[me.id] ?? null)
  const [locked, setLocked] = useState(sure.includes(me.id))
  const [sway, setSway] = useState(0)
  const finger = useRef<number | null>(null)
  const sent = useRef<number | null>(null)
  const x = aim === null ? null : Math.min(1, Math.max(0, aim + (locked ? 0 : sway)))
  const live = useRef(x)
  live.current = x

  const tell = (at: number, done: boolean) => {
    sent.current = at
    send({ round, phase, x: at, sure: done } satisfies Move)
  }

  // Liderowi trzęsie się ręka, gdy zgaduje resztę. Liczy się miejsce, które widać.
  const shaky = !own && handicap > 0 && !locked
  useEffect(() => {
    if (!shaky) return
    const begin = performance.now()
    let request = requestAnimationFrame(function move() {
      const t = (performance.now() - begin) / 1000
      setSway((Math.sin(t * 3.1) * 0.7 + Math.sin(t * 5.3 + 1) * 0.3) * 0.13 * handicap)
      request = requestAnimationFrame(move)
    })
    return () => cancelAnimationFrame(request)
  }, [shaky])

  useEffect(() => {
    if (locked) return
    const timer = setInterval(() => {
      const at = live.current
      if (at !== null && at !== sent.current) tell(at, false)
    }, SEND_MS)
    return () => clearInterval(timer)
  }, [locked])

  const total = times(state.difficulty)[phase]
  const left = Math.max(0, 1 - state.ms / total)
  const seconds = Math.ceil((total - state.ms) / 1000)
  useEffect(() => {
    if (!locked && seconds <= 3 && seconds > 0) tone({ from: 880, ms: 60, type: 'square', volume: 0.05 })
  }, [seconds, locked])

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (finger.current !== event.pointerId || locked) return
    // Miejsce liczone w obrębie pola, bo pod sabotażem Lustro ekran jest odwrócony.
    const at = (event.nativeEvent.offsetX - EDGE) / (event.currentTarget.clientWidth - 2 * EDGE)
    setAim(Math.min(1, Math.max(0, at)))
  }
  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    if (finger.current !== null || locked) return
    finger.current = event.pointerId
    if (aim === null) tone({ from: 520, ms: 80 })
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Palec zdążył już zniknąć.
    }
    drag(event)
  }
  function release(event: PointerEvent) {
    unlock()
    if (finger.current === event.pointerId) finger.current = null
  }
  function confirm() {
    unlock()
    if (x === null || locked) return
    setAim(x)
    setLocked(true)
    tell(x, true)
    chord([740, 988], 70)
    buzz(15)
  }

  const waiting = players.length - sure.length
  const title = own ? 'Co TY o tym myślisz?' : pair ? 'A co myśli druga osoba?' : 'A co na to reszta?'
  const hint = locked ? (waiting > 0 ? `Czekamy: ${waiting}` : 'Gotowe') : own ? 'Nikt tego teraz nie widzi' : pair ? 'Celuj w jej odpowiedź' : 'Celuj w średnią pozostałych'
  const mine = state.own[me.id]
  return (
    <>
      <div className={css.clock}>
        <i className={seconds <= 3 ? css.hurry : ''} style={{ transform: `scaleX(${left})` }} />
      </div>
      <h2 className={css.ask}>{title}</h2>
      <p className={css.sub}>{hint}</p>
      <div className={css.touch} onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={release} data-testid="noc-linia">
        <Line>
          {!own && mine !== undefined && <Pin at={mine} faded><Face player={me} /></Pin>}
          {x !== null && (
            <Pin at={x} drop>
              {own ? <Face player={me} mood={locked ? 'happy' : 'ok'} /> : <Eye />}
            </Pin>
          )}
        </Line>
      </div>
      <button type="button" className={css.ok} disabled={x === null || locked} onClick={confirm}>
        {locked ? 'Zapisane' : x === null ? 'Dotknij linii' : 'Pewne'}
      </button>
    </>
  )
}

interface RevealProps {
  state: State
  me: MinigamePlayer
  players: MinigamePlayer[]
  pair: boolean
  notes: number[]
}

function Reveal({ state, me, players, pair, notes }: RevealProps) {
  const { ms } = state
  const spots = useMemo(() => stack(state.own), [state.round])
  const every = FACES_MS / Math.max(1, spots.length)
  const faces = ms < FACES_AT ? 0 : Math.min(spots.length, 1 + Math.floor((ms - FACES_AT) / every))
  const goal = restOf(state, me.id)
  const guess = state.guess[me.id]
  const got = state.got[me.id] ?? 0
  const error = goal === null || guess === undefined ? null : Math.abs(goal - guess)
  const bull = error !== null && error <= BULL
  const wolf = loner(state)

  const drums = Math.floor(ms / 110)
  const drumming = ms < FACES_AT
  useEffect(() => {
    if (drumming) tone({ from: 90 + drums * 9, to: 50, ms: 100, type: 'sine', volume: 0.3 })
  }, [drums, drumming])
  useEffect(() => {
    if (faces === 0) return
    tone({ from: 260 + faces * 60, ms: 140 })
    buzz(12)
  }, [faces])
  const shouted = ms >= SHOUT_AT
  useEffect(() => {
    if (shouted) chord(notes, 100)
  }, [shouted])
  const pointed = ms >= POINTS_AT
  useEffect(() => {
    if (!pointed) return
    if (bull) {
      chord([523, 659, 784, 1047], 70)
      buzz([30, 30, 70])
    } else tone({ from: got > 0 ? 660 : 170, ms: 200 })
  }, [pointed])

  const share = error === null ? 0 : worth(error, state.difficulty)
  const title = !pointed
    ? 'Karty na stół…'
    : guess === undefined || state.own[me.id] === undefined
      ? 'Nic nie mówisz?'
      : error === null
        ? 'Nikt inny się nie odezwał'
        : bull
          ? 'Czytasz w myślach!'
          : share >= 60
            ? 'Znasz ich jak mało kto'
            : share >= 25
              ? 'Blisko'
              : 'Pudło. Kim oni są?'
  const top = Math.max(0, ...Object.values(state.got))
  const best = top === 0 ? [] : players.filter(({ id }) => state.got[id] === top).map(({ id, name }) => (id === me.id ? 'TY' : name))
  const lonely = wolf === null ? '' : wolf === me.id ? 'Samotny wilk: TY' : `Samotny wilk: ${players.find(({ id }) => id === wolf)?.name ?? ''}`
  const split = shouted && verdict(state) === 'split'
  const moodOf = (id: string): Mina => {
    if (!pointed) return split ? 'scared' : 'ok'
    const points = state.got[id] ?? 0
    return points === 0 ? 'hit' : points === top ? 'happy' : 'ok'
  }
  return (
    <>
      <div className={`${css.touch} ${css.higher}`}>
        <Line>
          {ms >= MINE_AT && goal !== null && (
            <div className={css.goal} style={{ left: `${goal * 100}%` }}>
              <em style={{ transform: `translateX(${goal < 0.2 ? -18 : goal > 0.8 ? -82 : -50}%)` }}>{pair ? 'odpowiedź' : 'średnia reszty'}</em>
            </div>
          )}
          {spots.slice(0, faces).map(({ id, at, up, lift }) => {
            const player = players.find((other) => other.id === id)
            return (
              player && (
                <Pin key={id} at={at} up={up * lift} order={9 - up} small={spots.length > 5} drop>
                  <Face player={player} mood={moodOf(id)} label={id === me.id ? 'TY' : player.name} />
                </Pin>
              )
            )
          })}
          {ms >= MINE_AT && goal !== null && guess !== undefined && <div className={css.gap} style={{ left: `${Math.min(goal, guess) * 100}%`, width: `${Math.abs(goal - guess) * 100}%` }} />}
          {ms >= MINE_AT && guess !== undefined && (
            <Pin at={guess} order={20} drop>
              <Eye />
            </Pin>
          )}
        </Line>
      </div>
      <div className={css.under}>
        <h2 className={css.verdict}>{title}</h2>
        <p className={css.lone} data-testid="noc-wynik">
          {pointed && [`+${got} pkt`, lonely].filter(Boolean).join(' · ')}
        </p>
        {pointed && best.length > 0 && <p className={css.best}>Najbliżej: {best.length > 2 ? `remis ${best.length} osób,` : best.join(' i ')} +{top}</p>}
      </div>
    </>
  )
}

/** Twarze, które stoją za blisko siebie, układają się w stos, żeby każdą było widać. */
function stack(own: Record<string, number>) {
  const placed: { id: string; at: number; up: number }[] = []
  for (const [id, at] of Object.entries(own).sort((a, b) => a[1] - b[1])) {
    let up = 0
    while (placed.some((other) => other.up === up && at - other.at < 0.16)) up++
    placed.push({ id, at, up })
  }
  const high = Math.max(1, ...placed.map(({ up }) => up))
  return placed.map((spot) => ({ ...spot, lift: Math.min(28, 48 / high) }))
}

const Line = ({ children }: { children: ReactNode }) => (
  <div className={css.line}>
    <div className={css.bar}>
      <i />
      <i />
      <i />
      <i />
      <i />
      <span>Bzdura</span>
      <span>Prawda</span>
    </div>
    {children}
  </div>
)

interface PinProps {
  at: number
  up?: number
  order?: number
  small?: boolean
  faded?: boolean
  drop?: boolean
  children: ReactNode
}

const Pin = ({ at, up = 0, order = 1, small, faded, drop, children }: PinProps) => (
  <div className={`${css.pin} ${small ? css.small : ''} ${faded ? css.faded : ''}`} style={{ left: `${at * 100}%`, marginBottom: up, zIndex: order }}>
    <div className={drop ? css.drop : ''}>{children}</div>
  </div>
)

const Face = ({ player, mood, label }: { player: MinigamePlayer; mood?: Mina; label?: string }) => (
  <>
    {label && (
      <div className={css.name}>
        <Imie bg={player.bg} ink={player.ink}>
          {label}
        </Imie>
      </div>
    )}
    <Postac bg={player.bg} ink={player.ink} mood={mood} />
  </>
)

const Eye = () => (
  <svg viewBox="-27 -34 54 62" aria-hidden="true">
    <g stroke="#fff" strokeWidth="11" strokeLinejoin="round" fill="#fff">
      <path d="M0 24L-10 9H10Z" />
      <circle cy="-8" r="20" />
    </g>
    <g className={css.kontur}>
      <path d="M0 24L-10 9H10Z" fill="var(--bg)" />
      <circle cy="-8" r="20" fill="var(--bg)" />
      <path d="M8-25A18 18 0 0 1-4 9 24 24 0 0 0 8-25Z" fill="var(--beer-dark)" stroke="none" />
      <path d="M-14-8Q0-23 14-8 0 7-14-8Z" fill="#fff" strokeWidth="4" />
    </g>
    <circle cy="-8" r="4.8" fill="var(--ink)" />
    <circle cx="-1.8" cy="-10" r="1.6" fill="#fff" />
  </svg>
)
