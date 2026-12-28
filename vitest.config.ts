import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { include: ['{src,minigames,tests}/**/*.test.{ts,tsx}'] },
})
