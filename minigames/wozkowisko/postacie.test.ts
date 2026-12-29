import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { COLORS } from '../../src/shared/config.ts'
import { Postac, type Mood } from '../wspolne/Postac.tsx'
import { INK } from './pedzel.ts'
import { NOGI, POSTACIE, TWARZE, type Bryla, type Ksztalt } from './postacie.ts'

// Wózki rysują postacie na płótnie z własnej kopii kształtów. Tu obie wersje zamieniają się w tę samą płaską listę:
// jeden wpis na kształt, z kolorem, kreską i przekształceniem odziedziczonymi po grupach, w kolejności rysowania.

type Atrybuty = Record<string, string>

const GEOMETRIA = ['d', 'points', 'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r']

function wpis(tag: string, a: Atrybuty) {
  const ksztalt = GEOMETRIA.filter((n) => a[n] !== undefined).map((n) => `${n}=${a[n]}`)
  const kreska = a.stroke && a.stroke !== 'none' ? `${a.stroke} ${a['stroke-width'] ?? 1}` : 'brak'
  return `${tag} ${ksztalt.join(' ')} | ${a.fill ?? 'none'} | kreska ${kreska} | krycie ${a.opacity ?? 1} | ${a.transform ?? ''}`
}

function zReacta(html: string) {
  const wynik: string[] = []
  const stos: Atrybuty[] = [{}]
  for (const [, koniec, tag, reszta, samo] of html.matchAll(/<(\/?)([a-z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (koniec) {
      if (tag === 'g' || tag === 'svg') stos.pop()
      continue
    }
    const wlasne = Object.fromEntries([...reszta!.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, n, w]) => [n!, w!]))
    const gora = stos.at(-1)!
    const a = { ...gora, ...wlasne, transform: [gora.transform, wlasne.transform].filter(Boolean).join(' ') }
    if (tag === 'g') stos.push(a)
    else if (tag === 'svg') stos.push({})
    else wynik.push(wpis(tag!, a))
    if (samo && tag === 'g') stos.pop()
  }
  return wynik
}

function bryla(b: Bryla): [tag: string, a: Atrybuty] {
  const teksty = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([n, w]) => [n, String(w)]))
  if ('d' in b) return ['path', { d: b.d }]
  if ('punkty' in b) return ['polygon', { points: b.punkty }]
  if ('prostokat' in b) {
    const [x, y, width, height, rx] = b.prostokat
    return ['rect', teksty({ x, y, width, height, rx })]
  }
  const [cx, cy, rx, ry] = b.elipsa
  return rx === ry ? ['circle', teksty({ cx, cy, r: rx })] : ['ellipse', teksty(cx ? { cx, cy, rx, ry } : { cy, rx, ry })]
}

function zPlotna(i: number, mina: Mood) {
  const { cialo, ozdoby, twarz, obrot } = POSTACIE[i]!
  const { bg, ink } = COLORS[i]!
  const farba = (k?: string) => (k === 'gracz' ? bg : k === 'tusz' ? ink : k)
  const lista = (ksztalty: Ksztalt[], transform = '') =>
    ksztalty.map((k) => {
      const [tag, a] = bryla(k.bryla)
      const styl: Atrybuty = {
        fill: farba(k.wypelnienie) ?? 'none',
        stroke: farba(k.kreska) ?? 'none',
        opacity: String(k.krycie ?? 1),
        transform,
      }
      return wpis(tag, { ...a, ...styl, 'stroke-width': String(k.grubosc) })
    })
  const skret = obrot && `rotate(${obrot.join(' ')})`
  const [x, y, skala] = twarz
  return [
    ...lista(
      cialo.map(({ bryla, kolor }): Ksztalt => ({
        bryla,
        wypelnienie: kolor === null ? undefined : (kolor ?? '#fff'),
        kreska: '#fff',
        grubosc: 16,
      })),
      skret,
    ),
    ...lista([{ bryla: { d: NOGI }, kreska: INK, grubosc: 6 }]),
    ...lista(
      cialo.map(({ bryla, kolor }): Ksztalt => ({
        bryla,
        wypelnienie: kolor === null ? undefined : (kolor ?? 'gracz'),
        kreska: INK,
        grubosc: 5,
      })),
      skret,
    ),
    ...lista(ozdoby, skret),
    ...lista(TWARZE[mina], `translate(${x} ${y}) scale(${skala})`),
  ]
}

describe('postacie na płótnie', () => {
  it('jest po jednej na każdy kolor', () => {
    expect(POSTACIE).toHaveLength(COLORS.length)
  })

  for (const [i, { name, bg, ink }] of COLORS.entries())
    it(`${name}: te same kształty co w Postac.tsx przy każdej minie`, () => {
      for (const mood of Object.keys(TWARZE) as Mood[]) {
        // Pierwszy kształt to cień pod stopami, a wózek ma własny
        const [cien, ...postac] = zReacta(renderToStaticMarkup(createElement(Postac, { bg, ink, mood })))
        expect(cien).toContain('ellipse')
        expect(zPlotna(i, mood), mood).toEqual(postac)
      }
    })
})
