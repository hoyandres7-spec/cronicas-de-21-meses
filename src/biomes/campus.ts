import type { MapAction, TileMapData } from '../engine/TileMap'
import { MapBuilder } from './MapBuilder'

const GATE = 29
const WALL = 15

const talk = (id: string): MapAction => ({ type: 'dialogue', id })

/** Campus del Origen: aulas y jardines al sur; claustro y puente al norte. */
export function buildCampus(): TileMapData {
  const map = new MapBuilder(60, 42)
    // Senderos y plazas.
    .fill(GATE - 1, 5, 3, 34, 'path').fill(6, 25, 48, 3, 'path').fill(12, 25, 2, 13, 'path').fill(46, 25, 2, 13, 'path')
    .fill(GATE - 5, 22, 11, 9, 'plaza').fill(GATE - 7, 5, 15, 7, 'plaza')
    .fill(5, 21, 10, 3, 'plaza').fill(43, 21, 11, 3, 'plaza')
    .disc(38, 35, 5, 2.6, 'water')
    // Muro del claustro y reja.
    .row('wall', WALL, 1, GATE - 2).row('wall', WALL, GATE + 2, 58)
    .place('arch', GATE, WALL, false)
    .row('gate', WALL, GATE - 1, GATE + 1, { goneWith: 'puerta/jardin' })
    // Aulas con luz encendida.
    .row('classroom', 20, 5, 14).row('classroom', 20, 43, 53)
    .place('lumbre', GATE + 1, 25, true, { action: talk('lumbre') })
    .place('machine', GATE - 2, 17, true, { action: { type: 'puzzle', id: 'faroles' } })
    .place('chest', 51, 36, true, { action: { type: 'puzzle', id: 'cofre' } })
    .place('note', 44, 27, false, { action: { type: 'puzzle', id: 'banco' } })
    .place('board', GATE, 7, true, { action: { type: 'puzzle', id: 'algoritmo' } })
    .place('portal', GATE, 4, true, { action: { type: 'travel', to: 'fruteria', needs: 'puente/fruteria' } })
    .place('sign', GATE + 2, 17, true, { action: talk('cartel') })
    .place('sign', 10, 24, true, { action: talk('cartel-aulas') })
    .place('sign', 48, 24, true, { action: talk('cartel-red') })
    // Pistas: solo aparecen bajo la linterna.
    .place('note', 7, 36, false, { hidden: true, action: talk('pista-albert') })
    .place('footprints', 53, 30, false, { hidden: true, action: talk('pista-red') })
    .place('note', 20, 37, false, { hidden: true, action: talk('pista-cancion') })
    .place('footprints', 8, 8, false, { hidden: true, action: talk('pista-velas') })
    .all('lamp', [
      [25, 22], [33, 22], [25, 30], [33, 30], [23, 5], [35, 5], [16, 24], [42, 24], [6, 24], [53, 24], [GATE - 2, 34],
    ])
    .all('bench', [[18, 24], [40, 24], [35, 10], [23, 10]])
    .pickup('cafe', { type: 'item', id: 'cafe' }, 13, 34)
    .pickup('pasta', { type: 'item', id: 'pasta' }, 47, 34)
    .mamoncillos([[31, 23], [27, 32], [6, 29], [53, 27], [29, 9], [16, 32], [44, 8], [33, 38]])
    .border()
  // Los alrededores de cada pista quedan despejados para poder alumbrarla.
  const clear = [[7, 36], [53, 30], [20, 37], [8, 8], [51, 36]] as const
  return map
    .scatter(0.55, (x, y) => Math.abs(y - WALL) <= 1 || (y > 18 && y < 22) || clear.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < 2.5))
    .build('campus', { x: GATE, y: 28 })
}
