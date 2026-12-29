import type { GameState } from './state.ts'

export const MAX_NOTE_LENGTH = 120

/** Od najlepszej. */
export const RATINGS = [
  { id: 'super', name: 'Super', value: 2 },
  { id: 'ujdzie', name: 'Ujdzie', value: 1 },
  { id: 'slabe', name: 'Słabe', value: 0 },
] as const
export type Rating = (typeof RATINGS)[number]['id']

/** To, co wpisuje gracz. Sama notatka bez oceny też jest coś warta. */
export interface OpinionDraft {
  rating: Rating | null
  note: string
}

export interface Opinion extends OpinionDraft {
  game: string
  /** Który raz ta ekipa gra w tym pokoju: 1, a po rewanżu 2. Numery rund lecą wtedy od nowa. */
  match: number
  round: number
  /** Imię, a nie id, bo opinia zostaje po wyjściu gracza. */
  name: string
}

/** Jedna linia bez znaków sterujących. Łącznik emoji (U+200D) zostaje, bo bez niego emoji się rozpada. */
export function cleanNote(value: unknown): string {
  if (typeof value !== 'string') return ''
  const text = value.replace(/[^\P{C}\p{Cc}\u200d]+/gu, '').replace(/[\p{Cc}\s]+/gu, ' ').trim()
  return Array.from(text).slice(0, MAX_NOTE_LENGTH).join('').trim()
}

function parseDraft(value: unknown): OpinionDraft | null {
  const { rating, note } = (value ?? {}) as Partial<OpinionDraft>
  if (typeof note !== 'string') return null
  if (rating !== null && !RATINGS.some(({ id }) => id === rating)) return null
  return { rating: rating ?? null, note: cleanNote(note) }
}

type RoomState = Pick<GameState, 'phase' | 'round' | 'gameId' | 'players'>

/**
 * Opinie całego wieczoru. Trzyma je serwer poza stanem pokoju, bo stan widzą wszystkie telefony,
 * a cudze notatki pokazujemy dopiero na podium.
 */
export class Opinions {
  private match: number
  private list: Map<string, Opinion>

  constructor(saved?: ReturnType<Opinions['save']>) {
    this.match = saved?.match ?? 0
    this.list = new Map(saved?.list)
  }

  save() {
    return { match: this.match, list: [...this.list] }
  }

  nextMatch() {
    this.match++
  }

  get matchNumber() {
    return this.match
  }

  /** Zapisuje albo zmienia opinię o właśnie skończonej grze. null: nic z tego nie wyszło, `opinion: null`: skasowana. */
  write(state: RoomState, sessionId: string, value: unknown): { key: string; opinion: Opinion | null } | null {
    const [id, player] = [...state.players].find(([, p]) => p.sessionId === sessionId) ?? []
    const draft = parseDraft(value)
    if (state.phase !== 'result' || !id || !player || !draft) return null
    const key = this.keyOf(state, id)
    if (!draft.rating && !draft.note) {
      this.list.delete(key)
      return { key, opinion: null }
    }
    const opinion = { game: state.gameId, match: this.match, round: state.round, name: player.name, ...draft }
    this.list.set(key, opinion)
    return { key, opinion }
  }

  /** Na podium wszystkie opinie, na ekranie wyniku tylko własna o tej grze. */
  visibleTo(state: RoomState, sessionId: string): Opinion[] {
    const [id] = [...state.players].find(([, p]) => p.sessionId === sessionId) ?? []
    if (!id) return []
    if (state.phase === 'podium') return [...this.list.values()]
    const own = state.phase === 'result' && this.list.get(this.keyOf(state, id))
    return own ? [own] : []
  }

  private keyOf({ round, gameId }: RoomState, id: string) {
    return `${this.match}/${round}/${gameId}/${id}`
  }
}

export interface GameSummary {
  game: string
  votes: Record<Rating, number>
  notes: Opinion[]
}

/** Gry od najlepszej średniej, przy równej wyżej ta z większą liczbą głosów, a bez ocen na końcu. */
export function summarize(opinions: readonly Opinion[]): GameSummary[] {
  const games = new Map<string, GameSummary>()
  for (const opinion of opinions) {
    const { game, rating, note } = opinion
    if (!games.has(game)) games.set(game, { game, votes: { super: 0, ujdzie: 0, slabe: 0 }, notes: [] })
    const summary = games.get(game)!
    if (rating) summary.votes[rating]++
    if (note) summary.notes.push(opinion)
  }
  const count = ({ votes }: GameSummary) => votes.super + votes.ujdzie + votes.slabe
  const average = (summary: GameSummary) =>
    count(summary) ? RATINGS.reduce((sum, { id, value }) => sum + summary.votes[id] * value, 0) / count(summary) : -1
  return [...games.values()].sort((a, b) => average(b) - average(a) || count(b) - count(a))
}

const matchText = (match: number) => (match < 2 ? '' : match === 2 ? 'rewanż, ' : `rewanż ${match - 1}, `)

/** „rewanż, runda 3” */
export const whenText = ({ match, round }: Opinion) => `${matchText(match)}runda ${round}`

/** Tekst dla „Kopiuj opinie”. */
export function opinionsText(opinions: readonly Opinion[], nameOf: (game: string) => string): string {
  const ratingName = (rating: Rating | null) => RATINGS.find(({ id }) => id === rating)?.name ?? 'bez oceny'
  const games = summarize(opinions).map(({ game, votes, notes }) =>
    [
      nameOf(game),
      RATINGS.map(({ id, name }) => `${name}: ${votes[id]}`).join(', '),
      ...notes.map((opinion) => `- ${opinion.name} (${whenText(opinion)}, ${ratingName(opinion.rating)}): ${opinion.note}`),
    ].join('\n'),
  )
  return ['Opinie o grach', ...games].join('\n\n')
}
