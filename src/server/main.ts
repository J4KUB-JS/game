import { fileURLToPath } from 'node:url'
import express from 'express'
import { server } from './app.ts'

// Start produkcyjny: ten sam serwer podaje też zbudowaną stronę z dist/client.
const clientDir = fileURLToPath(new URL('../client', import.meta.url))
const routes = server.options.express

server.options.express = async (app) => {
  await routes?.(app)
  app.use(express.static(clientDir))
}

const port = Number(process.env.PORT ?? 3000)
await server.listen(port, '0.0.0.0')
console.log(`Gra działa na porcie ${port}`)
