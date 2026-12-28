import { boot, type ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import { server } from '../src/server/app.ts'
import { MAX_PLAYERS, ROOM_NAME } from '../src/shared/config.ts'
import { playerCount, type GameState } from '../src/shared/state.ts'

const countSeenBy = (client: { state: unknown }) => playerCount(client.state as GameState)

let game: ColyseusTestServer

beforeAll(async () => {
  game = await boot(server)
})
afterEach(() => game.cleanup())
afterAll(() => game.shutdown())

test('serwer odpowiada na /health', async () => {
  const res = await game.http.get('/health')
  expect(res.data).toEqual({ ok: true })
})

test('gracze widzą się nawzajem, a po wyjściu znikają', async () => {
  const room = await game.createRoom(ROOM_NAME)
  const anna = await game.connectTo(room)
  const bartek = await game.connectTo(room)

  await expect.poll(() => countSeenBy(anna)).toBe(2)
  await bartek.leave()
  await expect.poll(() => countSeenBy(anna)).toBe(1)
})

test('dziewiąta osoba nie wejdzie do pełnego pokoju', async () => {
  const room = await game.createRoom(ROOM_NAME)
  for (let i = 0; i < MAX_PLAYERS; i++) await game.connectTo(room)

  await expect(game.connectTo(room)).rejects.toThrow()
})

test('pusty stan tuż po wejściu nie wywraca strony', () => {
  expect(playerCount({})).toBeUndefined()
})
