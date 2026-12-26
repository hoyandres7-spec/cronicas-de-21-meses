import type { TileMapData } from '../engine/TileMap'
import type { BiomeId } from '../store/save'
import { MapBuilder } from './MapBuilder'

/** Claro de llegada que conecta dos zonas. */
export function buildClearing(id: BiomeId, back: BiomeId | null, next: BiomeId | null): TileMapData {
  const map = new MapBuilder(32, 22)
    .fill(4, 10, 24, 3, 'path').fill(12, 7, 9, 9, 'plaza').disc(24, 17, 4, 2, 'water')
    .all('lamp', [[12, 7], [20, 7], [12, 15], [20, 15]])
    .mamoncillos([[7, 14], [25, 8]])
  if (back) map.place('portal', 4, 9, true, { action: { type: 'travel', to: back } })
  if (next) map.place('portal', 27, 9, true, { action: { type: 'travel', to: next } })
  return map.border().scatter(0.4).build(id, { x: 16, y: 12 })
}
