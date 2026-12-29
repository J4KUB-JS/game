import { COLORS } from './config.ts'
import type { Layout, Minigame, MinigamePlayer } from './minigame.ts'
import { settle, type Entry, type Stake, type Verdict } from './round.ts'

/** Najmniejsza liczba osób w drużynie 0 i 1. W ffa drużyn nie ma. */
const SIDES: Record<Exclude<Layout, 'ffa'>, [number, number]> = { duel: [1, 1], '2v2': [2, 2], '1vRest': [1, 2] }

const minPlayers = (layout: Layout) => (layout === 'ffa' ? 2 : SIDES[layout][0] + SIDES[layout][1])

/** Układy tej gry, na które starczy osób. */
export const layoutsFor = (game: Minigame, count: number) =>
  game.layouts.filter((layout) => Math.max(minPlayers(layout), game.minPlayers ?? 0) <= count)

/** Minigry, w które może zagrać tyle osób. */
export const playable = (games: Minigame[], count: number) =>
  games.filter((game) => layoutsFor(game, count).length > 0)

/** Po pojedynku co najmniej tyle rund dla całego stołu. */
export const DUEL_GAP = 3

interface Evening {
  /** Gry, które już były, od najstarszej. */
  played: readonly string[]
  /** Ile rund minęło od pojedynku. */
  sinceDuel: number
  /** Ustawienie pokoju. We dwoje pojedynki są zawsze. */
  duels: boolean
}

/**
 * Losuje grę i układ. Gra wraca dopiero, gdy przejdą wszystkie, wtedy `again` każe zacząć listę od nowa.
 * null: nie ma gry dla tylu osób.
 */
export function drawGame(games: Minigame[], count: number, { played, sinceDuel, duels }: Evening, random = Math.random) {
  const pool = playable(games, count)
  if (!pool.length) return null
  const duelNow = count === 2 || (duels && sinceDuel >= DUEL_GAP)
  const group = (game: Minigame) => layoutsFor(game, count).filter((layout) => layout !== 'duel')
  const fits = (list: Minigame[]) => list.filter((game) => duelNow || group(game).length)

  const left = fits(pool.filter(({ id }) => !played.includes(id)))
  // Ostatnia gra nie wraca od razu, a gdy zostały same pojedynki, przerwa między nimi musi ustąpić.
  const others = pool.filter(({ id }) => id !== played.at(-1))
  const choices = [left, fits(others), others, pool].find((list) => list.length)!
  const game = shuffle(choices, random)[0]!
  // Pojedynek należy się najpierw grze, która przy tylu osobach innego układu nie ma.
  const keepDuel = count > 2 && choices.some((other) => other !== game && !group(other).length)
  const layouts = duelNow && !keepDuel ? layoutsFor(game, count) : group(game)
  const layout = shuffle(layouts.length ? layouts : layoutsFor(game, count), random)[0]!
  return { game, layout, again: choices !== left }
}

/** Czy obecni wystarczą, żeby zagrać. `teams` to drużyna każdego z nich. */
export const isLineupReady = (layout: Layout, teams: number[]) =>
  layout === 'ffa' || SIDES[layout].every((size, side) => teams.filter((team) => team === side).length >= size)

interface Candidate {
  id: string
  plays: number
  solos: number
}

/** Wybiera grających i drużyny: najpierw ci, którzy grali najmniej, a wśród równych los. */
export function drawTeams(layout: Layout, people: Candidate[], random = Math.random): Map<string, number> {
  if (layout === 'ffa') return new Map(people.map(({ id }, i) => [id, i]))
  if (layout === '1vRest') {
    const [solo] = shuffle(people, random).sort((a, b) => a.solos - b.solos)
    return new Map(people.map(({ id }) => [id, id === solo?.id ? 0 : 1]))
  }
  const chosen = shuffle(people, random).sort((a, b) => a.plays - b.plays).slice(0, minPlayers(layout))
  return new Map(shuffle(chosen, random).map(({ id }, i) => [id, i % 2]))
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const mixed = [...list]
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[mixed[i], mixed[j]] = [mixed[j]!, mixed[i]!]
  }
  return mixed
}

interface Seat {
  name: string
  color: number
  playing: boolean
  team: number
}

/** Gracze tej rundy w postaci z kontraktu minigry. Tak samo liczy to serwer i telefon. */
export function roundPlayers(players: Iterable<[string, Seat]>): MinigamePlayer[] {
  return [...players]
    .filter(([, player]) => player.playing)
    .map(([id, { name, color, team }]) => {
      const { bg, ink } = COLORS[color]!
      return { id, name, bg, ink, team }
    })
}

export interface TeamEntry extends Entry {
  team: number
}

/** Rozstrzyga rundę w dowolnym układzie. Drużyny porównuje tak, jak `settle` pojedynczych graczy. */
export function settleLayout(layout: Layout, entries: TeamEntry[], stake: Stake): Map<string, Verdict> {
  if (layout === 'ffa') return settle(entries, stake)
  const teams = [...new Set(entries.map(({ team }) => team))].map((team) => {
    const scores = entries.filter((entry) => entry.team === team).map(({ score }) => score ?? -Infinity)
    return { id: String(team), score: scores.reduce((sum, score) => sum + score, 0) / scores.length, noAlcohol: false }
  })
  const verdicts = settle(teams, stake)
  return new Map(
    entries.map(({ id, team, noAlcohol }) => {
      const side = verdicts.get(String(team))!
      const solo = layout === '1vRest' && team === 0
      const hasTask = side.hasTask || (side.shots > 0 && noAlcohol)
      return [id, {
        gained: side.gained === 0 ? 0 : layout !== '1vRest' ? 2 : solo ? 3 : 1,
        shots: hasTask ? 0 : side.shots,
        hasTask,
        gives: side.gives,
      }]
    }),
  )
}

/** Obstawia się tam, gdzie część stołu tylko patrzy. */
export const hasBets = (layout: Layout) => layout === 'duel' || layout === '2v2'

/** Trafienie to punkt, pudło to szot bez względu na stawkę. Bez typu albo przy remisie nic. */
export function settleBet(bet: number, winner: number | undefined, noAlcohol: boolean): Verdict {
  const missed = bet >= 0 && winner !== undefined && bet !== winner
  return {
    gained: bet >= 0 && bet === winner ? 1 : 0,
    shots: missed && !noAlcohol ? 1 : 0,
    hasTask: missed && noAlcohol,
    gives: false,
  }
}
