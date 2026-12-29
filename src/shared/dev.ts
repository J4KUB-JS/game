import type { Layout, Minigame } from './minigame.ts'
import { activeSabotages, SABOTAGES, type SabotageId } from './sabotage.ts'

/** Co ma wypaść w następnej rundzie. null: losuje serwer, jak zwykle. */
export interface Plan {
  gra: string
  uklad: Layout | null
  trudnosc: number | null
  /** Trafiają w tego, kto zaplanował rundę. */
  sabotaze: SabotageId[]
}

/** Wiadomości trybu dev. Poza `wejdz` działają dopiero po dobrym kodzie. */
export type DevAction =
  | { akcja: 'wejdz'; kod: string }
  | { akcja: 'plan'; plan: Plan | null }
  /** Następna faza bez czekania. Kto nie oddał wyniku, dostaje przykładowy. */
  | { akcja: 'dalej' }
  | { akcja: 'podium' }
  /** Ilu udawanych graczy ma być przy stole. */
  | { akcja: 'boty'; ile: number }

/** Odpowiedź serwera na każdą z nich. */
export interface DevMessage {
  wynik: 'ok' | 'zly' | 'blokada'
  plan: Plan | null
}

/** Udawany gracz ma zamiast połączenia taki napis. Dwukropka nie ma w żadnym prawdziwym. */
const BOT = 'bot:'
export const botSession = (id: string) => BOT + id
export const isBot = (sessionId: string) => sessionId.startsWith(BOT)
export const BOT_NAMES = ['Bolek', 'Lolek', 'Tola', 'Gapcio', 'Pchełka', 'Kapsel', 'Pianka', 'Kufel']

/** null: nie ma takiej gry. Reszta złych pól znaczy „losuj”. */
export function cleanPlan(value: unknown, games: readonly Minigame[]): Plan | null {
  const { gra, uklad, trudnosc, sabotaze } = (value ?? {}) as Partial<Record<keyof Plan, unknown>>
  const game = games.find(({ id }) => id === gra)
  if (!game) return null
  const level = Number.isInteger(trudnosc) ? (trudnosc as number) : 0
  const hits = Array.isArray(sabotaze) ? SABOTAGES.map(({ id }) => id).filter((id) => sabotaze.includes(id)) : []
  return {
    gra: game.id,
    uklad: game.layouts.find((layout) => layout === uklad) ?? null,
    trudnosc: level >= 1 && level <= 10 ? level : null,
    sabotaze: activeSabotages(hits),
  }
}
