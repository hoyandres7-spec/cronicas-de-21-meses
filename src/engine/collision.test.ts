import { describe, expect, it } from 'vitest'
import { buildCampus } from '../biomes/campus'
import type { Rect } from '../types/game'
import { moveBody } from './Collision'
import { TILE, TileMap } from './TileMap'

function fromRows(rows: string[]): TileMap {
  const cells = rows.join('')
  return new TileMap({
    id: 'campus', cols: rows[0]?.length ?? 0, rows: rows.length, spawn: { x: 1, y: 1 },
    ground: Array.from(cells, () => 'grass' as const),
    decoration: Array.from(cells, () => 'none' as const),
    collision: Uint8Array.from(cells, (c) => (c === '#' ? 1 : 0)),
    objects: [], pickups: [], bridges: [],
  })
}

const room = fromRows(['#####', '#...#', '#...#', '#...#', '#####'])
const body = (x: number, y: number): Rect => ({ x, y, w: 14, h: 10 })

describe('colisiones', () => {
  it('se detiene justo al tocar cada muro', () => {
    const b = body(70, 70)
    moveBody(room, b, { x: 500, y: 0 })
    expect(b.x + b.w).toBe(4 * TILE)
    moveBody(room, b, { x: -500, y: 0 })
    expect(b.x).toBe(TILE)
    moveBody(room, b, { x: 0, y: 500 })
    expect(b.y + b.h).toBe(4 * TILE)
    moveBody(room, b, { x: 0, y: -500 })
    expect(b.y).toBe(TILE)
  })

  it('se desliza por el muro en diagonal', () => {
    const b = body(4 * TILE - 14, 50)
    expect(moveBody(room, b, { x: 5, y: 5 })).toEqual({ hitX: true, hitY: false })
    expect(b).toMatchObject({ x: 4 * TILE - 14, y: 55 })
  })

  it('no atraviesa un muro fino con un impulso enorme', () => {
    const map = fromRows(['#######', '#..#..#', '#######'])
    const b = body(40, 42)
    moveBody(map, b, { x: 150, y: 0 })
    expect(b.x + b.w).toBe(3 * TILE)
  })

  it('rodea una esquina rozada y cruza la puerta', () => {
    const map = fromRows(['#####', '#...#', '##.##', '#...#', '#####'])
    const b = body(2 * TILE - 5, 50)
    for (let i = 0; i < 40; i++) moveBody(map, b, { x: 0, y: 2 })
    expect(b.y).toBeGreaterThan(3 * TILE)
    expect(b.x).toBeGreaterThanOrEqual(2 * TILE)
  })

  it('no se desvía ante un muro plano', () => {
    const b = body(70, 4 * TILE - 10)
    moveBody(room, b, { x: 0, y: 3 })
    expect(b.x).toBe(70)
  })

  it('nunca queda dentro de un sólido en recorridos largos', () => {
    const map = new TileMap(buildCampus())
    const spawn = map.data.spawn
    const b = body(spawn.x * TILE + 9, spawn.y * TILE + 11)
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 400; i++) {
      const angle = Math.floor(random() * 8) * (Math.PI / 4)
      const delta = { x: Math.round(Math.cos(angle)) * 2.3, y: Math.round(Math.sin(angle)) * 2.3 }
      for (let j = 0; j < 25; j++) {
        moveBody(map, b, delta)
        if (map.overlaps(b)) throw new Error(`Dentro de un sólido en ${b.x}, ${b.y}`)
      }
    }
  })
})

it('rechaza capas de tamaño distinto', () => {
  expect(() => new TileMap({ ...room.data, collision: new Uint8Array(3) })).toThrow()
})
