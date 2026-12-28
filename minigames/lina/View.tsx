import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { MinigamePlayer, ViewProps } from '../../src/shared/minigame.ts'
import { PLAY_MS, RUSH_MS, WIN, judge, makeBeats, tolerance, type State, type Tap } from './logic.ts'
import { sound, unlock } from './sound.ts'
import css from './lina.module.css'

/** Tyle przed uderzeniem pojawia się obręcz. */
const LEAD_MS = 1100
const RINGS = 3

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function View({ me, players, difficulty, handicap, seed, state: raw, send }: ViewProps) {
  // Tuż po starcie stanu może jeszcze nie być.
  const state = raw as State | undefined
  const [beats] = useState(() => makeBeats(difficulty, seed))
  const [tap, setTap] = useState<Tap | null>(null)
  const window = tolerance(difficulty, handicap)
  const rings = useRef<(HTMLDivElement | null)[]>([])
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
      let next = beats.findIndex((beat) => beat.at > now)
      if (next < 0) next = beats.length
      if (next - 1 > played) {
        played = next - 1
        const { gold } = beats[played]!
        sound.beat(gold)
        pad.current?.animate?.([{ transform: 'scale(1.1)' }, { transform: 'none' }], 160)
      }
      for (let i = 0; i < RINGS; i++) {
        const ring = rings.current[i]
        if (!ring) continue
        const beat = beats[next + i]
        const left = beat ? (beat.at - now) / LEAD_MS : 2
        ring.style.opacity = left < 1 ? String(1 - left * 0.8) : '0'
        ring.style.transform = `scale(${1 + left * 1.2})`
        ring.classList.toggle(css.goldRing!, !!beat?.gold)
      }
    })
    return () => cancelAnimationFrame(frame)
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
    const power = (mine.together ? 9 : 4) * pulled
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
    navigator.vibrate?.(10)
  }

  const word = !tap
    ? 'Stukaj w rytm!'
    : tap.quality === 1
      ? 'Idealnie!'
      : tap.quality > 0
        ? 'Dobrze!'
        : tap.off < 0
          ? 'Za wcześnie'
          : 'Za późno'
  const rush = !!state && !over && state.time >= PLAY_MS - RUSH_MS
  const title = over ? (result > 0 ? 'Wygrana!' : result < 0 ? 'Przegrana!' : 'Remis!') : rush ? 'Finał: siła x2!' : ''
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
        <div className={`${css.line} ${css.theirLine}`} />
        <div className={`${css.line} ${css.ourLine}`} />
        <div
          className={css.rope}
          data-testid="lina-rope"
          data-lead={Math.round(lead)}
          style={{ '--lead': lead / WIN } as CSSProperties}
        >
          <Team players={theirs} me={me} up pulling={last?.pulls[1 - me.team]?.force ? last.beat : -1} />
          <div className={css.flag} />
          <Team players={ours} me={me} pulling={mine?.force ? last!.beat : -1} />
        </div>
        {last && mine?.together && !over && (
          <p key={last.beat} className={css.together}>
            Razem!{streak > 1 ? ` x${streak}` : ''}
          </p>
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
        {!over &&
          Array.from({ length: RINGS }, (_, i) => (
            <div key={i} ref={(ring) => void (rings.current[i] = ring)} className={css.ring} />
          ))}
        <div ref={pad} className={css.pad} style={{ background: me.bg, color: me.ink }}>
          <span
            key={tap?.beat ?? -1}
            className={`${css.word} ${tap && tap.quality === 0 ? css.bad : ''}`}
            data-testid="lina-word"
          >
            {word}
          </span>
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
