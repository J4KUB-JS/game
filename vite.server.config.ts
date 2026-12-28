import { defineConfig } from 'vite'

// Serwer produkcyjny: jeden plik dist/server/main.js, biblioteki zostają w node_modules.
export default defineConfig({
  publicDir: false,
  build: {
    ssr: 'src/server/main.ts',
    outDir: 'dist/server',
    target: 'node22',
    rollupOptions: { output: { entryFileNames: 'main.js' } },
  },
})
