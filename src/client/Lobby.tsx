import { useRoomState } from '@colyseus/react'
import { COLORS, MAX_PLAYERS, MIN_PLAYERS } from '../shared/config.ts'
import { QrCode } from './QrCode.tsx'
import { leaveRoom, roomUrl, send, type GameConnection } from './session.ts'
import { storage } from './storage.ts'

export function Lobby({ room }: { room: GameConnection }) {
  // Do pierwszej wiadomości z serwera stan jest pusty.
  const players = Object.entries(useRoomState(room, (state) => state.players) ?? {})
  const me = players.find(([, player]) => player.sessionId === room.sessionId)?.[1]
  const online = players.filter(([, player]) => player.sessionId).length

  return (
    <main>
      <div className="invite">
        <QrCode text={roomUrl(room.roomId)} />
        <div>
          <p>Kod pokoju</p>
          <h1 className="roomCode">{room.roomId}</h1>
        </div>
      </div>

      <h2>
        Przy stole {players.length} z {MAX_PLAYERS}
      </h2>
      <ul className="players">
        {players.map(([id, player]) => {
          const color = COLORS[player.color]!
          return (
            <li key={id} className={player.sessionId ? '' : 'away'}>
              <span className="avatar" style={{ background: color.bg, color: color.ink }}>
                {Array.from(player.name)[0]}
              </span>
              <span className="name">{player.name}</span>
              <small>{!player.sessionId ? 'rozłączony' : player.noAlcohol ? 'bez alkoholu' : ''}</small>
            </li>
          )
        })}
      </ul>

      <button
        type="button"
        className="primary"
        disabled={online < MIN_PLAYERS}
        onClick={() => send(room, 'start', null)}
      >
        {online < MIN_PLAYERS ? 'Czekamy na drugą osobę' : 'Zaczynamy'}
      </button>

      {me && (
        <section className="mine">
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
                  style={{ background: color.bg }}
                  onClick={() => send(room, 'color', i)}
                />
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
