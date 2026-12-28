import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { MinigamePlayer, ViewProps } from '../../src/shared/minigame.ts'
import { PLAY_MS, RUSH_MS, WIN, judge, makeBeats, tolerance, type State, type Tap } from './logic.ts'
import { sound, unlock } from './sound.ts'
import css from './lina.module.css'

/** Najdłużej tyle przed uderzeniem rusza obręcz. Przy szybkim rytmie rusza dopiero po poprzednim. */
const LEAD_MS = 900

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  // Tuż po starcie stanu może jeszcze nie być.
  const state = raw as State | undefined
  const [beats] = useState(() => makeBeats(difficulty, seed))
  const [tap, setTap] = useState<Tap | null>(null)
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

  function press() {
    unlock()
    const now = clock()
    if (now === null || over) return
    const judged = judge(beats, now, window)
    // Na jedno uderzenie liczy się jedno stuknięcie, dlatego kolejnych nie wysyłamy.
    if (!judged || judged.beat <= tapped.current) return
    tapped.current = judged.beat
    setTap(judged)
    send(judged)
    if (judged.quality > 0) sound.hit(judged.quality === 1)
    else sound.off()
    if (judged.quality > 0 && !calm()) {
      pad.current?.animate?.([{ transform: 'scale(0.82)' }, { transform: 'scale(1.14)' }, { transform: 'none' }], 220)
    }
    navigator.vibrate?.(10)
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
  const ours = players.filter((player) => player.team === me.team)
  const theirs = players.filter((player) => player.team !== me.team)

  return (
    <div
      className={`${css.game} ${rush ? css.rush : ''}`}
      onPointerDown={press}
      onPointerUp={unlock}
      data-testid="lina"
    >
      <p key={title} className={css.title} data-testid="lina-title">
        {title}
      </p>
      <div ref={field} className={css.field}>
        <div
          className={`${css.rope} ${over && result > 0 ? css.won : over && result < 0 ? css.lost : ''}`}
          data-testid="lina-rope"
          data-lead={Math.round(lead)}
          style={{ '--lead': lead / WIN } as CSSProperties}
        >
          <div className={css.theirs} />
          <div className={css.ours} />
          <div className={css.cord} />
          <Team players={theirs} me={me} up pulling={last?.pulls[1 - me.team]?.force ? last.beat : -1} />
          <div className={css.flag} />
          <Team players={ours} me={me} pulling={tap && tap.quality > 0 ? tap.beat : -1} />
        </div>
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
        {over && result > 0 && (
          <div className={css.confetti}>
            {Array.from({ length: 36 }, (_, i) => (
              <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 50}ms` }} />
            ))}
          </div>
        )}
      </div>
      <div className={css.drum}>
        <p
          key={tap?.beat ?? -1}
          className={`${tap ? css.word : css.hint} ${tap && tap.quality === 0 ? css.bad : ''}`}
          data-testid="lina-word"
        >
          {word}
        </p>
        <div className={css.target}>
          {tap && tap.quality > 0 && <div key={tap.beat} className={css.wave} />}
          <div ref={pad} className={css.pad} style={{ background: me.bg, color: me.ink }}>
            <b>Teraz!</b>
          </div>
          {!over && <div ref={ring} className={css.ring} data-testid="lina-ring" />}
        </div>
      </div>
    </div>
  )
}

interface TeamProps {
  players: MinigamePlayer[]
  me: MinigamePlayer
  up?: boolean
  /** Numer uderzenia, w którym para pociągnęła: jego zmiana odpala animację. */
  pulling: number
}

function Team({ players, me, up, pulling }: TeamProps) {
  return (
    <div className={`${css.team} ${up ? css.up : css.down}`}>
      {players.map((player) => (
        <div key={player.id} className={css.player}>
          <div key={pulling} className={`${css.body} ${pulling >= 0 ? css.heave : ''}`} style={{ background: player.bg }}>
            <i />
            <i />
          </div>
          <span className={css.name}>{player.id === me.id ? 'Ty' : player.name}</span>
        </div>
      ))}
    </div>
  )
}
