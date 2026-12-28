import type { Minigame } from '../src/shared/minigame.ts'

// Każdy folder z plikiem index.ts dołącza się sam. Tego pliku nie trzeba zmieniać.
const modules = import.meta.glob<{ default: Minigame }>('./*/index.ts', { eager: true })

export const folders = Object.entries(modules).map(([path, module]) => ({
  folder: path.split('/')[1]!,
  game: module.default,
}))
export const minigames: Minigame[] = folders.map(({ game }) => game)
