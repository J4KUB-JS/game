import type { Database, Filter } from './baza.ts'

export interface ExportRequest extends Filter {
  co: 'opinie' | 'rundy'
  format: 'csv' | 'json'
}

/** Średnik, BOM i CRLF, bo tak czyta plik polski Excel. */
export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  const cell = (value: string | number | null) => {
    let text = String(value ?? '')
    // Tekst gracza zaczynający się jak formuła arkusz by wykonał.
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
    return /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
  }
  return '\ufeff' + [header, ...rows].map((row) => row.map(cell).join(';') + '\r\n').join('')
}

const warsaw = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw', dateStyle: 'short', timeStyle: 'medium' })

const yes = (value: boolean) => (value ? 'tak' : 'nie')

export async function exportFile(db: Database, { co, format, ...filter }: ExportRequest) {
  const name = `${co}.${format}`
  if (co === 'opinie') {
    const rows = await db.readOpinions(filter)
    if (format === 'json') return { name, body: JSON.stringify(rows, null, 2) }
    const header = ['data', 'wersja', 'wieczór', 'mecz', 'runda', 'gra', 'imię', 'ocena', 'notatka', 'tryb dev']
    return {
      name,
      body: toCsv(header, rows.map((r) => [warsaw.format(r.at), r.version, r.evening, r.match, r.round, r.game, r.name, r.rating, r.note, yes(r.dev)])),
    }
  }
  const rows = await db.readRounds(filter)
  if (format === 'json') return { name, body: JSON.stringify(rows, null, 2) }
  const header = ['data', 'wersja', 'wieczór', 'mecz', 'runda', 'gra', 'układ', 'trudność', 'grało', 'przy stole', 'czas ms', 'wyniki', 'tryb dev']
  return {
    name,
    body: toCsv(header, rows.map((r) => [
      warsaw.format(r.at), r.version, r.evening, r.match, r.round, r.game, r.layout, r.difficulty, r.players, r.atTable,
      r.durationMs, r.scores.map(({ team, score }) => `${team}: ${score ?? 'brak'}`).join(', '), yes(r.dev),
    ])),
  }
}

const isDay = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

/** null: zapytanie bez sensu. Puste pola formularza znaczą „bez filtra”. */
export function parseExport(body: unknown): ExportRequest | null {
  const { co, format, od, do: until, gra, wersja, dev } = (body ?? {}) as Record<string, unknown>
  if ((co !== 'opinie' && co !== 'rundy') || (format !== 'csv' && format !== 'json')) return null
  if ([od, until].some((day) => day && !isDay(day))) return null
  if ([gra, wersja].some((text) => text && typeof text !== 'string')) return null
  return { co, format, od: od as string, do: until as string, gra: gra as string, wersja: wersja as string, dev: dev === true }
}
