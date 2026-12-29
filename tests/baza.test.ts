import { createServer, type AddressInfo } from 'node:net'
import { ColyseusTestServer } from '@colyseus/testing'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { server } from '../src/server/app.ts'
import { Dziennik, openDatabase, type Database, type OpinionRow, type RoundRow } from '../src/server/baza.ts'
import { exportFile, toCsv } from '../src/server/eksport.ts'
import type { GameRoom } from '../src/server/GameRoom.ts'
import { ROOM_NAME } from '../src/shared/config.ts'
import type { Minigame } from '../src/shared/minigame.ts'

const opinion = (patch: Partial<OpinionRow> = {}): OpinionRow => ({
  id: 'w1/1/1/a/p1', evening: 'w1', match: 1, round: 1, game: 'a', version: '3.5',
  name: 'Ala', rating: 'super', note: 'Fajne', dev: false, at: new Date('2026-12-29T18:00:00Z'), ...patch,
})
const round = (patch: Partial<RoundRow> = {}): RoundRow => ({
  id: 'w1/1/1', evening: 'w1', match: 1, round: 1, game: 'a', version: '3.5', layout: 'ffa', difficulty: 3,
  players: 2, atTable: 3, durationMs: 1200, scores: [{ team: 0, handicap: 0, score: 5 }], dev: false,
  at: new Date('2026-12-29T18:00:00Z'), ...patch,
})

/** Baza w pamięci, którą można „wyłączyć”. */
function fakeDatabase() {
  const opinions = new Map<string, OpinionRow>()
  const rounds = new Map<string, RoundRow>()
  const db = {
    opinions, rounds, error: undefined as Error | undefined,
    async saveOpinion(row: OpinionRow) { if (db.error) throw db.error; opinions.set(row.id, row) },
    async deleteOpinion(id: string) { if (db.error) throw db.error; opinions.delete(id) },
    async saveRound(row: RoundRow) { if (db.error) throw db.error; rounds.set(row.id, row) },
    async readOpinions() { return [...opinions.values()] },
    async readRounds() { return [...rounds.values()] },
    async close() {},
  }
  return db satisfies Database
}

describe('zapis w tle', () => {
  test('bez bazy nic się nie dzieje', async () => {
    const log = new Dziennik(null)
    log.opinion(opinion())
    await log.flush()
    expect(log.waiting).toBe(0)
  })

  test('po awarii bazy zapisuje ostatnią wersję każdej opinii', async () => {
    const db = fakeDatabase()
    const log = new Dziennik(db, 5)
    db.error = new Error('nie ma bazy')
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    log.opinion(opinion({ note: 'pierwsza' }))
    log.opinion(opinion({ note: 'druga' }))
    log.round(round())
    await log.flush()
    expect(db.opinions.size).toBe(0)
    db.error = undefined
    await expect.poll(() => log.waiting, { interval: 5 }).toBe(0)
    expect(db.opinions.get('w1/1/1/a/p1')?.note).toBe('druga')
    expect(db.rounds.size).toBe(1)
    expect(JSON.stringify(quiet.mock.calls)).not.toContain('druga')
    quiet.mockRestore()
  })

  test('jeden zły wiersz nie blokuje następnych', async () => {
    const db = fakeDatabase()
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const save = db.saveOpinion
    db.saveOpinion = async (row) => {
      if (row.id === 'zly') throw Object.assign(new Error('zła wartość'), { code: '22021' })
      return save(row)
    }
    const log = new Dziennik(db, 60_000)
    log.opinion(opinion({ id: 'zly' }))
    log.opinion(opinion({ id: 'dobry' }))
    await log.flush()
    expect([...db.opinions.keys()]).toEqual(['dobry'])
    expect(log.waiting).toBe(0)
    quiet.mockRestore()
  })

  test('skasowana opinia znika', async () => {
    const db = fakeDatabase()
    const log = new Dziennik(db)
    log.opinion(opinion())
    await log.flush()
    log.removeOpinion(opinion().id)
    await log.flush()
    expect(db.opinions.size).toBe(0)
  })
})

describe('eksport', () => {
  test('CSV otwiera się w Excelu i nie uruchamia formuł', () => {
    const csv = toCsv(['imię', 'notatka'], [['Ala', 'raz; "dwa"\ntrzy'], ['=1+1', null]])
    expect(csv).toBe('\ufeffimię;notatka\r\nAla;"raz; ""dwa""\ntrzy"\r\n\'=1+1;\r\n')
  })

  test('opinie i rundy w obu formatach', async () => {
    const db = fakeDatabase()
    await db.saveOpinion(opinion())
    await db.saveRound(round())
    const csv = await exportFile(db, { co: 'opinie', format: 'csv' })
    expect(csv.body).toContain(';Ala;super;Fajne')
    expect(csv.name).toBe('opinie.csv')
    const json = await exportFile(db, { co: 'rundy', format: 'json' })
    expect(JSON.parse(json.body)[0]).toMatchObject({ game: 'a', durationMs: 1200, scores: [{ score: 5 }] })
  })
})

describe('serwer', () => {
  let game: ColyseusTestServer
  let url: string
  beforeAll(async () => {
    const port = await new Promise<number>((resolve) => {
      const probe = createServer().listen(0, () => {
        const { port } = probe.address() as AddressInfo
        probe.close(() => resolve(port))
      })
    })
    await server.listen(port)
    game = new ColyseusTestServer(server)
    url = `http://localhost:${port}/dev/eksport`
  })
  beforeEach(() => vi.stubEnv('DEV_CODE', 'dlugi-kod-do-testow'))
  afterEach(async () => {
    vi.unstubAllEnvs()
    await game.cleanup()
  })
  afterAll(() => game.shutdown())

  const ask = (kod: string, ip: string) =>
    fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-real-ip': ip },
      body: JSON.stringify({ kod, co: 'opinie', format: 'json' }),
    })

  test('eksport wymaga kodu, a po pięciu pomyłkach blokuje', async () => {
    expect((await ask('dlugi-kod-do-testow', '10.0.0.1')).status).toBe(503) // kod dobry, ale nie ma bazy
    for (let i = 0; i < 5; i++) expect((await ask('zly', '10.0.0.2')).status).toBe(403)
    expect((await ask('dlugi-kod-do-testow', '10.0.0.2')).status).toBe(429)
    expect((await ask('dlugi-kod-do-testow', '10.0.0.3')).status).toBe(503)
  })

  test('bez ustawionego albo z krótkim kodem eksport jest zamknięty', async () => {
    vi.stubEnv('DEV_CODE', '')
    expect((await ask('', '10.0.1.1')).status).toBe(403)
    vi.stubEnv('DEV_CODE', '1234')
    expect((await ask('1234', '10.0.1.1')).status).toBe(403)
  })

  test('pokój zapisuje rundę i opinię, a zmieniona opinia nadpisuje poprzednią', async () => {
    const db = fakeDatabase()
    const room = await game.createRoom<GameRoom>(ROOM_NAME)
    const games: Minigame[] = [{ id: 'a', name: 'a', rule: 'a', layouts: ['ffa'], durationMs: 60_000, mode: 'local', View: () => null }]
    Object.assign(room, { wheelMs: 20, countdownMs: 0, games, dziennik: new Dziennik(db) })
    const phones = []
    for (const name of ['Ala', 'Olek']) {
      const phone = await game.sdk.joinById(room.roomId, { key: `klucz-telefonu-${name}`, name, noAlcohol: false })
      phone.reconnection.enabled = false
      phone.onMessage('opinie', () => {})
      phones.push(phone)
    }
    phones[0]!.send('start', null)
    await expect.poll(() => room.state.phase, { interval: 5 }).toBe('play')
    phones.forEach((phone, i) => phone.send('score', i))
    await expect.poll(() => db.rounds.size, { interval: 5 }).toBe(1)
    expect([...db.rounds.values()][0]).toMatchObject({ game: 'a', layout: 'ffa', players: 2, atTable: 2, round: 1 })
    expect(JSON.stringify([...db.rounds.values()])).not.toContain('Ala')
    phones[0]!.send('opinia', { rating: 'slabe', note: '' })
    phones[0]!.send('opinia', { rating: 'super', note: 'jednak dobre' })
    await expect.poll(() => [...db.opinions.values()].map((o) => o.note), { interval: 5 }).toEqual(['jednak dobre'])
    phones[0]!.send('opinia', { rating: null, note: '' })
    await expect.poll(() => db.opinions.size, { interval: 5 }).toBe(0)
  })
})

// Z prawdziwą bazą: TEST_DATABASE_URL=postgres://... npx vitest run tests/baza.test.ts
describe.skipIf(!process.env.TEST_DATABASE_URL)('Postgres', () => {
  test('zapis, zmiana, filtr i kasowanie', async () => {
    const db = openDatabase(process.env.TEST_DATABASE_URL)!
    const id = `test/${Date.now()}`
    await db.saveOpinion(opinion({ id, game: id, note: 'stara' }))
    await db.saveOpinion(opinion({ id, game: id, note: 'nowa 🍺' }))
    await db.saveRound(round({ id, game: id }))
    expect(await db.readOpinions({ gra: id })).toEqual([opinion({ id, game: id, note: 'nowa 🍺' })])
    expect(await db.readRounds({ gra: id, wersja: '3.5' })).toEqual([round({ id, game: id })])
    await db.saveRound(round({ id: `${id}/dev`, game: id, dev: true }))
    expect(await db.readRounds({ gra: id })).toHaveLength(1)
    expect((await db.readRounds({ gra: id, dev: true })).map((r) => r.dev)).toEqual([false, true])
    // Dni liczą się według czasu w Polsce, a „do” obejmuje cały dzień.
    expect(await db.readOpinions({ gra: id, od: '2026-12-29', do: '2026-12-29' })).toHaveLength(1)
    expect(await db.readOpinions({ gra: id, od: '2026-12-30' })).toHaveLength(0)
    await db.deleteOpinion(id)
    expect(await db.readOpinions({ gra: id })).toEqual([])
    await db.close()
  })
})
