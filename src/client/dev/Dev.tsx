import { useRoomState } from '@colyseus/react'
import { useEffect, useState, type FormEvent } from 'react'
import { minigames } from '../../../minigames/index.ts'
import { MAX_PLAYERS, VERSION } from '../../shared/config.ts'
import { isBot, type DevAction, type DevMessage, type Plan } from '../../shared/dev.ts'
import { layoutsFor } from '../../shared/layouts.ts'
import type { Layout } from '../../shared/minigame.ts'
import { RATINGS, type Opinion } from '../../shared/opinie.ts'
import type { Phase } from '../../shared/round.ts'
import { MAX_SABOTAGES, SABOTAGES, toggleSabotage } from '../../shared/sabotage.ts'
import { send, type GameConnection } from '../session.ts'
import { LAYOUT_NAMES } from '../Sides.tsx'
import css from './dev.module.css'
import { getLastError, setDevCode } from './wejscie.ts'

const SKIP: Record<Phase, string> = {
  lobby: 'Zacznij wieczór',
  wheel: 'Pomiń koło',
  play: 'Zakończ minigrę',
  result: 'Następna runda',
  podium: 'Zagraj od nowa',
}
const nameOf = (id: string) => minigames.find((game) => game.id === id)?.name ?? id

/** Tryb dev: pytanie o kod, a po dobrym kodzie pasek techniczny i panel. Widzi go tylko ten telefon. */
export default function Dev({ room, code }: { room: GameConnection; code: string }) {
  const [reply, setReply] = useState<DevMessage>()
  const [open, setOpen] = useState(true)

  useEffect(() => {
    setReply(undefined)
    return room.onMessage('dev', (message: DevMessage) => {
      setReply(message)
      if (message.wynik !== 'ok') setDevCode('')
    }) as () => void
  }, [room])
  // Po powrocie do gry nowym połączeniem serwer pyta o kod jeszcze raz.
  useEffect(() => {
    if (code) send(room, 'dev', { akcja: 'wejdz', kod: code })
  }, [room, code])

  if (!code) return <Gate verdict={reply?.wynik} />
  if (reply?.wynik !== 'ok') return null
  return (
    <>
      <TechBar room={room} />
      <button type="button" className={css.open} onClick={() => setOpen(true)}>
        DEV
      </button>
      {open && <Panel room={room} code={code} plan={reply.plan} onClose={() => setOpen(false)} />}
    </>
  )
}

function Gate({ verdict }: { verdict?: DevMessage['wynik'] }) {
  const [text, setText] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (text) setDevCode(text)
  }
  return (
    <div className={css.sheet} role="dialog" aria-label="Tryb dev">
      <form className={css.body} onSubmit={submit}>
        <h2>Tryb dev</h2>
        <label>
          Kod
          <input type="password" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoFocus />
        </label>
        {verdict === 'zly' && <p role="alert">Zły kod.</p>}
        {verdict === 'blokada' && <p role="alert">Za dużo prób. Odczekaj 10 minut.</p>}
        <button className="primary" disabled={!text}>
          Wejdź
        </button>
        <button type="button" className="quiet" onClick={() => setDevCode(null)}>
          Anuluj
        </button>
      </form>
    </div>
  )
}

function TechBar({ room }: { room: GameConnection }) {
  const [ping, setPing] = useState<number>()
  const [fps, setFps] = useState<number>()
  const [error, setError] = useState('')
  const info = useRoomState(room, ({ gameId, difficulty, phase }) => ({ gameId, difficulty, phase }))

  useEffect(() => {
    let frames = 0
    let since = performance.now()
    let request = requestAnimationFrame(function frame(now) {
      frames++
      if (now - since >= 1000) {
        setFps(Math.round((frames * 1000) / (now - since)))
        setError(getLastError())
        frames = 0
        since = now
      }
      request = requestAnimationFrame(frame)
    })
    const ask = () => room.ping((ms) => setPing(Math.round(ms)))
    ask()
    const timer = setInterval(ask, 2_000)
    return () => {
      cancelAnimationFrame(request)
      clearInterval(timer)
    }
  }, [room])

  return (
    <p className={css.bar}>
      v{VERSION} · {ping ?? '…'} ms · {fps ?? '…'} kl./s
      {info?.phase && info.phase !== 'lobby' && ` · ${info.gameId} ${info.difficulty}/10`}
      {error && <span> · {error}</span>}
    </p>
  )
}

interface PanelProps {
  room: GameConnection
  code: string
  plan: Plan | null
  onClose(): void
}

function Panel({ room, code, plan, onClose }: PanelProps) {
  const phase = useRoomState(room, (state) => state.phase) ?? 'lobby'
  const players = Object.values(useRoomState(room, (state) => state.players) ?? {})
  const bots = players.filter((player) => isBot(player.sessionId)).length
  const here = players.filter((player) => player.sessionId).length
  const act = (action: DevAction) => send(room, 'dev', action)
  const setPlan = (change: Partial<Plan>) =>
    act({ akcja: 'plan', plan: { gra: minigames[0]!.id, uklad: null, trudnosc: null, sabotaze: [], ...plan, ...change } })

  const game = minigames.find(({ id }) => id === plan?.gra)
  const fits = game && layoutsFor(game, here).some((layout) => !plan!.uklad || layout === plan!.uklad)

  return (
    <div className={css.sheet} role="dialog" aria-label="Tryb dev">
      <div className={css.body}>
        <header>
          <h2>Tryb dev</h2>
          <button type="button" className={css.small} onClick={onClose}>
            Zamknij
          </button>
        </header>

        <div className={css.row}>
          <button
            type="button"
            className="primary"
            disabled={here < 2 && phase !== 'wheel' && phase !== 'play'}
            onClick={() => {
              act({ akcja: 'dalej' })
              onClose()
            }}
          >
            {SKIP[phase]}
          </button>
          <button type="button" className="secondary" disabled={phase === 'lobby' || phase === 'podium'} onClick={() => act({ akcja: 'podium' })}>
            Na podium
          </button>
        </div>

        <h3>Udawani gracze: {bots}</h3>
        <div className={css.row}>
          <button type="button" className={css.small} disabled={!bots} onClick={() => act({ akcja: 'boty', ile: bots - 1 })}>
            Odeślij jednego
          </button>
          <button type="button" className={css.small} disabled={players.length >= MAX_PLAYERS} onClick={() => act({ akcja: 'boty', ile: bots + 1 })}>
            Dosadź jednego
          </button>
        </div>

        <h3>Następna gra</h3>
        <select
          aria-label="Następna gra"
          value={plan?.gra ?? ''}
          onChange={(e) => (e.target.value ? setPlan({ gra: e.target.value, uklad: null }) : act({ akcja: 'plan', plan: null }))}
        >
          <option value="">Losowa</option>
          {minigames.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        {plan && game && (
          <>
            <select aria-label="Układ" value={plan.uklad ?? ''} onChange={(e) => setPlan({ uklad: (e.target.value || null) as Layout | null })}>
              <option value="">Dowolny układ</option>
              {game.layouts.map((layout) => (
                <option key={layout} value={layout}>
                  {LAYOUT_NAMES[layout]}
                </option>
              ))}
            </select>
            <select
              aria-label="Trudność"
              value={plan.trudnosc ?? ''}
              onChange={(e) => setPlan({ trudnosc: e.target.value ? +e.target.value : null })}
            >
              <option value="">Trudność według rundy</option>
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i} value={i + 1}>
                  Trudność {i + 1}
                </option>
              ))}
            </select>
            <div className={css.row}>
              {SABOTAGES.map(({ id, name }) => (
                <button
                  key={id}
                  type="button"
                  className={css.small}
                  aria-pressed={plan.sabotaze.includes(id)}
                  disabled={!plan.sabotaze.includes(id) && plan.sabotaze.length >= MAX_SABOTAGES}
                  onClick={() => setPlan({ sabotaze: toggleSabotage(plan.sabotaze, id) })}
                >
                  {name}
                </button>
              ))}
            </div>
            <p>{fits ? 'Sabotaże trafią w Ciebie.' : 'Za mało osób przy stole. Plan poczeka, aż ktoś dojdzie.'}</p>
          </>
        )}

        <Zapisy code={code} />

        <button type="button" className="quiet" onClick={() => setDevCode(null)}>
          Wyłącz tryb dev
        </button>
      </div>
    </div>
  )
}

type SavedOpinion = Opinion & { id: string; at: string; version: string; dev: boolean }

/** Opinie z bazy i pobieranie plików. */
function Zapisy({ code }: { code: string }) {
  const [dev, setDev] = useState(false)
  const [opinions, setOpinions] = useState<SavedOpinion[]>()
  const [status, setStatus] = useState('')

  const ask = async (co: 'opinie' | 'rundy', format: 'csv' | 'json') => {
    setStatus('Czekam na bazę…')
    try {
      const res = await fetch('/dev/eksport', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kod: code, co, format, dev }),
      })
      if (!res.ok) throw new Error((await res.json()).error)
      setStatus('')
      return res
    } catch (error) {
      setStatus((error as Error).message || 'Nie udało się połączyć')
    }
  }
  const show = async () => setOpinions((await (await ask('opinie', 'json'))?.json())?.reverse())
  const save = async (co: 'opinie' | 'rundy', format: 'csv' | 'json') => {
    const blob = await (await ask(co, format))?.blob()
    if (!blob) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `gra-${co}.${format}`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
  }

  return (
    <>
      <h3>Opinie i rundy z bazy</h3>
      <label className="toggle">
        <input type="checkbox" checked={dev} onChange={(e) => setDev(e.target.checked)} />
        Razem z rundami trybu dev
      </label>
      <div className={css.row}>
        <button type="button" className={css.small} onClick={show}>
          Pokaż opinie
        </button>
        <button type="button" className={css.small} onClick={() => save('opinie', 'csv')}>
          Opinie CSV
        </button>
        <button type="button" className={css.small} onClick={() => save('opinie', 'json')}>
          Opinie JSON
        </button>
        <button type="button" className={css.small} onClick={() => save('rundy', 'csv')}>
          Rundy CSV
        </button>
        <button type="button" className={css.small} onClick={() => save('rundy', 'json')}>
          Rundy JSON
        </button>
      </div>
      <p role="status">{status || (opinions?.length === 0 && 'Nie ma jeszcze żadnych opinii.')}</p>
      {opinions && (
        <ul className={css.opinions}>
          {opinions.map((o) => (
            <li key={o.id}>
              <strong>{nameOf(o.game)}</strong>, {RATINGS.find(({ id }) => id === o.rating)?.name ?? 'bez oceny'}
              {o.dev && ' (tryb dev)'}
              <small>
                {o.name}, {new Date(o.at).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' })}, v{o.version}
              </small>
              {o.note && <span>{o.note}</span>}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
