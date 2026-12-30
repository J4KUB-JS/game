import { createServer, type AddressInfo } from 'node:net'
import { ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { server } from '../src/server/app.ts'
import { Dziennik, type Database, type OpinionRow, type RoundRow } from '../src/server/baza.ts'
import type { GameRoom } from '../src/server/GameRoom.ts'
import { MAX_PLAYERS, ROOM_NAME } from '../src/shared/config.ts'
import { cleanPlan, isBot, type DevAction, type DevMessage } from '../src/shared/dev.ts'
import type { Layout, Minigame } from '../src/shared/minigame.ts'

const CODE = 'dlugi-kod-do-testow'
const fake = (id: string, layouts: Layout[] = ['ffa']): Minigame => ({ id, name: id, rule: id, layouts, durationMs: 60_000, mode: 'local', View: () => null })
const GAMES = [fake('a'), fake('b'), fake('c'), fake('d', ['ffa', 'duel', '2v2', '1vRest'])]

let game: ColyseusTestServer
beforeAll(async () => {
  const port = await new Promise<number>((resolve) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address() as AddressInfo
      probe.close(() => resolve(port))
    })
  })
  await server.listen(port)
  game = new ColyseusTestServer(server)
})
beforeEach(() => vi.stubEnv('DEV_CODE', CODE))
afterEach(async () => {
  vi.unstubAllEnvs()
  await game.cleanup()
})
afterAll(() => game.shutdown())

async function newRoom() {
  const room = await game.createRoom<GameRoom>(ROOM_NAME)
  Object.assign(room, { wheelMs: 60_000, countdownMs: 0, graceMs: 0, botMs: 10, games: GAMES })
  return room
}

async function enter(room: GameRoom, name: string) {
  const client = await game.sdk.joinById(room.roomId, { key: `klucz-telefonu-${name}`, name, noAlcohol: false })
  client.reconnection.enabled = false
  const replies: DevMessage[] = []
  client.onMessage('dev', (message: DevMessage) => replies.push(message))
  client.onMessage('opinie', () => {})
  return { client, replies, dev: (action: DevAction) => client.send('dev', action) }
}

async function devRoom(bots = 0) {
  const room = await newRoom()
  const me = await enter(room, 'Kuba')
  me.dev({ akcja: 'wejdz', kod: CODE })
  await expect.poll(() => me.replies.at(-1)?.wynik).toBe('ok')
  if (bots) {
    me.dev({ akcja: 'boty', ile: bots })
    await expect.poll(() => botsOf(room).length).toBe(bots)
  }
  return { room, ...me }
}

const phase = (room: GameRoom) => expect.poll(() => room.state.phase, { interval: 5, timeout: 3_000 })
const botsOf = (room: GameRoom) => [...room.state.players.values()].filter((p) => isBot(p.sessionId))
const human = (room: GameRoom) => [...room.state.players.values()].find((p) => !isBot(p.sessionId))!

describe('wejście kodem', () => {
  test('zły kod nic nie otwiera, dobry otwiera, a tylko temu, kto go podał', async () => {
    const room = await newRoom()
    const { dev, replies } = await enter(room, 'Kuba')
    dev({ akcja: 'boty', ile: 3 })
    dev({ akcja: 'wejdz', kod: 'zgaduję-zgaduję' })
    await expect.poll(() => replies.map((r) => r.wynik)).toEqual(['zly', 'zly'])
    expect(room.state.players.size).toBe(1)
    dev({ akcja: 'wejdz', kod: CODE })
    await expect.poll(() => replies.at(-1)?.wynik).toBe('ok')

    const other = await enter(room, 'Zosia')
    other.dev({ akcja: 'boty', ile: 3 })
    await expect.poll(() => other.replies.at(-1)?.wynik).toBe('zly')
    expect(room.state.players.size).toBe(2)
  })

  test('śmieci zamiast akcji niczego nie psują', async () => {
    const { room, client, dev } = await devRoom()
    for (const junk of [null, 7, {}, { akcja: 'x' }, { akcja: 'boty', ile: 'dużo' }, { akcja: 'plan', plan: { gra: 'nie ma' } }]) client.send('dev', junk)
    dev({ akcja: 'boty', ile: 99 })
    await expect.poll(() => room.state.players.size).toBe(MAX_PLAYERS)
  })
})

describe('wybór następnej gry', () => {
  test('plan bierze tylko to, co istnieje', () => {
    expect(cleanPlan({ gra: 'x' }, GAMES)).toBeNull()
    expect(cleanPlan({ gra: 'a', uklad: 'duel', trudnosc: 40, sabotaze: ['lustro', 'bzdura', 'lustro'] }, GAMES)).toEqual({
      gra: 'a', uklad: null, trudnosc: null, sabotaze: ['lustro'],
    })
  })

  test.each(['duel', '2v2', '1vRest'] as const)('koło staje na wybranej grze w układzie %s, a kto ją wybrał, gra', async (uklad) => {
    const { room, dev } = await devRoom(5)
    dev({ akcja: 'plan', plan: { gra: 'd', uklad, trudnosc: 9, sabotaze: ['lustro', 'kciuk'] } })
    dev({ akcja: 'dalej' })
    await phase(room).toBe('wheel')
    expect(room.state).toMatchObject({ gameId: 'd', layout: uklad, difficulty: 9 })
    expect(human(room).playing).toBe(true)
    expect([...room.state.hits.values()].map((h) => [h.target, h.sabotage])).toEqual([['p1', 'lustro'], ['p1', 'kciuk']])
  })

  test('plan działa raz', async () => {
    const { room, dev, replies } = await devRoom(1)
    dev({ akcja: 'plan', plan: { gra: 'b', uklad: null, trudnosc: null, sabotaze: [] } })
    await expect.poll(() => replies.at(-1)?.plan?.gra).toBe('b')
    dev({ akcja: 'dalej' })
    dev({ akcja: 'dalej' })
    await phase(room).toBe('play')
    expect(room.state.gameId).toBe('b')
    await expect.poll(() => replies.at(-1)?.plan).toBeNull()
  })

  test('na układ, do którego brakuje osób, plan czeka', async () => {
    const { room, dev, replies } = await devRoom(1)
    dev({ akcja: 'plan', plan: { gra: 'd', uklad: '2v2', trudnosc: null, sabotaze: [] } })
    dev({ akcja: 'dalej' })
    dev({ akcja: 'dalej' })
    await phase(room).toBe('play')
    expect(room.state.layout).not.toBe('2v2')
    expect(replies.at(-1)?.plan?.gra).toBe('d')
  })
})

describe('przeskakiwanie i udawani gracze', () => {
  test('przechodzi przez wszystkie fazy aż do podium', async () => {
    const { room, dev } = await devRoom(3)
    for (const next of ['wheel', 'play', 'result', 'wheel', 'play', 'result']) {
      dev({ akcja: 'dalej' })
      await phase(room).toBe(next)
    }
    // Pominięta minigra ma przykładowe wyniki, więc jest kogo pokazać jako zwycięzcę.
    expect([...room.state.players.values()].some((p) => p.gained > 0)).toBe(true)
    dev({ akcja: 'podium' })
    await phase(room).toBe('podium')
    dev({ akcja: 'dalej' })
    await phase(room).toBe('wheel')
    expect(room.state.round).toBe(1)
  })

  test('bez drugiej osoby nie ma czego zaczynać', async () => {
    const { room, dev, replies } = await devRoom()
    const before = replies.length
    dev({ akcja: 'dalej' })
    dev({ akcja: 'podium' })
    dev({ akcja: 'plan', plan: null })
    await expect.poll(() => replies.length).toBeGreaterThan(before)
    expect(room.state.phase).toBe('lobby')
  })

  test('czekają na wynik człowieka, a po rundzie sami odrabiają swoje', async () => {
    const { room, client, dev } = await devRoom(4)
    // Gra dla wszystkich: w wylosowanym pojedynku człowiek mógłby nie grać, a runda samych botów kończy się od razu.
    room.games = [fake('a')]
    dev({ akcja: 'dalej' })
    dev({ akcja: 'dalej' })
    await phase(room).toBe('play')
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(room.state.phase).toBe('play')
    client.send('score', 10)
    await phase(room).toBe('result')
    const me = human(room)
    if (me.gives) client.send('give', [...room.state.players.keys()][1])
    if (me.won) client.send('sabotage', 'skip')
    await expect.poll(() => botsOf(room).filter((p) => (p.shots || p.hasTask) && !p.claimed), { interval: 5 }).toEqual([])
    await expect.poll(() => botsOf(room).filter((p) => p.won && !p.picked), { interval: 5 }).toEqual([])
  })

  test('pojedynek samych udawanych graczy kończy się sam', async () => {
    const { room } = await devRoom(3)
    room.state.gameId = 'd'
    room.state.layout = 'duel'
    for (const [id, p] of room.state.players) p.assign({ playing: id === 'p2' || id === 'p3', team: id === 'p2' ? 0 : 1 })
    ;(room as any).startPlay()
    await phase(room).toBe('result')
    expect(botsOf(room).some((p) => p.gained > 0)).toBe(true)
  })

  test('dają się odesłać i nie trzymają pustego pokoju', async () => {
    const { room, client, dev } = await devRoom(5)
    dev({ akcja: 'boty', ile: 2 })
    await expect.poll(() => botsOf(room).length).toBe(2)
    room.emptyRoomMs = 30
    const closed = vi.spyOn(room, 'onDispose')
    await client.leave()
    await expect.poll(() => closed.mock.calls.length).toBe(1)
  })
})

test('rundy i opinie z trybu dev są oznaczone, a zwykłe nie', async () => {
  const rounds: RoundRow[] = []
  const opinions: OpinionRow[] = []
  const db = {
    saveRound: async (row: RoundRow) => void rounds.push(row),
    saveOpinion: async (row: OpinionRow) => void opinions.push(row),
  } as unknown as Database
  const { room, client, dev } = await devRoom()
  Object.assign(room, { dziennik: new Dziennik(db), wheelMs: 10, resultMinMs: 0, skipMs: 0 })
  const zosia = await enter(room, 'Zosia')
  const play = async () => {
    await phase(room).toBe('play')
    client.send('score', 1)
    zosia.client.send('score', 2)
    await phase(room).toBe('result')
    client.send('opinia', { rating: 'super', note: '' })
  }
  client.send('start', null)
  await play()
  await expect.poll(() => opinions.map((o) => o.dev)).toEqual([false])
  dev({ akcja: 'plan', plan: { gra: 'c', uklad: null, trudnosc: null, sabotaze: [] } })
  client.send('next', null)
  await phase(room).toBe('play')
  await play()
  await expect.poll(() => opinions.map((o) => o.dev)).toEqual([false, true])
  client.send('next', null)
  await phase(room).toBe('play')
  await play()
  await expect.poll(() => opinions.map((o) => o.dev)).toEqual([false, true, false])
  expect(rounds.map((r) => r.dev)).toEqual([false, true, false])
})

// Ostatni w pliku, bo blokada dotyczy adresu i zostaje na 10 minut.
test('po pięciu pomyłkach nie pomoże nawet dobry kod, ale kto już wszedł, działa dalej', async () => {
  const { room, dev } = await devRoom()
  const other = await enter(room, 'Zosia')
  for (let i = 0; i < 5; i++) other.dev({ akcja: 'wejdz', kod: 'nie' })
  other.dev({ akcja: 'wejdz', kod: CODE })
  await expect.poll(() => other.replies.map((r) => r.wynik)).toEqual(['zly', 'zly', 'zly', 'zly', 'zly', 'blokada'])
  dev({ akcja: 'boty', ile: 1 })
  await expect.poll(() => botsOf(room).length).toBe(1)
})
