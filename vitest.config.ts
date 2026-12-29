import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Symulacje rozgrywek liczą kilka sekund, a na zajętym komputerze domyślne 5 s nie wystarcza.
  test: { testTimeout: 30_000, include: ['{src,minigames,tests}/**/*.test.{ts,tsx}'] },
})
