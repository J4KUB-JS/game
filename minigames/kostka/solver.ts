import { newCube, step, type Cube } from './logic.ts'
import type { Track } from './maps.ts'

/**
 * Szuka przejazdu, w którym palec zmienia się tylko co `every` kroków. Im rzadziej może się zmieniać,
 * tym większy luz musi mieć trasa. Oddaje, jak daleko da się dojechać, i jeden udany przejazd.
 * Służy testom i udawanym graczom, gra go nie używa.
 */
export function solve(track: Track, every: number, phase = 0, handicap = 0, goal = track.length): { x: number; presses: boolean[] } {
  type Node = { cube: Cube; before: Node | null; held: boolean }
  let level: Node[] = [{ cube: newCube(), before: null, held: false }]
  let best = level[0]!
  for (let turn = 0; level.length; turn++) {
    const next = new Map<string, Node>()
    for (const node of level) {
      for (const held of [false, true]) {
        const cube = { ...node.cube }
        if (held && !cube.held) cube.fresh = true
        if (!held) cube.fresh = false
        cube.held = held
        for (let i = 0; i < (turn ? every : every - phase) && !cube.dead; i++) step(track, cube, handicap)
        if (cube.dead) continue
        const key = `${Math.round(cube.y * 12)}/${Math.round(cube.v * 60)}/${cube.down}/${cube.held}/${cube.fresh}/${cube.ground}`
        const found = { cube, before: node, held }
        if (!next.has(key)) next.set(key, found)
        if (cube.x > best.cube.x) best = found
      }
    }
    if (best.cube.x >= goal) break
    level = [...next.values()]
  }
  const presses: boolean[] = []
  for (let node: Node | null = best; node?.before; node = node.before) presses.unshift(node.held)
  return { x: best.cube.x, presses }
}
