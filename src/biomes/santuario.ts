import type { TileMapData } from '../engine/TileMap'
import type { Vec2 } from '../types/game'
import type { Lane } from './fruteria'
import { MapBuilder } from './MapBuilder'

export const HEART: Vec2 = { x: 22, y: 18 }
/** Sombras inquietas que patrullan el segundo tramo. */
export const SHADOWS: readonly Lane[] = [
  { x: 28, from: 40, to: 46, speed: 100, start: 0 }, { x: 32, from: 40, to: 46, speed: 128, start: 0.4 },
  { x: 36, from: 40, to: 46, speed: 112, start: 0.8 }, { x: 40, from: 40, to: 46, speed: 140, start: 0.2 },
]

/** Los 21 pedestales, desde arriba y en el sentido del reloj. */
export const PEDESTALS: readonly Vec2[] = Array.from({ length: 21 }, (_, i) => {
  const a = (i / 21) * Math.PI * 2 - Math.PI / 2
  return { x: Math.round(HEART.x + Math.cos(a) * 10), y: Math.round(HEART.y + 1 + Math.sin(a) * 8.5) }
})

/** Punto seguro del tramo donde está Vanesa. */
export function safeTile({ x, y }: Vec2): Vec2 {
  if (y < 28) return x < 38 ? { x: 34, y: 22 } : { x: 50, y: 26 }
  if (x >= 46 && y < 42) return { x: 50, y: 43 }
  return x >= 24 ? { x: 25, y: 43 } : { x: 6, y: 44 }
}

/** Un tramo por mecánica (linterna, agilidad, clima, ritmo) y el árbol al final. */
export function buildSantuario(): TileMapData {
  const map = new MapBuilder(58, 50, 'void')
  const island = (x: number, y: number, w: number, h: number) =>
    map.fill(x, y, w, h, 'grass').fill(x + 1, y + 1, w - 2, h - 2, 'path')
  island(3, 40, 17, 8)
  island(24, 39, 22, 9)
  map.fill(46, 28, 9, 20, 'plaza')
  island(40, 18, 15, 10)
  map.fill(47, 26, 7, 3, 'plaza')
  map.disc(22, 19, 14, 13, 'grass').disc(22, 19, 11.6, 10.4, 'plaza').disc(22, 19, 8, 6.5, 'grass').disc(22, 19, 4, 3.4, 'plaza')
    .fill(26, 22, 10, 2, 'path')
  // Tramo del clima: lago, hielo, lago, hielo.
  for (let y = 28; y <= 41; y++) map.place('wall', 46, y).place('wall', 54, y)
  map.fill(47, 38, 7, 2, 'water').row('ice', 36, 47, 53).fill(47, 33, 7, 2, 'water').row('ice', 31, 47, 53)
  PEDESTALS.forEach(({ x, y }, i) => map.place('pedestal', x, y, true, { id: `pedestal-${i + 1}` }))

  return map
    .bridge(20, 43, 4, 2, 'santuario/luz').bridge(36, 22, 4, 2, 'ritmo/latido')
    .place('portal', 4, 41, true, { action: { type: 'travel', to: 'cine' } })
    .place('sign', 8, 42, true, { action: { type: 'dialogue', id: 'cartel-santuario' } })
    .place('note', 15, 45, false, { hidden: true, action: { type: 'dialogue', id: 'santuario-luz' } })
    .place('sign', 26, 40, true, { action: { type: 'dialogue', id: 'cartel-sombras' } })
    .place('organ', 47, 20, true, { action: { type: 'rhythm', id: 'latido' } })
    .place('heart', HEART.x, HEART.y, true, { action: { type: 'finale' } })
    .place('lumbre', 26, 20, true, { action: { type: 'dialogue', id: 'lumbre-santuario' } })
    .all('lamp', [[3, 47], [19, 40], [24, 47], [45, 39], [47, 41], [53, 41], [47, 29], [53, 29], [41, 18], [54, 18], [33, 25]])
    .pickup('fragmento-18', { type: 'fragment', id: 18 }, 43, 41)
    .pickup('fragmento-19', { type: 'fragment', id: 19 }, 50, 29)
    .pickup('cafe', { type: 'item', id: 'cafe' }, 25, 41)
    .pickup('helado', { type: 'item', id: 'helado' }, 52, 45)
    .mamoncillos([[5, 47], [34, 46], [52, 35], [42, 26], [10, 19], [22, 30]])
    .scatter(0)
    .build('santuario', { x: 6, y: 44 })
}
