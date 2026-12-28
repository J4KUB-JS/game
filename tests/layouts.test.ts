import { createServer, type AddressInfo } from 'node:net'
import { ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { minigames } from '../minigames/index.ts'
import { server } from '../src/server/app.ts'
import type { GameRoom } from '../src/server/GameRoom.ts'
import { TICK_MS } from '../src/server/sharedGame.ts'
import { ROOM_NAME } from '../src/shared/config.ts'
import type { Minigame, SharedLogic } from '../src/shared/minigame.ts'
import type { Stake } from '../src/shared/round.ts'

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

const fake = (id: string, more: Partial<Minigame> = {}): Minigame => ({
  id,
  name: id,
  rule: id,
  layouts: ['ffa'],
  durationMs: 60_000,
  mode: 'local',
  View: () => null,
  ...more,
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function enter(room: GameRoom, name: string, noAlcohol = false) {
  const client = await game.sdk.joinById(room.roomId, { key: `klucz-telefonu-${name}`, name, noAlcohol })
  client.reconnection.enabled = false
  return client
}
type Phone = Awaited<ReturnType<typeof enter>>
const drop = (client: Phone) => client.leave(false)

async function table(games: Minigame[], ...names: string[]) {
  const room = await game.createRoom<GameRoom>(ROOM_NAME)
  Object.assign(room, { wheelMs: 20, countdownMs: 0, graceMs: 0, resultMinMs: 0, games })
  const phones: Phone[] = []
  for (const name of names) phones.push(await enter(room, name))
  return { room, phones }
}
const reach = (room: GameRoom, phase: string) => expect.poll(() => room.state.phase, { interval: 5 }).toBe(phase)
const player = (room: GameRoom, name: string) => [...room.state.players.values()].find((p) => p.name === name)!

async function startPlay(room: GameRoom, phone: Phone, stake: Stake = 'sip') {
  phone.send('start', null)
  await reach(room, 'play')
  room.state.stake = stake
}

/** Wspólna gra na niby: kto pierwszy uzbiera trzy stuknięcia, kończy grę. */
interface Taps {
  time: number
  taps: Record<string, number>
}
const tapsLogic: SharedLogic = {
  init: (players) => ({ time: 0, taps: Object.fromEntries(players.map(({ id }) => [id, 0])) }),
  input: (raw, id, input) => {
    const state = raw as Taps
    if (input === 'wybuch') throw new Error('zły ruch')
    if (input !== 'tap') return state
    return { ...state, taps: { ...state.taps, [id]: state.taps[id]! + 1 } }
  },
  tick: (raw, dtMs) => ({ ...(raw as Taps), time: (raw as Taps).time + dtMs }),
  scores: (raw) => (Object.values((raw as Taps).taps).some((n) => n >= 3) ? (raw as Taps).taps : null),
}
const shared = (more: Partial<SharedLogic> = {}, durationMs = 60_000) =>
  fake('wspolna', { mode: 'shared', durationMs, server: { ...tapsLogic, ...more } })
const seen = (source: { state: unknown }) => {
  const { shared } = source.state as GameRoom['state']
  return shared ? (JSON.parse(shared) as Taps) : null
}

describe('1. wspólne pole', () => {
  test('ruchy liczą się dopiero po odliczaniu, a wynik daje serwer', async () => {
    const { room, phones } = await table([shared()], 'Anna', 'Bartek')
    const [anna, bartek] = phones as [Phone, Phone]
    room.countdownMs = 150
    await startPlay(room, anna)
    for (let i = 0; i < 3; i++) anna.send('input', 'tap')
    await sleep(60)
    expect(room.state.shared).toBe('')

    await expect.poll(() => seen(anna)?.taps).toEqual({ p1: 0, p2: 0 })
    bartek.send('input', 'tap')
    await expect.poll(() => seen(anna)?.taps).toEqual({ p1: 0, p2: 1 })
    for (let i = 0; i < 2; i++) bartek.send('input', 'tap')
    await reach(room, 'result')
    expect([player(room, 'Anna').sips, player(room, 'Bartek').gained]).toEqual([1, 1])
    expect(room.state.shared).toBe('')
  })

  test('czas gry idzie równo z zegarem', async () => {
    const { room, phones } = await table([shared()], 'Anna', 'Bartek')
    await startPlay(room, phones[0]!)
    await expect.poll(() => seen(room)).not.toBeNull()
    const from = { time: seen(room)!.time, at: Date.now() }
    await sleep(600)
    const drift = seen(room)!.time - from.time - (Date.now() - from.at)
    expect(Math.abs(drift)).toBeLessThanOrEqual(TICK_MS * 2)
  })

  test('zły ruch nie psuje pokoju, a widz i wiadomość score nic nie zmieniają', async () => {
    const { room, phones } = await table([shared()], 'Anna', 'Bartek')
    await startPlay(room, phones[0]!)
    await expect.poll(() => seen(room)).not.toBeNull()
    const celina = await enter(room, 'Celina')
    const junk = ['wybuch', undefined, null, NaN, { a: { b: [1n] } }, 'x'.repeat(3_000), new Uint8Array(9)]
    for (const input of junk) phones[0]!.send('input', input)
    celina.send('input', 'tap')
    phones[0]!.send('score', 100)
    phones[1]!.send('score', 1)
    phones[1]!.send('input', 'tap')
    await expect.poll(() => seen(room)?.taps).toEqual({ p1: 0, p2: 1 })
    expect([...room.state.players.values()].map((p) => p.done)).toEqual([false, false, false])
    expect(room.state.phase).toBe('play')
    expect([...phones, celina].every((phone) => phone.connection.isOpen)).toBe(true)
  })

  test('kto wróci w trakcie, dostaje stan i gra dalej', async () => {
    const { room, phones } = await table([shared()], 'Anna', 'Bartek')
    await startPlay(room, phones[0]!)
    await expect.poll(() => seen(room)).not.toBeNull()
    phones[1]!.send('input', 'tap')
    await expect.poll(() => seen(room)?.taps.p2).toBe(1)
    await drop(phones[1]!)
    const back = await enter(room, 'Bartek')
    await expect.poll(() => seen(back)?.taps).toEqual({ p1: 0, p2: 1 })
    back.send('input', 'tap')
    await expect.poll(() => seen(phones[0]!)?.taps.p2).toBe(2)
  })

  test('po czasie gra się kończy, a bez wyników nikt nie pije', async () => {
    const byTime: SharedLogic['scores'] = (raw) => ((raw as Taps).time >= 200 ? { p1: 1, p2: 2 } : null)
    for (const [scores, sips] of [[byTime, [1, 0]], [() => null, [0, 0]]] as const) {
      const { room, phones } = await table([shared({ scores }, 200)], 'Anna', 'Bartek')
      await startPlay(room, phones[0]!)
      await reach(room, 'result')
      expect([...room.state.players.values()].map((p) => p.sips)).toEqual(sips)
    }
  })

  test.each(['init', 'tick', 'scores'] as const)('błąd w %s kończy rundę bez picia, pokój żyje', async (part) => {
    const broken = () => {
      throw new Error('błąd minigry')
    }
    const { room, phones } = await table([shared({ [part]: broken })], 'Anna', 'Bartek')
    phones[0]!.send('start', null)
    await reach(room, 'result')
    expect([...room.state.players.values()].map((p) => p.sips + p.gained)).toEqual([0, 0])
    phones[0]!.send('next', null)
    await expect.poll(() => room.state.round).toBe(2)
  })

  test('zegar staje po wyniku, w lobby i po zamknięciu pokoju', async () => {
    let ticks = 0
    const tick: SharedLogic['tick'] = (raw, dtMs) => {
      ticks++
      return tapsLogic.tick(raw, dtMs)
    }
    const stands = async () => {
      const before = ticks
      await sleep(TICK_MS * 4)
      expect(ticks).toBe(before)
    }
    const exits: ((room: GameRoom, phones: Phone[]) => Promise<unknown>)[] = [
      async (room, phones) => {
        for (let i = 0; i < 3; i++) phones[0]!.send('input', 'tap')
        await reach(room, 'result')
      },
      async (room, phones) => {
        await phones[1]!.leave()
        await reach(room, 'lobby')
      },
      (room) => room.disconnect(),
    ]
    for (const exit of exits) {
      const { room, phones } = await table([shared({ tick })], 'Anna', 'Bartek')
      const before = ticks
      await startPlay(room, phones[0]!)
      await expect.poll(() => ticks).toBeGreaterThan(before)
      await exit(room, phones)
      await stands()
    }
  })

  test('po zmianie kodu serwera gra idzie dalej od tego samego miejsca', async () => {
    const { room, phones } = await table([shared()], 'Anna', 'Bartek')
    await startPlay(room, phones[0]!)
    await expect.poll(() => seen(room)).not.toBeNull()
    phones[0]!.send('input', 'tap')
    await expect.poll(() => seen(room)?.taps.p1).toBe(1)
    room.countdownMs = 60_000
    const { time } = seen(room)!
    room.onRestoreRoom(JSON.parse(JSON.stringify(room.onCacheRoom())))
    phones[0]!.send('input', 'tap')
    await expect.poll(() => seen(room)?.taps.p1).toBe(2)
    expect(seen(room)!.time).toBeGreaterThan(time)
  })

  test('Kapsle działają w pokoju, a stan jest mały', async () => {
    const kapsle = minigames.filter((g) => g.id === 'kapsle')
    const { room, phones } = await table(kapsle, 'Anna', 'Bartek', 'Celina', 'Darek', 'Ela', 'Franek', 'Gosia', 'Hubert')
    await startPlay(room, phones[0]!)
    await expect.poll(() => room.state.shared).not.toBe('')
    phones[0]!.send('input', { x: 1, y: 0 })
    await expect.poll(() => JSON.parse(room.state.shared).caps[0].vx).toBeGreaterThan(0)
    // 8 telefonów po 20 stanów na sekundę: do 1 KB stan mieści się w 20 KB/s na telefon.
    expect(room.state.shared.length).toBeLessThan(1_000)
  })
})
