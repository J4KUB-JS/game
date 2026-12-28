import { matchMaker } from '@colyseus/core'
import { boot, type ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import { server } from '../src/server/app.ts'
import type { GameRoom } from '../src/server/GameRoom.ts'
import { CODE_LETTERS, COLORS, MAX_PLAYERS, Reason, ROOM_NAME } from '../src/shared/config.ts'

let game: ColyseusTestServer

beforeAll(async () => {
  game = await boot(server)
})
afterEach(() => game.cleanup())
afterAll(() => game.shutdown())

const phone = (name: string, more = {}) => ({ key: `klucz-telefonu-${name}`, name, ...more })
const newRoom = () => game.createRoom<GameRoom>(ROOM_NAME)

async function enter(room: GameRoom, options: object) {
  const client = await game.sdk.joinById(room.roomId, options)
  client.reconnection.enabled = false
  return client
}

/** Zerwanie połączenia bez pożegnania: odświeżenie strony, zasięg, zablokowany telefon. */
const drop = (client: Awaited<ReturnType<typeof enter>>) => client.leave(false)
const players = (room: GameRoom) => [...room.state.players.values()]
const online = (room: GameRoom) => players(room).filter((p) => p.sessionId).map((p) => p.name)

test('serwer odpowiada na /health', async () => {
  const res = await game.http.get('/health')
  expect(res.data).toEqual({ ok: true })
})

test('pokój ma kod z czterech liter', async () => {
  const room = await newRoom()
  expect(room.roomId).toMatch(new RegExp(`^[${CODE_LETTERS}]{4}$`))
})

test('gracze widzą się nawzajem, a po wyjściu znikają', async () => {
  const room = await newRoom()
  const anna = await enter(room, phone('Anna'))
  const bartek = await enter(room, phone('Bartek', { noAlcohol: true }))
  const seen = () => [...((anna.state as GameRoom['state']).players?.values() ?? [])].map((p) => p.name)

  await expect.poll(seen).toEqual(['Anna', 'Bartek'])
  expect(players(room).map((p) => p.noAlcohol)).toEqual([false, true])
  await bartek.leave()
  await expect.poll(seen).toEqual(['Anna'])
})

test('po zerwaniu połączenia gracz wraca na swoje miejsce', async () => {
  const room = await newRoom()
  const anna = await enter(room, phone('Anna'))
  await enter(room, phone('Bartek'))
  anna.send('color', 6)
  await expect.poll(() => players(room)[0]!.color).toBe(6)

  await drop(anna)
  await expect.poll(() => online(room)).toEqual(['Bartek'])
  expect(room.state.players.size).toBe(2)

  await enter(room, phone('Anna'))
  expect(online(room)).toEqual(['Anna', 'Bartek'])
  expect([...room.state.players.keys()]).toEqual(['p1', 'p2'])
  expect(players(room)[0]!.color).toBe(6)
})

test('nowe połączenie tego samego gracza zamyka stare', async () => {
  const room = await newRoom()
  const old = await enter(room, phone('Anna'))
  const closed = new Promise<number>((resolve) => old.onLeave((code) => resolve(code)))
  const fresh = await enter(room, phone('Anna'))

  expect(await closed).toBe(Reason.TAKEN_OVER)
  await expect.poll(() => room.clients.length).toBe(1)
  expect(players(room).map((p) => p.sessionId)).toEqual([fresh.sessionId])
})

test('dziewiąta osoba nie wejdzie, ale rozłączony gracz pełnego pokoju wróci', async () => {
  const room = await newRoom()
  const clients = []
  for (let i = 0; i < MAX_PLAYERS; i++) clients.push(await enter(room, phone(`Gracz ${i}`)))
  expect(new Set(players(room).map((p) => p.color)).size).toBe(MAX_PLAYERS)

  await drop(clients[3]!)
  await expect.poll(() => online(room).length).toBe(MAX_PLAYERS - 1)
  await expect(enter(room, phone('Spóźniony'))).rejects.toMatchObject({ code: Reason.ROOM_FULL })

  await enter(room, phone('Gracz 3'))
  expect(online(room).length).toBe(MAX_PLAYERS)
})

test('bez imienia i bez klucza nie da się wejść', async () => {
  const room = await newRoom()
  await expect(enter(room, phone('  '))).rejects.toMatchObject({ code: Reason.BAD_NAME })
  await expect(enter(room, { name: 'Anna' })).rejects.toMatchObject({ code: Reason.BAD_KEY })
  expect(room.state.players.size).toBe(0)
})

test('nie da się wziąć cudzego ani nieistniejącego koloru', async () => {
  const room = await newRoom()
  await enter(room, phone('Anna'))
  const bartek = await enter(room, phone('Bartek'))

  for (const color of [0, COLORS.length, -1, 'czerwony', null]) bartek.send('color', color)
  bartek.send('noAlcohol', true)
  await expect.poll(() => players(room)[1]!.noAlcohol).toBe(true)
  expect(players(room).map((p) => p.color)).toEqual([0, 1])
})

test('klucz telefonu nie trafia do innych graczy', async () => {
  const room = await newRoom()
  await enter(room, phone('Anna'))
  expect(JSON.stringify(room.state)).not.toContain('klucz-telefonu')
})

test('pokój przeżywa chwilę bez nikogo, potem się zamyka', async () => {
  const room = await newRoom()
  room.emptyRoomMs = 150
  const code = room.roomId

  await drop(await enter(room, phone('Anna')))
  await expect.poll(() => online(room)).toEqual([])
  const back = await enter(room, phone('Anna'))
  await new Promise((resolve) => setTimeout(resolve, 300))
  expect(online(room)).toEqual(['Anna'])

  await drop(back)
  await expect.poll(() => matchMaker.query({ roomId: code })).toEqual([])
})
