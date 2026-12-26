import type { Loot } from '../store/gameStore'
import type { BossId } from '../combat/schema'
import type { RhythmId } from '../rhythm/chart'
import type { BiomeId } from '../store/save'
import type { Rect, Size, Vec2 } from '../types/game'

export const TILE = 32

export type GroundTile = 'grass' | 'path' | 'plaza' | 'water' | 'mud' | 'void'
export type DecorationTile = 'none' | 'flowers' | 'tuft' | 'crack'
export type PropKind = 'tree' | 'lamp' | 'bench' | 'sign' | 'arch' | 'wall' | 'lumbre' | 'chest' | 'machine' | 'note' | 'gate' | 'portal' | 'classroom' | 'footprints' | 'board' | 'fence' | 'fence-side' | 'stall' | 'crate' | 'bike' | 'ice' | 'screen' | 'projector' | 'seat' | 'organ' | 'pedestal' | 'heart' | 'boss'

export type MapAction = { type: 'dialogue' | 'puzzle'; id: string } | { type: 'travel'; to: BiomeId; needs?: string } | { type: 'rhythm'; id: RhythmId } | { type: 'finale' } | { type: 'combat'; id: BossId; needs?: string }

/** Objeto del mapa en coordenadas de tile. */
export interface MapObject {
  id: string
  kind: PropKind
  x: number
  y: number
  /** Lo que ocurre al pulsar E cerca. */
  action?: MapAction
  /** El objeto desaparece, y deja paso, cuando existe esta decisión. */
  goneWith?: string
  /** Invisible hasta que la linterna lo alumbra. */
  hidden?: boolean
  /** Reja que abre una placa con este nombre. */
  timer?: string
  open?: boolean
  /** Pedestal o árbol encendido. */
  lit?: boolean
}

/** Hallazgo que se recoge al tocarlo. */
export interface Pickup extends Vec2 {
  id: string
  loot: Loot
}

/** Camino que se materializa cuando existe una decisión. */
export interface Bridge extends Rect { when: string }

export interface TileMapData {
  id: BiomeId
  cols: number
  rows: number
  spawn: Vec2
  ground: GroundTile[]
  decoration: DecorationTile[]
  /** 1 = sólido. */
  collision: Uint8Array
  objects: MapObject[]
  pickups: Pickup[]
  bridges: Bridge[]
}

/** Consultas espaciales sobre un mapa; lo que queda fuera es sólido. */
export class TileMap {
  readonly data: TileMapData
  readonly size: Size

  constructor(data: TileMapData) {
    const cells = data.cols * data.rows
    if (data.ground.length !== cells || data.decoration.length !== cells || data.collision.length !== cells) {
      throw new Error(`El mapa ${data.id} tiene capas de tamaño distinto`)
    }
    this.data = data
    this.size = { w: data.cols * TILE, h: data.rows * TILE }
  }

  index(col: number, row: number): number {
    return row * this.data.cols + col
  }

  isSolid(col: number, row: number): boolean {
    const { cols, rows, collision } = this.data
    if (col < 0 || row < 0 || col >= cols || row >= rows) return true
    return collision[this.index(col, row)] === 1
  }

  /** Indica si un rectángulo en píxeles toca algún tile sólido. */
  overlaps(rect: Rect): boolean {
    const right = Math.ceil((rect.x + rect.w) / TILE) - 1
    const bottom = Math.ceil((rect.y + rect.h) / TILE) - 1
    for (let row = Math.floor(rect.y / TILE); row <= bottom; row++) {
      for (let col = Math.floor(rect.x / TILE); col <= right; col++) {
        if (this.isSolid(col, row)) return true
      }
    }
    return false
  }
}

/** Celdas alcanzables a pie desde un punto; sirve para validar mapas. */
export function reachable(map: TileMap, from: Vec2): Set<number> {
  const seen = new Set<number>()
  const queue: Vec2[] = [from]
  for (let next = queue.pop(); next; next = queue.pop()) {
    if (map.isSolid(next.x, next.y)) continue
    const key = map.index(next.x, next.y)
    if (seen.has(key)) continue
    seen.add(key)
    queue.push(
      { x: next.x + 1, y: next.y }, { x: next.x - 1, y: next.y },
      { x: next.x, y: next.y + 1 }, { x: next.x, y: next.y - 1 },
    )
  }
  return seen
}
