import { hash } from '../engine/random'
import type { DecorationTile, GroundTile, MapObject, Pickup, PropKind, TileMapData } from '../engine/TileMap'

const COLS = 48
const ROWS = 32
const WALL_ROW = 12
const GATE_COL = 24

/** Jardín de entrada: dos zonas unidas por un arco. */
export function buildGarden(): TileMapData {
  const ground: GroundTile[] = Array.from({ length: COLS * ROWS }, () => 'grass')
  const decoration: DecorationTile[] = Array.from({ length: COLS * ROWS }, () => 'none')
  const collision = new Uint8Array(COLS * ROWS)
  const objects: MapObject[] = []
  const at = (x: number, y: number) => y * COLS + x

  const fill = (x: number, y: number, w: number, h: number, tile: GroundTile) => {
    for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) ground[at(c, r)] = tile
  }
  const place = (kind: PropKind, x: number, y: number, solid = true, extra: Partial<MapObject> = {}) => {
    objects.push({ id: `${kind}-${x}-${y}`, kind, x, y, ...extra })
    if (solid) collision[at(x, y)] = 1
  }

  fill(GATE_COL - 1, 4, 3, 25, 'path')
  fill(6, 20, 36, 3, 'path')
  fill(GATE_COL - 5, 17, 11, 9, 'plaza')
  fill(GATE_COL - 4, 4, 9, 5, 'plaza')

  // Estanque de orillas redondeadas.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (((x - 36) / 5) ** 2 + ((y - 27) / 2.6) ** 2 > 1) continue
      ground[at(x, y)] = 'water'
      collision[at(x, y)] = 1
    }
  }

  for (let x = 1; x < COLS - 1; x++) {
    if (Math.abs(x - GATE_COL) > 1) place('wall', x, WALL_ROW)
  }
  place('arch', GATE_COL, WALL_ROW, false)
  place('lumbre', GATE_COL + 1, 20, true, { action: { type: 'dialogue', id: 'lumbre' } })
  for (let x = GATE_COL - 1; x <= GATE_COL + 1; x++) place('gate', x, WALL_ROW, true, { goneWith: 'puerta/jardin' })
  place('chest', 24, 5, true, { action: { type: 'puzzle', id: 'cofre' } })
  place('machine', 22, 14, true, { action: { type: 'puzzle', id: 'faroles' } })
  place('note', 36, 21, false, { action: { type: 'puzzle', id: 'banco' } })

  for (const [x, y] of [[20, 18], [28, 18], [20, 24], [28, 24], [21, 5], [27, 5], [10, 19], [38, 19]] as const) {
    place('lamp', x, y)
  }
  for (const [x, y] of [[12, 19], [34, 19], [22, 5]] as const) place('bench', x, y)
  for (const [x, y] of [[26, 14], [8, 19]] as const) place('sign', x, y, true, { action: { type: 'dialogue', id: 'cartel' } })

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = at(x, y)
      const border = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1
      if (border) {
        place('tree', x, y)
        continue
      }
      if (collision[i] === 1 || Math.abs(y - WALL_ROW) <= 1) continue
      const n = hash(x, y)
      if (ground[i] !== 'grass') {
        if (n > 0.86) decoration[i] = 'crack'
        continue
      }
      // Árboles aislados: sin vecinos en diagonal nunca encierran una zona.
      if (x % 3 === 1 && y % 3 === 1 && n > 0.45) place('tree', x, y)
      else if (n > 0.78) decoration[i] = 'flowers'
      else if (n > 0.45) decoration[i] = 'tuft'
    }
  }

  const pickups: Pickup[] = [
    { id: 'cafe', loot: { type: 'item', id: 'cafe' }, x: 13, y: 20 },
    { id: 'pasta', loot: { type: 'item', id: 'pasta' }, x: 35, y: 20 },
    ...[[26, 19], [22, 26], [8, 21], [40, 21], [24, 6]].map(([x = 0, y = 0], i): Pickup => ({
      id: `m${i}`, loot: { type: 'mamoncillo' }, x, y,
    })),
  ]

  return { id: 'garden', cols: COLS, rows: ROWS, spawn: { x: GATE_COL, y: 22 }, ground, decoration, collision, objects, pickups }
}
