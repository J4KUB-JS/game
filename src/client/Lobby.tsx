import { useRoomState } from '@colyseus/react'
import { COLORS, MAX_PLAYERS, MIN_PLAYERS } from '../shared/config.ts'
import { hostOf } from '../shared/actions.ts'
import { DEFAULT_SETTINGS } from '../shared/settings.ts'
import { isBot } from '../shared/dev.ts'
import { tapForDev } from './dev/wejscie.ts'
import { Avatar } from './Game.tsx'
import { QrCode } from './QrCode.tsx'
import { leaveRoom, roomUrl, send, type GameConnection } from './session.ts'
import { storage } from './storage.ts'
import { Ustawienia } from './Ustawienia.tsx'

export function Lobby({ room }: { room: GameConnection }) {
  // Do pierwszej wiadomości z serwera stan jest pusty.
  const players = Object.entries(useRoomState(room, (state) => state.players) ?? {})
  const me = players.find(([, player]) => player.sessionId === room.sessionId)?.[1]
  const settings = useRoomState(room, ({ rounds, shots, duels, breaks, level }) => ({ rounds, shots, duels, breaks, level }))
  const host = players.find(([id]) => id === hostOf(players))?.[1]
  const online = players.filter(([, player]) => player.sessionId).length

  return (
    <main>
      <div className="invite">
        <QrCode text={roomUrl(room.roomId)} />
        <div>
          <p>Kod pokoju</p>
          <h1 className="roomCode" onClick={tapForDev}>{room.roomId}</h1>
        </div>
      </div>

      <h2>
        Przy stole {players.length} z {MAX_PLAYERS}
      </h2>
      <ul className="players">
        {players.map(([id, player]) => (
          <li key={id} className={player.sessionId ? '' : 'away'}>
            <Avatar player={player} mood={player.sessionId ? 'ok' : 'scared'} />
            <span className="name">{player.name}</span>
            <small>{!player.sessionId ? 'rozłączony' : isBot(player.sessionId) ? 'udawany' : player.noAlcohol ? 'bez alkoholu' : ''}</small>
          </li>
        ))}
        {Array.from({ length: Math.max(0, Math.min(4, MAX_PLAYERS) - players.length) }, (_, i) => (
          <li key={i} className="free" aria-hidden="true">
            <span className="stool" />
            <span className="name">wolne</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="primary"
        disabled={online < MIN_PLAYERS}
        onClick={() => send(room, 'start', null)}
      >
        {online < MIN_PLAYERS ? 'Czekamy na drugą osobę' : 'Zaczynamy'}
      </button>

      {me && settings?.rounds !== undefined && (
        <Ustawienia room={room} settings={{ ...DEFAULT_SETTINGS, ...settings }} host={host === me ? undefined : host?.name} />
      )}

      {me && (
        <section className="mine card">
          <h2>Twój kolor</h2>
          <div className="colors">
            {COLORS.map((color, i) => {
              const taken = i !== me.color && players.some(([, player]) => player.color === i)
              return (
                <button
                  key={color.name}
                  type="button"
                  aria-label={taken ? `${color.name}, zajęty` : color.name}
                  aria-pressed={i === me.color}
                  disabled={taken}
                  onClick={() => send(room, 'color', i)}
                >
                  <Avatar player={{ color: i }} />
                </button>
              )
            })}
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={me.noAlcohol}
              onChange={(e) => {
                storage.noAlcohol = e.target.checked
                send(room, 'noAlcohol', e.target.checked)
              }}
            />
            Gram bez alkoholu
          </label>
        </section>
      )}

      <button type="button" className="quiet" onClick={leaveRoom}>
        Wyjdź z pokoju
      </button>
    </main>
  )
}
