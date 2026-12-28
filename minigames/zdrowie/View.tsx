import { useEffect, useRef, useState } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { HEIGHT, MEET, Marks, Scene, WIDTH } from './Scene.tsx'
import { FAIL, WIN, burst, buzz, play, rising, shake, unlock } from './efekty.ts'
import { TOASTS, TRICK_AT, grade, isHit, plan, points, way, windowMs, type Grade } from './logic.ts'
import css from './zdrowie.module.css'

interface Result {
  grade: Grade
  gain: number
}

const WORDS: Record<Grade, string> = {
  perfect: 'Idealnie!',
  good: 'Na zdrowie!',
  early: 'Za wcześnie!',
  late: 'Za późno!',
  fooled: 'Nabrał cię!',
  dodged: 'Sprytnie!',
}

export function View({ me, difficulty, handicap, seed, finish }: ViewProps) {
  const [toasts] = useState(() => plan(seed, difficulty))
  const [now, setNow] = useState(0)
  /** Wyniki po kolei, razem z toastami na niby. */
  const [results, setResults] = useState<Result[]>([])
  const root = useRef<HTMLDivElement>(null)
  const live = useRef({ begin: 0, index: 0, tapped: false, results: [] as Result[] })
  const margin = windowMs(difficulty, handicap)

  const streakOf = (list: Result[]) => {
    const real = list.filter((r) => r.grade !== 'dodged')
    return real.length - 1 - real.findLastIndex((r) => !isHit(r.grade))
  }

  function settle(result: Grade, error: number) {
    const game = live.current
    if (game.results.length > game.index) return
    const streak = streakOf(game.results)
    const last = game.index === toasts.length - 1
    const gain = points(result, error, margin, streak, last)
    game.results = [...game.results, { grade: result, gain }]
    setResults(game.results)

    if (isHit(result)) {
      // Brzęk szkła, a nad nim nuta tym wyższa, im dłuższa seria.
      play([2093, 3136, 4186], 12, 'sine')
      play(last ? [...WIN, 1319, 1568] : result === 'perfect' ? [rising(streak), rising(streak + 2), rising(streak + 4)] : [rising(streak)])
      buzz(last ? [40, 40, 120] : result === 'perfect' ? 45 : 25)
      const { clientWidth: w, clientHeight: h } = root.current!
      const scale = Math.max(w / WIDTH, h / HEIGHT)
      const y = 100 - (((HEIGHT - MEET.y + 20) * scale) / h) * 100
      burst(root.current, 50, y, last ? 60 : (result === 'perfect' ? 26 : 12) + streak * 3, ['#fff', '#f29a1f', '#ffc928', me.bg])
      if (result === 'perfect') shake(root.current)
    } else if (result === 'dodged') {
      play([rising(1), rising(3)])
    } else {
      play(FAIL, 100, 'sawtooth')
      buzz([80, 40, 80])
      shake(root.current)
    }
  }

  // Jeden zegar na całą grę, żeby na wszystkich telefonach przy stole kufle szły razem.
  useEffect(() => {
    const game = live.current
    game.begin = performance.now()
    let beat = -1
    let frame = requestAnimationFrame(function draw() {
      const ms = performance.now() - game.begin
      const toast = toasts[game.index]!
      if (!toast.trick && ms > toast.meet + margin) settle('late', ms - toast.meet)
      if (toast.trick && ms > toast.meet) settle('dodged', 0)
      // Trzy pyknięcia w równym rytmie prowadzą ucho do chwili stuknięcia.
      const part = way(toast, ms)
      const tick = Math.floor((ms - toast.start) / ((toast.meet - toast.start) / 4))
      const heard = game.index * 10 + tick
      if (heard !== beat && ms >= toast.start && tick < (toast.trick ? TRICK_AT * 4 : 4) && part > 0) {
        beat = heard
        play([330 + tick * 55], 0, 'sine')
      }
      if (ms >= toast.end) {
        if (game.index === toasts.length - 1) {
          // Kto ani razu nie stuknął, nie oddaje wyniku i jest ostatni.
          if (game.tapped) finish(game.results.reduce((sum, r) => sum + r.gain, 0))
          return
        }
        game.index++
      }
      setNow(ms)
      frame = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  function tap() {
    unlock()
    const game = live.current
    const ms = performance.now() - game.begin
    const toast = toasts[game.index]!
    game.tapped = true
    // Między gośćmi nie ma czego zepsuć.
    if (ms < toast.start) return
    settle(grade(toast, ms - toast.meet, margin), ms - toast.meet)
  }

  const index = live.current.index
  const toast = toasts[index]!
  const result = results[index]
  const real = results.filter((_, i) => !toasts[i]!.trick)
  const streak = streakOf(results)
  const golden = index === toasts.length - 1
  const first = index === 0 && !result
  const part = way(toast, now)
  const hint = first ? (Math.abs(part - 1) < 0.13 ? 'TERAZ!' : 'Czekaj…') : golden ? 'Ostatni: ×2!' : streak >= 2 ? `Seria ×${streak}` : ''

  return (
    <div ref={root} className={css.game} onPointerDown={tap}>
      <Scene guest={toast.guest} part={part} grade={result?.grade ?? null} streak={streak} golden={golden} sleeve={me.bg} teach={first} />
      <div className={css.top}>
        <Marks results={real.map((r) => isHit(r.grade))} current={real.length - (result && !toast.trick ? 1 : 0)} />
        <p key={results.length} className={`${css.sum} ${css.pop}`}>
          {results.reduce((sum, r) => sum + r.gain, 0)}
        </p>
      </div>
      <p
        key={result ? `r${index}` : hint}
        className={`${css.text} ${css.pop} ${result && !isHit(result.grade) && result.grade !== 'dodged' ? css.bad : ''}`}
        data-testid="zdrowie-text"
      >
        {result ? WORDS[result.grade] : hint}
        {result && result.gain !== 0 && <span className={css.gain}>{result.gain > 0 ? `+${result.gain}` : result.gain}</span>}
      </p>
    </div>
  )
}
