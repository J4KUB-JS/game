import { defineRoom, defineServer } from '@colyseus/core'
import { ROOM_NAME } from '../shared/config.ts'
import { GameRoom } from './GameRoom.ts'

/** W `npm run dev` ładuje to wtyczka Colyseus do Vite, na produkcji main.ts. */
export const server = defineServer({
  rooms: { [ROOM_NAME]: defineRoom(GameRoom) },
  express: (app) => {
    app.get('/health', (_req, res) => {
      res.json({ ok: true })
    })
  },
})
