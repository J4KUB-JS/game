export type SabotageId = 'trzesawka' | 'lustro' | 'kciuk'

export interface Sabotage {
  id: SabotageId
  name: string
  /** Jedno zdanie dla graczy. */
  description: string
}

export const SABOTAGES: Sabotage[] = [
  { id: 'trzesawka', name: 'Trzęsawka', description: 'Ekran gry trzęsie się bez przerwy.' },
  { id: 'lustro', name: 'Lustro', description: 'Lewa strona zamienia się z prawą.' },
  { id: 'kciuk', name: 'Kciuk na ekranie', description: 'Wielki kciuk zasłania kawałek ekranu i co chwilę zmienia miejsce.' },
]

/** Tyle sabotaży naraz może trafić w jedną osobę. */
export const MAX_SABOTAGES = 2

/** Sabotaże, które naprawdę zadziałają: bez powtórek, najwyżej dwa pierwsze. */
export function activeSabotages(ids: readonly SabotageId[] = []): SabotageId[] {
  return [...new Set(ids)].slice(0, MAX_SABOTAGES)
}

/** Włącza albo wyłącza jeden sabotaż. Trzeci się nie zmieści, więc wybór zostaje bez zmian. */
export function toggleSabotage(ids: readonly SabotageId[], id: SabotageId): SabotageId[] {
  return ids.includes(id) ? ids.filter((other) => other !== id) : activeSabotages([...ids, id])
}
