import { useEffect, useRef, useState } from 'react'
import { minigames } from '../../minigames/index.ts'
import {
  cleanNote,
  MAX_NOTE_LENGTH,
  opinionsText,
  RATINGS,
  summarize,
  whenText,
  type Opinion,
  type OpinionDraft,
  type Rating,
} from '../shared/opinie.ts'
import { AUTHORS } from '../shared/autorzy.ts'
import type { ScreenProps } from './Game.tsx'
import { Ikona } from './Ikona.tsx'
import css from './opinie.module.css'
import { send, type GameConnection } from './session.ts'

/** Zapis po takiej przerwie w pisaniu, a przy pisaniu bez przerwy najdalej co MAX_WAIT_MS. */
const PAUSE_MS = 400
const MAX_WAIT_MS = 2_000
const COPIED_MS = 2_500

const EMPTY: OpinionDraft = { rating: null, note: '' }

const nameOf = (id: string) => minigames.find((game) => game.id === id)?.name ?? id

/** Pyta serwer o opinie, a po powrocie do gry nowym połączeniem pyta jeszcze raz. */
function useOpinions(room: GameConnection, onReply: (opinions: Opinion[]) => void) {
  const latest = useRef(onReply)
  latest.current = onReply
  useEffect(() => {
    const stop = room.onMessage('opinie', (opinions: Opinion[]) => latest.current(opinions))
    send(room, 'opinie', null)
    return () => void stop()
  }, [room])
}

/** „Jak było?” na ekranie wyniku. */
export function OpinionCard({ room, state }: Pick<ScreenProps, 'room' | 'state'>) {
  const [draft, setDraft] = useState(EMPTY)
  /** Co ma serwer. */
  const [saved, setSaved] = useState(EMPTY)
  const touched = useRef(false)
  const dirtySince = useRef(0)

  useOpinions(room, ([own = EMPTY]) => {
    setSaved(own)
    // Odświeżona strona odzyskuje swoją opinię, ale odpowiedź serwera nigdy nie nadpisuje pisania.
    if (!touched.current) setDraft({ rating: own.rating, note: own.note })
  })

  const dirty = draft.rating !== saved.rating || cleanNote(draft.note) !== saved.note
  useEffect(() => {
    if (!dirty) {
      dirtySince.current = 0
      return
    }
    dirtySince.current ||= Date.now()
    const left = Math.max(0, dirtySince.current + MAX_WAIT_MS - Date.now())
    const timer = setTimeout(() => {
      dirtySince.current = 0
      send(room, 'opinia', draft)
    }, Math.min(PAUSE_MS, left))
    return () => clearTimeout(timer)
  }, [room, draft, saved, dirty])

  const change = (next: OpinionDraft) => {
    touched.current = true
    setDraft(next)
  }
  const rate = (rating: Rating) => {
    const next = { ...draft, rating: draft.rating === rating ? null : rating }
    change(next)
    send(room, 'opinia', next)
  }

  return (
    <section className={css.card}>
      <header className={css.head}>
        <Ikona id={state.gameId} />
        <div>
          <h2>Jak było?</h2>
          <p>
            {nameOf(state.gameId)}
            {AUTHORS[state.gameId] && `, by ${AUTHORS[state.gameId]}`}
          </p>
        </div>
        <span className={css.saved} role="status">
          {!dirty && (saved.rating || saved.note) ? 'Zapisane' : ''}
        </span>
      </header>
      <div className={css.ratings}>
        {RATINGS.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={draft.rating === id} onClick={() => rate(id)}>
            <Face rating={id} />
            {name}
          </button>
        ))}
      </div>
      <textarea
        className={css.note}
        aria-label="Notatka o grze"
        placeholder="Co poprawić? (nieobowiązkowe)"
        rows={2}
        maxLength={MAX_NOTE_LENGTH}
        enterKeyHint="done"
        value={draft.note}
        onChange={(e) => change({ ...draft, note: e.target.value })}
        onBlur={() => dirty && send(room, 'opinia', draft)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
          e.preventDefault()
          e.currentTarget.blur()
        }}
      />
      <p className={css.info}>Zapisujemy opinię razem z Twoim imieniem, żeby poprawiać grę.</p>
    </section>
  )
}

/** Zestawienie opinii na podium. */
export function OpinionSummary({ room }: { room: GameConnection }) {
  const [opinions, setOpinions] = useState<Opinion[]>()
  useOpinions(room, setOpinions)

  if (!opinions) return null
  return (
    <section className={css.card}>
      <h2>Opinie o grach</h2>
      {opinions.length === 0 && <p>Nikt nie zostawił opinii.</p>}
      <ol className={css.games}>
        {summarize(opinions).map(({ game, votes, notes }) => (
          <li key={game}>
            <div className={css.game}>
              <Ikona id={game} />
              <h3>{nameOf(game)}</h3>
            </div>
            <ul className={css.votes}>
              {RATINGS.map(({ id, name }) => (
                <li key={id} data-none={votes[id] === 0}>
                  <Face rating={id} />
                  {name} <strong>{votes[id]}</strong>
                </li>
              ))}
            </ul>
            {notes.length > 0 && (
              <ul className={css.notes}>
                {notes.map((opinion, i) => (
                  <li key={i}>
                    <p className={css.author}>
                      {opinion.rating && <Face rating={opinion.rating} />}
                      <strong>{opinion.name}</strong> <small>{whenText(opinion)}</small>
                    </p>
                    <p>{opinion.note}</p>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      {opinions.length > 0 && <CopyButton text={opinionsText(opinions, nameOf)} />}
    </section>
  )
}

function CopyButton({ text }: { text: string }) {
  const [result, setResult] = useState<'copied' | 'failed'>()
  useEffect(() => {
    if (result !== 'copied') return
    const timer = setTimeout(() => setResult(undefined), COPIED_MS)
    return () => clearTimeout(timer)
  }, [result])

  return (
    <>
      <button
        type="button"
        className={`secondary ${css.copy}`}
        onClick={async () => setResult((await copy(text)) ? 'copied' : 'failed')}
      >
        <span aria-live="polite">{result === 'copied' ? 'Skopiowane' : 'Kopiuj opinie'}</span>
      </button>
      {result === 'failed' && (
        <label>
          Telefon nie pozwala skopiować. Zaznacz tekst i skopiuj go ręcznie.
          <textarea className={css.note} readOnly rows={6} value={text} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </>
  )
}

/** Schowek przeglądarki działa tylko przez https, a w domu gramy przez http. Wtedy kopiuje ukryte pole tekstowe. */
async function copy(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Brak zgody na schowek: próbujemy starym sposobem.
  }
  const field = document.createElement('textarea')
  field.value = text
  // Bez klawiatury na ekranie, bez przewinięcia strony i bez powiększenia na iPhonie.
  field.readOnly = true
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'
  document.body.append(field)
  field.focus({ preventScroll: true })
  field.setSelectionRange(0, text.length)
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
  }
}

const FACES: Record<Rating, { fill: string; mouth: string }> = {
  super: { fill: '#4fc47c', mouth: 'M18 37q14 18 28 0Z' },
  ujdzie: { fill: 'var(--beer)', mouth: 'M20 42h24' },
  slabe: { fill: '#f0705a', mouth: 'M20 46q12-13 24 0' },
}

const Face = ({ rating }: { rating: Rating }) => (
  <svg viewBox="0 0 64 64" aria-hidden="true" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="32" cy="32" r="27" fill={FACES[rating].fill} />
    <path d="M14 27q3-9 11-13" fill="none" stroke="#fff" />
    <path d="M23 27v2M41 27v2" strokeWidth="7" />
    <path d={FACES[rating].mouth} fill={rating === 'super' ? '#fff' : 'none'} />
  </svg>
)
