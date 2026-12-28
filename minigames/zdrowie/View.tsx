import { useEffect, useRef, useState } from 'react'
import type { ViewProps } from '../../src/shared/minigame.ts'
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
      burst(root.current, 50, 80, fast ? 44 : 24, ['#fff', '#f29a1f', me.bg, '#ffc928'])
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
  const look = result ? (hit ? css.hit : css.fail) : word ? css.toast : ''

  return (
    <div ref={root} className={`${css.game} ${look}`} onPointerDown={tap}>
      <p className={css.count}>
        Toast {index + 1} z {TOASTS}
      </p>
      <p key={result ? `r${index}` : `d${dodged}`} className={`${css.note} ${css.pop}`}>
        {result ? result.note : dodged > 0 ? `Ominięte zmyłki: ${dodged}` : ''}
      </p>
      <p key={result?.text ?? word} className={`${css.text} ${css.pop}`} data-testid="zdrowie-text">
        {result ? (
          result.text
        ) : word ? (
          <>
            NA
            <br />
            {word}
          </>
        ) : (
          'Czekaj…'
        )}
      </p>
      <div className={css.mugs} aria-hidden="true">
        <Mug color={me.bg} />
        <Mug color="#fff" />
      </div>
    </div>
  )
}

/** Kontur jest zawsze czarny, a kolor gracza to pasek, więc kufel widać na każdym tle. */
function Mug({ color }: { color: string }) {
  return (
    <svg className={css.mug} viewBox="0 0 100 110" stroke="var(--ink)" strokeWidth="6">
      <path d="M28 40H16a10 10 0 0 0-10 10v24a10 10 0 0 0 10 10h12" fill="none" strokeWidth="9" />
      <path d="M28 26h62v68a10 10 0 0 1-10 10H38a10 10 0 0 1-10-10z" fill="#f29a1f" />
      <path d="M28 54h62v24H28z" fill={color} />
      <path d="M22 28a12 12 0 0 1 14-16 15 15 0 0 1 27-2 14 14 0 0 1 24 6 9 9 0 0 1 8 14z" fill="#fff" />
    </svg>
  )
}
