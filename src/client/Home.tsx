import { useState, type FormEvent } from 'react'
import { Postac } from '../../minigames/wspolne/Postac.tsx'
import { COLORS, CODE_LENGTH, MAX_NAME_LENGTH } from '../shared/config.ts'
import { cleanName } from '../shared/names.ts'
import { cleanCode, codeFromUrl, createRoom, joinRoom } from './session.ts'
import { storage } from './storage.ts'

/** Kto wita na starcie: numer koloru i mina. */
const CREW = [
  [1, 'ok'],
  [0, 'happy'],
  [4, 'ok'],
] as const

export function Home({ error }: { error?: string }) {
  const [name, setName] = useState(storage.name)
  const [noAlcohol, setNoAlcohol] = useState(storage.noAlcohol)
  const [code, setCode] = useState(codeFromUrl)
  const [lastRoom] = useState(storage.lastRoom)
  const [invited] = useState(code !== '')

  const ready = cleanName(name) !== ''
  const save = () => {
    storage.name = cleanName(name)
    storage.noAlcohol = noAlcohol
  }
  const join = (event: FormEvent) => {
    event.preventDefault()
    if (!ready || code.length !== CODE_LENGTH) return
    save()
    void joinRoom(code)
  }

  return (
    <main className="home">
      <h1 className="title">Kto dziś pije?</h1>
      <div className="crew" aria-hidden="true">
        {CREW.map(([color, mood]) => (
          <span key={color}>
            <Postac bg={COLORS[color]!.bg} ink={COLORS[color]!.ink} mood={mood} />
          </span>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {lastRoom && (
        <button type="button" className="primary" onClick={() => void joinRoom(lastRoom)}>
          Wróć do pokoju {lastRoom}
        </button>
      )}
      <form className="card" onSubmit={join}>
        <label>
          Twoje imię
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
            enterKeyHint="done"
          />
        </label>
        <label className="toggle">
          <input type="checkbox" checked={noAlcohol} onChange={(e) => setNoAlcohol(e.target.checked)} />
          Gram bez alkoholu
        </label>
        <label>
          Kod pokoju
          <input
            className="code"
            value={code}
            onChange={(e) => setCode(cleanCode(e.target.value))}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </label>
        <button className="primary" disabled={!ready || code.length !== CODE_LENGTH}>
          Dołącz
        </button>
      </form>
      {!invited && (
        <button
          type="button"
          className="secondary"
          disabled={!ready}
          onClick={() => {
            save()
            void createRoom()
          }}
        >
          Załóż nowy pokój
        </button>
      )}
    </main>
  )
}
