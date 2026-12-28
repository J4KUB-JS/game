import react from '@vitejs/plugin-react'
import { colyseus } from 'colyseus/vite'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    // Tylko `npm run dev`: serwer gry działa wtedy wewnątrz Vite, na tym samym porcie.
    // Na produkcji uruchamia go src/server/main.ts (vite.server.config.ts).
    command === 'serve' && colyseus({ serverEntry: '/src/server/app.ts', tunnel: false }),
  ],
  build: { outDir: 'dist/client' },
  // host: true, żeby telefony w tym samym Wi-Fi mogły wejść na stronę
  server: { host: true, port: 3000, strictPort: true },
}))
