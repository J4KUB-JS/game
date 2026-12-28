import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/titan-one'
import './czcionka/gra-l.css'
import '@fontsource-variable/figtree'
import './style.css'

// /?test=<id minigry> odpala jedną minigrę bez pokoju i bez innych osób.
const testing = new URLSearchParams(window.location.search).has('test')
const Screen = lazy(async () =>
  testing
    ? { default: (await import('./test/TestPage.tsx')).TestPage }
    : { default: (await import('./App.tsx')).App },
)

createRoot(document.getElementById('root')!).render(
  <Suspense>
    <Screen />
  </Suspense>,
)
