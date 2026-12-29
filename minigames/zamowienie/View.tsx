import { useEffect, useState, type ReactNode } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, wstrzas } from '../wspolne/Klocki.tsx'
import { Postac, type Mood as PlayerMood } from '../wspolne/Postac.tsx'
import { advance, deal, score, start, tap, tray, wanted, type Deal, type Drink, type Game } from './logic.ts'
import { obraz, odtworz, zegar, type Obraz } from './podglad.ts'
import { Sala } from './Sala.tsx'
import css from './zamowienie.module.css'

export function View(props: ViewProps) {
  return props.frame === undefined ? <Player {...props} /> : <Viewer key={`${props.me.id} ${props.seed}`} {...props} />
}

/** Budzik na koniec fazy. Zegar może obudzić się odrobinę za wcześnie, wtedy nastawia się jeszcze raz. */
function alarm(until: number, clock: () => number, ring: (now: number) => void): () => void {
  let timer = 0
  const wait = () => {
    timer = window.setTimeout(() => {
      const now = clock()
      if (now < until) wait()
      else ring(now)
    }, Math.max(0, until - clock()))
  }
  wait()
  return () => clearTimeout(timer)
}

function Player({ me, difficulty, handicap, seed, finish, share }: ViewProps) {
  const [table] = useState(() => deal(seed, difficulty, handicap))
  const [began] = useState(() => performance.now())
  const [game, setGame] = useState(() => start(table))
  const [held, setHeld] = useState<Drink | null>(null)

  useEffect(() => {
    if (game.phase === 'done') return finish(score(game))
    return alarm(
      game.until,
      () => performance.now() - began,
      (now) => setGame((current) => advance(current, table, now)),
    )
  }, [game])

  useEffect(() => share?.(obraz(game, held, performance.now() - began)), [game, held])

  function press(drink: Drink) {
    const now = performance.now() - began
    setHeld(drink)
    setGame((current) => tap(current, table, drink, now))
  }
  const release = (drink: Drink) => setHeld((current) => (current === drink ? null : current))

  return <Screen me={me} table={table} game={game} held={held} press={press} release={release} />
}

/** Ekran widza. Fazy, które wynikają z czasu, zmienia sam, więc pokaz napojów ma ten sam rytm co u grającego. */
function Viewer({ me, difficulty, handicap, seed, frame }: ViewProps) {
  const picture = frame as Obraz | null
  const [table] = useState(() => deal(seed, difficulty, handicap))
  const [clock] = useState(() => zegar(picture?.t))
  const [game, setGame] = useState(() => (picture ? odtworz(picture) : start(table)))

  useEffect(() => {
    if (!picture) return
    clock.dostroj(picture.t)
    setGame(advance(odtworz(picture), table, clock.teraz()))
  }, [frame])

  // Bez obrazu gra stoi na początku.
  useEffect(() => {
    if (!picture || game.phase === 'done') return
    return alarm(game.until, clock.teraz, (now) => setGame((current) => advance(current, table, now)))
  }, [game])

  return <Screen me={me} table={table} game={game} held={picture?.held ?? null} />
}

interface ScreenProps {
  me: ViewProps['me']
  table: Deal
  game: Game
  held: Drink | null
  /** Widz nie ma dotyku. */
  press?(drink: Drink): void
  release?(drink: Drink): void
}

function Screen({ me, table, game, held, press, release }: ScreenProps) {
  const { phase, tapped } = game
  const buttons = tray(table, game.order)
  const order = table.orders[game.order]!.slice(0, game.length)
  // W pokazie `at` to oglądany napój, więc podane liczymy dopiero od pierwszego stuknięcia.
  const served = tapped ? game.at : 0
  const mood = phase === 'happy' || phase === 'angry' ? phase : phase === 'see' ? 'talk' : 'wait'

  // Barman to postać gracza: cieszy się z napoju i krzywi się po pomyłce.
  const player: PlayerMood = phase === 'happy' ? 'happy' : phase === 'angry' ? 'hit' : phase === 'answer' ? 'effort' : 'ok'

  return (
    <div className={css.game}>
      <div className={`${css.scene} ${phase === 'angry' ? wstrzas : ''}`}>
        <Sala />
        <div className={`${css.tint} ${css[phase] ?? ''}`} />
        <div className={css.queue}>
          <Guest who={game.order + 2} mood="wait" />
          <Guest who={game.order + 1} mood="wait" />
        </div>
        <div className={css.guest} key={game.order}>
          <div className={css[mood]}>
            <Guest who={game.order} mood={mood} />
          </div>
        </div>
        <div className={css.player}>
          <Postac bg={me.bg} ink={me.ink} mood={player} />
        </div>
        <div className={css.bubble} data-testid="zamowienie-dymek" data-phase={phase}>
          <Bubble game={game} drink={phase === 'see' ? order[game.at]! : wanted(game, table)} />
        </div>
        {phase === 'happy' && (
          <div className={css.stars}>
            {Array.from({ length: 7 }, (_, i) => (
              <i key={i} style={{ rotate: `${i * 51}deg` }} />
            ))}
          </div>
        )}
      </div>

      <div className={css.pass}>
        {order.map((drink, i) => (
          <span key={i} className={`${css.slot} ${phase === 'see' && i === game.at ? css.lit : ''} ${phase === 'answer' && i === served ? css.next : ''}`}>
            {i < served ? <DrinkIcon drink={drink} /> : phase === 'angry' && i === served ? <Cross /> : null}
          </span>
        ))}
      </div>

      <div className={`${css.tray} ${phase === 'answer' ? css.open : ''}`} style={{ gridTemplateColumns: `repeat(${buttons.length / 2}, minmax(0, 1fr))` }}>
        {buttons.map((drink) => {
          const hit = tapped?.drink === drink ? tapped : null
          return (
            <button
              key={drink}
              type="button"
              aria-label={drink}
              className={held === drink ? css.held : undefined}
              tabIndex={press ? undefined : -1}
              onPointerDown={() => press?.(drink)}
              onPointerUp={() => release?.(drink)}
              onPointerCancel={() => release?.(drink)}
              onPointerLeave={() => release?.(drink)}
            >
              <DrinkIcon drink={drink} />
              {hit && (
                <span key={hit.count} className={hit.good ? css.yes : css.no}>
                  {hit.good ? '+1' : <Cross />}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <Tabliczka label="Podane">
        <span key={game.drinks} className={css.bump}>
          {game.drinks}
        </span>
      </Tabliczka>
      {game.order === 0 && (phase === 'greet' || phase === 'see') && <Podpowiedz>Zapamiętaj kolejność</Podpowiedz>}
      {/* Okrzyk leży na przyciskach, które wtedy czekają, więc nie zasłania dymka ani gościa. */}
      <div className={css.shout}>
        {phase === 'happy' && <Okrzyk ton="good">Brawo!</Okrzyk>}
        {phase === 'angry' && <Okrzyk ton="bad">Pomyłka!</Okrzyk>}
      </div>
    </div>
  )
}

function Bubble({ game, drink }: { game: Game; drink: Drink }) {
  switch (game.phase) {
    case 'greet':
      return <p>Poproszę…</p>
    case 'see':
      return (
        <div className={css.shown} key={game.at}>
          <DrinkIcon drink={drink} />
        </div>
      )
    case 'gap':
      return null
    case 'answer':
      return <p>Podaj!</p>
    case 'happy':
      return <p>Pycha!</p>
    case 'angry':
      return (
        <div className={css.missed}>
          <small>Miało być</small>
          <DrinkIcon drink={drink} />
        </div>
      )
    default:
      return <p>Zamykamy!</p>
  }
}

const GLASS = '#e9f7ff'

/** Każdy napój ma inny obrys. Bliźniaki mają zbliżony kolor. */
const DRINKS: Record<Drink, ReactNode> = {
  kufel: (
    <>
      <path d="M66 42h12q12 0 12 13v10q0 13-12 13H66" fill="none" strokeWidth={9} />
      <path d="M20 32h48v52q0 8-8 8H28q-8 0-8-8Z" fill="#f7a51c" />
      <path d="M36 50v28M52 50v28" />
      <path d="M18 40q-10-4-6-14 4-9 14-6 5-12 18-10 11 0 14 9 13-3 15 8 1 11-9 13Z" fill="#fff" />
    </>
  ),
  pokal: (
    <>
      <path d="M32 24h36q3 24-6 42-3 8 0 18H38q3-10 0-18-9-18-6-42Z" fill="#f7a51c" />
      <path d="M32 86h36v8H32Z" fill={GLASS} />
      <path d="M30 30q-7-6-1-13 5-5 11-3 5-8 14-6 8 0 10 7 9 0 9 8 0 6-5 7Z" fill="#fff" />
    </>
  ),
  martini: (
    <>
      <path d="M50 56v34M28 92h44" />
      <path d="M8 16h84L50 60Z" fill={GLASS} />
      <path d="M21 29h58L50 59Z" fill="#a9d93b" />
      <path d="M36 44 74 6" />
      <circle cx="52" cy="29" r="9" fill="#3f8f2b" />
    </>
  ),
  margarita: (
    <>
      <path d="M46 70v20M26 92h40" />
      <path d="M8 26h76q0 20-24 24-2 20-14 20T32 50Q8 46 8 26Z" fill="#a9d93b" />
      <path d="M8 26h76" stroke="#fff" strokeWidth={9} strokeDasharray="7 4" />
      <circle cx="78" cy="20" r="15" fill="#3f8f2b" />
      <circle cx="78" cy="20" r="7" fill="#d9f27f" strokeWidth={2} />
    </>
  ),
  wino: (
    <>
      <path d="M50 58v34M32 94h36" />
      <path d="M32 6h36q6 26 0 38-6 14-18 14T32 44Q26 32 32 6Z" fill={GLASS} />
      <path d="M30 28h40q0 10-3 17-6 13-17 13T33 45q-3-7-3-17Z" fill="#c21f4e" />
    </>
  ),
  koniak: (
    <>
      <path d="M50 78v12M28 92h44" />
      <path d="M34 14h32q22 16 22 36 0 28-38 28T12 50q0-20 22-36Z" fill={GLASS} />
      <path d="M13 48h74q0 30-37 30T13 48Z" fill="#c21f4e" />
    </>
  ),
  butelka: (
    <>
      <path d="M42 14h16v22q12 8 12 20v30q0 8-8 8H38q-8 0-8-8V56q0-12 12-20Z" fill="#1f9d63" />
      <path d="M39 5h22v11H39Z" fill="#ffc928" />
      <path d="M30 58h40v20H30Z" fill="#fff" />
    </>
  ),
  karafka: (
    <>
      <path d="M36 10h28l-6 10v20l32 42q4 12-8 12H18q-12 0-8-12l32-42V20Z" fill={GLASS} />
      <path d="M31 56h38l20 27q4 11-8 11H19q-12 0-8-11Z" fill="#1f9d63" />
    </>
  ),
  kokos: (
    <>
      <path d="M58 52 76 10h14" fill="none" strokeWidth={7} />
      <path d="M8 48h84q0 44-42 44T8 48Z" fill="#8a4b22" />
      <ellipse cx="50" cy="48" rx="42" ry="10" fill="#fff" />
      <path d="M32 48V26" />
      <path d="M8 28q4-20 24-20t24 20Z" fill="#ff5c8a" />
    </>
  ),
  ananas: (
    <>
      <path d="M50 34 30 24l12-2-8-16 14 10 4-14 6 14 14-8-8 15 12 1Z" fill="#1f9d63" />
      <path d="M50 32q27 0 27 31T50 95 23 63t27-31Z" fill="#d98324" />
      <path d="m30 44 40 38M24 60l30 34M46 33l30 28M70 44 30 82M76 60 46 94M54 33 24 61" strokeWidth={2.5} />
    </>
  ),
}

const Cross = () => (
  <svg className={css.cross} viewBox="0 0 100 100" aria-hidden="true">
    <path d="M26 26 74 74M74 26 26 74" />
  </svg>
)

/** Blik po lewej, bo światło w całym barze pada z lewej góry. */
const GLARE: Record<Drink, string> = {
  kufel: 'M28 46v30',
  pokal: 'M40 38q0 12 3 20',
  martini: 'M24 23l8 9',
  margarita: 'M18 36q2 6 8 8',
  wino: 'M39 16q-4 12-1 22',
  koniak: 'M34 25q-9 9-11 18',
  butelka: 'M38 60v18',
  karafka: 'M40 48 26 70',
  kokos: 'M20 62q4 12 12 17',
  ananas: 'M33 48q-4 8-3 16',
}

function DrinkIcon({ drink }: { drink: Drink }) {
  return (
    <svg className={css.drink} viewBox="0 0 100 100" aria-hidden="true">
      {DRINKS[drink]}
      <path className={css.glare} d={GLARE[drink]} />
    </svg>
  )
}

type Mood = 'wait' | 'talk' | 'happy' | 'angry'

const LOOKS: { skin: string; shirt: string; back?: ReactNode; front?: ReactNode }[] = [
  {
    skin: '#f3b184',
    shirt: '#ff5c8a',
    back: <path d="M100 4a24 24 0 0 1 0 48 24 24 0 0 1 0-48ZM40 96q-8-60 60-60t60 60v36H40Z" fill="#6b2d18" />,
    front: <path d="M50 84q8-38 50-38t50 38q-30-4-48-24-16 22-52 24Z" fill="#6b2d18" />,
  },
  {
    skin: '#8d5433',
    shirt: '#ffc928',
    front: (
      <>
        <path d="M58 58q0-44 42-44t42 44Z" fill="#fff" />
        <path d="M28 62q72-20 144 0-8 14-72 14T28 62Z" fill="#fff" />
        <path d="M58 46q42-10 84 0v12q-42-10-84 0Z" fill="#d92b12" />
      </>
    ),
  },
  {
    skin: '#ffd0a8',
    shirt: '#12a150',
    front: <path d="M52 82q-22-8-10-26-6-22 18-24 8-20 28-12 16-16 30 0 22-4 24 16 20 8 8 26 6 16-8 20-8-20-44-20T52 82Z" fill="#f26a1b" />,
  },
  {
    skin: '#c98252',
    shirt: '#fff',
    front: (
      <>
        <circle cx="100" cy="18" r="14" fill="#fff" />
        <path d="M50 72q0-46 50-46t50 46Z" fill="#7a3df0" />
        <path d="M44 64h112v20H44Z" fill="#fff" />
      </>
    ),
  },
  {
    skin: '#f3b184',
    shirt: '#17120e',
    front: <path d="M78 58 70 22l18 12 12-28 12 28 18-12-8 36q-22-8-44 0Z" fill="#19c2b0" />,
  },
  {
    skin: '#ffd0a8',
    shirt: '#f26a1b',
    front: <path d="M50 112q0 58 50 58t50-58q-14 14-26 12-24-12-48 0-12 2-26-12Z" fill="#e8e2da" />,
  },
]

function Guest({ who, mood }: { who: number; mood: Mood }) {
  const look = LOOKS[who % LOOKS.length]!
  return (
    <svg className={css.person} viewBox="0 0 200 200" aria-hidden="true">
      {look.back}
      <path d="M14 204q0-48 52-52h68q52 4 52 52Z" fill={look.shirt} />
      <circle cx="48" cy="102" r="12" fill={look.skin} />
      <circle cx="152" cy="102" r="12" fill={look.skin} />
      <path d="M48 92q0-44 52-44t52 44v20q0 50-52 50t-52-50Z" fill={mood === 'angry' ? '#ff7a5c' : look.skin} />
      <path className={css.shade} d="M132 54q20 12 20 38v20q0 45-41 50 23-14 23-50V84q0-18-2-30ZM150 156q36 6 36 46h-28q2-28-8-46Z" />
      {look.front}
      <Face mood={mood} />
    </svg>
  )
}

function Face({ mood }: { mood: Mood }) {
  if (mood === 'happy')
    return (
      <>
        <path d="M66 98q10-14 20 0M114 98q10-14 20 0" fill="none" />
        <path d="M70 114h60q-2 32-30 32t-30-32Z" fill="#7d1230" />
        <path d="M84 138q16-10 32 0-6 8-16 8t-16-8Z" fill="#ff5c8a" strokeWidth={0} />
      </>
    )
  const eyes = (
    <>
      <ellipse cx="78" cy="98" rx="11" ry="13" fill="#fff" />
      <ellipse cx="122" cy="98" rx="11" ry="13" fill="#fff" />
      <circle cx="81" cy="100" r="4" fill="#17120e" />
      <circle cx="119" cy="100" r="4" fill="#17120e" />
    </>
  )
  if (mood === 'angry')
    return (
      <>
        {eyes}
        <path d="m60 76 32 14M140 76l-32 14" strokeWidth={9} />
        <path d="M74 140q26-26 52 0Z" fill="#fff" />
        <path d="M91 129v10M109 129v10" />
      </>
    )
  return (
    <>
      {eyes}
      {mood === 'talk' ? <ellipse cx="100" cy="130" rx="13" ry="14" fill="#7d1230" /> : <path d="M84 130q16 10 32 0" fill="none" />}
    </>
  )
}
