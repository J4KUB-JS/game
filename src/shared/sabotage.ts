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

/** Wybór zwycięzcy na następną rundę. */
export interface Hit {
  /** Id ofiary. */
  target: string
  sabotage: SabotageId
  /** Imię wybierającego. Zostaje, nawet gdy ten wyjdzie z pokoju. */
  by: string
}

/** Zwycięzcy rundy: wszyscy z najwyższym dorobkiem, także cała drużyna. Gdy nikt nikogo nie pokonał, pusto. */
export function winnersOf(verdicts: ReadonlyMap<string, { gained: number }>): string[] {
  const best = Math.max(0, ...[...verdicts.values()].map(({ gained }) => gained))
  return best === 0 ? [] : [...verdicts].filter(([, { gained }]) => gained === best).map(([id]) => id)
}

/** Czy gracz `from` może wybrać taki sabotaż. Jego poprzedni wybór się nie liczy, bo nowy go zastąpi. */
export function canHit(hits: Iterable<[string, Hit]>, from: string, target: string, sabotage: SabotageId): boolean {
  const taken = [...hits].filter(([id, hit]) => id !== from && hit.target === target).map(([, hit]) => hit.sabotage)
  return target !== from && activeSabotages([...taken, sabotage]).length > taken.length
}
