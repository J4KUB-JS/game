/**
 * Hosting gry na Railway: projekt hash-code-studio, środowisko playground.
 *
 * Railway nie czyta tego pliku przy wdrożeniu. Zmiany wprowadza Jakub z CLI:
 *   railway config plan  --project hash-code-studio --environment playground
 *   railway config apply --project hash-code-studio --environment playground
 *
 * W tym środowisku działają też inne usługi. Nazwa `partial` sprawia, że plik
 * zarządza tylko usługą gry, dlatego nie wolno jej usunąć.
 */
import { defineRailway, github, project, service } from 'railway/iac'

export const partial = 'gra'

export default defineRailway(() => {
  const gra = service('gra', {
    source: github('J4KUB-JS/game', { branch: 'main' }),
    build: 'npm run build',
    start: 'npm start',
    healthcheck: '/health',
    // Zawsze jedna kopia: pokoje żyją w pamięci serwera.
    replicas: { 'europe-west4-drams3a': 1 },
  })

  return project('hash-code-studio', { resources: [gra] })
})
