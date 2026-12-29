import { Pool } from 'pg'
import type { Rating } from '../shared/opinie.ts'

interface Row {
  /** Ten sam zapis dwa razy trafia w ten sam wiersz. */
  id: string
  /** Jeden pokój to jeden wieczór. Kody pokoi się powtarzają, więc to losowy klucz. */
  evening: string
  match: number
  round: number
  game: string
  version: string
  at: Date
  /** Runda zagrana z pomocą trybu dev, więc nic nie mówi o prawdziwej grze. */
  dev: boolean
}

export interface OpinionRow extends Row {
  name: string
  rating: Rating | null
  note: string
}

/** Przebieg rundy, bez imion. */
export interface RoundRow extends Row {
  layout: string
  difficulty: number
  players: number
  atTable: number
  durationMs: number
  scores: { team: number; handicap: number; score: number | null }[]
}

/** Dni w zapisie RRRR-MM-DD, oba włącznie, według czasu w Polsce. */
export interface Filter {
  od?: string
  do?: string
  gra?: string
  wersja?: string
  /** Razem z rundami trybu dev. */
  dev?: boolean
}

export interface Database {
  saveOpinion(row: OpinionRow): Promise<void>
  deleteOpinion(id: string): Promise<void>
  saveRound(row: RoundRow): Promise<void>
  readOpinions(filter?: Filter): Promise<OpinionRow[]>
  readRounds(filter?: Filter): Promise<RoundRow[]>
  close(): Promise<void>
}

const TABLES = `
  create table if not exists opinions (
    id text primary key, evening text not null, match int not null, round int not null,
    game text not null, version text not null, at timestamptz not null,
    name text not null, rating text, note text not null
  );
  create table if not exists rounds (
    id text primary key, evening text not null, match int not null, round int not null,
    game text not null, version text not null, at timestamptz not null,
    layout text not null, difficulty int not null, players int not null, at_table int not null,
    duration_ms int not null, scores jsonb not null
  );
  alter table opinions add column if not exists dev boolean not null default false;
  alter table rounds add column if not exists dev boolean not null default false;`

const WHERE = `
  where ($1::date is null or at >= $1::date::timestamp at time zone 'Europe/Warsaw')
    and ($2::date is null or at < ($2::date + 1)::timestamp at time zone 'Europe/Warsaw')
    and ($3::text is null or game = $3) and ($4::text is null or version = $4) and ($5::boolean or not dev)
  order by at, id`

const filterValues = ({ od, do: until, gra, wersja, dev }: Filter = {}) => [od, until, gra, wersja, dev].map((value) => value || null)

/** Bez adresu nie ma bazy i gra działa dalej, tylko nic nie zapisuje. */
export function openDatabase(url = process.env.DATABASE_URL): Database | null {
  if (!url) return null
  const pool = new Pool({ connectionString: url, max: 3, connectionTimeoutMillis: 5_000, query_timeout: 10_000 })
  // Bez tego zerwane bezczynne połączenie zatrzymałoby cały serwer.
  pool.on('error', (error) => console.error('Baza: zerwane połączenie', error.message))

  let ready: Promise<unknown> | undefined
  const query = async (text: string, values: unknown[]) => {
    ready ??= pool.query(TABLES).catch((error) => {
      ready = undefined
      throw error
    })
    await ready
    return pool.query(text, values)
  }

  return {
    async saveOpinion(o) {
      await query(
        `insert into opinions (id, evening, match, round, game, version, at, name, rating, note, dev)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         on conflict (id) do update set at = excluded.at, name = excluded.name, rating = excluded.rating, note = excluded.note`,
        [o.id, o.evening, o.match, o.round, o.game, o.version, o.at, o.name, o.rating, o.note, o.dev],
      )
    },
    async deleteOpinion(id) {
      await query('delete from opinions where id = $1', [id])
    },
    async saveRound(r) {
      await query(
        `insert into rounds (id, evening, match, round, game, version, at, layout, difficulty, players, at_table, duration_ms, scores, dev)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) on conflict (id) do nothing`,
        [r.id, r.evening, r.match, r.round, r.game, r.version, r.at, r.layout, r.difficulty, r.players, r.atTable,
          r.durationMs, JSON.stringify(r.scores), r.dev],
      )
    },
    async readOpinions(filter) {
      const { rows } = await query(
        `select id, evening, match, round, game, version, at, name, rating, note, dev from opinions ${WHERE}`,
        filterValues(filter),
      )
      return rows
    },
    async readRounds(filter) {
      const { rows } = await query(
        `select id, evening, match, round, game, version, at, layout, difficulty, players,
           at_table as "atTable", duration_ms as "durationMs", scores, dev from rounds ${WHERE}`,
        filterValues(filter),
      )
      return rows
    },
    close: () => pool.end(),
  }
}

/** Tyle zapisów czeka najwyżej na powrót bazy. Potem przepadają najstarsze. */
const MAX_WAITING = 5_000
const RETRY_MS = 10_000

/** Klasy błędów Postgresa, przy których ponawianie nic nie da: zła wartość albo złamana reguła tabeli. */
const isBadRow = (error: unknown) => /^2[23]/.test(String((error as { code?: unknown })?.code ?? ''))

/** Zapisuje w tle. Gra nigdy nie czeka na bazę, a awaria bazy jej nie zatrzymuje. */
export class Dziennik {
  private queue = new Map<string, (db: Database) => Promise<void>>()
  private running?: Promise<void>
  private retry?: NodeJS.Timeout
  readonly db: Database | null
  private retryMs: number

  constructor(db: Database | null, retryMs = RETRY_MS) {
    this.db = db
    this.retryMs = retryMs
  }

  get waiting() {
    return this.queue.size
  }

  opinion(row: OpinionRow) {
    this.add(`opinia ${row.id}`, (db) => db.saveOpinion(row))
  }

  removeOpinion(id: string) {
    this.add(`opinia ${id}`, (db) => db.deleteOpinion(id))
  }

  round(row: RoundRow) {
    this.add(`runda ${row.id}`, (db) => db.saveRound(row))
  }

  /** Kończy się, gdy wszystko jest zapisane albo baza nie odpowiada. */
  flush(): Promise<void> {
    this.running ??= this.run().finally(() => (this.running = undefined))
    return this.running
  }

  private add(key: string, write: (db: Database) => Promise<void>) {
    if (!this.db) return
    this.queue.delete(key)
    this.queue.set(key, write)
    if (this.queue.size > MAX_WAITING) this.queue.delete(this.queue.keys().next().value!)
    if (!this.retry) void this.flush()
  }

  private async run() {
    clearTimeout(this.retry)
    this.retry = undefined
    while (this.db && this.queue.size > 0) {
      const [key, write] = this.queue.entries().next().value!
      try {
        await write(this.db)
      } catch (error) {
        // Bez treści wiersza, bo są w nim imię i notatka.
        console.error('Baza: zapis się nie udał', (error as { code?: string }).code ?? (error as Error).message)
        if (!isBadRow(error)) {
          this.retry = setTimeout(() => void this.flush(), this.retryMs)
          this.retry.unref()
          return
        }
      }
      // W trakcie zapisu mogła przyjść nowsza wersja tego samego wiersza.
      if (this.queue.get(key) === write) this.queue.delete(key)
    }
  }
}

export const dziennik = new Dziennik(openDatabase())
