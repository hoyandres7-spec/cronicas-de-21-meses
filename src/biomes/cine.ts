import type { TileMapData } from '../engine/TileMap'
import type { Vec2 } from '../types/game'
import { MapBuilder } from './MapBuilder'

export interface Melody {
  /** Decisión que se guarda al completar el rastro. */
  key: string
  /** Notas en orden, en tiles, con su altura en hercios. */
  notes: readonly { x: number; y: number; pitch: number }[]
}

const trail = (key: string, points: readonly (readonly [number, number, number])[]): Melody =>
  ({ key, notes: points.map(([x, y, pitch]) => ({ x, y, pitch })) })

export const MELODIES: readonly Melody[] = [
  trail('melodia/1', [[7, 20, 330], [11, 22, 392], [13, 18, 440], [9, 17, 392], [12, 15, 523]]),
  trail('melodia/2', [[23, 9, 294], [30, 8, 370], [31, 14, 440], [27, 12, 370], [23, 15, 494], [26, 9, 587]]),
  trail('melodia/3', [[23, 26, 262], [32, 30, 330], [32, 26, 392], [27, 29, 494], [22, 31, 440], [25, 27, 392], [30, 28, 523]]),
]

/** Butacas que flotan en el vacío. */
export const SEATS: readonly Vec2[] = [
  { x: 17, y: 10 }, { x: 18, y: 21 }, { x: 7, y: 9 }, { x: 11, y: 28 }, { x: 36, y: 11 }, { x: 38, y: 20 }, { x: 16, y: 29 }, { x: 37, y: 32 }, { x: 30, y: 20 }, { x: 44, y: 6 },
]

/** Cuatro islas en la noche. Los puentes aparecen al resolver cada eco. */
export function buildCine(): TileMapData {
  const map = new MapBuilder(60, 36, 'void')
  const island = (x: number, y: number, w: number, h: number) =>
    map.fill(x, y, w, h, 'grass').fill(x + 1, y + 1, w - 2, h - 2, 'plaza')
  island(3, 13, 12, 11)
  island(21, 6, 12, 12)
  island(20, 24, 15, 9)
  island(42, 11, 14, 20)
  return map
    .bridge(15, 15, 6, 2, 'cine/puente-1').bridge(26, 18, 2, 6, 'cine/puente-2').bridge(35, 27, 7, 2, 'cine/puente-3')
    .place('portal', 4, 15, true, { action: { type: 'travel', to: 'clima' } })
    .place('screen', 9, 14, true, { action: { type: 'dialogue', id: 'eco-1' } })
    .place('screen', 27, 7, true, { action: { type: 'dialogue', id: 'eco-2' } })
    .place('screen', 27, 25, true, { action: { type: 'dialogue', id: 'eco-3' } })
    .place('sign', 6, 15, true, { action: { type: 'dialogue', id: 'cartel-cine' } })
    .place('organ', 48, 14, true, { action: { type: 'rhythm', id: 'clic' } })
    .place('sign', 51, 15, true, { action: { type: 'dialogue', id: 'cartel-organo' } })
    .place('portal', 53, 24, true, { action: { type: 'travel', to: 'santuario', needs: 'jefe/eco' } })
    .place('boss', 51, 25, true, { action: { type: 'combat', id: 'eco', needs: 'ritmo/clic' }, goneWith: 'jefe/eco' })
    .all('projector', [[5, 21], [22, 16], [33, 31], [44, 28]])
    .all('seat', [[45, 19], [47, 19], [49, 19], [51, 19], [45, 21], [47, 21], [49, 21], [51, 21]])
    .all('lamp', [[3, 23], [14, 13], [21, 6], [32, 17], [20, 32], [34, 24], [42, 11], [55, 11], [42, 30], [55, 30]])
    .pickup('cafe', { type: 'item', id: 'cafe' }, 31, 16)
    .pickup('pasiflora', { type: 'item', id: 'pasiflora' }, 44, 17)
    .mamoncillos([[5, 23], [12, 13], [32, 7], [21, 17], [20, 25], [34, 32], [54, 13], [43, 29]])
    .scatter(0)
    .build('cine', { x: 6, y: 18 })
}
