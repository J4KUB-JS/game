import { defineRoom, defineServer } from '@colyseus/core'
import express from 'express'
import { ROOM_NAME } from '../shared/config.ts'
import { dziennik } from './baza.ts'
import { exportFile, parseExport } from './eksport.ts'
import { GameRoom } from './GameRoom.ts'
import { checkCode } from './kod.ts'

/** W `npm run dev` ładuje to wtyczka Colyseus do Vite, na produkcji main.ts. */
export const server = defineServer({
  rooms: { [ROOM_NAME]: defineRoom(GameRoom) },
  express: (app) => {
    app.get('/health', (_req, res) => {
      res.json({ ok: true })
    })
    // POST, a nie adres z kodem, bo adresy zostają w historii i w logach.
    app.post('/dev/eksport', express.json({ limit: '2kb' }), async (req, res) => {
      const from = req.get('x-real-ip') ?? req.socket.remoteAddress ?? ''
      const verdict = checkCode(req.body?.kod, from)
      if (verdict !== 'ok') {
        res.status(verdict === 'zly' ? 403 : 429).json({ error: verdict === 'zly' ? 'Zły kod' : 'Za dużo prób, odczekaj 10 minut' })
        return
      }
      const request = parseExport(req.body)
      if (!request) return void res.status(400).json({ error: 'Zły filtr eksportu' })
      if (!dziennik.db) return void res.status(503).json({ error: 'Gra nie ma bazy' })
      try {
        await dziennik.flush()
        const { name, body } = await exportFile(dziennik.db, request)
        res.set('cache-control', 'no-store').attachment(name).send(body)
      } catch (error) {
        console.error('Baza: eksport się nie udał', (error as Error).message)
        res.status(503).json({ error: 'Baza nie odpowiada' })
      }
    })
  },
})
