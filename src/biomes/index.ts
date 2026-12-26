import type { TileMapData } from '../engine/TileMap'
import { BIOMES, type BiomeId, type Progress } from '../store/save'
import { buildCampus } from './campus'
import { buildFruteria } from './fruteria'
import { buildClearing } from './clearing'

const BUILDERS: Record<BiomeId, () => TileMapData> = {
  campus: buildCampus,
  fruteria: buildFruteria,
  clima: () => buildClearing('clima', 'fruteria', 'cine'),
  cine: () => buildClearing('cine', 'clima', 'santuario'),
  santuario: () => buildClearing('santuario', 'cine', null),
}

/** Primer y último Fragmento de cada zona. */
export const FRAGMENT_RANGE: Record<BiomeId, readonly [number, number]> = {
  campus: [1, 4], fruteria: [5, 8], clima: [9, 12], cine: [13, 16], santuario: [17, 21],
}

/** Cada llamada devuelve un mapa nuevo: la escena modifica sus puertas. */
export const buildBiome = (id: BiomeId): TileMapData => BUILDERS[id]()

const mamoncilloKeys = new Map<BiomeId, string[]>()

export interface Tally { found: number; total: number }

export function biomeTally(id: BiomeId, progress: Progress): { fragments: Tally; mamoncillos: Tally } {
  let keys = mamoncilloKeys.get(id)
  if (!keys) {
    keys = buildBiome(id).pickups.filter((p) => p.loot.type === 'mamoncillo').map((p) => `hallazgo/${id}/${p.id}`)
    mamoncilloKeys.set(id, keys)
  }
  const [first, last] = FRAGMENT_RANGE[id]
  return {
    fragments: { found: progress.fragments.filter((f) => f >= first && f <= last).length, total: last - first + 1 },
    mamoncillos: { found: keys.filter((key) => key in progress.decisions).length, total: keys.length },
  }
}

export const visited = (id: BiomeId, progress: Progress): boolean =>
  progress.biome === id || `visita/${id}` in progress.decisions

export { BIOMES }
