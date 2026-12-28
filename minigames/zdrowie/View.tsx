import { useEffect, useRef, useState } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Bar, Marks, type Mood } from './Bar.tsx'
import { FAIL, WIN, burst, buzz, play, rising, shake, unlock } from './efekty.ts'
import { PENALTY, SIGNAL, TOASTS, plan, praise, total, windowMs, wordAt } from './logic.ts'
import css from './zdrowie.module.css'

const LAST_PAUSE_MS = 900

interface Result {
  cost: number
  text: string
  note: string
}

export function View({ me, difficulty, handicap, seed, finish }: ViewProps) {
  const [toasts] = useState(() => plan(seed, difficulty, handicap))
  const [index, setIndex] = useState(0)
  const [word, setWord] = useState<string | null>(null)
  const [results, setResults] = useState<Result[]>([])
  const [dodged, setDodged] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const live = useRef({ index: 0, word: null as string | null, results: [] as Result[], signalAt: null as number | null })
  const window = windowMs(difficulty, handicap)

  function settle(result: Result) {
    const game = live.current
    if (game.results.length > game.index) return
    game.results = [...game.results, result]
    setResults(game.results)
    if (result.cost < PENALTY) {
      const fast = result.cost < 400
      play(fast ? [...WIN, 1319] : WIN)
      buzz(40)
      burst(root.current, 50, 68, fast ? 44 : 24, ['#fff', '#f29a1f', me.bg, '#ffc928'])
    } else {
      play(FAIL, 110, 'sawtooth')
      buzz([80, 40, 80])
      shake(root.current)
    }
  }

  // Jeden zegar na całą grę, żeby toasty na wszystkich telefonach przy stole szły razem.
  useEffect(() => {
    const start = performance.now()
    let frame = requestAnimationFrame(function draw() {
      const game = live.current
      const ms = performance.now() - start
      const toast = toasts[game.index]!
      const shown = wordAt(toast, ms, window)
      // Reakcję mierzymy od chwili, gdy sygnał naprawdę trafił na ekran.
      if (shown === SIGNAL) game.signalAt ??= performance.now()
      if (ms >= toast.signal + window) settle({ cost: PENALTY, text: 'Za późno!', note: 'Kufle już puste' })
      if (ms >= toast.end && game.index < TOASTS - 1) {
        game.index++
        game.signalAt = null
        setIndex(game.index)
      }
      if (shown !== game.word && game.results.length === game.index) {
        // Każde słowo pyka tak samo, więc ucho nie zdradza zmyłki.
        if (shown) play([880])
        else if (game.word && game.word !== SIGNAL) {
          setDodged((n) => n + 1)
          play([rising(0), rising(2)])
        }
      }
      game.word = shown
      setWord(shown)
      frame = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  // Chwila na zobaczenie ostatniego wyniku i koniec.
  useEffect(() => {
    if (results.length < TOASTS) return
    const timer = setTimeout(() => finish(total(results.map((r) => r.cost))), LAST_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [results.length])

  function tap() {
    unlock()
    const { signalAt, results: before } = live.current
    if (signalAt === null) return settle({ cost: PENALTY, text: 'Falstart!', note: 'Za nerwowo' })
    const ms = Math.round(performance.now() - signalAt)
    const record = before.length > 0 && before.every((r) => ms < r.cost)
    settle({ cost: ms, text: `${ms} ms`, note: record ? 'Twój rekord!' : praise(ms) })
  }

  const result = results[index]
  const hit = result !== undefined && result.cost < PENALTY
  const mood: Mood = result ? (hit ? 'hit' : result.text === 'Falstart!' ? 'early' : 'late') : word ? 'shout' : 'wait'
  const lines = result ? [result.text, result.note] : word ? ['NA', word] : ['Czekaj…']

  return (
    <div ref={root} className={css.game} onPointerDown={tap}>
      <div className={css.top}>
        <Marks costs={results.map((r) => r.cost)} current={index} />
        <p key={dodged} className={`${css.dodged} ${css.pop}`}>
          {dodged > 0 && `Zmyłki: ${dodged}`}
        </p>
      </div>
      <Bar mood={mood} lines={lines} color={me.bg} />
    </div>
  )
}
