import { createServer, type AddressInfo } from 'node:net'
import { ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { FRAME_MS, Nadajnik, nextTarget } from '../src/client/nadajnik.ts'
import { server } from '../src/server/app.ts'
import type { GameRoom } from '../src/server/GameRoom.ts'
import { FRAME_MAX_BYTES, ROOM_NAME } from '../src/shared/config.ts'
import type { FrameMessage } from '../src/shared/messages.ts'
import type { Minigame } from '../src/shared/minigame.ts'
import { Tasma } from '../src/shared/tasma.ts'

let game: ColyseusTestServer

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address() as AddressInfo
      probe.close(() => resolve(port))
    })
  })

beforeAll(async () => {
  await server.listen(await freePort())
  game = new ColyseusTestServer(server)
})
afterEach(() => game.cleanup())
afterAll(() => game.shutdown())

const local: Minigame = { id: 'a', name: 'a', rule: 'a', layouts: ['ffa'], durationMs: 60_000, mode: 'local', View: () => null }
const shared: Minigame = {
  ...local,
  mode: 'shared',
  server: { init: () => ({}), input: (state) => state, tick: (state) => state, scores: () => null },
}
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Telefon, który zapisuje obrazy. */
async function enter(room: GameRoom, name: string) {
  const client = await game.sdk.joinById(room.roomId, { key: `klucz-telefonu-${name}`, name, noAlcohol: false })
  client.reconnection.enabled = false
  const frames: FrameMessage[] = []
  client.onMessage('frame', (message: FrameMessage) => frames.push(message))
  return { client, frames, send: (type: string, payload: unknown) => client.send(type, payload) }
}

async function table(kind: Minigame, ...names: string[]) {
  const room = await game.createRoom<GameRoom>(ROOM_NAME)
  Object.assign(room, { wheelMs: 20, countdownMs: 0, graceMs: 0, resultMinMs: 0, games: [kind] })
  const phones = []
  for (const name of names) phones.push(await enter(room, name))
  return { room, phones: phones as [Phone, Phone, Phone] }
}
type Phone = Awaited<ReturnType<typeof enter>>
const reach = (room: GameRoom, phase: string) => expect.poll(() => room.state.phase, { interval: 5 }).toBe(phase)
const entry = (room: GameRoom, name: string) => [...room.state.players].find(([, p]) => p.name === name)!
const idOf = (room: GameRoom, name: string) => entry(room, name)[0]
const player = (room: GameRoom, name: string) => entry(room, name)[1]

/** Anna i Bartek grają, Celina oddała już wynik. */
async function celinaDone() {
  const { room, phones } = await table(local, 'Anna', 'Bartek', 'Celina')
  phones[0].send('start', null)
  await reach(room, 'play')
  phones[2].send('score', 1)
  await expect.poll(() => player(room, 'Celina').done).toBe(true)
  return { room, phones, anna: idOf(room, 'Anna'), bartek: idOf(room, 'Bartek') }
}

describe('serwer', () => {
  test('obraz dostaje tylko ten, kto ogląda danego gracza', async () => {
    const { room, phones: [anna, bartek, celina], anna: id } = await celinaDone()
    celina.send('watch', id)
    await expect.poll(() => player(room, 'Anna').watched).toBe(true)
    expect(player(room, 'Bartek').watched).toBe(false)
    anna.send('frame', '{"x":1}')
    bartek.send('frame', '{"x":2}')
    await expect.poll(() => celina.frames).toEqual([{ id, frame: '{"x":1}' }])
    await sleep(40)
    expect([anna.frames, bartek.frames, celina.frames.length]).toEqual([[], [], 1])
  })

  test('nowy widz od razu dostaje ostatni obraz, a po zamknięciu podglądu już nic', async () => {
    const { room, phones: [anna, , celina], anna: id } = await celinaDone()
    anna.send('frame', '1')
    anna.send('frame', '2')
    await sleep(30)
    celina.send('watch', id)
    await expect.poll(() => celina.frames).toEqual([{ id, frame: '2' }])
    celina.send('watch', null)
    await expect.poll(() => player(room, 'Anna').watched).toBe(false)
    anna.send('frame', '3')
    await sleep(40)
    expect(celina.frames).toHaveLength(1)
  })

  test('kto dołączył w trakcie, też ogląda', async () => {
    const { room, phones: [anna], anna: id } = await celinaDone()
    const darek = await enter(room, 'Darek')
    darek.send('watch', id)
    await expect.poll(() => player(room, 'Anna').watched).toBe(true)
    anna.send('frame', '1')
    await expect.poll(() => darek.frames).toHaveLength(1)
  })

  test('kto jeszcze gra, nie ogląda, a oglądać można tylko grającego', async () => {
    const { room, phones: [anna, bartek, celina], anna: id } = await celinaDone()
    bartek.send('watch', id)
    for (const junk of [idOf(room, 'Celina'), 'nikt', 7, {}]) celina.send('watch', junk)
    anna.send('frame', '1')
    await sleep(50)
    expect([...room.state.players.values()].some((p) => p.watched)).toBe(false)
    expect([bartek.frames, celina.frames]).toEqual([[], []])
    expect(celina.client.connection.isOpen).toBe(true)
  })

  test('odrzuca za duży obraz, śmieci i obraz od kogoś, kto nie gra', async () => {
    const { room, phones: [anna, , celina], anna: id } = await celinaDone()
    const darek = await enter(room, 'Darek')
    darek.send('watch', id)
    celina.send('watch', id)
    await expect.poll(() => player(room, 'Anna').watched).toBe(true)
    for (const junk of ['x'.repeat(FRAME_MAX_BYTES + 1), 'ż'.repeat(FRAME_MAX_BYTES / 2 + 1), 5, null, { x: 1 }]) anna.send('frame', junk)
    celina.send('frame', '1')
    darek.send('frame', '1')
    await sleep(50)
    expect([celina.frames, darek.frames]).toEqual([[], []])
    anna.send('frame', 'x'.repeat(FRAME_MAX_BYTES))
    await expect.poll(() => celina.frames.length).toBe(1)
  })

  test('po oddaniu wyniku i po rundzie nikt nie jest oglądany', async () => {
    const { room, phones: [anna, bartek, celina], anna: id, bartek: next } = await celinaDone()
    celina.send('watch', id)
    await expect.poll(() => player(room, 'Anna').watched).toBe(true)
    anna.send('score', 2)
    await expect.poll(() => player(room, 'Anna').done).toBe(true)
    expect(player(room, 'Anna').watched).toBe(false)
    celina.send('watch', next)
    await expect.poll(() => player(room, 'Bartek').watched).toBe(true)
    bartek.send('score', 3)
    await reach(room, 'result')
    expect(player(room, 'Bartek').watched).toBe(false)
    bartek.send('frame', '1')
    celina.send('watch', next)
    await sleep(40)
    expect(celina.frames).toEqual([])
    expect(bartek.client.connection.isOpen).toBe(true)
  })

  test('rozłączony widz przestaje oglądać', async () => {
    const { room, phones: [, , celina], anna: id } = await celinaDone()
    celina.send('watch', id)
    await expect.poll(() => player(room, 'Anna').watched).toBe(true)
    await celina.client.leave(false)
    await expect.poll(() => player(room, 'Anna').watched).toBe(false)
  })

  test('w grze shared obrazów nie ma', async () => {
    const { room, phones: [anna] } = await table(shared, 'Anna', 'Bartek')
    anna.send('start', null)
    await reach(room, 'play')
    const darek = await enter(room, 'Darek')
    darek.send('watch', idOf(room, 'Anna'))
    anna.send('frame', '1')
    await sleep(50)
    expect(player(room, 'Anna').watched).toBe(false)
    expect(darek.frames).toEqual([])
    expect(anna.client.connection.isOpen).toBe(true)
  })
})

describe('telefon', () => {
  test('wysyła tylko oglądany, najwyżej co FRAME_MS, a ostatni obraz zawsze dochodzi', () => {
    vi.useFakeTimers()
    try {
      const sent: string[] = []
      const nadajnik = new Nadajnik((json) => sent.push(json))
      nadajnik.share({ x: 0 })
      vi.advanceTimersByTime(1000)
      expect(sent).toEqual([])

      nadajnik.setOn(true)
      expect(sent).toEqual(['{"x":0}'])
      for (let x = 1; x <= 60; x++) {
        nadajnik.share({ x })
        vi.advanceTimersByTime(1000 / 60)
      }
      vi.advanceTimersByTime(FRAME_MS)
      expect(sent.length).toBeLessThanOrEqual(10)
      expect(sent.at(-1)).toBe('{"x":60}')

      const before = sent.length
      nadajnik.share({ x: 60 })
      vi.advanceTimersByTime(1000)
      expect(sent).toHaveLength(before)

      nadajnik.setOn(false)
      nadajnik.share({ x: 61 })
      vi.advanceTimersByTime(1000)
      expect(sent).toHaveLength(before)
    } finally {
      vi.useRealTimers()
    }
  })

  test('gdy oglądany skończy, kolej na następnego przy stole', () => {
    const all = ['a', 'b', 'c', 'd']
    expect(nextTarget(all, ['a', 'b', 'd'], 'b')).toBe('b')
    expect(nextTarget(all, ['a', 'd'], 'b')).toBe('d')
    expect(nextTarget(all, ['a'], 'd')).toBe('a')
    expect(nextTarget(all, ['b', 'c'], undefined)).toBe('b')
    expect(nextTarget(all, [], 'b')).toBeUndefined()
  })

  test('taśma idzie płynnie między obrazami i nie wybiega przed ostatni', () => {
    const tasma = new Tasma<{ ms: number }>()
    expect(tasma.play(0)).toBeNull()
    tasma.push({ ms: 1000 })
    expect(tasma.play(10)).toMatchObject({ from: { ms: 1000 }, t: 0 })
    tasma.push({ ms: 1100 })
    expect(tasma.play(60)).toMatchObject({ from: { ms: 1000 }, to: { ms: 1100 }, t: 0.5 })
    expect(tasma.play(500)).toMatchObject({ from: { ms: 1100 }, t: 0 })
    tasma.push({ ms: 9000 })
    expect(tasma.play(510)!.t).toBeGreaterThan(0.9)
  })
})
