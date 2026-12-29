import { fileURLToPath } from 'node:url'
import express from 'express'
import { server } from './app.ts'
import { dziennik } from './baza.ts'

// Start produkcyjny: ten sam serwer podaje też zbudowaną stronę z dist/client.
const clientDir = fileURLToPath(new URL('../client', import.meta.url))
const routes = server.options.express

server.options.express = async (app) => {
  await routes?.(app)
  app.use(express.static(clientDir))
}

// Przy wdrożeniu serwer gaśnie, więc najpierw dopisuje to, co czeka.
server.onShutdown(() => dziennik.flush())

const port = Number(process.env.PORT ?? 3000)
await server.listen(port, '0.0.0.0')
console.log(`Gra działa na porcie ${port}`)
