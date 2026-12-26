import type { TileMapData } from '../engine/TileMap'
import { MapBuilder } from './MapBuilder'

const GATE = 24
const WALL = 12

/** Campus del Origen: plaza con faroles y claustro tras la reja. */
export function buildCampus(): TileMapData {
  return new MapBuilder(48, 32)
    .fill(GATE - 1, 4, 3, 25, 'path').fill(6, 20, 36, 3, 'path')
    .fill(GATE - 5, 17, 11, 9, 'plaza').fill(GATE - 4, 4, 9, 5, 'plaza')
    .disc(36, 27, 5, 2.6, 'water')
    .row('wall', WALL, 1, GATE - 2).row('wall', WALL, GATE + 2, 46)
    .place('arch', GATE, WALL, false)
    .row('gate', WALL, GATE - 1, GATE + 1, { goneWith: 'puerta/jardin' })
    .place('lumbre', GATE + 1, 20, true, { action: { type: 'dialogue', id: 'lumbre' } })
    .place('chest', 21, 6, true, { action: { type: 'puzzle', id: 'cofre' } })
    .place('machine', 22, 14, true, { action: { type: 'puzzle', id: 'faroles' } })
    .place('note', 36, 21, false, { action: { type: 'puzzle', id: 'banco' } })
    .place('portal', GATE, 3, true, { action: { type: 'travel', to: 'fruteria' } })
    .all('sign', [[26, 14], [8, 19]], { action: { type: 'dialogue', id: 'cartel' } })
    .all('lamp', [[20, 18], [28, 18], [20, 24], [28, 24], [21, 4], [27, 4], [10, 19], [38, 19]])
    .all('bench', [[12, 19], [34, 19], [27, 7]])
    .pickup('cafe', { type: 'item', id: 'cafe' }, 13, 20)
    .pickup('pasta', { type: 'item', id: 'pasta' }, 35, 20)
    .mamoncillos([[26, 19], [22, 26], [8, 21], [40, 21], [24, 7]])
    .border().scatter(0.55, (_, y) => Math.abs(y - WALL) <= 1)
    .build('campus', { x: GATE, y: 22 })
}
