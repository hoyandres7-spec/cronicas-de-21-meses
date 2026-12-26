import type { TileMapData } from '../engine/TileMap'
import type { Rect, Vec2 } from '../types/game'
import { MapBuilder } from './MapBuilder'

const COLS = 74
const ROWS = 25
const DOOR = 12

/** Entrada de cada sala, en tiles: aquí se vuelve al quedarse sin energía. */
export const CHECKPOINTS: readonly Vec2[] = [
  { x: 4, y: DOOR }, { x: 15, y: DOOR }, { x: 31, y: DOOR }, { x: 49, y: DOOR }, { x: 65, y: DOOR },
]
/** Ventisca del Modo Frío: sin la bolsa de agua caliente no se puede cruzar. */
export const BLIZZARDS: readonly Rect[] = [{ x: 38, y: 1, w: 4, h: ROWS - 2 }]
/** Sol del Modo Calor y sus sombras. */
export const SUN: readonly Rect[] = [{ x: 49, y: 1, w: 13, h: ROWS - 2 }]
export const SHADES: readonly Rect[] = [
  { x: 49, y: 11, w: 2, h: 3 }, { x: 50, y: 6, w: 2, h: 2 }, { x: 53, y: 4, w: 2, h: 2 }, { x: 53, y: 8, w: 2, h: 2 },
  { x: 53, y: 12, w: 2, h: 2 }, { x: 53, y: 18, w: 2, h: 2 }, { x: 56, y: 17, w: 1, h: 3 }, { x: 59, y: 10, w: 1, h: 4 },
]

/** Tres salas en fila. Cada una exige alternar frío y calor. */
export function buildClima(): TileMapData {
  const map = new MapBuilder(COLS, ROWS)
  const gap = (x: number, from: number, to: number, ice: boolean) => {
    // Los muros se asientan en tierra: el agua se vuelve suelo con frío.
    map.fill(x, 1, 1, ROWS - 2, 'plaza')
    for (let y = 1; y < ROWS - 1; y++) {
      if (y < from || y > to) map.place('wall', x, y)
      else if (ice) map.place('ice', x, y)
    }
  }
  map.fill(3, 11, 11, 3, 'path').fill(64, 11, 8, 3, 'path')
    .fill(15, 1, 15, ROWS - 2, 'plaza').fill(31, 1, 17, ROWS - 2, 'plaza').fill(49, 1, 14, ROWS - 2, 'plaza')
  // Muros entre salas.
  for (const x of [14, 30, 48, 63]) gap(x, 11, 13, false)

  // Sala 1: cruzar el lago con frío, derretir la barrera con calor.
  map.fill(18, 1, 5, ROWS - 2, 'water')
  gap(26, 11, 13, true)
  // Sala 2: islas partidas por el hielo, con ventisca en medio.
  map.fill(33, 1, 13, ROWS - 2, 'water').fill(36, 5, 3, 3, 'plaza').fill(41, 16, 3, 3, 'plaza')
  gap(37, 5, 7, true)
  gap(42, 16, 18, true)
  // Sala 3: correr de sombra en sombra y volver al frío en el último lago.
  gap(52, 4, 5, true)
  map.row('ice', 10, 53, 54).row('ice', 15, 53, 54)
  gap(55, 18, 19, true)
  map.fill(57, 1, 2, ROWS - 2, 'water')
  gap(60, 10, 12, true)

  return map
    .place('sign', 6, 10, true, { action: { type: 'dialogue', id: 'cartel-clima' } })
    .place('sign', 29, 10, true, { action: { type: 'dialogue', id: 'cartel-ventisca' } })
    .place('sign', 50, 14, true, { action: { type: 'dialogue', id: 'cartel-sol' } })
    .place('chest', 68, 9, true, { action: { type: 'dialogue', id: 'botica' } })
    .place('portal', 3, 10, true, { action: { type: 'travel', to: 'fruteria' } })
    .place('portal', 71, 10, true, { action: { type: 'travel', to: 'cine', needs: 'jefe/nino' } })
    .place('boss', 69, 12, true, { action: { type: 'combat', id: 'nino' }, goneWith: 'jefe/nino' })
    .all('lamp', [[5, 14], [12, 10], [65, 10], [70, 14], [24, 10], [31, 10], [47, 10], [61, 14]])
    .pickup('bolsa', { type: 'item', id: 'bolsa' }, 24, 13)
    .pickup('fragmento-9', { type: 'fragment', id: 9 }, 20, 4)
    .pickup('fragmento-10', { type: 'fragment', id: 10 }, 40, 21)
    .pickup('fragmento-11', { type: 'fragment', id: 11 }, 56, 4)
    .pickup('helado', { type: 'item', id: 'helado' }, 46, 13)
    .pickup('cafe', { type: 'item', id: 'cafe' }, 10, 18)
    .mamoncillos([[8, 5], [20, 20], [28, 4], [35, 20], [44, 4], [51, 20], [61, 21], [68, 18]])
    .border()
    .scatter(0.5, (x) => x > 13 && x < 64)
    .build('clima', { x: 4, y: DOOR })
}
