import { createServer, type AddressInfo } from 'node:net'
import { ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { server } from '../src/server/app.ts'
import type { GameRoom } from '../src/server/GameRoom.ts'
import { ROOM_NAME } from '../src/shared/config.ts'
import type { Minigame } from '../src/shared/minigame.ts'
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

const fake = (id: string): Minigame => ({ id, name: id, rule: id, layouts: ['ffa'], durationMs: 60_000, mode: 'local', View: () => null })
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function table(count: number) {
  const room = await game.createRoom<GameRoom>(ROOM_NAME)
  Object.assign(room, { wheelMs: 20, countdownMs: 0, graceMs: 0, resultMinMs: 0, games: ['a', 'b', 'c', 'd'].map(fake) })
  const phones = []
  for (let i = 1; i <= count; i++) {
    const phone = await game.sdk.joinById(room.roomId, { key: `klucz-telefonu-${i}`, name: `Gracz${i}`, noAlcohol: false })
    phone.reconnection.enabled = false
    phones.push(phone)
  }
  return { room, phones }
}
type Phones = Awaited<ReturnType<typeof table>>['phones']
const reach = (room: GameRoom, phase: string) => expect.poll(() => room.state.phase, { interval: 5 }).toBe(phase)
async function finish(room: GameRoom, phones: Phones, stake: Stake, ...scores: number[]) {
  await reach(room, 'play')
  room.state.stake = stake
  phones.forEach((phone, i) => phone.send('score', scores[i]))
  await reach(room, 'result')
}
async function result(stake: Stake, ...scores: number[]) {
  const { room, phones } = await table(scores.length)
  phones[0]!.send('start', null)
  await finish(room, phones, stake, ...scores)
  return { room, phones, p: (i: number) => room.state.players.get(`p${i}`)! }
}
async function blocked(room: GameRoom, phones: Phones) {
  phones[0]!.send('next', null)
  await sleep(40)
  expect(room.state.phase).toBe('result')
}

describe('stół idzie dalej, gdy każdy zrobił swoje', () => {
  test('przegrany robi, zwycięzca potwierdza i wybiera sabotaż', async () => {
    const { room, phones, p } = await result('shot', 3, 2, 1)
    await blocked(room, phones)
    // Nie da się potwierdzić, zanim przegrany kliknie, ani potwierdzić sobie samemu.
    phones[0]!.send('confirm', 'p3')
    phones[2]!.send('claim', null)
    await expect.poll(() => p(3).claimed).toBe(true)
    phones[2]!.send('confirm', 'p3')
    phones[1]!.send('confirm', 'p3')
    await sleep(40)
    expect(p(3).confirmed).toBe(false)
    phones[0]!.send('confirm', 'p3')
    await expect.poll(() => p(3).confirmed).toBe(true)
    await blocked(room, phones)
    phones[0]!.send('sabotage', 'skip')
    await expect.poll(() => p(1).picked).toBe(true)
    phones[1]!.send('next', null)
    await expect.poll(() => room.state.round).toBe(2)
    expect([p(1).picked, p(3).claimed, p(3).confirmed]).toEqual([false, false, false])
  })

  test('przy remisie potwierdza dowolna inna osoba', async () => {
    const { room, phones, p } = await result('shot', 1, 1)
    phones[0]!.send('claim', null)
    phones[1]!.send('claim', null)
    await expect.poll(() => p(1).claimed && p(2).claimed).toBe(true)
    phones[0]!.send('confirm', 'p2')
    phones[1]!.send('confirm', 'p1')
    await expect.poll(() => p(1).confirmed && p(2).confirmed).toBe(true)
    phones[0]!.send('next', null)
    await expect.poll(() => room.state.round).toBe(2)
  })

  test('rozłączony zwycięzca nikogo nie blokuje', async () => {
    const { room, phones, p } = await result('shot', 3, 2, 1)
    await phones[0]!.leave(false)
    await expect.poll(() => p(1).sessionId).toBe('')
    phones[2]!.send('claim', null)
    await expect.poll(() => p(3).claimed).toBe(true)
    phones[1]!.send('confirm', 'p3')
    await expect.poll(() => p(3).confirmed).toBe(true)
    phones[1]!.send('next', null)
    await expect.poll(() => room.state.round).toBe(2)
  })

  test('po minucie można pominąć', async () => {
    const { room, phones } = await result('shot', 2, 1)
    room.skipMs = 100
    await sleep(120)
    phones[1]!.send('next', null)
    await expect.poll(() => room.state.round).toBe(2)
  })

  test('zwycięzca rozdaje jedną karę jednej osobie, nie sobie', async () => {
    const { room, phones, p } = await result('give', 3, 2, 1)
    for (const target of ['p1', 'p9', 7, null]) phones[0]!.send('give', target)
    phones[1]!.send('give', 'p3')
    await sleep(40)
    expect(room.state.gift).toBe('')
    phones[0]!.send('give', 'p2')
    phones[0]!.send('give', 'p3')
    await expect.poll(() => room.state.gift).toBe('p2')
    await sleep(40)
    expect([p(2).shots, p(3).shots]).toEqual([1, 0])
    await blocked(room, phones)
  })
})

describe('ustawienia pokoju', () => {
  test('zmienia je tylko gospodarz i tylko w lobby', async () => {
    const { room, phones } = await table(2)
    phones[1]!.send('settings', { rounds: 18 })
    phones[0]!.send('settings', { rounds: 6, shots: 'every', duels: false })
    await expect.poll(() => room.state.rounds).toBe(6)
    expect([room.state.shots, room.state.duels, room.state.breaks]).toEqual(['every', false, 'long'])
    phones[0]!.send('start', null)
    await reach(room, 'play')
    phones[0]!.send('settings', { rounds: 9 })
    await sleep(40)
    expect(room.state.rounds).toBe(6)
  })

  test.each([['spaced', [1, 0, 1]], ['every', [1, 1, 1]], ['none', [0, 0, 0]]] as const)('szoty „%s” w trzech przegranych z rzędu', async (shots, expected) => {
    const { room, phones } = await table(2)
    room.skipMs = 0
    phones[0]!.send('settings', { shots })
    await expect.poll(() => room.state.shots).toBe(shots)
    phones[0]!.send('start', null)
    const drunk: number[] = []
    for (let round = 1; round <= 3; round++) {
      await expect.poll(() => [room.state.phase, room.state.round], { interval: 5 }).toEqual(['play', round])
      await finish(room, phones, 'shot', 2, 1)
      const loser = room.state.players.get('p2')!
      drunk.push(loser.shots)
      expect(loser.hasTask).toBe(loser.shots === 0)
      phones[0]!.send('next', null)
    }
    expect(drunk).toEqual(expected)
  })
})
