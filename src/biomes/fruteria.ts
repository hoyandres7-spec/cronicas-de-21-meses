import type { TileMapData } from '../engine/TileMap'
import { MapBuilder } from './MapBuilder'

/** Racimos de la misión, en tiles. */
export const BUNCHES = [[33, 5], [41, 9], [36, 14], [45, 15], [50, 6], [39, 4]] as const

export interface Lane { x: number; from: number; to: number; speed: number; start: number }
/** Carritos: recorren una columna de arriba abajo y vuelven. */
export const LANES: readonly Lane[] = [
  { x: 17, from: 20, to: 32, speed: 92, start: 0 },
  { x: 21, from: 20, to: 32, speed: 118, start: 0.5 },
  { x: 25, from: 20, to: 32, speed: 104, start: 0.25 },
]

/** Rejas con reloj: hay una placa a cada lado para no quedar encerrada. */
export const TIMED_GATES = [{ id: 'reloj-a', seconds: 5, inside: 34, plates: [{ x: 47, y: 27 }, { x: 47, y: 34 }] }] as const

export function buildFruteria(): TileMapData {
  const map = new MapBuilder(66, 40)
    .fill(3, 24, 58, 4, 'path').fill(41, 4, 3, 22, 'path').fill(31, 4, 22, 14, 'plaza')
    .fill(15, 19, 13, 15, 'plaza').fill(8, 6, 4, 19, 'path').fill(5, 6, 12, 5, 'plaza')
    .fill(47, 27, 3, 9, 'path').fill(44, 33, 17, 4, 'plaza')
    .disc(5, 34, 3.5, 2.5, 'water')
    // Charcos del aguacero.
    .fill(6, 14, 7, 3, 'mud').fill(9, 19, 4, 2, 'mud').fill(30, 24, 4, 4, 'mud')
    // Cercas de la zona de carritos: solo se cruza por el camino.
    .row('fence', 18, 14, 28).row('fence', 34, 14, 28)
    // Bodega cronometrada.
    .row('fence', 32, 43, 46).row('fence', 32, 50, 61)
    .row('gate', 32, 47, 49, { timer: 'reloj-a' })
    .place('stall', 34, 8, true, { action: { type: 'dialogue', id: 'frutera' } })
    .all('stall', [[37, 8], [47, 9], [50, 12], [7, 8], [14, 8]])
    .all('crate', [[35, 9], [48, 9], [38, 16], [46, 35], [60, 34], [16, 9], [6, 9]])
    .place('sign', 6, 23, true, { action: { type: 'dialogue', id: 'cartel-ruta' } })
    .place('sign', 13, 23, true, { action: { type: 'dialogue', id: 'cartel-carritos' } })
    .place('sign', 45, 28, true, { action: { type: 'dialogue', id: 'cartel-bodega' } })
    .place('bike', 11, 8, true, { action: { type: 'dialogue', id: 'moto' } })
    .place('portal', 3, 23, true, { action: { type: 'travel', to: 'campus' } })
    .place('portal', 61, 23, true, { action: { type: 'travel', to: 'clima', needs: 'jefe/aduana' } })
    .place('boss', 59, 25, true, { action: { type: 'combat', id: 'aduana' }, goneWith: 'jefe/aduana' })
    .pickup('fragmento-6', { type: 'fragment', id: 6 }, 56, 25)
    .pickup('fragmento-8', { type: 'fragment', id: 8 }, 58, 35)
    .pickup('helado', { type: 'item', id: 'helado' }, 52, 35)
    .pickup('cafe', { type: 'item', id: 'cafe' }, 30, 22)
    .mamoncillos([[10, 25], [19, 20], [23, 33], [29, 30], [38, 26], [54, 34], [15, 6], [52, 17], [7, 17], [63, 30]])
    .border()
  for (let y = 19; y <= 33; y++) if (y < 24 || y > 27) map.place('fence-side', 14, y).place('fence-side', 28, y)
  return map
    .scatter(0.5, (x, y) => (x > 13 && x < 30 && y > 17 && y < 35) || (x > 42 && y > 27))
    .build('fruteria', { x: 5, y: 25 })
}
