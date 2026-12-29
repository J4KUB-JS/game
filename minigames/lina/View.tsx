import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { MinigamePlayer, ViewProps } from '../../src/shared/minigame.ts'
import { PLAY_MS, RUSH_MS, WIN, judge, makeBeats, tolerance, type State, type Tap } from './logic.ts'
import { sound, unlock } from './sound.ts'
import { Okrzyk, Podpowiedz, Tabliczka, wstrzas, type Ton } from '../wspolne/Klocki.tsx'
import { Imie, Postac, type Mood } from '../wspolne/Postac.tsx'
import css from './lina.module.css'
import { Dol, Kaluza, Podworko, Publicznosc } from './Podworko.tsx'

/** Najdłużej tyle przed uderzeniem rusza obręcz. Przy szybkim rytmie rusza dopiero po poprzednim. */
const LEAD_MS = 900

type Look = 'perfect' | 'good' | 'bad'
const lookOf = ({ quality }: Tap): Look => (quality === 1 ? 'perfect' : quality > 0 ? 'good' : 'bad')

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  // Tuż po starcie stanu może jeszcze nie być.
  const state = raw as State | undefined
  const [beats] = useState(() => makeBeats(difficulty, seed))
  const [tap, setTap] = useState<Tap | null>(null)
  /** Ślad pod palcem. `look` mówi, jak wyszło stuknięcie, a `skip`, że się nie liczyło. */
  const [touch, setTouch] = useState<{ n: number; x: number; y: number; look: Look | 'skip' } | null>(null)
  const perfects = useRef(0)
  const window = tolerance(difficulty, handicap)
  const ring = useRef<HTMLDivElement>(null)
  const pad = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLDivElement>(null)
  const tapped = useRef(-1)
  const over = state ? state.overAt !== null : false

  // Stan przychodzi skokami co kilkadziesiąt ms, więc między nimi czas gry odmierza zegar telefonu.
  const offset = useRef<number | null>(null)
  useEffect(() => {
    if (!state) return
    const fresh = state.time - performance.now()
    const known = offset.current
    offset.current = known === null || Math.abs(fresh - known) > 300 ? fresh : known + (fresh - known) * 0.1
  }, [state?.time])
  const clock = () => (offset.current === null ? null : performance.now() + offset.current)

  useEffect(() => {
    if (over) return
    let played = -1
    let frame = requestAnimationFrame(function draw() {
      frame = requestAnimationFrame(draw)
      const now = clock()
      if (now === null) return
      while (beats[played + 1] && beats[played + 1]!.at <= now) {
        played++
        sound.beat(beats[played]!.gold)
      }
      // Zawsze jedna obręcz: do najbliższego uderzenia, którego jeszcze nie stuknąłem ani nie przegapiłem.
      const target = beats.findIndex((beat, i) => i > tapped.current && beat.at + window > now)
      const beat = beats[target]
      const lead = Math.min(LEAD_MS, beat ? beat.at - (beats[target - 1]?.at ?? 0) : LEAD_MS)
      const left = beat ? (beat.at - now) / lead : 2
      if (ring.current) {
        ring.current.style.opacity = left < 1 ? '1' : '0'
        ring.current.style.transform = `scale(${1 + Math.max(0, left) * 0.9})`
        ring.current.classList.toggle(css.goldRing!, !!beat?.gold)
      }
      pad.current?.classList.toggle(css.now!, !!beat && Math.abs(beat.at - now) <= window)
    })
    return () => {
      cancelAnimationFrame(frame)
      pad.current?.classList.remove(css.now!)
    }
  }, [over])

  const last = state?.last
  const mine = last?.pulls[me.team]
  const streak = state?.streaks[me.team] ?? 0
  useEffect(() => {
    if (!last || !mine) return
    if (mine.together) {
      sound.together(streak)
      navigator.vibrate?.([15, 25, 25])
    }
    const pulled = last.pulls[1 - me.team]!.force > mine.force ? -1 : 1
    if (calm() || last.pulls.every((pull) => pull.force === 0)) return
    const power = (mine.together ? 26 : 14) * pulled
    field.current?.animate?.(
      [{ transform: 'none' }, { transform: `translateY(${power}px)` }, { transform: 'none' }],
      { duration: 220, easing: 'ease-out' },
    )
  }, [last?.beat])

  /** Na plus, gdy wygrywa moja drużyna. */
  const lead = state ? (me.team === 1 ? state.rope : 0 - state.rope) : 0
  // Tak samo zaokrągla logika, więc napis zawsze zgadza się z wynikiem.
  const result = Math.round(lead)
  useEffect(() => {
    if (!over) return
    if (result > 0) sound.win()
    else if (result < 0) sound.lose()
    navigator.vibrate?.(result < 0 ? 200 : [40, 40, 40, 40, 120])
  }, [over])

  function press(event: PointerEvent<HTMLDivElement>) {
    unlock()
    const now = clock()
    if (now === null || over) return
    const judged = judge(beats, now, window)
    // Na jedno uderzenie liczy się jedno stuknięcie, dlatego kolejnych nie wysyłamy.
    const counts = !!judged && judged.beat > tapped.current
    const box = event.currentTarget.getBoundingClientRect()
    setTouch({
      n: (touch?.n ?? 0) + 1,
      x: event.clientX - box.left,
      y: event.clientY - box.top,
      look: counts ? lookOf(judged) : 'skip',
    })
    if (!counts) return
    perfects.current = judged.quality === 1 ? perfects.current + 1 : 0
    tapped.current = judged.beat
    setTap(judged)
    send(judged)
    if (judged.quality > 0) sound.hit(judged.quality === 1)
    else sound.off()
    if (!calm()) {
      pad.current?.animate?.(
        judged.quality > 0
          ? [{ transform: 'scale(0.8)' }, { transform: `scale(${judged.quality === 1 ? 1.3 : 1.12})` }, { transform: 'none' }]
          : [-12, 12, -8, 8, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        260,
      )
    }
    navigator.vibrate?.(judged.quality === 1 ? 25 : judged.quality > 0 ? 12 : [10, 40, 10])
  }

  const word = !tap
    ? 'Stuknij, gdy obręcz zejdzie się z kołem'
    : tap.quality === 1
      ? 'Idealnie!'
      : tap.quality > 0
        ? 'Dobrze!'
        : tap.off < 0
          ? 'Za wcześnie'
          : 'Za późno'
  const rush = !!state && !over && state.time >= PLAY_MS - RUSH_MS
  const title = over ? (result > 0 ? 'Wygrana!' : result < 0 ? 'Przegrana!' : 'Remis!') : rush ? 'Finał: siła x2!' : lead > 55 ? 'Dociągnij!' : lead < -55 ? 'Trzymaj!' : ''
  const ton: Ton = over ? (result > 0 ? 'good' : result < 0 ? 'bad' : 'ok') : rush ? 'ok' : lead > 0 ? 'good' : 'bad'
  const ours = players.filter((player) => player.team === me.team)
  // Co zrobił partner przy ostatnim uderzeniu, żeby było wiadomo, czemu nie wyszło razem.
  const partner = ours.find((player) => player.id !== me.id)
  const their = partner && last?.taps[partner.id]
  const report = !last || over ? null : !their ? 'Śpi!' : their.quality > 0 ? 'Trafione!' : their.off < 0 ? 'Za wcześnie' : 'Za późno'
  const theirs = players.filter((player) => player.team !== me.team)

  return (
    <div
      className={`${css.game} ${over && result < 0 ? wstrzas : ''}`}
      onPointerDown={press}
      onPointerUp={unlock}
      data-testid="lina"
    >
      <Podworko />
      <Publicznosc />
      <Dol />
      <div className={`${css.night} ${rush ? css.rush : ''}`} />
      <div ref={field} className={css.field}>
        <Kaluza />
        <div
          className={`${css.rope} ${over && result > 0 ? css.won : over && result < 0 ? css.lost : ''}`}
          data-testid="lina-rope"
          data-lead={Math.round(lead)}
          style={{ '--lead': lead / WIN } as CSSProperties}
        >
          <div className={css.cord} />
          <Team players={theirs} me={me} up over={over ? 0 - result : null} edge={lead > 55} pulling={last?.pulls[1 - me.team]?.force ? last.beat : -1} />
          <div className={css.flag} />
          <Team players={ours} me={me} over={over ? result : null} edge={lead < -55} pulling={tap && tap.quality > 0 ? tap.beat : -1} report={report} />
        </div>
        {over && result !== 0 && !calm() && (
          <div className={`${css.dust} ${css.mud}`}>
            {Array.from({ length: 18 }, (_, i) => {
              const angle = (i / 18) * 2 * Math.PI
              const far = 90 + (i % 3) * 34
              return <i key={i} style={{ '--dx': `${Math.cos(angle) * far}px`, '--dy': `${Math.sin(angle) * far * 0.7 - 30}px` } as CSSProperties} />
            })}
          </div>
        )}
        {last && mine?.together && !over && (
          <p key={last.beat} className={css.together}>
            Razem!{streak > 1 ? ` x${streak}` : ''}
          </p>
        )}
        {last && mine && mine.force > 0 && !over && !calm() && (
          <div key={`dust${last.beat}`} className={css.dust}>
            {Array.from({ length: mine.together ? 14 : 6 }, (_, i, count = mine.together ? 14 : 6) => {
              const angle = (i / count) * 2 * Math.PI
              const far = 60 + (i % 3) * 30
              const style = { '--dx': `${Math.cos(angle) * far}px`, '--dy': `${Math.sin(angle) * far}px` }
              return <i key={i} className={beats[last.beat]?.gold ? css.spark : ''} style={style as CSSProperties} />
            })}
          </div>
        )}
      </div>
      <div className={css.drum}>
        <div className={css.target}>
          {tap && tap.quality > 0 && <div key={tap.beat} className={`${css.wave} ${css[lookOf(tap)]}`} />}
          {tap?.quality === 1 && (
            <div key={`rays${tap.beat}`} className={css.rays}>
              {Array.from({ length: 12 }, (_, i) => (
                <i key={i} style={{ rotate: `${i * 30}deg` }} />
              ))}
            </div>
          )}
          <div ref={pad} className={css.pad} style={{ background: me.bg, color: me.ink }}>
            <b>Teraz!</b>
            {tap && <span key={tap.beat} className={`${css.verdict} ${css[lookOf(tap)]}`} />}
          </div>
          {!over && <div ref={ring} className={css.ring} data-testid="lina-ring" />}
        </div>
      </div>
      <Tabliczka label={rush ? 'Przewaga, siła x2' : 'Przewaga'}>
        {result > 0 ? '+' : ''}
        {result}
      </Tabliczka>
      <div className={css.shout} data-testid="lina-title">
        {title && (
          <Okrzyk key={title} ton={ton} znika={!over}>
            {title}
          </Okrzyk>
        )}
      </div>
      {!over && (
        <div data-testid="lina-word">
          {tap ? (
            <p key={tap.beat} className={`${css.word} ${css[lookOf(tap)]}`}>
              {word}
              {tap.quality === 1 && perfects.current > 1 ? ` x${perfects.current}` : ''}
            </p>
          ) : (
            <Podpowiedz>
              <span className={css.hint}>{word}</span>
            </Podpowiedz>
          )}
        </div>
      )}
      {over && result > 0 && (
        <div className={css.confetti}>
          {Array.from({ length: 36 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 50}ms` }} />
          ))}
        </div>
      )}
      {touch && (
        <div key={touch.n} className={`${css.touch} ${css[touch.look]}`} style={{ left: touch.x, top: touch.y }} />
      )}
    </div>
  )
}

interface TeamProps {
  players: MinigamePlayer[]
  me: MinigamePlayer
  up?: boolean
  /** Wynik tej pary po końcu gry albo null. */
  over: number | null
  /** Para stoi już przy samej kałuży. */
  edge: boolean
  /** Numer uderzenia, w którym para pociągnęła: jego zmiana odpala animację. */
  pulling: number
  /** Jak stuknął partner, pokazane nad jego postacią. */
  report?: string | null
}

function Team({ players, me, up, over, edge, pulling, report }: TeamProps) {
  const mood: Mood = over === null ? (edge ? 'scared' : pulling >= 0 ? 'effort' : 'ok') : over > 0 ? 'happy' : over < 0 ? 'hit' : 'ok'
  return (
    <div className={`${css.team} ${up ? css.up : css.down}`}>
      {players.map((player) => (
        <div key={player.id} className={css.player}>
          <div key={pulling} className={`${css.body} ${pulling >= 0 ? css.heave : ''}`}>
            <Postac bg={player.bg} ink={player.ink} mood={mood} />
          </div>
          {report && player.id !== me.id && (
            <b className={`${css.report} ${report === 'Trafione!' ? css.fine : ''}`} data-testid="lina-partner">
              {report}
            </b>
          )}
          <i className={css.hand} style={{ background: player.bg }} />
          <Imie bg={player.bg} ink={player.ink} me={player.id === me.id}>
            {player.id === me.id ? 'Ty' : player.name}
          </Imie>
        </div>
      ))}
    </div>
  )
}
