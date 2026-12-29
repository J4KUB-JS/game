import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import type { ViewProps } from '../../src/shared/minigame.ts'
import { Okrzyk, Podpowiedz, Tabliczka, type Ton } from '../wspolne/Klocki.tsx'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import { HEIGHT, MEET, Marks, Room, Scene, WIDTH } from './Scene.tsx'
import { FAIL, WIN, burst, buzz, play, rising, shake, unlock } from './efekty.ts'
import { TOASTS, TRICK_AT, grade, isHit, isOpen, missed, plan, points, streakOf, turned, way, windowMs, type Grade } from './logic.ts'
import { pack, unpack, type Obraz, type Result } from './podglad.ts'
import { Tasma } from '../wspolne/zegarWidza.ts'
import css from './zdrowie.module.css'

const WORDS: Record<Grade, string> = {
  perfect: 'Idealnie!',
  good: 'Na zdrowie!',
  early: 'Za wcześnie!',
  late: 'Za późno!',
  fooled: 'To ściema!',
  dodged: 'Sprytnie!',
}

/** Mały dopisek pod oceną: co poprawić albo co się właśnie stało. */
function note({ grade, error }: Result): string {
  if (grade === 'dodged' || grade === 'fooled') return 'Kufel zawrócił'
  if (grade === 'good') return error < 0 ? 'Ciut za wcześnie' : 'Ciut za późno'
  return ''
}

export function View({ me, difficulty, handicap, seed, finish, share, frame: image }: ViewProps) {
  /** Ekran widza: zamiast zegara i palca prowadzą go obrazy od grającego. Bez dźwięku, bo gra telefon grającego. */
  const watching = image !== undefined
  const [tape] = useState(() => new Tasma<Obraz>(({ ms }) => ms))
  const tell = useRef(share)
  tell.current = share
  const [toasts] = useState(() => plan(seed, difficulty))
  const [now, setNow] = useState(0)
  /** Wyniki po kolei, razem z toastami na niby. */
  const [results, setResults] = useState<Result[]>([])
  const root = useRef<HTMLDivElement>(null)
  const live = useRef({ begin: 0, index: 0, tapped: false, over: false, teased: -1, results: [] as Result[] })
  const margin = windowMs(difficulty, (image as Obraz | null | undefined)?.h ?? handicap)

  function settle(result: Grade, ms: number) {
    const game = live.current
    if (game.results.length > game.index) return
    const toast = toasts[game.index]!
    const error = ms - toast.meet
    const streak = streakOf(game.results.map((r) => r.grade))
    const last = game.index === toasts.length - 1
    const gain = points(result, error, margin, streak, last)
    game.results = [...game.results, { grade: result, gain, error, part: way(toast, ms) }]
    setResults(game.results)
    // Zaległe toasty po odblokowaniu telefonu liczą się po cichu, bez serii trąbek naraz.
    if (ms >= toast.end) return
    celebrate(result, streak, last)
  }

  /** Dźwięk, wibracja i konfetti po wyniku. Widz dostaje tylko to, co widać. */
  function celebrate(result: Grade, streak: number, last: boolean) {
    const sing: typeof play = (...notes) => watching || play(...notes)
    const hum: typeof buzz = (pattern) => watching || buzz(pattern)
    if (isHit(result)) {
      // Brzęk szkła, a nad nim nuta tym wyższa, im dłuższa seria.
      sing([2093, 3136, 4186], 12, 'sine')
      sing(last ? [...WIN, 1319, 1568] : result === 'perfect' ? [rising(streak), rising(streak + 2), rising(streak + 4)] : [rising(streak)])
      hum(last ? [40, 40, 120] : result === 'perfect' ? 45 : 25)
      const { clientWidth: w, clientHeight: h } = root.current!
      const scale = Math.max(w / WIDTH, h / HEIGHT)
      const y = 100 - (((HEIGHT - MEET.y + 20) * scale) / h) * 100
      burst(root.current, 50, y, last ? 60 : (result === 'perfect' ? 26 : 12) + streak * 3, ['#fff', '#f29a1f', '#ffc928', me.bg])
      if (result === 'perfect') shake(root.current)
    } else if (result === 'dodged') {
      sing([rising(1), rising(3)])
    } else {
      sing(FAIL, 100, 'sawtooth')
      hum([80, 40, 80])
      shake(root.current)
    }
  }

  /** Zamyka toasty, których czas minął. Zwraca false, gdy gra się skończyła. */
  function advance(ms: number): boolean {
    const game = live.current
    while (!game.over) {
      const toast = toasts[game.index]!
      const result = missed(toast, ms, margin)
      if (result) settle(result, ms)
      if (ms < toast.end) return true
      if (game.index < toasts.length - 1) {
        game.index++
        continue
      }
      game.over = true
      // Kto ani razu nie stuknął, nie oddaje wyniku i jest ostatni.
      if (game.tapped) finish(game.results.reduce((sum, r) => sum + r.gain, 0))
    }
    return false
  }

  useEffect(() => {
    if (image) tape.add(image as Obraz, performance.now())
  }, [image])

  // Zegar widza: wyniki pojawiają się w tej samej chwili gry co u grającego.
  useEffect(() => {
    if (!watching) return
    const game = live.current
    let begun = false
    let request = requestAnimationFrame(function draw() {
      const ms = tape.now(performance.now())
      if (ms !== null) {
        const seen = unpack(tape.images.at(-1)!, toasts, ms)
        const count = seen.results.length
        const fresh = begun && count === game.results.length + 1 && count === seen.index + 1
        game.index = seen.index
        begun = true
        if (count !== game.results.length || seen.results.at(-1)?.gain !== game.results.at(-1)?.gain) {
          game.results = seen.results
          setResults(seen.results)
        }
        if (fresh) celebrate(seen.results.at(-1)!.grade, streakOf(seen.results.slice(0, -1).map((r) => r.grade)), seen.index === toasts.length - 1)
        setNow(ms)
      }
      request = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(request)
  }, [])

  // Jeden zegar na całą grę, żeby na wszystkich telefonach przy stole kufle szły razem.
  useEffect(() => {
    if (watching) return
    const game = live.current
    game.begin = performance.now()
    // Tam, gdzie wystarczy wcześniejsze dotknięcie strony, słychać już pierwszy toast.
    unlock()
    let beat = -1
    // Przy zgaszonym ekranie klatki stoją. Zegar odda wynik, zanim szkielet uzna, że gracz go nie ma.
    const closing = setTimeout(() => advance(performance.now() - game.begin), toasts.at(-1)!.end + 50)
    let frame = requestAnimationFrame(function draw() {
      const ms = performance.now() - game.begin
      if (!advance(ms)) return
      const toast = toasts[game.index]!
      // Trzy pyknięcia w równym rytmie prowadzą ucho do chwili stuknięcia.
      const part = way(toast, ms)
      const tick = Math.floor((ms - toast.start) / ((toast.meet - toast.start) / 4))
      const heard = game.index * 10 + tick
      if (heard !== beat && ms >= toast.start && tick < (toast.trick ? TRICK_AT * 4 : 4) && part > 0) {
        beat = heard
        play([330 + tick * 55], 0, 'sine')
      }
      if (turned(toast, ms) && game.teased !== game.index && game.results.length <= game.index) {
        game.teased = game.index
        play([440, 330], 70, 'sine')
      }
      // Bez flushSync kółko byłoby na ekranie o klatkę za zegarem, który ocenia stuknięcie.
      flushSync(() => setNow(ms))
      tell.current?.(pack(ms, handicap, game.results))
      frame = requestAnimationFrame(draw)
    })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(closing)
    }
  }, [])

  function tap(event: PointerEvent) {
    unlock()
    const game = live.current
    // Liczy się chwila dotknięcia, a nie chwila, w której zajęty telefon się nim zajął.
    const waited = performance.now() - event.timeStamp
    const ms = performance.now() - game.begin - (waited > 0 && waited < 150 ? waited : 0)
    if (!advance(ms)) return
    const toast = toasts[game.index]!
    game.tapped = true
    // Między gośćmi nie ma czego zepsuć.
    if (ms < toast.start) return
    settle(grade(toast, ms - toast.meet, margin), ms)
  }

  const index = live.current.index
  const toast = toasts[index]!
  const result = results[index]
  const real = results.filter((_, i) => !toasts[i]!.trick)
  const streak = streakOf(results.map((r) => r.grade))
  const golden = index === toasts.length - 1
  // Podpowiedź zostaje, dopóki gracz pierwszy raz nie trafi.
  const teach = !result && !golden && !results.some((r) => isHit(r.grade))
  // Po ściemie kufel cofa się dalej, żeby było widać, że zetknięcia miało nie być.
  const part = result && result.grade !== 'fooled' ? result.part : way(toast, now)
  const open = !result && isOpen(toast, now, margin)
  const tease = !result && turned(toast, now)
  const news = result || teach ? '' : golden ? 'Ostatni: ×2!' : streak >= 2 ? `${streak} z rzędu!` : ''
  const sad = result !== undefined && !isHit(result.grade) && result.grade !== 'dodged'
  const ton: Ton = sad ? 'bad' : result?.grade === 'dodged' ? 'ok' : 'good'
  const mood: Mood = result ? (sad ? 'hit' : 'happy') : tease ? 'scared' : part > 0.55 ? 'effort' : 'ok'
  const extra = result && [result.gain > 0 ? `+${result.gain}` : result.gain || '', note(result)].filter(Boolean).join(' · ')

  return (
    <div ref={root} className={css.game} onPointerDown={watching ? undefined : tap} onPointerUp={watching ? undefined : unlock}>
      <Room />
      <Scene guest={toast.guest} part={part} grade={result?.grade ?? null} open={open} tease={tease} streak={streak} golden={golden} sleeve={me.bg} teach={teach} />
      <div className={css.me}>
        <Postac bg={me.bg} ink={me.ink} mood={mood} />
      </div>
      <Tabliczka label="">
        <Marks results={real.map((r) => isHit(r.grade))} current={real.length - (result && !toast.trick ? 1 : 0)} />
        <span key={results.length} className={css.pop}>
          {results.reduce((sum, r) => sum + r.gain, 0)}
        </span>
      </Tabliczka>
      <div data-testid="zdrowie-text">
        {result ? (
          <div className={css.krzyk}>
            <Okrzyk key={`r${index}`} ton={ton}>
              {WORDS[result.grade]}
              {extra && <small>{extra}</small>}
            </Okrzyk>
          </div>
        ) : (
          news && (
            <div className={css.krzyk}>
              <Okrzyk key={news} znika>
                {news}
              </Okrzyk>
            </div>
          )
        )}
        {teach && <Podpowiedz>{open ? 'TERAZ!' : 'Czekaj…'}</Podpowiedz>}
      </div>
    </div>
  )
}
