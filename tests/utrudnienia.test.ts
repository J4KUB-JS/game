import { createServer, type AddressInfo } from 'node:net'
import { ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { server } from '../src/server/app.ts'
import type { GameRoom } from '../src/server/GameRoom.ts'
import { ROOM_NAME } from '../src/shared/config.ts'
import { handicapOf } from '../src/shared/handicap.ts'
import type { Minigame } from '../src/shared/minigame.ts'
import { settle } from '../src/shared/round.ts'
import { DEFAULT_SETTINGS } from '../src/shared/settings.ts'
import { canHit, winnersOf, type Hit } from '../src/shared/sabotage.ts'

let game: ColyseusTestServer

// Wolny port, bo pliki z testami działają równolegle.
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

const fake = (id: string): Minigame => ({
  id,
  name: id,
  rule: id,
  layouts: ['ffa'],
  durationMs: 60_000,
  mode: 'local',
  View: () => null,
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function enter(room: GameRoom, name: string) {
  const client = await game.sdk.joinById(room.roomId, { key: `klucz-telefonu-${name}`, name, noAlcohol: false })
  client.reconnection.enabled = false
  return client
}
type Phone = Awaited<ReturnType<typeof enter>>

/** Gracze dostają id p1, p2, … w kolejności wejścia. */
async function table(count: number) {
  const room = await game.createRoom<GameRoom>(ROOM_NAME)
  Object.assign(room, { wheelMs: 20, countdownMs: 0, graceMs: 0, resultMinMs: 0, skipMs: 0, games: [fake('a'), fake('b')] })
  const phones: Phone[] = []
  for (let i = 0; i < count; i++) phones.push(await enter(room, `Gracz${i + 1}`))
  return { room, phones }
}
const reach = (room: GameRoom, phase: string) => expect.poll(() => room.state.phase, { interval: 5 }).toBe(phase)

/** Kończy trwającą rundę wynikami w kolejności telefonów. */
async function finish(room: GameRoom, phones: Phone[], ...scores: number[]) {
  await reach(room, 'play')
  phones.forEach((phone, i) => phone.send('score', scores[i]))
  await reach(room, 'result')
}
async function firstResult(...scores: number[]) {
  const { room, phones } = await table(scores.length)
  phones[0]!.send('start', null)
  await finish(room, phones, ...scores)
  return { room, phones }
}
const hits = (room: GameRoom) =>
  Object.fromEntries([...room.state.hits].map(([by, hit]) => [by, `${hit.target} ${hit.sabotage}`]))
const expectHits = (room: GameRoom, expected: Record<string, string>) =>
  expect.poll(() => hits(room), { interval: 5 }).toEqual(expected)

describe('zasady sabotażu', () => {
  const winners = (...scores: (number | null)[]) =>
    winnersOf(settle(scores.map((score, i) => ({ id: `p${i + 1}`, score, noAlcohol: false })), 'shot'))

  test('zwycięzcy to wszyscy z najlepszym wynikiem, a gdy remisują wszyscy, nie ma nikogo', () => {
    expect(winners(1, 3, 2)).toEqual(['p2'])
    expect(winners(3, 1, 3)).toEqual(['p1', 'p3'])
    expect(winners(2, 2)).toEqual([])
    expect(winners(null, null)).toEqual([])
    expect(winners(5)).toEqual([])
  })

  test('na jedną osobę najwyżej dwa różne, nigdy na siebie, a własny wybór można zmienić', () => {
    const one: [string, Hit][] = [['p1', { target: 'p3', sabotage: 'lustro', by: 'A' }]]
    const two: [string, Hit][] = [...one, ['p2', { target: 'p3', sabotage: 'kciuk', by: 'B' }]]
    expect(canHit(one, 'p2', 'p3', 'kciuk')).toBe(true)
    expect(canHit(one, 'p2', 'p3', 'lustro')).toBe(false)
    expect(canHit(one, 'p2', 'p2', 'lustro')).toBe(false)
    expect(canHit(two, 'p4', 'p3', 'trzesawka')).toBe(false)
    expect(canHit(two, 'p4', 'p1', 'lustro')).toBe(true)
    expect(canHit(two, 'p2', 'p3', 'trzesawka')).toBe(true)
  })
})

describe('sabotaż w pokoju', () => {
  test('zwycięzca wybiera, zmienia i cofa, a sabotaż działa dokładnie jedną rundę', async () => {
    const { room, phones } = await firstResult(3, 2, 1)
    phones[0]!.send('sabotage', { target: 'p2', sabotage: 'lustro' })
    await expectHits(room, { p1: 'p2 lustro' })
    phones[0]!.send('sabotage', null)
    await expectHits(room, {})
    phones[0]!.send('sabotage', { target: 'p3', sabotage: 'kciuk' })
    await expectHits(room, { p1: 'p3 kciuk' })
    expect(room.state.hits.get('p1')!.by).toBe('Gracz1')

    phones[1]!.send('next', null)
    await reach(room, 'play')
    phones[0]!.send('sabotage', null)
    await sleep(40)
    expect(hits(room)).toEqual({ p1: 'p3 kciuk' })
    await finish(room, phones, 1, 2, 3)
    expect(hits(room)).toEqual({})
    expect([...room.state.players.values()].map((p) => p.won)).toEqual([false, false, true])
  })

  test('serwer odrzuca przegranych, siebie, obcych i śmieci', async () => {
    const { room, phones } = await firstResult(3, 2, 1)
    phones[1]!.send('sabotage', { target: 'p3', sabotage: 'lustro' })
    const junk = [
      { target: 'p1', sabotage: 'lustro' },
      { target: 'p9', sabotage: 'lustro' },
      { target: 'p2', sabotage: 'młotek' },
      { target: 'p2' },
      { target: 7, sabotage: 'lustro' },
      'p2',
      undefined,
    ]
    for (const value of junk) phones[0]!.send('sabotage', value)
    await sleep(60)
    expect(hits(room)).toEqual({})
    expect(phones.every((phone) => phone.connection.isOpen)).toBe(true)
  })

  test('każdy z remisujących wybiera, a trzeci sabotaż na tę samą osobę nie wejdzie', async () => {
    const { room, phones } = await firstResult(5, 5, 5, 1)
    phones[0]!.send('sabotage', { target: 'p4', sabotage: 'lustro' })
    await expectHits(room, { p1: 'p4 lustro' })
    phones[1]!.send('sabotage', { target: 'p4', sabotage: 'lustro' })
    phones[1]!.send('sabotage', { target: 'p4', sabotage: 'kciuk' })
    await expectHits(room, { p1: 'p4 lustro', p2: 'p4 kciuk' })
    phones[2]!.send('sabotage', { target: 'p4', sabotage: 'trzesawka' })
    phones[2]!.send('sabotage', { target: 'p1', sabotage: 'trzesawka' })
    await expectHits(room, { p1: 'p4 lustro', p2: 'p4 kciuk', p3: 'p1 trzesawka' })
  })

  test('gdy remisują wszyscy, nikt nie wybiera', async () => {
    const { room, phones } = await firstResult(2, 2)
    phones[0]!.send('sabotage', { target: 'p2', sabotage: 'lustro' })
    await sleep(40)
    expect(hits(room)).toEqual({})
  })

  test('po ostatniej rundzie nie ma wyboru', async () => {
    const { room, phones } = await table(2)
    phones[0]!.send('start', null)
    await reach(room, 'play')
    room.state.round = DEFAULT_SETTINGS.rounds
    await finish(room, phones, 2, 1)
    phones[0]!.send('sabotage', { target: 'p2', sabotage: 'lustro' })
    await sleep(40)
    expect(hits(room)).toEqual({})
  })

  test('zwycięzca, który wyszedł, nikogo nie blokuje, a jego wybór zostaje', async () => {
    const { room, phones } = await firstResult(3, 2, 1)
    phones[0]!.send('sabotage', { target: 'p2', sabotage: 'lustro' })
    await expectHits(room, { p1: 'p2 lustro' })
    await phones[0]!.leave()
    await expect.poll(() => room.state.players.size).toBe(2)
    expect([...room.state.players.values()].some((p) => p.won)).toBe(false)
    phones[1]!.send('next', null)
    await reach(room, 'play')
    expect(room.state.round).toBe(2)
    expect(room.state.hits.get('p1')).toMatchObject({ target: 'p2', by: 'Gracz1' })
  })

  test('sabotaż znika razem z ofiarą, która wyszła, i po powrocie do lobby', async () => {
    const { room, phones } = await firstResult(3, 2, 1)
    phones[0]!.send('sabotage', { target: 'p3', sabotage: 'lustro' })
    await expectHits(room, { p1: 'p3 lustro' })
    await phones[2]!.leave()
    await expectHits(room, {})
    phones[0]!.send('sabotage', { target: 'p2', sabotage: 'lustro' })
    await expectHits(room, { p1: 'p2 lustro' })
    await phones[1]!.leave()
    await reach(room, 'lobby')
    expect(hits(room)).toEqual({})
  })

  test('ofiara po odświeżeniu strony dalej ma sabotaż, a nieobecnej przepada', async () => {
    const { room, phones } = await firstResult(3, 2, 1)
    phones[0]!.send('sabotage', { target: 'p3', sabotage: 'lustro' })
    await expectHits(room, { p1: 'p3 lustro' })
    phones[0]!.send('next', null)
    await reach(room, 'play')
    await phones[2]!.leave(false)
    const back = await enter(room, 'Gracz3')
    await expect.poll(() => (back.state as GameRoom['state']).hits?.get('p1')?.target).toBe('p3')

    await finish(room, [phones[0]!, phones[1]!, back], 3, 2, 1)
    phones[0]!.send('sabotage', { target: 'p3', sabotage: 'kciuk' })
    await expectHits(room, { p1: 'p3 kciuk' })
    await back.leave(false)
    await expect.poll(() => room.state.players.get('p3')!.sessionId).toBe('')
    phones[0]!.send('next', null)
    await finish(room, phones.slice(0, 2), 3, 2)
    expect(room.state.players.get('p3')!.playing).toBe(false)
    expect(hits(room)).toEqual({})
  })
})

describe('utrudnienie lidera', () => {
  test('rośnie z przewagą nad drugim miejscem i kończy się na 1', () => {
    expect([1, 2, 3, 4, 9].map((lead) => handicapOf(5 + lead, [5, 2]))).toEqual([0.25, 0.5, 0.75, 1, 1])
  })

  test('zależy od liczby osób, bo w większej grupie runda daje więcej punktów', () => {
    expect(handicapOf(1, [0])).toBe(0.5)
    expect(handicapOf(7, Array(7).fill(0))).toBe(0.5)
  })

  test('zero przy remisie na czele, dla reszty i bez rywali', () => {
    expect(handicapOf(0, [0, 0])).toBe(0)
    expect(handicapOf(6, [6, 1])).toBe(0)
    expect(handicapOf(3, [6, 1])).toBe(0)
    expect(handicapOf(4, [])).toBe(0)
  })

  test('pokój liczy je na początku każdej rundy, a rewanż zaczyna od zera', async () => {
    const { room, phones } = await table(3)
    const handicaps = () => [...room.state.players.values()].map((p) => p.handicap)
    phones[0]!.send('start', null)
    await reach(room, 'play')
    expect(handicaps()).toEqual([0, 0, 0])
    await finish(room, phones, 3, 2, 1)
    phones[0]!.send('next', null)
    await reach(room, 'play')
    expect(handicaps()).toEqual([0.25, 0, 0])
    await finish(room, phones, 2, 3, 1)
    phones[0]!.send('next', null)
    await reach(room, 'play')
    expect(handicaps()).toEqual([0, 0, 0])

    room.state.round = DEFAULT_SETTINGS.rounds
    await finish(room, phones, 3, 2, 1)
    phones[0]!.send('next', null)
    await reach(room, 'podium')
    phones[0]!.send('rematch', null)
    await reach(room, 'play')
    expect(handicaps()).toEqual([0, 0, 0])
  })
})
