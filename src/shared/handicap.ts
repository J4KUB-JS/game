/** Przewaga warta tylu rund wygranych z kompletem punktów daje pełne utrudnienie. */
const FULL_LEAD_ROUNDS = 2

/**
 * Utrudnienie lidera od 0 do 1. Rośnie równo z przewagą nad drugim miejscem, więc każdy punkt waży tyle samo,
 * a lider, którego reszta dogania, od razu ma lżej. Przewagę mierzymy w rundach, a nie w punktach: jedna runda
 * daje najwyżej tyle punktów, ilu jest rywali, czyli 1 we dwoje i 7 w ósemkę.
 */
export function handicapOf(points: number, others: readonly number[]): number {
  if (others.length === 0) return 0
  const lead = points - Math.max(...others)
  return Math.min(1, Math.max(0, lead / (FULL_LEAD_ROUNDS * others.length)))
}
